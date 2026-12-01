#!/usr/bin/env python3
"""
prepare_a2_gec_corpus.py
------------------------
Builds a 1,050,000+ multi-error, multi-tense, multi-vocabulary Grammar Error
Correction (GEC) & Multi-Label Error Analysis corpus for Agent A2 by combining:
  1. Real-world ESL/EFL & broad-domain GEC corpora from HuggingFace Parquet repos:
       - liweili/c4_200m (refs/convert/parquet)
       - agentlans/grammar-correction
       - grammarly/coedit (GEC task)
       - juancavallotti/bea-19-fine-tune
       - Owishiboo/grammar-correction
       - jhu-clsp/jfleg (1,501 held-out human-reference benchmark rows)
     Each HF pair is automatically multi-label annotated via fast word-level
     linguistic diff analysis so Stage-2 learns across real-world vocabulary.
  2. Multi-Error Compositional Engine (~350,000+ stacked multi-error sentences):
       - Injects 1 to 4 independent compatible errors into single rich sentences
         spanning daily life, café/travel, STEM/school, work, and IELTS topics
         across mixed tenses, modals, clauses, articles, prepositions, spelling,
         pronoun cases, and Vietnamese-L1 calques.
  3. Single-error 56-label coverage from generate_a2_dataset_v2.py + clean
     natural_phrasing controls (~10%) to maximize precision & avoid over-editing.

Guarantees strict SHA-1 source deduplication and zero train/test/JFLEG overlap,
writing sharded JSONL files with multi-label targets into --out-dir.
"""

from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import os
import random
import re
from collections import Counter
from typing import Dict, List, Optional, Sequence, Set, Tuple

from generate_a2_dataset_v2 import GENERATORS, LABELS_56, _surface_variants

VALID_LABEL_SET = set(LABELS_56)


def norm_hash(text: str) -> str:
    norm = re.sub(r"\s+", " ", text.strip().lower())
    return hashlib.sha1(norm.encode("utf-8")).hexdigest()


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


# --------------------------------------------------------------------------- #
# Fast Linguistic Diff Multi-Label Tagger (for HF GEC pairs)
# --------------------------------------------------------------------------- #
ARTICLES = {"a", "an", "the"}
PREPOSITIONS = {
    "in", "on", "at", "to", "for", "from", "with", "of", "by", "about",
    "into", "onto", "during", "since", "until", "before", "after", "between",
}
AUXILIARIES = {
    "am", "is", "are", "was", "were", "be", "been", "being",
    "do", "does", "did", "have", "has", "had", "will", "would",
    "can", "could", "should", "may", "might", "must",
}
SUBJ_OBJ_PRONOUNS = {
    ("me", "i"), ("him", "he"), ("her", "she"), ("them", "they"), ("us", "we"),
    ("i", "me"), ("he", "him"), ("she", "her"), ("they", "them"), ("we", "us"),
}
PUNCT_TOKENS = {".", ",", "!", "?", ";", ":", "'", '"'}


def _levenshtein_le2(a: str, b: str) -> bool:
    if a == b:
        return False
    if abs(len(a) - len(b)) > 2:
        return False
    if len(a) < 3 or len(b) < 3:
        return False
    # Fast Levenshtein <= 2 check
    if len(a) > len(b):
        a, b = b, a
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        curr = [i]
        row_min = i
        for j, cb in enumerate(b, 1):
            cost = 0 if ca == cb else 1
            val = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
            curr.append(val)
            if val < row_min:
                row_min = val
        if row_min > 2:
            return False
        prev = curr
    return prev[-1] <= 2


