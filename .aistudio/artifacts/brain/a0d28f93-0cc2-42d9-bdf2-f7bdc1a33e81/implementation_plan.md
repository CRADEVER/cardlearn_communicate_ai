# Agent A2 Mega-Scale Upgrade: 1M+ Multi-Error GEC & Multi-Label Classifier (30-Min Colab T4 Edition)

This plan upgrades Agent A2 from single-error synthetic templates and slow `fp32` training into a genuine **1,050,000+ multi-error, multi-tense, multi-vocabulary** two-stage AI system tailored to train to high accuracy in **~30 minutes on a free Google Colab T4 (16GB VRAM) GPU**, then run seamlessly inside the CradLearn web app.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> All hardware, architecture, and initialization choices below reflect your confirmed preferences. Please review and approve to begin implementation.

- **Confirmed Decision 1 — Free Colab T4 (16GB VRAM) Optimization**: Enable native `fp16` Tensor Cores with length-bucketed dynamic batching so zero GPU compute is wasted on padding tokens, keeping total 1M+ training time around **28–32 minutes**.
- **Confirmed Decision 2 — Dual Upgraded Models (Stage 1 + Stage 2)**: Train both a **Multi-Error Seq2Seq GEC Rewriter** (free-form sentence restructuring) and a **Multi-Label 56-Error Classifier** (capable of predicting *multiple simultaneous error tags* inside one compound sentence rather than picking only 1 label).
- **Confirmed Decision 3 — Pretrained GEC Backbone + 1M+ Multi-Error Mix**: Initialize Stage 1 from a GEC-pretrained encoder-decoder checkpoint (`gotutiyan/gec-bart-base`, with automatic fallback to `facebook/bart-base` / T5-GEC) and Stage 2 from **`distilbert-base-cased`** (preserving capitalization cues that `uncased` previously erased).

---

### 1. Overview & Core Concept

- **What It Solves**: Previously, Agent A2 lacked real-world vocabulary breadth and failed on compound sentences containing **multiple errors, tenses, and clause breaks at once** (e.g., *"Yesterday me very tired so I want buy coffee and there have many people wait me"*), while `distilbert-base-uncased` erased case signals (`me`/`I`, `english`/`English`) and forced 1 label per sentence.
- **Target Experience**: On Colab Free T4, a single streamlined notebook prepares **1,050,000+ deduplicated multi-error & real-world pairs**, trains both Stage 1 (GEC Rewriter) and Stage 2 (Multi-Label 56-Class Analyzer) in ~30 minutes, runs full multi-error + JFLEG GLEU + Confusion Matrix evaluation for the KHKT science report, and exports one ready-to-drop bundle for the local inference server.
- **Key Value**: Full coverage across **1–4 simultaneous errors per sentence**, **multi-tense clause switches**, **diverse real-world English topics** (daily life, café/directions, STEM, IELTS academic, casual & formal speech), and **scientific evaluation benchmarks** (`JFLEG GLEU`, `Token Edit F0.5`, `Multi-Label Micro/Macro F1`).

---

### 2. User Experience & Training Workflow

1. **Step 1 — One-Command 1M+ Multi-Error Corpus Builder**: On Colab T4, the corpus builder streams ~700,000+ diverse real-world GEC pairs from verified Hugging Face Parquet corpora, synthesizes ~350,000 multi-error Vietnamese-L1 & multi-clause compositional sentences (1–4 stacked errors per sentence across mixed tenses and rich vocabulary), automatically infers multi-label error tags on real-world diffs, enforces strict SHA-1 zero-overlap splitting, and writes compact length-sorted binary/JSONL shards in ~4–6 minutes.
2. **Step 2 — Stage 1 Fast `fp16` Seq2Seq GEC Training (~14–16 min)**: Trains the GEC-pretrained BART-base rewriter on all 1M+ training pairs using length-bucketed dynamic padding, mixed-precision `fp16` + `GradScaler`, cosine LR warmup, and checkpoint auto-resume.
3. **Step 3 — Stage 2 Multi-Label `distilbert-base-cased` Training (~6–8 min)**: Replaces single-class softmax with **56-way Binary Cross-Entropy (`BCEWithLogitsLoss`) + token-level error span tagging** so a sentence with 3 errors emits all 3 categories accurately without hurting clean-sentence precision (`natural_phrasing`).
4. **Step 4 — KHKT Evaluation & Single-Zip Export (~2 min)**: Outputs `JFLEG GLEU`, `Token F0.5`, `Multi-Label F1`, single-vs-multi-error stress suite results, per-class metrics + 56x56 confusion matrix PNG, and downloads one clean archive (`a2_mega_bundle.zip`).
5. **Step 5 — Plug-and-Play App Integration**: Dropping the bundle into the local model folder lets the Python inference server load both BART GEC (no brittle prompt prefix required) and multi-label `A2Net` seamlessly, while the Next.js workspace merges multi-label + neural span diffs cleanly and keeps instant TypeScript fallback offline.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Pretrained BART GEC (`gotutiyan/gec-bart-base`) over FLAN-T5 on Free T4**
  - *Chosen Approach*: Start Stage 1 from `gotutiyan/gec-bart-base` (~139M parameters) in native **`fp16` AMP**.
  - *Why*: Google Colab's Free T4 (Turing SM 7.5) lacks hardware `bfloat16` support, forcing T5/FLAN-T5 to fall back to `float32` (~8.1 TFLOPS) to avoid `NaN` overflow. BART runs natively on T4 `fp16` Tensor Cores (~65 TFLOPS — up to **4–6x faster** end-to-end) and starts with strong BEA-19 GEC weights, letting 1M+ rows finish comfortably inside the 30-minute window.
  - *Alternatives Considered*: Keeping `flan-t5-base` LoRA in `fp32` (takes 90–140 minutes for 1M samples on T4) or `t5-small` (noticeably weaker vocabulary & clause fluency).
