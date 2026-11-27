# CradLearn — Architecture & Engineering Contract

> **Single Source of Truth**: All UI, curriculum data, and agent orchestration changes MUST conform to the rules in this document. Any deviation requires updating `ARCHITECTURE.md` first.

---

## 1. UI Layout (Desktop 16:9)

The primary desktop workspace uses a fixed 3-column grid (`32% / 40% / 28%`) with a shared bottom control bar spanning the Middle and Right columns (`68%`).

```text
+-----------------------+------------------------------+--------------------+
|                       |                              |                    |
|     Left Column       |        Middle Column         |    Right Column    |
|        (32%)          |            (40%)             |       (28%)        |
|                       |                              |                    |
|  3D Character Stage   |  Unified Voice + Text Stream |   Agent A3 Tutor   |
|  + Dynamic 3D Env     |  (User + A1 Bubbles)         |  - Deep Explain    |
|  (Scenario-Mapped)    |  └─ Inline A2 Error Tags     |  - Error Patterns  |
|                       |     & Corrected Sentence     |  - Pause / Resume  |
|                       +------------------------------+--------------------+
|                       | Bottom Bar (68% = Middle + Right):                |
|                       | [Text Input] [Mic Push-to-Talk] [Speed/Voice]     |
+-----------------------+---------------------------------------------------+
```

### Column & Region Rules

| Region | Width | Responsibilities |
| :--- | :--- | :--- |
| **Left Column** | `32%` | Renders the **3D Western-style stylized character** and **dynamic 3D background/environment** mapped to the active scenario's `modelConfig` and `backgroundConfig`. |
| **Middle Column** | `40%` | **Unified voice + text chat stream**. Directly beneath each user message bubble, render **compact inline error tags** and **corrected sentences** produced by Agent A2. |
| **Right Column** | `28%` | **Tutor panel for Agent A3**: deep grammar/usage explanation, recurring error pattern suggestions, and **Pause / Resume** controls. |
| **Bottom Bar** | `68%` (Middle + Right) | **Unified text input**, **microphone push-to-talk button**, and **examiner speed/voice toggle**. |

---

## 2. Contextual Curriculum Structure

### Directory Layout

All lesson scenarios live under `/src/data/curriculum/`, organized by numbered category folders containing JSON lesson files:

```text
src/data/curriculum/
├── 01_school_life/
│   └── <lesson>.json
├── 02_ielts_speaking/
│   └── <lesson>.json
└── 03_daily_situations/
    └── <lesson>.json
```

### Required Scenario JSON Schema

Every scenario JSON file **must** bind the following top-level fields:

| Field | Type | Description |
| :--- | :--- | :--- |
| `scenarioId` | `string` | Unique scenario identifier (e.g., `"school_life_01"`). |
| `folder` | `string` | Parent category folder name (e.g., `"01_school_life"`). |
| `title` | `string` | Human-readable lesson title. |
| `level` | `string` | Proficiency level (e.g., `"A2"`, `"B1"`, `"IELTS 6.5"`). |
| `a1SystemContext` | `string` | System prompt/persona instructions passed to Agent A1. |
| `modelConfig` | `object` | 3D character model path and animation state map. |
| `backgroundConfig` | `object` | 3D skybox, environment, and lighting preset. |

#### Reference Example

```json
{
  "scenarioId": "school_life_01",
  "folder": "01_school_life",
  "title": "First Day at Campus",
  "level": "B1",
  "a1SystemContext": "You are an encouraging university advisor...",
  "modelConfig": {
    "modelPath": "/models/characters/advisor_western.glb",
    "animations": {
      "idle": "Idle_Breathing",
      "listening": "Head_Nod",
      "speaking": "Talk_Expressive",
      "paused": "Wait_Attentive"
    }
  },
  "backgroundConfig": {
    "skybox": "campus_morning",
    "environment": "university_quad",
    "lightingPreset": "warm_daylight"
  }
}
```

---

## 3. Multi-Agent State Machine

### States & Transitions

```text
IDLE
  └─(user submits voice/text)──▶ A2_ANALYZING
                                    │
          ┌─(should_pause === false)┴─(should_pause === true)─┐
          ▼                                                   ▼
     A1_SPEAKING                                         PAUSED_BY_A3
          │                                                   │
          │                                                   ▼
          │                                             A3_EXPLAINING
          │                                                   │
          │                                            (user clicks Resume)
          │                                                   ▼
          │                                               RESUMING
          │                                                   │
          └───────────────────────┬───────────────────────────┘
                                  ▼
                                IDLE
```

*Manual override*: From `IDLE` (or after `A1_SPEAKING`), if the user clicks **"Explain Error"** on an A2 tag, transition into `PAUSED_BY_A3` -> `A3_EXPLAINING` -> `RESUMING` -> `IDLE`.

### Agent Responsibilities & API Boundaries

| Agent | Role | Execution / API Binding | Trigger & Constraints |
| :--- | :--- | :--- | :--- |
| **A1** (Conversational Examiner) | Drives live roleplay dialogue and 3D character speaking state using `a1SystemContext`. | **`API_1`** (Conversation only) | Runs when `should_pause === false` (or after `RESUMING` returns flow to conversation). |
| **A2** (Inline Error Analyzer) | Detects Vietnamese-learner L1 interference errors, emits compact inline error tags + corrected sentence. | **Custom trained / rule-enhanced Vietnamese-learner error analyzer** | **No external LLM quota.** Runs synchronously/locally on every user turn in `A2_ANALYZING` and outputs `should_pause`. |
| **A3** (Deep Tutor) | Provides deep explanations, error pattern suggestions, and Pause/Resume tutoring flow. | **`API_2`** | Triggered **ONLY** when `should_pause === true` or when the user explicitly clicks **"Explain Error"**. |