def infer_multi_labels_from_pair(src: str, tgt: str) -> List[str]:
    """
    Heuristically assigns 1..N accurate LABELS_56 categories to real-world
    (source, target) GEC pairs via word-level diff analysis.
    """
    if src == tgt:
        return ["natural_phrasing"]

    s_toks = re.findall(r"[A-Za-z0-9'’]+|[.,!?;:]", src)
    t_toks = re.findall(r"[A-Za-z0-9'’]+|[.,!?;:]", tgt)
    if not s_toks or not t_toks:
        return ["ambiguous_or_garbled_syntax"]

    labels: Set[str] = set()
    sm = difflib.SequenceMatcher(None, s_toks, t_toks)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue
        s_seg = s_toks[i1:i2]
        t_seg = t_toks[j1:j2]
        s_low = [w.lower() for w in s_seg]
        t_low = [w.lower() for w in t_seg]

        # Punctuation / apostrophe only
        if all(w in PUNCT_TOKENS for w in s_seg + t_seg) or (
            len(s_seg) == 1 and len(t_seg) == 1 and s_low[0].replace("'", "") == t_low[0].replace("'", "") and s_low[0] != t_low[0]
        ):
            labels.add("punctuation_or_apostrophe_error")
            continue

        # Pure capitalization change
        if len(s_seg) == len(t_seg) and all(a == b and orig != corr for a, b, orig, corr in zip(s_low, t_low, s_seg, t_seg)):
            labels.add("capitalization_error")
            continue

        # Insertion
        if not s_low and t_low:
            if any(w in ARTICLES for w in t_low):
                labels.add("missing_article_a_an_the")
            elif any(w in AUXILIARIES for w in t_low):
                labels.add("missing_auxiliary_or_helping_verb")
            elif any(w in PREPOSITIONS for w in t_low):
                labels.add("missing_or_extra_preposition")
            else:
                labels.add("missing_key_content_word")
            continue

        # Deletion
        if s_low and not t_low:
            if any(w in ARTICLES for w in s_low):
                labels.add("superfluous_or_wrong_article")
            elif any(w in PREPOSITIONS for w in s_low):
                labels.add("missing_or_extra_preposition")
            else:
                labels.add("redundant_wording_or_pleonasm")
            continue

        # Single-word replacement checks
        if len(s_low) == 1 and len(t_low) == 1:
            sw, tw = s_low[0], t_low[0]
            if (sw, tw) in SUBJ_OBJ_PRONOUNS:
                labels.add("pronoun_case_or_form_error")
            elif sw in ARTICLES or tw in ARTICLES:
                labels.add("superfluous_or_wrong_article")
            elif sw in PREPOSITIONS and tw in PREPOSITIONS:
                labels.add("wrong_preposition_in_on_at_time_place" if sw in {"in", "on", "at"} or tw in {"in", "on", "at"} else "wrong_preposition_with_verb_adj_noun")
            elif sw + "s" == tw or sw + "es" == tw or (sw.endswith("y") and sw[:-1] + "ies" == tw):
                labels.add("plural_s_omission_on_countable_noun")
            elif tw + "s" == sw or tw + "es" == sw:
                labels.add("subject_verb_agreement_error")
            elif sw in AUXILIARIES and tw in AUXILIARIES:
                if {sw, tw} <= {"is", "are", "was", "were", "am", "has", "have", "do", "does"}:
                    labels.add("subject_verb_agreement_error")
                else:
                    labels.add("wrong_tense_past_vs_present")
            elif (tw.endswith("ed") and sw == tw[:-2]) or (tw.endswith("d") and sw == tw[:-1]):
                labels.add("missing_past_tense_marker")
            elif sw.endswith("ing") and not tw.endswith("ing"):
                labels.add("wrong_continuous_vs_simple_aspect")
            elif tw.endswith("ing") and not sw.endswith("ing"):
                labels.add("gerund_vs_infinitive_error")
            elif _levenshtein_le2(sw, tw) and sw.isalpha() and tw.isalpha():
                if len(sw) == len(tw) and sorted(sw) == sorted(tw):
                    labels.add("spelling_typo_transposition")
                else:
                    labels.add("spelling_typo_single_char")
            else:
                labels.add("wrong_word_choice_semantic")
            continue

        # Multi-word replacements
        s_join = " ".join(s_low)
        t_join = " ".join(t_low)
        if re.search(r"\bthere\s+(have|has)\b", s_join) and re.search(r"\bthere\s+(is|are)\b", t_join):
            labels.add("subject_verb_agreement_error")
        elif sorted(s_low) == sorted(t_low):
            labels.add("word_order_adverb_or_modifier_placement")
        elif any(w in {"no", "not", "don't", "doesn't", "didn't"} for w in s_low + t_low):
            labels.add("negation_error_double_or_wrong_do")
        elif any(w in AUXILIARIES for w in t_low) and not any(w in AUXILIARIES for w in s_low):
            labels.add("missing_auxiliary_or_helping_verb")
        elif any(w in PREPOSITIONS for w in s_low + t_low):
            labels.add("missing_or_extra_preposition")
        else:
            labels.add("ambiguous_or_garbled_syntax")

    if not labels:
        labels.add("wrong_word_choice_semantic")
    return sorted(l for l in labels if l in VALID_LABEL_SET) or ["ambiguous_or_garbled_syntax"]


# --------------------------------------------------------------------------- #
# Compositional Multi-Error & Multi-Tense Sentence Synthesizer (1..4 errors)
# --------------------------------------------------------------------------- #
def _corrupt_word_typo(rng: random.Random, word: str) -> Optional[Tuple[str, str]]:
    if len(word) < 4 or not word.isalpha():
        return None
    mode = rng.randint(0, 2)
    idx = rng.randint(1, len(word) - 2)
    if mode == 0:
        # Delete 1 char
        return word[:idx] + word[idx + 1 :], "spelling_typo_single_char"
    elif mode == 1 and idx + 1 < len(word) and word[idx] != word[idx + 1]:
        # Transpose adjacent chars
        return word[:idx] + word[idx + 1] + word[idx] + word[idx + 2 :], "spelling_typo_transposition"
    else:
        # Double or vowel swap
        return word[:idx] + word[idx] + word[idx:], "spelling_vowel_or_double_letter"


