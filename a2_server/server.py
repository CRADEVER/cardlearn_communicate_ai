#!/usr/bin/env python3
"""
Local Agent A2 Inference Microservice (FastAPI)
-----------------------------------------------
Combines Stage 1 (BART-GEC or FLAN-T5 Seq2Seq Grammar Error Correction) and
Stage 2 (Word-Level LCS Diff + Multi-Label 56-Class A2Net Classifier) so the
Next.js CradLearn workspace can run real multi-error neural GEC + classification.

Run:
  cd a2_server
  pip install -r requirements.txt
  uvicorn server:app --host 127.0.0.1 --port 8001
"""

from __future__ import annotations

import difflib
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import torch
import torch.nn as nn
import torch.nn.functional as F
from fastapi import FastAPI
from pydantic import BaseModel
from transformers import AutoModel, AutoModelForSeq2SeqLM, AutoTokenizer

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_DIR = Path(os.environ.get("A2_MODEL_DIR", ROOT_DIR / "src" / "data" / "a2_model"))
GEC_MODEL_DIR = Path(os.environ.get("A2_GEC_MODEL_DIR", DEFAULT_MODEL_DIR / "gec_model"))
CLASSIFIER_CKPT = Path(os.environ.get("A2_CLASSIFIER_CKPT", DEFAULT_MODEL_DIR / "distilbert_a2.pt"))
TOKENIZER_DIR = Path(os.environ.get("A2_TOKENIZER_DIR", DEFAULT_MODEL_DIR / "tokenizer"))
LABELS_PATH = Path(os.environ.get("A2_LABELS_PATH", DEFAULT_MODEL_DIR / "labels.json"))

DEFAULT_T5_PREFIX = os.environ.get("A2_GEC_PREFIX", "Fix grammar and make natural: ")
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"


