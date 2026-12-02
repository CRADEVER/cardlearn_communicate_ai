#!/usr/bin/env python3
"""
Agent A2 Inference Microservice (FastAPI)
-----------------------------------------
Tích hợp trực tiếp hai dự án GEC mã nguồn mở tốt nhất:
1. PrithivirajDamodaran/Gramformer (`prithivida/grammar_error_correcter_v1` + ERRANT)
2. haari-10/AI-Grammar-Analysis-Platform (`vennify/t5-base-grammar-correction` + 4-module scoring)

Cùng tùy chọn tải thêm checkpoint cục bộ nếu có (`src/data/a2_model/distilbert_a2.pt`).

Chạy:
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
from typing import Any, Dict, List, Optional, Tuple

import torch
import torch.nn as nn
import torch.nn.functional as F
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from gramformer import Gramformer
except Exception:
    Gramformer = None  # type: ignore

try:
    import ai_grammar_platform as agp
except Exception:
    agp = None  # type: ignore

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_DIR = Path(os.environ.get("A2_MODEL_DIR", ROOT_DIR / "src" / "data" / "a2_model"))
CLASSIFIER_CKPT = Path(os.environ.get("A2_CLASSIFIER_CKPT", DEFAULT_MODEL_DIR / "distilbert_a2.pt"))
TOKENIZER_DIR = Path(os.environ.get("A2_TOKENIZER_DIR", DEFAULT_MODEL_DIR / "tokenizer"))
LABELS_PATH = Path(os.environ.get("A2_LABELS_PATH", DEFAULT_MODEL_DIR / "labels.json"))

# Engine mặc định: "hybrid" (ưu tiên Gramformer + ERRANT, fallback vennify/t5-base-grammar-correction)
GEC_ENGINE_MODE = os.environ.get("A2_GEC_ENGINE", "hybrid").strip().lower()
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

ERRANT_TO_A2_CATEGORY: Dict[str, str] = {
    "VERB:SVA": "subject_verb_agreement_error",
    "VERB:TENSE": "wrong_tense_past_vs_present",
    "VERB:FORM": "wrong_verb_form_after_auxiliary_or_modal",
    "VERB:INFL": "wrong_tense_past_vs_present",
    "VERB": "missing_auxiliary_or_helping_verb",
    "DET": "missing_article_a_an_the",
    "PREP": "wrong_preposition_with_verb_adj_noun",
    "SPELL": "spelling_typo_single_char",
    "ORTH": "capitalization_error",
    "PRON": "pronoun_case_or_form_error",
    "NOUN:NUM": "plural_s_omission_on_countable_noun",
    "NOUN:INFL": "plural_s_omission_on_countable_noun",
    "NOUN:POSS": "possessive_structure_error",
    "NOUN": "wrong_word_choice_semantic",
    "CONJ": "conjunction_or_connector_error",
    "WO": "word_order_adverb_or_modifier_placement",
    "PUNCT": "punctuation_or_apostrophe_error",
    "ADJ:FORM": "comparative_or_superlative_error",
    "ADJ": "wrong_word_choice_semantic",
    "ADV": "word_order_adverb_or_modifier_placement",
    "PART": "phrasal_verb_particle_error",
    "CONTR": "punctuation_or_apostrophe_error",
    "MORPH": "wrong_word_choice_semantic",
    "OTHER": "ambiguous_or_garbled_syntax",
}


class A2Net(nn.Module):
    def __init__(self, model_name: str, n_cat: int, pause_prior: List[float], dropout: float = 0.2):
        super().__init__()
        from transformers import AutoModel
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
        self.gramformer: Any = None
        self.platform_t5_tok: Any = None
        self.platform_t5_model: Any = None
        self.clf_model: Optional[A2Net] = None
        self.clf_tok: Any = None
        self.task_type: str = "single_label"
        self.categories: List[str] = []
        self.pause_map: Dict[str, int] = {}
        self.temperature: float = 1.0
        self.class_thresholds: Optional[List[float]] = None
        self.max_length: int = 96

    def load(self) -> None:
        if LABELS_PATH.exists():
            meta = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
            self.categories = list(meta.get("categories", []))
            self.pause_map = dict(meta.get("pause_map", {}))

        if GEC_ENGINE_MODE in ("gramformer", "hybrid") and Gramformer is not None:
            try:
                self.gramformer = Gramformer(models=1, use_gpu=(DEVICE == "cuda"))
                print(f"[A2 Server] Gramformer loaded on {DEVICE}.")
            except Exception as exc:
                print(f"[A2 Server] Gramformer init skipped ({exc}); trying AI-Grammar-Analysis-Platform T5.")

        if (GEC_ENGINE_MODE in ("t5", "hybrid") or self.gramformer is None) and agp is not None:
            try:
                self.platform_t5_tok, self.platform_t5_model = agp.get_t5()
                print("[A2 Server] AI-Grammar-Analysis-Platform (vennify/t5-base-grammar-correction) loaded.")
            except Exception as exc:
                print(f"[A2 Server] Platform T5 init skipped ({exc}).")

        if CLASSIFIER_CKPT.exists() and CLASSIFIER_CKPT.stat().st_size > 1024:
            try:
                from transformers import AutoTokenizer
                ckpt = torch.load(str(CLASSIFIER_CKPT), map_location=DEVICE, weights_only=False)
                cats = ckpt.get("categories") or self.categories
                self.categories = list(cats)
                self.task_type = str(ckpt.get("task_type", "multi_label"))
                self.max_length = int(ckpt.get("max_length", 96))
                self.temperature = float(ckpt.get("temperature", 1.0))
                thresh = ckpt.get("class_thresholds")
                if isinstance(thresh, list) and len(thresh) == len(self.categories):
                    self.class_thresholds = [float(x) for x in thresh]
                tok_source = str(TOKENIZER_DIR) if TOKENIZER_DIR.exists() else ckpt.get("model_name", "distilbert-base-cased")
                self.clf_tok = AutoTokenizer.from_pretrained(tok_source)
                pause_prior = [float(self.pause_map.get(c, 0 if c == "natural_phrasing" else 1)) for c in self.categories]
                self.clf_model = A2Net(ckpt.get("model_name", "distilbert-base-cased"), len(self.categories), pause_prior).to(DEVICE)
                sd = ckpt["model_state_dict"]
                if all(torch.isfinite(v).all() for v in sd.values()):
                    self.clf_model.load_state_dict(sd)
                    self.clf_model.eval()
                    print(f"[A2 Server] Loaded A2Net ({len(self.categories)} labels).")
            except Exception as exc:
                print(f"[A2 Server] Classifier load skipped: {exc}")
                self.clf_model = None


bundle = ModelBundle()
app = FastAPI(title="CradLearn Agent A2 (Gramformer + AI-Grammar-Analysis-Platform)", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    bundle.load()


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "ok": True,
        "device": DEVICE,
        "gramformerLoaded": bundle.gramformer is not None,
        "platformT5Loaded": bundle.platform_t5_model is not None,
        "classifierLoaded": bundle.clf_model is not None,
    }


def map_errant_tag(errant_type: str, span: str, correction: str) -> str:
    tag = errant_type.upper().strip()
    if tag in ERRANT_TO_A2_CATEGORY:
        base = ERRANT_TO_A2_CATEGORY[tag]
        if base == "missing_article_a_an_the":
            s_has = bool(re.search(r"\b(a|an|the)\b", span, re.I))
            c_has = bool(re.search(r"\b(a|an|the)\b", correction, re.I))
            if s_has and not c_has:
                return "superfluous_or_wrong_article"
            if s_has and c_has:
                return "superfluous_or_wrong_article"
        return base
    prefix = tag.split(":")[0]
    return ERRANT_TO_A2_CATEGORY.get(prefix, "ambiguous_or_garbled_syntax")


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
        if not span and corr in {".", ",", "!", "?"}:
            continue
        if not span and i1 > 0:
            span = src_tokens[i1 - 1]
            corr = f"{src_tokens[i1 - 1]} {corr}".strip()
        elif not corr and i1 > 0:
            span = " ".join(src_tokens[max(0, i1 - 1):i2]).strip()
            corr = src_tokens[i1 - 1]
        if not span or not corr or span == corr:
            continue
        edits.append({"span": span, "correction": corr})
    return edits


def correct_with_models(text: str) -> Tuple[str, str, List[Dict[str, Any]], str, float]:
    """Chạy Gramformer (prithivida/grammar_error_correcter_v1) và/hoặc Platform T5 (vennify)."""
    corrected = text
    engine = "fallback"
    edits_payload: List[Dict[str, Any]] = []
    highlight_html = text
    confidence = 90.0

    if bundle.gramformer is not None:
        candidates = list(bundle.gramformer.correct(text, max_candidates=1) or [])
        if candidates:
            corrected = candidates[0].strip() or text
            engine = "gramformer-prithivida"
            try:
                highlight_html = bundle.gramformer.highlight(text, corrected)
                raw_edits = bundle.gramformer.get_edits(text, corrected)
                for e in raw_edits:
                    err_type, o_str, o_s, o_e, c_str, c_s, c_e = e
                    edits_payload.append({
                        "errantType": err_type,
                        "span": o_str or c_str,
                        "correction": c_str or "",
                        "category": map_errant_tag(err_type, o_str, c_str),
                        "oStart": o_s,
                        "oEnd": o_e,
                    })
            except Exception:
                pass

    if (corrected == text or not bundle.gramformer) and bundle.platform_t5_model is not None and agp is not None:
        t5_corr, t5_conf = agp._correct_sentence(bundle.platform_t5_tok, bundle.platform_t5_model, text)
        if t5_corr:
            corrected = t5_corr
            confidence = t5_conf
            engine = "ai-grammar-platform-vennify-t5" if not bundle.gramformer else "gramformer+vennify-t5"

    return corrected, engine, edits_payload, highlight_html, confidence


@app.post("/analyze")
@torch.no_grad()
def analyze(req: AnalyzeRequest) -> Dict[str, Any]:
    text = (req.userTranscript or "").strip()
    if not text:
        return {
            "engine": "gramformer+ai-grammar-platform",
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

    corrected, engine, errant_edits, highlight_html, confidence = correct_with_models(text)

    errors_inline: List[Dict[str, str]] = []
    if errant_edits:
        for e in errant_edits:
            if e.get("errantType") == "PUNCT":
                continue
            span = (e.get("span") or "").strip()
            corr = (e.get("correction") or "").strip()
            if span and corr and span != corr:
                errors_inline.append({
                    "category": e["category"],
                    "span": span,
                    "correction": corr,
                    "reasonShort": f'Replace "{span}" with "{corr}" ({e["errantType"]}).',
                })

    if not errors_inline and corrected.lower() != text.lower():
        for d in extract_diff_spans(text, corrected):
            errors_inline.append({
                "category": "ambiguous_or_garbled_syntax",
                "span": d["span"],
                "correction": d["correction"],
                "reasonShort": f'Replace "{d["span"]}" with "{d["correction"]}" for natural grammatical structure.',
            })

    error_types = list(dict.fromkeys([e["category"] for e in errors_inline]))
    has_blocking = len(errors_inline) > 0
    severity = "none" if not errors_inline else ("high" if len(errors_inline) >= 2 else "medium")

    readability = agp._readability_score(text) if agp is not None else 70.0
    return {
        "engine": engine,
        "errorsInline": errors_inline,
        "correctedSentence": corrected,
        "gramformerHighlight": highlight_html,
        "errantEdits": errant_edits,
        "analytics": {
            "confidenceScore": confidence,
            "readabilityScore": readability,
        },
        "toA3": {
            "errorCount": len(errors_inline),
            "errorTypes": error_types,
            "severity": severity,
            "repeatedPattern": False,
            "shouldPause": has_blocking,
            "pauseReason": f"Detected {len(errors_inline)} grammar/fluency issue(s) via {engine}." if has_blocking else "",
        },
    }