def build_multi_error_compositional_pairs(rng: random.Random, count: int) -> List[Dict[str, object]]:
    """
    Synthesizes diverse multi-clause, multi-tense, broad-vocabulary sentences
    where each erroneous sentence stacks 1 to 4 simultaneous independent errors
    across grammar, tense, vocabulary, pronouns, articles, prepositions, and typos.
    Also mixes ~8% clean natural_phrasing controls.
    """
    cafe_items = [
        ("a", "hot coffee", "coffees"), ("an", "iced latte", "lattes"),
        ("a", "matcha latte", "lattes"), ("a", "hot espresso", "espressos"),
        ("a", "warm croissant", "croissants"), ("a", "chicken sandwich", "sandwiches"),
        ("a", "blueberry muffin", "muffins"), ("an", "iced americano", "americanos"),
        ("a", "bottle of water", "bottles"), ("a", "slice of cake", "slices"),
        ("a", "cup of green tea", "cups"), ("a", "medium cappuccino", "cappuccinos"),
    ]
    study_items = [
        ("a", "science project", "projects"), ("an", "English essay", "essays"),
        ("a", "water filter", "filters"), ("a", "new laptop", "laptops"),
        ("an", "online course", "courses"), ("a", "group presentation", "presentations"),
        ("a", "library book", "books"), ("a", "practice test", "tests"),
        ("a", "career workshop", "workshops"), ("a", "coding assignment", "assignments"),
    ]
    places = [
        "coffee shop", "city library", "subway station", "science museum",
        "university campus", "community center", "train station", "local bookstore",
        "research lab", "downtown office", "airport terminal", "public park",
    ]
    adjs = [
        "tired", "busy", "happy", "hungry", "thirsty", "excited", "nervous",
        "confused", "worried", "ready", "sleepy", "relaxed", "proud", "surprised",
    ]
    past_verbs = [
        ("went", "go"), ("visited", "visit"), ("studied", "study"),
        ("worked", "work"), ("ordered", "order"), ("finished", "finish"),
        ("checked", "check"), ("discussed", "discuss"), ("prepared", "prepare"),
        ("attended", "attend"), ("brought", "bring"), ("watched", "watch"),
    ]
    present_verbs = [
        ("want", "wants", "want"), ("need", "needs", "need"),
        ("prefer", "prefers", "prefer"), ("like", "likes", "like"),
        ("enjoy", "enjoys", "enjoy"), ("expect", "expects", "expect"),
    ]
    future_clauses = [
        ("and I will meet my friend later.", "and me will meet my friend later.", "pronoun_case_or_form_error"),
        ("so we will practice English tonight.", "so we will practicing English tonight.", "wrong_verb_form_after_auxiliary_or_modal"),
        ("because we have a meeting on Monday.", "because we have a meeting in Monday.", "wrong_preposition_in_on_at_time_place"),
        ("and I will explain it to you soon.", "and I will explain you it soon.", "missing_or_extra_preposition"),
        ("so we can arrive home before dark.", "so we can arrive to home before dark.", "missing_or_extra_preposition"),
        ("even though the weather is quite cold.", "although the weather is quite cold, but it is fine.", "conjunction_or_connector_error"),
        ("because it is much better than yesterday.", "because it is more better than yesterday.", "comparative_or_superlative_error"),
        ("and I hope to finish it on time.", "and I hope finish it on time.", "gerund_vs_infinitive_error"),
    ]
    past_reasons = [
        ("because there were many people waiting there.", "because there have many people wait there.", ["subject_verb_agreement_error", "missing_or_extra_preposition"]),
        ("while I was listening to music on the bus.", "while I was listen music on the bus.", ["missing_or_extra_preposition", "wrong_verb_form_after_auxiliary_or_modal"]),
        ("and my friend gave me some helpful advice.", "and friend of me gave me an advice.", ["possessive_structure_error", "uncountable_noun_pluralized_or_counted"]),
        ("so we decided to stay at the library.", "so we decided stay in library.", ["gerund_vs_infinitive_error", "missing_article_a_an_the"]),
        ("because I did not have any cash with me.", "because I no had no cash with me.", ["negation_error_double_or_wrong_do"]),
        ("and the barista was very friendly today.", "and the barista very friendly today.", ["missing_auxiliary_or_helping_verb"]),
    ]
    vocab_colloc_swaps = [
        ("do my homework", "make my homework", "unnatural_collocation"),
        ("make a mistake", "do a mistake", "unnatural_collocation"),
        ("take a photo", "make a photo", "unnatural_collocation"),
        ("pay attention", "give attention", "unnatural_collocation"),
        ("good at English", "good in English", "wrong_preposition_with_verb_adj_noun"),
        ("interested in science", "interested on science", "wrong_preposition_with_verb_adj_noun"),
        ("different from mine", "different with mine", "wrong_preposition_with_verb_adj_noun"),
        ("waiting for the bus", "waiting the bus", "missing_or_extra_preposition"),
    ]

    rows: List[Dict[str, object]] = []
    seen_local: Set[str] = set()
    attempts = 0
    max_attempts = max(count * 10, 5000)

    while len(rows) < count and attempts < max_attempts:
        attempts += 1
        template_id = rng.randint(0, 6)
        labels: Set[str] = set()

        # ~8% clean controls
        is_clean = rng.random() < 0.08

        if template_id == 0:
            # Cafe / Service ordering + secondary clause (multi-error friendly)
            art, item, _ = rng.choice(cafe_items)
            tail_clean, tail_err, tail_cat = rng.choice(future_clauses)
            tgt = f"I would like {art} {item}, please, {tail_clean}"
            if is_clean:
                src = tgt
            else:
                subj_choice = rng.choice([("I", None), ("me", "pronoun_case_or_form_error"), ("Me", "pronoun_case_or_form_error"), ("i", "capitalization_error")])
                subj = subj_choice[0]
                if subj_choice[1]:
                    labels.add(subj_choice[1])
                if rng.random() < 0.65:
                    verb = rng.choice(["want", "want to buy", "want order", "wanna get"])
                    labels.add("awkward_request_or_ordering_phrasing")
                else:
                    verb = "would like"
                art_use = "" if rng.random() < 0.45 else f"{art} "
                if art_use == "":
                    labels.add("missing_article_a_an_the")
                item_tok = item
                if rng.random() < 0.3:
                    parts = item.split()
                    typo = _corrupt_word_typo(rng, parts[-1])
                    if typo:
                        parts[-1] = typo[0]
                        item_tok = " ".join(parts)
                        labels.add(typo[1])
                if rng.random() < 0.6 or not labels:
                    tail_use = tail_err
                    labels.add(tail_cat)
                else:
                    tail_use = tail_clean
                src = clean_text(f"{subj} {verb} {art_use}{item_tok} {tail_use}")

        elif template_id == 1:
            # Past narrative + reason/background clause (multi-tense)
            pm = rng.choice(["Yesterday", "Last weekend", "Last night", "Two days ago"])
            v_past, v_base = rng.choice(past_verbs)
            art, obj, _ = rng.choice(study_items)
            pl = rng.choice(places)
            r_clean, r_err, r_cats = rng.choice(past_reasons)
            tgt = f"{pm}, I {v_past} {art} {obj} at the {pl} {r_clean}"
            if is_clean:
                src = tgt
            else:
                subj = rng.choice(["me", "I"])
                if subj == "me":
                    labels.add("pronoun_case_or_form_error")
                if rng.random() < 0.65:
                    v_use = v_base
                    labels.add("missing_past_tense_marker")
                else:
                    v_use = v_past
                art_use = "" if rng.random() < 0.4 else f"{art} "
                if art_use == "":
                    labels.add("missing_article_a_an_the")
                prep = rng.choice(["in", "at"])
                if prep == "in" and rng.random() < 0.35:
                    labels.add("wrong_preposition_in_on_at_time_place")
                else:
                    prep = "at"
                if rng.random() < 0.7 or not labels:
                    r_use = r_err
                    labels.update(r_cats)
                else:
                    r_use = r_clean
                src = clean_text(f"{pm} {subj} {v_use} {art_use}{obj} {prep} the {pl} {r_use}")

        elif template_id == 2:
            # State/adjective + missing copula + quantifier/plural + second clause
            subj_pair = rng.choice([
                ("I", "am", "me"), ("She", "is", "her"), ("He", "is", "him"),
                ("They", "are", "them"), ("We", "are", "we"),
            ])
            adv = rng.choice(["very", "really", "so", "too"])
            adj = rng.choice(adjs)
            quant = rng.choice(["many", "several", "three", "a lot of"])
            _, _, noun_pl = rng.choice(study_items + cafe_items)
            noun_sg = noun_pl[:-1] if noun_pl.endswith("s") and not noun_pl.endswith("ss") else noun_pl
            pl = rng.choice(places)
            tgt = f"{subj_pair[0]} {subj_pair[1]} {adv} {adj} because there are {quant} {noun_pl} at the {pl}."
            if is_clean:
                src = tgt
            else:
                use_bad_subj = rng.random() < 0.35 and subj_pair[2] != subj_pair[0].lower()
                s_word = subj_pair[2] if use_bad_subj else subj_pair[0]
                if use_bad_subj:
                    labels.add("pronoun_case_or_form_error")
                drop_be = rng.random() < 0.7
                be_word = "" if drop_be else f" {subj_pair[1]}"
                if drop_be:
                    labels.add("missing_auxiliary_or_helping_verb")
                bad_there = rng.random() < 0.6
                there_phrase = "there have" if bad_there else "there are"
                if bad_there:
                    labels.add("subject_verb_agreement_error")
                drop_pl = rng.random() < 0.55 and noun_sg != noun_pl
                noun_use = noun_sg if drop_pl else noun_pl
                if drop_pl:
                    labels.add("plural_s_omission_on_countable_noun")
                if not labels:
                    labels.add("missing_auxiliary_or_helping_verb")
                    be_word = ""
                src = clean_text(f"{s_word}{be_word} {adv} {adj} because {there_phrase} {quant} {noun_use} at the {pl}.")

        elif template_id == 3:
            # Question structures (how to, wh + no/not, missing aux, embedded indirect)
            pl = rng.choice(places)
            q_kind = rng.randint(0, 3)
            if q_kind == 0:
                tgt = f"Could you tell me how I can get to the {pl} from here?"
                src = tgt if is_clean else f"How to go to {pl} from here?"
                if not is_clean:
                    labels.update(["word_order_question_inversion_error", "missing_article_a_an_the"])
            elif q_kind == 1:
                subj = rng.choice(["you", "she", "he", "they"])
                aux = "doesn't" if subj in ("she", "he") else "don't"
                v_clean, v_typo = rng.choice([("come", "cmome"), ("finish", "finsh"), ("answer", "anser"), ("study", "studdy")])
                tgt = f"Why {aux} {subj} {v_clean} to the {pl} with us today?"
                if is_clean:
                    src = tgt
                else:
                    neg = rng.choice(["no", "not"])
                    labels.add("negation_error_double_or_wrong_do")
                    labels.add("word_order_question_inversion_error")
                    if rng.random() < 0.4:
                        v_use = v_typo
                        labels.add("spelling_typo_single_char")
                    else:
                        v_use = v_clean
                    src = f"Why {subj} {neg} {v_use} to the {pl} with us today?"
            elif q_kind == 2:
                tgt = f"Do you know where the {pl} is?"
                src = tgt if is_clean else f"Do you know where is {pl}?"
                if not is_clean:
                    labels.update(["word_order_question_inversion_error", "missing_article_a_an_the"])
            else:
                subj = rng.choice(["she", "he"])
                v_clean = rng.choice(["live", "work", "study", "practice"])
                tgt = f"Where does {subj} {v_clean} every afternoon?"
                if is_clean:
                    src = tgt
                else:
                    if rng.random() < 0.5:
                        src = f"Where {subj} {v_clean} every afternoon?"
                        labels.add("missing_auxiliary_or_helping_verb")
                    else:
                        src = f"Where does {subj} {v_clean}s every afternoon?"
                        labels.add("wrong_verb_form_after_auxiliary_or_modal")

        elif template_id == 4:
            # Vocabulary / collocation + tense + third-person / stative error
            colloc_clean, colloc_err, colloc_cat = rng.choice(vocab_colloc_swaps)
            subj = rng.choice(["He", "She", "My teammate", "Our classmate"])
            v_pl, v_3sg, _ = rng.choice(present_verbs)
            adv_freq = rng.choice(["usually", "always", "often", "every week"])
            tgt = f"{subj} {v_3sg} to {colloc_clean} at the {rng.choice(places)} {adv_freq}."
            pl = rng.choice(places)
            tgt = f"{subj} {v_3sg} to {colloc_clean} at the {pl} {adv_freq}."
            if is_clean:
                src = tgt
            else:
                bad_sva = rng.random() < 0.65
                v_use = v_pl if bad_sva else v_3sg
                if bad_sva:
                    labels.add("subject_verb_agreement_error")
                prep_to = "" if rng.random() < 0.4 else "to "
                if prep_to == "":
                    labels.add("gerund_vs_infinitive_error")
                src = clean_text(f"{subj} {v_use} {prep_to}{colloc_err} at {pl} {adv_freq}.")
                labels.add(colloc_cat)
                labels.add("missing_article_a_an_the")

        elif template_id == 5:
            # IELTS / Academic / Conditional + dummy subject + relative/passive
            cond_topic = rng.choice([
                ("students practice speaking daily", "student practice speak daily", ["plural_s_omission_on_countable_noun", "gerund_vs_infinitive_error"]),
                ("schools use modern technology", "school using modern technology", ["missing_auxiliary_or_helping_verb", "plural_s_omission_on_countable_noun"]),
                ("people recycle plastic bottles", "people recycles plastic bottle", ["subject_verb_agreement_error", "plural_s_omission_on_countable_noun"]),
                ("young learners read books", "young learner read book", ["plural_s_omission_on_countable_noun"]),
            ])
            outcome = rng.choice([
                ("it is very helpful for their future.", "is very helpful for their future.", ["missing_key_content_word"]),
                ("they will improve much faster.", "they will more faster improve.", ["comparative_or_superlative_error", "word_order_adverb_or_modifier_placement"]),
                ("their communication skills become stronger.", "their communication skill become more stronger.", ["comparative_or_superlative_error", "plural_s_omission_on_countable_noun"]),
            ])
            tgt = f"If {cond_topic[0]}, {outcome[0]}"
            if is_clean:
                src = tgt
            else:
                if_clause = cond_topic[1] if rng.random() < 0.7 else cond_topic[0]
                if if_clause != cond_topic[0]:
                    labels.update(cond_topic[2])
                will_err = rng.random() < 0.35
                if will_err and "will" not in if_clause:
                    if_clause = re.sub(r"^([A-Za-z]+\s+[A-Za-z]+)\s+", r"\1 will ", if_clause, count=1)
                    labels.add("conditional_or_hypothetical_error")
                out_clause = outcome[1] if (rng.random() < 0.7 or not labels) else outcome[0]
                if out_clause != outcome[0]:
                    labels.update(outcome[2])
                src = f"If {if_clause}, {out_clause}"

        else:
            # Multi-error Vietnamese L1 origin + capitalization + homophone/spelling
            city = rng.choice(["Vietnam", "Hanoi", "Ho Chi Minh City", "Da Nang", "Hue"])
            lang = rng.choice(["English", "Vietnamese"])
            tgt = f"I am from {city}, and I speak {lang} at home, though I still make mistakes when I write fast."
            if is_clean:
                src = tgt
            else:
                p_from = "I from" if rng.random() < 0.7 else "I am from"
                if p_from == "I from":
                    labels.add("missing_auxiliary_or_helping_verb")
                lang_use = lang.lower() if rng.random() < 0.65 else lang
                if lang_use != lang:
                    labels.add("capitalization_error")
                make_verb = "do" if rng.random() < 0.55 else "make"
                if make_verb == "do":
                    labels.add("unnatural_collocation")
                fast_err = rng.choice(["fastly", "quick"]) if rng.random() < 0.5 else "fast"
                if fast_err != "fast":
                    labels.add("wrong_word_choice_semantic")
                if not labels:
                    labels.add("missing_auxiliary_or_helping_verb")
                    p_from = "I from"
                src = f"{p_from} {city}, and I speak {lang_use} at home, though I still {make_verb} mistakes when I write {fast_err}."

        if is_clean:
            labels = {"natural_phrasing"}
        else:
            labels.discard("natural_phrasing")
            if not labels:
                continue

        key = norm_hash(src)
        if key in seen_local:
            continue
        seen_local.add(key)

        sorted_labels = sorted(l for l in labels if l in VALID_LABEL_SET)
        if not sorted_labels:
            continue

        rows.append({
            "source": src,
            "target": tgt,
            "error_category": sorted_labels[0],
            "labels": sorted_labels,
            "num_errors": 0 if sorted_labels == ["natural_phrasing"] else len(sorted_labels),
            "dataset_source": "vn_multi_error",
        })

    return rows