class A2Net(nn.Module):
    def __init__(self, model_name: str, n_cat: int, pause_prior: List[float], dropout: float = 0.2):
        super().__init__()
        self.enc = AutoModel.from_pretrained(model_name)
        h = self.enc.config.hidden_size
        self.drop = nn.Dropout(dropout)
        self.span_head = nn.Linear(h, n_cat + 1)
        self.cat_head = nn.Sequential(
            nn.Linear(h * 3, h),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(h, n_cat),
        )
        self.pause_head = nn.Linear(h * 3 + n_cat, 1)
        self.register_buffer("pause_prior", torch.tensor(pause_prior, dtype=torch.float32))
        self.pause_mix = nn.Parameter(torch.tensor(0.5))

    def forward(self, input_ids: torch.Tensor, attention_mask: torch.Tensor):
        H = self.enc(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state.float()
        H_d = self.drop(H)
        span_logits = self.span_head(H_d)
        mask_f = attention_mask.float()
        m = mask_f.unsqueeze(-1)
        cls_h = H[:, 0]
        mean_h = (H * m).sum(dim=1) / m.sum(dim=1).clamp(min=1.0)
        err_prob = 1.0 - F.softmax(span_logits, dim=-1)[..., 0]
        w = err_prob * mask_f
        w = w / (w.sum(dim=1, keepdim=True) + 1e-6)
        err_h = (H * w.unsqueeze(-1)).sum(dim=1)
        pooled = self.drop(torch.cat([cls_h, mean_h, err_h], dim=-1))
        cat_logits = self.cat_head(pooled)
        cat_probs = F.softmax(cat_logits, dim=-1)
        raw_pause_logit = self.pause_head(torch.cat([pooled, cat_probs], dim=-1)).squeeze(-1)
        prior_p = (cat_probs @ self.pause_prior).clamp(1e-4, 1.0 - 1e-4)
        prior_logit = torch.logit(prior_p)
        g = torch.sigmoid(self.pause_mix.float())
        pause_logit = g * raw_pause_logit + (1.0 - g) * prior_logit
        return cat_logits, pause_logit, span_logits


class AnalyzeRequest(BaseModel):
    userTranscript: str
    scenarioContext: Optional[Dict[str, Any]] = None


class ModelBundle:
    def __init__(self) -> None:
        self.gec_model = None
        self.gec_tok = None
        self.gec_prefix: str = ""
        self.clf_model: Optional[A2Net] = None
        self.clf_tok = None
        self.task_type: str = "single_label"
        self.categories: List[str] = []
        self.pause_map: Dict[str, int] = {}
        self.temperature: float = 1.0
        self.class_bias: Optional[torch.Tensor] = None
        self.class_thresholds: Optional[List[float]] = None
        self.max_length: int = 64

    def load(self) -> None:
        if LABELS_PATH.exists():
            meta = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
            self.categories = list(meta.get("categories", []))
            self.pause_map = dict(meta.get("pause_map", {}))

        if GEC_MODEL_DIR.exists() and (GEC_MODEL_DIR / "config.json").exists():
            self.gec_tok = AutoTokenizer.from_pretrained(str(GEC_MODEL_DIR))
            self.gec_model = AutoModelForSeq2SeqLM.from_pretrained(str(GEC_MODEL_DIR)).to(DEVICE)
            self.gec_model.eval()
            model_type = str(getattr(self.gec_model.config, "model_type", "")).lower()
            self.gec_prefix = "" if "bart" in model_type else DEFAULT_T5_PREFIX
            print(f"[A2 Server] Loaded {model_type or 'seq2seq'} GEC model from {GEC_MODEL_DIR} on {DEVICE} (prefix={self.gec_prefix!r})")
        else:
            print(f"[A2 Server] GEC model not found at {GEC_MODEL_DIR}; Stage-1 rewrite disabled until trained/exported.")

        if CLASSIFIER_CKPT.exists():
            ckpt = torch.load(str(CLASSIFIER_CKPT), map_location=DEVICE, weights_only=False)
            cats = ckpt.get("categories") or self.categories
            self.categories = list(cats)
            self.task_type = str(ckpt.get("task_type", "single_label"))
            self.max_length = int(ckpt.get("max_length", 96 if self.task_type == "multi_label" else 64))
            self.temperature = float(ckpt.get("temperature", 1.0))
            bias = ckpt.get("class_logit_bias")
            if bias is not None:
                self.class_bias = torch.tensor(bias, dtype=torch.float32)
            thresh = ckpt.get("class_thresholds")
            if isinstance(thresh, list) and len(thresh) == len(self.categories):
                self.class_thresholds = [float(x) for x in thresh]

            tok_source = str(TOKENIZER_DIR) if TOKENIZER_DIR.exists() else ckpt.get("model_name", "distilbert-base-cased")
            self.clf_tok = AutoTokenizer.from_pretrained(tok_source)
            pause_prior = [float(self.pause_map.get(c, 0 if c in {"natural_phrasing", "grammatically_valid_but_formal_or_stiff"} else 1)) for c in self.categories]
            self.clf_model = A2Net(ckpt.get("model_name", "distilbert-base-cased"), len(self.categories), pause_prior).to(DEVICE)
            sd = ckpt["model_state_dict"]
            if all(torch.isfinite(v).all() for v in sd.values()):
                self.clf_model.load_state_dict(sd)
                self.clf_model.eval()
                print(f"[A2 Server] Loaded A2Net ({self.task_type}, {len(self.categories)} labels) from {CLASSIFIER_CKPT}")
            else:
                print("[A2 Server] WARNING: distilbert_a2.pt contains non-finite tensors; classifier disabled.")
                self.clf_model = None


bundle = ModelBundle()
app = FastAPI(title="CradLearn Agent A2 Mega GEC + Multi-Label Server", version="2.0.0")


@app.on_event("startup")
def _startup() -> None:
    bundle.load()


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "ok": True,
        "device": DEVICE,
        "gecLoaded": bundle.gec_model is not None,
        "classifierLoaded": bundle.clf_model is not None,
        "taskType": bundle.task_type,
        "numLabels": len(bundle.categories),
    }