- **Decision 2 — Length-Bucketed Dynamic Batching over Fixed `MAX_LEN=96` Padding**
  - *Chosen Approach*: Group training samples of similar token lengths and pad each batch only to `max_batch_len` (rounded to multiples of 8).
  - *Why*: Everyday speaking & GEC sentences average ~20–28 tokens; fixed 96-token padding wastes ~70% of GPU compute on pad zeros. Dynamic bucketing gives a **~3x throughput gain** with zero loss of context on longer multi-clause sentences (up to 128 tokens).
  - *Alternatives Considered*: Truncating aggressively to 48 tokens (clips complex multi-clause IELTS/narrative sentences).
- **Decision 3 — Multi-Label (`BCEWithLogitsLoss`) + `distilbert-base-cased` over Single-Label Softmax + `uncased`**
  - *Chosen Approach*: Upgrade `A2Net` to predict multi-hot 56-label probabilities (`sigmoid`) using `distilbert-base-cased` and train with real-world diff-derived multi-labels plus stacked synthetic errors.
  - *Why*: Solves both bugs seen earlier: (a) cased tokenization stops confusing lowercase `me`/`english` with valid sentences, and (b) multi-label outputs let 1 sentence flag multiple distinct grammar/vocab/tense errors simultaneously.
  - *Alternatives Considered*: Single-label softmax (forced 1 category per sentence, misclassifying multi-error turns).

---

### 4. Technical Architecture & Data Strategy

- **Two-Stage + Hybrid Runtime Flow**:
```
┌───────────────────────────────────────────────────────────────────────────┐
│ Colab 30-Min Pipeline (T4 fp16 + Bucketed Batching, 1.05M+ Pairs)         │
│                                                                           │
│  HF Parquet Corpora (~700k: C4_200M, CoEdit, Agentlans, BEA-19)           │
│         + Multi-Error Combiner (~350k: 1-4 stacked errors/sentence)       │
│         │                                                                 │
│         ▼  (Strict SHA-1 Dedupe + Zero Overlap Test + JFLEG Holdout)      │
│   [Stage 1: gotutiyan/gec-bart-base] ──► Natural Rewritten Target         │
│   [Stage 2: distilbert-base-cased  ] ──► Multi-Label 56 Errors + Spans    │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │ Export a2_mega_bundle.zip
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Local Inference Server & CradLearn Web Workspace                          │
│                                                                           │
│  User Input ──► Next.js API Bridge ──► FastAPI Inference Server           │
│                    │                       ├─ Stage 1: BART/T5 GEC        │
│                    │                       ├─ LCS Word-Level Span Diff    │
│                    │                       └─ Stage 2: Multi-Label A2Net  │
│                    ▼                                                      │
│             Hybrid Merger (combines neural edits + deterministic safety   │
│             checks; instant offline fallback if Python server is off)     │
└───────────────────────────────────────────────────────────────────────────┘
```

- **1,050,000+ Multi-Error Data Composition**:
  - **~700,000 Real-World GEC Pairs** (`liweili/c4_200m`, `agentlans/grammar-correction`, `grammarly/coedit`, `Owishiboo/grammar-correction`, `juancavallotti/bea-19-fine-tune`): Supplies broad academic, workplace, and conversational vocabulary, idiomatic expressions, complex clauses, and multi-tense sentences, enriched with fast automatic diff-based multi-label annotation.
  - **~350,000 Multi-Error Compositional Sentences (Vietnamese-L1 + Mixed Tense/Vocab)**: Instead of isolated single-error templates, a **multi-error corruption composer** injects **1 to 4 independent compatible errors per sentence** (combining pronoun case, missing copula *to be*, tense mismatches across past/present/future, missing articles, wrong prepositions, subject-verb agreement, spelling slips, and L1 phrasing calques) over hundreds of topics and multi-clause templates (`and`, `but`, `because`, `although`, `when`, `if`), plus ~10% clean natural control turns so precision stays high.
  - **Held-Out Evaluation**: **25,000** zero-overlap test pairs (stratified across 0, 1, 2, 3, and 4 errors per sentence) + **1,501** `jhu-clsp/jfleg` human fluency references.
- **Server & Web Bridge Compatibility**:
  - Auto-detects Seq2Seq model family (`bart` vs `t5`/`flan-t5`) so BART runs cleanly without T5 instruction prefixes.
  - Reads checkpoint `task_type` (`multi_label` vs `single_label`) so both existing single-label checkpoints and the new multi-label `distilbert-base-cased` bundle run seamlessly, attributing distinct multi-label predictions across extracted word-level LCS diff spans.