# --------------------------------------------------------------------------- #
# HuggingFace Real-World GEC Loader (700k+ Parquet-compatible corpora)
# --------------------------------------------------------------------------- #
def _extract_pair_fields(row: Dict[str, object], col_src: str, col_tgt: str) -> Tuple[str, str]:
    src = clean_text(str(row.get(col_src) or row.get("src") or row.get("source") or row.get("input") or row.get("incorrect") or row.get("sentence") or ""))
    tgt = clean_text(str(row.get(col_tgt) or row.get("tgt") or row.get("target") or row.get("output") or row.get("correct") or row.get("correction") or ""))
    return src, tgt


def load_hf_gec_pairs(
    max_c4: int,
    max_agentlans: int,
    max_coedit: int,
    max_bea: int,
    max_owishiboo: int,
) -> Tuple[List[Dict[str, object]], List[Dict[str, object]]]:
    try:
        from datasets import load_dataset
    except ImportError as exc:
        raise RuntimeError("Install `datasets` first: pip install datasets") from exc

    train_pairs: List[Dict[str, object]] = []
    jfleg_eval: List[Dict[str, object]] = []

    # 1. Held-out JFLEG Benchmark (jhu-clsp/jfleg)
    for revision in ("refs/convert/parquet", None):
        if jfleg_eval:
            break
        try:
            kwargs = {"revision": revision} if revision else {}
            jfleg_val = load_dataset("jhu-clsp/jfleg", split="validation", **kwargs)
            jfleg_test = load_dataset("jhu-clsp/jfleg", split="test", **kwargs)
            for split_label, ds in (("jfleg_val", jfleg_val), ("jfleg_test", jfleg_test)):
                for row in ds:
                    src = clean_text(row.get("sentence", ""))
                    refs = [clean_text(c) for c in (row.get("corrections") or []) if clean_text(c)]
                    if src and refs:
                        jfleg_eval.append({"source": src, "references": refs, "dataset_source": split_label})
            if jfleg_eval:
                print(f"[HF] Loaded jhu-clsp/jfleg benchmark: {len(jfleg_eval):,} rows (rev={revision or 'main'})")
        except Exception as e:
            print(f"[WARN] Could not load jhu-clsp/jfleg (rev={revision or 'main'}): {e}")

    # 2. Grammarly CoEdit (GEC subset)
    if max_coedit > 0:
        try:
            coedit = load_dataset("grammarly/coedit", split="train")
            added = 0
            for row in coedit:
                task = (row.get("task") or "").lower()
                src_raw = clean_text(row.get("src", ""))
                tgt = clean_text(row.get("tgt", ""))
                if not src_raw or not tgt:
                    continue
                if task == "gec" or src_raw.lower().startswith(("fix grammar", "correct grammar", "fix grammatical")):
                    src = re.sub(
                        r"^(?:fix\s+grammar(?:ical)?(?:\s+errors)?(?:\s+in\s+this\s+sentence)?|correct\s+grammar)\s*:\s*",
                        "",
                        src_raw,
                        flags=re.IGNORECASE,
                    ).strip()
                    if 2 <= len(src.split()) <= 64 and src != tgt:
                        lbls = infer_multi_labels_from_pair(src, tgt)
                        train_pairs.append({
                            "source": src,
                            "target": tgt,
                            "error_category": lbls[0],
                            "labels": lbls,
                            "num_errors": len(lbls),
                            "dataset_source": "coedit",
                        })
                        added += 1
                        if added >= max_coedit:
                            break
            print(f"[HF] Loaded CoEdit GEC pairs: {added:,}")
        except Exception as e:
            print(f"[WARN] Could not load grammarly/coedit: {e}")

    # 3. Large Real-World Parquet GEC Corpora
    stream_specs = [
        ("liweili/c4_200m", "train", "input", "output", "refs/convert/parquet", max_c4),
        ("agentlans/grammar-correction", "train", "input", "output", None, max_agentlans),
        ("juancavallotti/bea-19-fine-tune", "train", "source", "target", None, max_bea),
        ("Owishiboo/grammar-correction", "train", "input", "target", None, max_owishiboo),
    ]
    for ds_name, split_name, col_src, col_tgt, rev, limit in stream_specs:
        if limit <= 0:
            continue
        added_here = 0
        try:
            kwargs: Dict[str, object] = {"split": split_name, "streaming": True}
            if rev:
                kwargs["revision"] = rev
            ds = load_dataset(ds_name, **kwargs)
            for row in ds:
                src, tgt = _extract_pair_fields(row, col_src, col_tgt)
                src = re.sub(r"^(?:grammar|gec|fix\s+grammar)\s*:\s*", "", src, flags=re.IGNORECASE).strip()
                wc_src = len(src.split())
                wc_tgt = len(tgt.split())
                if 3 <= wc_src <= 64 and 3 <= wc_tgt <= 72 and src != tgt:
                    # Skip noisy web artifacts with extreme length distortion
                    if abs(wc_src - wc_tgt) > max(10, int(0.65 * wc_tgt)):
                        continue
                    lbls = infer_multi_labels_from_pair(src, tgt)
                    train_pairs.append({
                        "source": src,
                        "target": tgt,
                        "error_category": lbls[0],
                        "labels": lbls,
                        "num_errors": len(lbls),
                        "dataset_source": ds_name.split("/")[-1],
                    })
                    added_here += 1
                    if added_here >= limit:
                        break
            print(f"[HF] Loaded {added_here:,} pairs from {ds_name}")
        except Exception as e:
            print(f"[WARN] Could not stream {ds_name}: {e}")

    return train_pairs, jfleg_eval