def tokenize_words(text: str) -> List[str]:
    return re.findall(r"[A-Za-z0-9'’]+|[.,!?;:]", text.strip())


def extract_diff_spans(original: str, corrected: str) -> List[Dict[str, str]]:
    src_tokens = tokenize_words(original)
    tgt_tokens = tokenize_words(corrected)
    sm = difflib.SequenceMatcher(None, src_tokens, tgt_tokens)
    edits: List[Dict[str, str]] = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue
        span = " ".join(src_tokens[i1:i2]).strip()
        corr = " ".join(tgt_tokens[j1:j2]).strip()
        if not span and not corr:
            continue
        if not span and corr in {".", ",", "!", "?"}:
            continue
        if not span and i1 > 0:
            span = src_tokens[i1 - 1]
            corr = f"{src_tokens[i1 - 1]} {corr}".strip()
        elif not corr and i1 > 0:
            span = " ".join(src_tokens[max(0, i1 - 1):i2]).strip()
            corr = src_tokens[i1 - 1]
        if span == corr:
            continue
        edits.append({"span": span, "correction": corr})
    return edits


@torch.no_grad()
def classify_sentence(text: str) -> Dict[str, Any]:
    if bundle.clf_model is None or bundle.clf_tok is None:
        return {
            "category": "ambiguous_or_garbled_syntax",
            "confidence": 0.0,
            "pauseProb": 0.5,
            "predictedLabels": [],
        }
    enc = bundle.clf_tok([text], padding=True, truncation=True, max_length=bundle.max_length, return_tensors="pt")
    ids = enc["input_ids"].to(DEVICE)
    mask = enc["attention_mask"].to(DEVICE)
    cl, pl, _ = bundle.clf_model(ids, mask)
    logits = cl.float().cpu()[0] / max(0.1, bundle.temperature)
    pause_prob = float(torch.sigmoid(pl.float()).cpu().item())

    if bundle.task_type == "multi_label":
        probs = torch.sigmoid(logits)
        thresholds = bundle.class_thresholds or [0.42] * len(bundle.categories)
        active: List[Dict[str, Any]] = []
        for idx, cat in enumerate(bundle.categories):
            if cat in {"natural_phrasing", "grammatically_valid_but_formal_or_stiff"}:
                continue
            p = float(probs[idx].item())
            th = float(thresholds[idx]) if idx < len(thresholds) else 0.42
            if p >= th:
                active.append({"category": cat, "confidence": round(p, 4)})
        active.sort(key=lambda x: x["confidence"], reverse=True)
        top_idx = int(probs.argmax().item())
        top_cat = active[0]["category"] if active else (
            bundle.categories[top_idx] if top_idx < len(bundle.categories) else "natural_phrasing"
        )
        top_conf = active[0]["confidence"] if active else float(probs[top_idx].item())
        return {
            "category": top_cat,
            "confidence": round(top_conf, 4),
            "pauseProb": round(pause_prob, 4),
            "predictedLabels": active[:6],
        }

    # Legacy single-label checkpoint compatibility
    if bundle.class_bias is not None:
        bias = bundle.class_bias.clone()
        bias[0] = max(float(bias[0]), -0.1)
        logits = logits + bias
    probs = F.softmax(logits, dim=-1)
    idx = int(probs.argmax().item())
    cat = bundle.categories[idx] if idx < len(bundle.categories) else "ambiguous_or_garbled_syntax"
    conf = float(probs[idx].item())
    return {
        "category": cat,
        "confidence": round(conf, 4),
        "pauseProb": round(pause_prob, 4),
        "predictedLabels": [{"category": cat, "confidence": round(conf, 4)}] if cat != "natural_phrasing" else [],
    }