def sample_vn_synthetic_pairs(rng: random.Random, per_label: int) -> List[Dict[str, object]]:
    rows: List[Dict[str, object]] = []
    for label in LABELS_56:
        if label in ("non_word_or_gibberish", "code_switching_or_untranslated_l1", "pragmatic_mismatch_off_topic_or_non_sequitur"):
            continue
        gen = GENERATORS[label]
        for _ in range(per_label):
            wrong, corrected, _lemma, _ctx = gen(rng, "train")
            wrong, corrected = _surface_variants(rng, "train", label, wrong, corrected)
            src = clean_text(wrong)
            tgt = clean_text(corrected if label != "natural_phrasing" else wrong)
            if src and tgt and not tgt.startswith("["):
                rows.append({
                    "source": src,
                    "target": tgt,
                    "error_category": label,
                    "labels": [label],
                    "num_errors": 0 if label == "natural_phrasing" else 1,
                    "dataset_source": "vn_synthetic_v2",
                })
    return rows


def write_sharded(rows: List[Dict[str, object]], out_dir: str, split_name: str, shard_size: int) -> List[str]:
    split_dir = os.path.join(out_dir, f"{split_name}_shards")
    os.makedirs(split_dir, exist_ok=True)
    shards: List[str] = []
    for idx in range(0, len(rows), shard_size):
        shard_file = f"{split_name}_{idx // shard_size:03d}.jsonl"
        shard_path = os.path.join(split_dir, shard_file)
        with open(shard_path, "w", encoding="utf-8") as fh:
            for r in rows[idx : idx + shard_size]:
                fh.write(json.dumps(r, ensure_ascii=False) + "\n")
        shards.append(shard_file)
    return shards


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare 1M+ multi-error GEC + multi-label corpus.")
    parser.add_argument("--out-dir", default="/content/a2_mega_data")
    parser.add_argument("--max-c4", type=int, default=520_000)
    parser.add_argument("--max-agentlans", type=int, default=150_000)
    parser.add_argument("--max-coedit", type=int, default=50_000)
    parser.add_argument("--max-bea", type=int, default=100_000)
    parser.add_argument("--max-owishiboo", type=int, default=50_000)
    parser.add_argument("--vn-per-label", type=int, default=2_200)
    parser.add_argument("--broken-syntax-count", "--multi-error-count", dest="multi_error_count", type=int, default=320_000)
    parser.add_argument("--test-size", type=int, default=25_000)
    parser.add_argument("--shard-size", type=int, default=50_000)
    parser.add_argument("--skip-hf", action="store_true", help="Skip HuggingFace download (local smoke test only)")
    parser.add_argument("--seed", type=int, default=20261201)
    args = parser.parse_args()

    rng = random.Random(args.seed)
    os.makedirs(args.out_dir, exist_ok=True)

    hf_train: List[Dict[str, object]] = []
    jfleg_eval: List[Dict[str, object]] = []
    if not args.skip_hf:
        hf_train, jfleg_eval = load_hf_gec_pairs(
            args.max_c4,
            args.max_agentlans,
            args.max_coedit,
            args.max_bea,
            args.max_owishiboo,
        )

    vn_synth = sample_vn_synthetic_pairs(rng, args.vn_per_label)
    multi_err = build_multi_error_compositional_pairs(rng, args.multi_error_count)

    combined = hf_train + vn_synth + multi_err
    rng.shuffle(combined)

    # Deduplicate by normalized source hash and ensure zero overlap with JFLEG eval
    blocked_hashes = {norm_hash(str(r["source"])) for r in jfleg_eval}
    seen_hashes: Set[str] = set()
    unique_rows: List[Dict[str, object]] = []
    for row in combined:
        h = norm_hash(str(row["source"]))
        if h in blocked_hashes or h in seen_hashes:
            continue
        seen_hashes.add(h)
        unique_rows.append(row)

    # Stratified-ish held-out split balancing clean (0), single-error (1), and multi-error (2+)
    test_size = min(args.test_size, max(100, len(unique_rows) // 10))
    bucket_0 = [r for r in unique_rows if int(r.get("num_errors", 1)) == 0]
    bucket_1 = [r for r in unique_rows if int(r.get("num_errors", 1)) == 1]
    bucket_m = [r for r in unique_rows if int(r.get("num_errors", 1)) >= 2]

    t_0 = min(len(bucket_0), max(10, int(test_size * 0.12)))
    t_m = min(len(bucket_m), max(10, int(test_size * 0.44)))
    t_1 = min(len(bucket_1), max(0, test_size - t_0 - t_m))

    test_rows = bucket_0[:t_0] + bucket_1[:t_1] + bucket_m[:t_m]
    train_rows = bucket_0[t_0:] + bucket_1[t_1:] + bucket_m[t_m:]
    rng.shuffle(test_rows)
    rng.shuffle(train_rows)

    train_shards = write_sharded(train_rows, args.out_dir, "train", args.shard_size)
    test_shards = write_sharded(test_rows, args.out_dir, "test", args.shard_size)

    jfleg_path = os.path.join(args.out_dir, "jfleg_eval.jsonl")
    with open(jfleg_path, "w", encoding="utf-8") as fh:
        for r in jfleg_eval:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")

    source_counts = Counter(str(r["dataset_source"]) for r in train_rows)
    err_count_dist = Counter(str(min(4, int(r.get("num_errors", 1)))) for r in train_rows)
    manifest = {
        "train_size": len(train_rows),
        "test_size": len(test_rows),
        "jfleg_eval_size": len(jfleg_eval),
        "num_labels": len(LABELS_56),
        "labels": LABELS_56,
        "train_shards": train_shards,
        "test_shards": test_shards,
        "train_source_counts": dict(source_counts),
        "train_error_multiplicity": dict(sorted(err_count_dist.items())),
        "zero_train_test_overlap_verified": True,
    }
    with open(os.path.join(args.out_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)

    print("Mega GEC corpus ready:", json.dumps({k: v for k, v in manifest.items() if k != "labels"}, indent=2))


if __name__ == "__main__":
    main()