def infer_edit_category(span: str, correction: str, predicted_labels: List[Dict[str, Any]], fallback_cat: str) -> str:
    s_low, c_low = span.lower().strip(), correction.lower().strip()
    active_cats = [item["category"] for item in predicted_labels]

    if s_low == c_low and span != correction:
        return "capitalization_error"
    if s_low in {"me", "him", "her", "them", "us"} and c_low in {"i", "he", "she", "they", "we"}:
        return "pronoun_case_or_form_error"
    if "want" in s_low and "would like" in c_low:
        return "awkward_request_or_ordering_phrasing"
    if re.search(r"\bthere\s+(?:have|has)\b", s_low) and re.search(r"\bthere\s+(?:is|are)\b", c_low):
        return "subject_verb_agreement_error"
    if re.search(r"\b(?:no|not)\b", s_low) and re.search(r"\b(?:don't|doesn't|didn't|aren't|isn't)\b", c_low):
        return "negation_error_double_or_wrong_do"
    if any(w in c_low.split() for w in ("a", "an", "the")) and not any(w in s_low.split() for w in ("a", "an", "the")):
        return "missing_article_a_an_the"
    if any(w in c_low.split() for w in ("am", "is", "are", "was", "were", "do", "does", "did")) and not any(w in s_low.split() for w in ("am", "is", "are", "was", "were", "do", "does", "did")):
        return "missing_auxiliary_or_helping_verb"

    for cand in active_cats:
        if cand not in {"natural_phrasing", "grammatically_valid_but_formal_or_stiff"}:
            return cand
    if fallback_cat not in {"natural_phrasing", "grammatically_valid_but_formal_or_stiff"}:
        return fallback_cat
    return "ambiguous_or_garbled_syntax"


@app.post("/analyze")
@torch.no_grad()
def analyze(req: AnalyzeRequest) -> Dict[str, Any]:
    text = (req.userTranscript or "").strip()
    if not text:
        return {
            "engine": "gec+distilbert",
            "errorsInline": [],
            "correctedSentence": "",
            "toA3": {
                "errorCount": 0,
                "errorTypes": [],
                "severity": "none",
                "repeatedPattern": False,
                "shouldPause": False,
                "pauseReason": "",
            },
        }

    clf_info = classify_sentence(text)
    corrected = text

    if bundle.gec_model is not None and bundle.gec_tok is not None:
        enc = bundle.gec_tok([bundle.gec_prefix + text], truncation=True, max_length=128, return_tensors="pt").to(DEVICE)
        gen = bundle.gec_model.generate(**enc, max_new_tokens=128, num_beams=2)
        candidate = bundle.gec_tok.decode(gen[0], skip_special_tokens=True).strip()
        if candidate:
            corrected = candidate

    diffs = extract_diff_spans(text, corrected)
    errors_inline = []
    for d in diffs:
        cat = infer_edit_category(
            d["span"],
            d["correction"],
            clf_info.get("predictedLabels", []),
            clf_info["category"],
        )
        errors_inline.append({
            "category": cat,
            "span": d["span"],
            "correction": d["correction"],
            "reasonShort": f'Replace "{d["span"]}" with "{d["correction"]}" for natural grammatical structure.',
        })

    error_types = list(dict.fromkeys(
        [e["category"] for e in errors_inline] +
        [lbl["category"] for lbl in clf_info.get("predictedLabels", []) if lbl["confidence"] >= 0.65]
    ))
    has_blocking = any(c not in {"natural_phrasing", "grammatically_valid_but_formal_or_stiff"} for c in error_types)
    severity = "none" if not errors_inline else ("high" if len(errors_inline) >= 2 else ("low" if not has_blocking else "medium"))

    return {
        "engine": f"gec+distilbert-{bundle.task_type}" if bundle.gec_model is not None else f"distilbert-{bundle.task_type}",
        "errorsInline": errors_inline,
        "correctedSentence": corrected,
        "classifierHint": clf_info,
        "toA3": {
            "errorCount": len(errors_inline),
            "errorTypes": error_types,
            "severity": severity,
            "repeatedPattern": False,
            "shouldPause": has_blocking,
            "pauseReason": f"Detected {len(errors_inline)} structural/grammar issue(s)." if has_blocking else "",
        },
    }
