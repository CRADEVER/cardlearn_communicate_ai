#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_a2_dataset_v2.py — Scaled 56-Label Compositional Dataset Generator for Agent A2
=========================================================================================
Produces:
  * 1,000,000 training examples (sharded JSONL files by default for Colab memory safety)
  *    50,000 test examples (disjoint pools + zero train/test sentence overlap)
  *        56 fine-grained error / status labels

Default output structure (under --out-dir, default ./a2_data):
  manifest.json
  train_shards/train_000.jsonl ... train_019.jsonl   (50,000 rows per shard)
  test_shards/test_000.jsonl                         (50,000 rows)

Optional CSV/Parquet export is supported via CLI flags (--format jsonl|csv).

Usage:
  python generate_a2_dataset_v2.py
  python generate_a2_dataset_v2.py --out-dir /content/a2_data --train-size 1000000 --test-size 50000
  python generate_a2_dataset_v2.py --train-size 5600 --test-size 1120 --out-dir /tmp/a2_smoke
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import random
import re
import time
from collections import Counter
from typing import Callable, Dict, List, Optional, Sequence, Set, Tuple

# --------------------------------------------------------------------------- #
# Configuration & 56-Label Taxonomy
# --------------------------------------------------------------------------- #
SEED = 20261129
DEFAULT_TRAIN_SIZE = 1_000_000
DEFAULT_TEST_SIZE = 50_000
DEFAULT_SHARD_SIZE = 50_000
N_FOLDS = 5

LABELS_56: List[str] = [
    # A. Natural / Valid Baseline (2)
    "natural_phrasing",
    "grammatically_valid_but_formal_or_stiff",
    # B. Spelling, Typos & Orthography (8)
    "spelling_typo_single_char",
    "spelling_typo_transposition",
    "spelling_homophone_confusion",
    "spelling_vowel_or_double_letter",
    "capitalization_error",
    "punctuation_or_apostrophe_error",
    "non_word_or_gibberish",
    "code_switching_or_untranslated_l1",
    # C. Vocabulary, Word Choice & Collocation (10)
    "wrong_word_choice_semantic",
    "unnatural_collocation",
    "awkward_request_or_ordering_phrasing",
    "false_friend_or_literal_calque",
    "wrong_register_too_informal_or_slang",
    "wrong_register_too_formal",
    "redundant_wording_or_pleonasm",
    "missing_key_content_word",
    "idiom_or_fixed_expression_error",
    "wrong_quantifier_or_measure_word",
    # D. Verb Tense, Aspect, Modals & Agreement (10)
    "subject_verb_agreement_error",
    "wrong_tense_past_vs_present",
    "missing_past_tense_marker",
    "wrong_continuous_vs_simple_aspect",
    "missing_auxiliary_or_helping_verb",
    "wrong_verb_form_after_auxiliary_or_modal",
    "gerund_vs_infinitive_error",
    "passive_vs_active_voice_error",
    "modal_verb_meaning_or_politeness_error",
    "conditional_or_hypothetical_error",
    # E. Nouns, Articles, Pronouns & Determiners (10)
    "missing_article_a_an_the",
    "superfluous_or_wrong_article",
    "plural_s_omission_on_countable_noun",
    "uncountable_noun_pluralized_or_counted",
    "pronoun_case_or_form_error",
    "possessive_structure_error",
    "pronoun_reference_or_antecedent_unclear",
    "demonstrative_or_determiner_error",
    "reflexive_pronoun_error",
    "relative_pronoun_error",
    # F. Prepositions, Word Order, Clauses & Pragmatics (16)
    "wrong_preposition_in_on_at_time_place",
    "wrong_preposition_with_verb_adj_noun",
    "missing_or_extra_preposition",
    "word_order_question_inversion_error",
    "word_order_adverb_or_modifier_placement",
    "run_on_or_comma_splice",
    "sentence_fragment_or_incomplete_thought",
    "negation_error_double_or_wrong_do",
    "conjunction_or_connector_error",
    "comparative_or_superlative_error",
    "reported_speech_backshift_or_order_error",
    "phrasal_verb_particle_error",
    "tag_question_error",
    "pragmatic_mismatch_off_topic_or_non_sequitur",
    "final_consonant_or_phonetic_spelling_slip",
    "ambiguous_or_garbled_syntax",
]

assert len(LABELS_56) == 56, f"Expected 56 labels, got {len(LABELS_56)}"
assert len(set(LABELS_56)) == 56, "Duplicate label names found"

NON_ERROR_LABELS = {"natural_phrasing"}
NO_PAUSE_LABELS = {"natural_phrasing", "grammatically_valid_but_formal_or_stiff"}

MINOR_SEVERITY_LABELS = {
    "grammatically_valid_but_formal_or_stiff",
    "capitalization_error",
    "punctuation_or_apostrophe_error",
    "redundant_wording_or_pleonasm",
    "wrong_register_too_formal",
    "missing_article_a_an_the",
    "superfluous_or_wrong_article",
}

MAJOR_SEVERITY_LABELS = {
    "non_word_or_gibberish",
    "code_switching_or_untranslated_l1",
    "missing_key_content_word",
    "false_friend_or_literal_calque",
    "word_order_question_inversion_error",
    "pragmatic_mismatch_off_topic_or_non_sequitur",
    "ambiguous_or_garbled_syntax",
    "wrong_word_choice_semantic",
    "awkward_request_or_ordering_phrasing",
}

COLUMNS = [
    "id",
    "sentence",
    "corrected_sentence",
    "error_category",
    "error_span",
    "correction_span",
    "severity",
    "should_pause",
    "scenario_context",
    "frame_id",
    "fold",
]

# --------------------------------------------------------------------------- #
# Disjoint Train / Test Vocabulary & Context Pools
# --------------------------------------------------------------------------- #
NAMES = {
    "train": [
        "Linh", "Minh", "Nam", "Lan", "Huy", "Mai", "Duc", "Trang", "Khoa", "Ha",
        "Phuong", "Tuan", "Binh", "Chi", "Dat", "Giang", "Hung", "Khanh", "Loan", "Quan",
        "Anh", "Bao", "Cuong", "Duy", "Hanh", "Kien", "Nga", "Phat", "Tam", "Vinh",
    ],
    "test": [
        "Hoa", "Long", "Thao", "Quang", "Vy", "Dung", "Hieu", "Ngoc", "Son", "Yen",
        "Chau", "Khang", "Nhi", "Phuc", "Quynh", "Tuyen",
    ],
}

OPENERS = {
    "train": {
        "s": [
            "", "", "", "Honestly, ", "Actually, ", "Well, ", "You know, ",
            "By the way, ", "So, ", "Frankly, ", "To be honest, ", "Anyway, ",
            "Look, ", "Right now, ", "Basically, ", "Normally, ",
        ],
        "q": [
            "", "", "", "Excuse me, ", "Hi, ", "Hello, ", "Sorry, ", "Hi there, ",
            "Pardon me, ", "Quick question, ",
        ],
    },
    "test": {
        "s": [
            "", "", "In fact, ", "Truthfully, ", "Hmm, ", "Just so you know, ",
            "Listen, ", "Usually, ", "Generally, ", "For me, ",
        ],
        "q": [
            "", "", "Good morning, ", "Good afternoon, ", "Hey, ", "Um, ",
            "Sorry to bother you, ", "Could you help, ",
        ],
    },
}

TAILS = {
    "train": [
        "", "", "", " today", " right now", " these days", " after class",
        " before dinner", " on weekdays", " in the morning", " for school",
        " at the cafe", " near home", " with friends",
    ],
    "test": [
        "", "", " nowadays", " this afternoon", " on the weekend", " before noon",
        " at the library", " after lunch", " during break", " in class",
    ],
}

SG_SUBJ_NOUNS = {
    "train": [
        "he", "she", "my brother", "my sister", "my father", "my mother",
        "the teacher", "our monitor", "my best friend", "the new student",
        "my uncle", "his cousin", "our coach", "the barista",
    ],
    "test": [
        "he", "she", "her roommate", "his cousin", "our neighbour", "the customer",
        "the counselor", "my teammate", "the librarian", "our classmate",
    ],
}

PL_SUBJ_NOUNS = {
    "train": [
        "I", "we", "they", "my friends", "my parents", "the students",
        "my cousins", "many people", "our neighbours", "his classmates",
        "most students", "the teammates",
    ],
    "test": [
        "I", "we", "they", "my roommates", "our cousins", "several students",
        "the twins", "those classmates", "many learners", "our friends",
    ],
}

SCENARIO_CONTEXTS = [
    "coffee_shop",
    "asking_directions",
    "science_project",
    "career_orientation",
    "ielts_part2",
    "ielts_part3",
    "daily_conversation",
]

# Core verbs: (base, 3sg, past, past_participle, gerund, complements)
VERBS = [
    ("play", "plays", "played", "played", "playing", ["football", "the guitar", "chess", "badminton", "tennis", "piano"]),
    ("read", "reads", "read", "read", "reading", ["a short story", "comic books", "science news", "a novel", "the menu", "an article"]),
    ("eat", "eats", "ate", "eaten", "eating", ["breakfast", "noodles", "fresh fruit", "a croissant", "a sandwich", "lunch"]),
    ("drink", "drinks", "drank", "drunk", "drinking", ["coffee", "green tea", "milk tea", "orange juice", "cold water", "an iced latte"]),
    ("go", "goes", "went", "gone", "going", ["to school", "to the library", "to the cafe", "to the station", "home", "to the park"]),
    ("make", "makes", "made", "made", "making", ["a poster", "breakfast", "a cake", "a plan", "a slide deck", "dinner"]),
    ("help", "helps", "helped", "helped", "helping", ["the teacher", "a new student", "my sister", "our team", "the customer", "my friend"]),
    ("study", "studies", "studied", "studied", "studying", ["English", "math", "science", "computer science", "history", "physics"]),
    ("visit", "visits", "visited", "visited", "visiting", ["the museum", "an old temple", "a close friend", "the science fair", "the bookstore", "the park"]),
    ("clean", "cleans", "cleaned", "cleaned", "cleaning", ["the classroom", "the kitchen", "the desk", "the table", "the room", "the lab"]),
    ("walk", "walks", "walked", "walked", "walking", ["to school", "in the park", "to the station", "along the street", "to the cafe", "home"]),
    ("write", "writes", "wrote", "written", "writing", ["an essay", "a report", "an email", "a summary", "the notes", "a message"]),
    ("buy", "buys", "bought", "bought", "buying", ["fresh bread", "a birthday gift", "a notebook", "a cold drink", "a new laptop", "a ticket"]),
    ("open", "opens", "opened", "opened", "opening", ["the window", "the door", "a book", "a new shop", "the bottle", "the box"]),
    ("close", "closes", "closed", "closed", "closing", ["the back door", "the shop", "the notebook", "the window", "the laptop", "the bag"]),
    ("call", "calls", "called", "called", "calling", ["a friend", "the doctor", "my mother", "the office", "a taxi", "the teacher"]),
    ("ask", "asks", "asked", "asked", "asking", ["a question", "for directions", "for help", "the barista", "for the bill", "for advice"]),
    ("finish", "finishes", "finished", "finished", "finishing", ["the report", "the homework", "the project", "breakfast", "the lesson", "the task"]),
    ("start", "starts", "started", "started", "starting", ["the project", "the lesson", "work", "the experiment", "the meeting", "the presentation"]),
    ("bring", "brings", "brought", "brought", "bringing", ["a notebook", "a warm coat", "a bottle of water", "the textbook", "a laptop", "the umbrella"]),
    ("speak", "speaks", "spoke", "spoken", "speaking", ["English", "clearly", "to the teacher", "to the tourist", "to the manager", "politely"]),
    ("meet", "meets", "met", "met", "meeting", ["a friend", "the mentor", "the group", "the teacher", "a client", "the guide"]),
    ("take", "takes", "took", "taken", "taking", ["the bus", "the train", "notes", "a break", "a photo", "the subway"]),
    ("find", "finds", "found", "found", "finding", ["a quiet seat", "the library", "the answer", "a good book", "the station", "the receipt"]),
    ("order", "orders", "ordered", "ordered", "ordering", ["an iced latte", "a hot tea", "a sandwich", "a black coffee", "a croissant", "lemon tea"]),
    ("watch", "watches", "watched", "watched", "watching", ["a documentary", "a short video", "the news", "an English film", "the match", "a tutorial"]),
    ("teach", "teaches", "taught", "taught", "teaching", ["English", "math", "science", "music", "a beginner class", "chemistry"]),
    ("build", "builds", "built", "built", "building", ["a water filter", "a small robot", "a model", "a website", "a chart", "a prototype"]),
    ("check", "checks", "checked", "checked", "checking", ["the schedule", "the map", "the receipt", "the answers", "the email", "the data"]),
    ("share", "shares", "shared", "shared", "sharing", ["the notes", "a table", "ideas", "a snack", "the slides", "an umbrella"]),
]

COUNTABLE_NOUNS = [
    ("apple", "apples"), ("bag", "bags"), ("bakery", "bakeries"), ("bank", "banks"),
    ("bike", "bikes"), ("book", "books"), ("bottle", "bottles"), ("brother", "brothers"),
    ("bus", "buses"), ("cafe", "cafes"), ("cake", "cakes"), ("camera", "cameras"),
    ("car", "cars"), ("chair", "chairs"), ("chart", "charts"), ("city", "cities"),
    ("class", "classes"), ("classmate", "classmates"), ("club", "clubs"), ("computer", "computers"),
    ("cookie", "cookies"), ("cousin", "cousins"), ("croissant", "croissants"), ("cup", "cups"),
    ("desk", "desks"), ("dictionary", "dictionaries"), ("doctor", "doctors"), ("dog", "dogs"),
    ("drink", "drinks"), ("egg", "eggs"), ("email", "emails"), ("essay", "essays"),
    ("exam", "exams"), ("example", "examples"), ("experiment", "experiments"), ("friend", "friends"),
    ("game", "games"), ("gift", "gifts"), ("glass", "glasses"), ("hotel", "hotels"),
    ("hour", "hours"), ("house", "houses"), ("idea", "ideas"), ("interview", "interviews"),
    ("jacket", "jackets"), ("job", "jobs"), ("key", "keys"), ("laptop", "laptops"),
    ("latte", "lattes"), ("lesson", "lessons"), ("letter", "letters"), ("library", "libraries"),
    ("map", "maps"), ("market", "markets"), ("meal", "meals"), ("meeting", "meetings"),
    ("menu", "menus"), ("message", "messages"), ("minute", "minutes"), ("mistake", "mistakes"),
    ("movie", "movies"), ("museum", "museums"), ("notebook", "notebooks"), ("novel", "novels"),
    ("office", "offices"), ("opinion", "opinions"), ("orange", "oranges"), ("park", "parks"),
    ("pen", "pens"), ("phone", "phones"), ("photo", "photos"), ("picture", "pictures"),
    ("plan", "plans"), ("plate", "plates"), ("poster", "posters"), ("problem", "problems"),
    ("project", "projects"), ("question", "questions"), ("receipt", "receipts"), ("report", "reports"),
    ("restaurant", "restaurants"), ("room", "rooms"), ("sandwich", "sandwiches"), ("school", "schools"),
    ("shirt", "shirts"), ("shop", "shops"), ("sister", "sisters"), ("skill", "skills"),
    ("snack", "snacks"), ("song", "songs"), ("station", "stations"), ("store", "stores"),
    ("story", "stories"), ("street", "streets"), ("student", "students"), ("table", "tables"),
    ("tablet", "tablets"), ("task", "tasks"), ("teacher", "teachers"), ("test", "tests"),
    ("ticket", "tickets"), ("tool", "tools"), ("topic", "topics"), ("train", "trains"),
    ("umbrella", "umbrellas"), ("university", "universities"), ("video", "videos"), ("wallet", "wallets"),
    ("window", "windows"), ("word", "words"),
]

ADJECTIVES = [
    "interesting", "useful", "important", "helpful", "friendly", "quiet", "modern", "clean",
    "popular", "fresh", "warm", "cold", "iced", "delicious", "cheap", "expensive", "simple",
    "difficult", "easy", "creative", "careful", "polite", "smart", "busy", "happy", "tired",
    "excited", "nervous", "proud", "bright", "small", "large", "new", "old", "funny", "clear",
]

PLACES = [
    "library", "museum", "train station", "bus stop", "coffee shop", "bookstore", "pharmacy",
    "post office", "supermarket", "city park", "bakery", "language centre", "hospital",
    "science museum", "airport", "art gallery", "night market", "subway station", "gym", "bank",
]

CAFE_DRINKS = [
    ("coffee", "a coffee"), ("iced coffee", "an iced coffee"), ("hot coffee", "a hot coffee"),
    ("latte", "a latte"), ("iced latte", "an iced latte"), ("green tea", "a green tea"),
    ("milk tea", "a milk tea"), ("black coffee", "a black coffee"), ("espresso", "an espresso"),
    ("cappuccino", "a cappuccino"), ("matcha latte", "a matcha latte"), ("lemon tea", "a lemon tea"),
    ("orange juice", "an orange juice"), ("americano", "an americano"), ("mocha", "a mocha"),
    ("cold brew", "a cold brew"),
]

CAFE_FOODS = [
    ("croissant", "a croissant"), ("sandwich", "a sandwich"), ("muffin", "a muffin"),
    ("cheese cake", "a cheese cake"), ("cookie", "a cookie"), ("bagel", "a bagel"),
    ("chocolate cake", "a chocolate cake"), ("fruit salad", "a fruit salad"),
]

# Build valid-word lexicon so synthetic corruptions never accidentally form real English words
VALID_WORDS: Set[str] = {
    "a", "an", "the", "i", "you", "we", "they", "he", "she", "it", "my", "your", "our", "their",
    "his", "her", "its", "this", "that", "these", "those", "am", "is", "are", "was", "were", "be",
    "been", "being", "do", "does", "did", "done", "have", "has", "had", "can", "could", "will",
    "would", "shall", "should", "may", "might", "must", "to", "in", "on", "at", "for", "from",
    "with", "by", "of", "about", "into", "onto", "over", "under", "near", "next", "between",
    "and", "or", "but", "so", "because", "although", "though", "if", "when", "where", "why",
    "how", "what", "which", "who", "whom", "whose", "not", "no", "yes", "very", "really", "too",
    "also", "always", "usually", "often", "sometimes", "never", "rarely", "already", "yet", "still",
    "just", "now", "today", "yesterday", "tomorrow", "morning", "afternoon", "evening", "night",
    "weekend", "week", "month", "year", "hello", "hi", "hey", "please", "thanks", "thank", "sorry",
    "excuse", "me", "us", "him", "them", "here", "there", "more", "most", "much", "many", "few",
    "little", "some", "any", "all", "every", "each", "both", "one", "two", "three", "four", "five",
    "six", "seven", "eight", "nine", "ten", "good", "well", "better", "best", "bad", "worse",
    "worst", "big", "small", "medium", "large", "hot", "cold", "iced", "warm", "sweet", "sugar",
    "milk", "oat", "soy", "water", "tea", "coffee", "latte", "espresso", "americano", "cappuccino",
    "matcha", "mocha", "juice", "bread", "rice", "noodles", "soup", "salad", "menu", "bill",
    "receipt", "card", "cash", "order", "drink", "food", "want", "like", "love", "need", "know",
    "think", "feel", "see", "look", "hear", "listen", "say", "tell", "talk", "speak", "ask",
    "answer", "borrow", "lend", "bring", "take", "give", "get", "make", "work", "live", "stay",
    "wait", "turn", "left", "right", "straight", "ahead", "block", "blocks", "corner", "traffic",
    "light", "lights", "english", "vietnam", "vietnamese", "hanoi", "hue", "danang", "science",
    "solar", "filter", "charcoal", "sand", "plastic", "data", "career", "major", "goal", "future",
    "form", "from", "part", "past", "pass", "last", "fast", "first", "hard", "kind", "old", "lot",
    "world", "own", "way", "day", "time", "home", "life", "people", "person", "child", "children",
    "man", "men", "woman", "women", "hat", "cat", "rat", "mat", "sat", "bat", "pat", "fat",
    "car", "far", "bar", "jar", "star", "war", "sin", "win", "tin", "bin", "pin", "fin", "din",
    "ten", "pen", "hen", "den", "bed", "red", "fed", "led", "wed", "net", "pet", "set", "wet",
    "let", "met", "bet", "vet", "jet", "get", "yet", "hot", "pot", "dot", "not", "rot", "cot",
    "box", "fox", "six", "mix", "fix", "bit", "fit", "hit", "kit", "lit", "pit", "sit", "wit",
    "cut", "but", "hut", "nut", "gut", "shut", "run", "sun", "fun", "gun", "bun", "cup", "pup",
    "bus", "plus", "thus", "end", "send", "mend", "tend", "bend", "lend", "hand", "land", "band",
    "stand", "sand", "mind", "find", "wind", "behind", "told", "sold", "hold", "fold", "gold",
    "bold", "mold", "felt", "belt", "melt", "halt", "salt", "malt", "most", "post", "host",
    "cost", "lost", "dust", "must", "rust", "trust", "just", "list", "mist", "fist", "gist",
    "east", "west", "rest", "test", "nest", "vest", "pest", "chest", "guest", "best",
}
for _v in VERBS:
    VALID_WORDS.update(_v[:5])
    for _comp in _v[5]:
        VALID_WORDS.update(_comp.lower().split())
for _sg, _pl in COUNTABLE_NOUNS:
    VALID_WORDS.add(_sg)
    VALID_WORDS.add(_pl)
VALID_WORDS.update(ADJECTIVES)
for _p in PLACES:
    VALID_WORDS.update(_p.lower().split())
for _n in NAMES["train"] + NAMES["test"]:
    VALID_WORDS.add(_n.lower())


# --------------------------------------------------------------------------- #
# Small Formatting & Alignment Helpers
# --------------------------------------------------------------------------- #
def art(word: str) -> str:
    w = word.lower()
    if w.startswith(("hon", "hour", "heir")):
        return "an"
    if w.startswith(("uni", "use", "euro", "one")):
        return "a"
    return "an" if w[0] in "aeiou" else "a"


def cap(s: str) -> str:
    return s[0].upper() + s[1:] if s else s


def lower_first(s: str) -> str:
    if not s:
        return s
    first = s.split(" ")[0].split("'")[0].strip(",.?!")
    if first in {"I", "I'm", "I'd", "I'll", "I've", "English", "IELTS", "Vietnam", "Hanoi", "Hue"}:
        return s
    if first in set(NAMES["train"]) | set(NAMES["test"]):
        return s
    return s[0].lower() + s[1:]


def join_sent(*parts: str, end: str = ".") -> str:
    txt = " ".join(p.strip() for p in parts if p and p.strip())
    txt = re.sub(r"\s+([,.?!])", r"\1", txt)
    if not txt:
        return ""
    if txt[-1] in ".?!":
        return cap(txt)
    return cap(txt) + end


def decorate(rng: random.Random, split: str, kind: str, sent: str, corr: str) -> Tuple[str, str]:
    """Optionally attach disjoint opener and/or tail to multiply compositional diversity."""
    r = rng.random()
    if r < 0.42:
        o = rng.choice(OPENERS[split][kind])
        if o:
            sent = o + lower_first(sent)
            corr = o + lower_first(corr)
    if rng.random() < 0.35:
        t = rng.choice(TAILS[split])
        if t and not sent.lower().endswith(t.strip() + ".") and t.strip() not in sent.lower():
            if sent[-1] in ".?!" and corr[-1] in ".?!":
                sent = sent[:-1] + t + sent[-1]
                corr = corr[:-1] + t + corr[-1]
    return sent, corr


def minimal_span(wrong: str, correct: str) -> Tuple[str, str]:
    if wrong == correct:
        return "", ""
    a, b = wrong.split(" "), correct.split(" ")
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    j = 0
    while j < min(len(a), len(b)) - i and a[-1 - j] == b[-1 - j]:
        j += 1
    while True:
        e = " ".join(a[i : len(a) - j])
        c = " ".join(b[i : len(b) - j])
        if e and c:
            if e[-1] in ".?!," and c[-1] == e[-1]:
                e, c = e[:-1], c[:-1]
            if e and c and wrong.replace(e, c, 1) == correct:
                return e, c
        if i > 0:
            i -= 1
        elif j > 0:
            j -= 1
        else:
            return wrong, correct


def stable_fold(key: str) -> int:
    return int(hashlib.md5(key.lower().encode("utf-8")).hexdigest(), 16) % N_FOLDS


def hash64(text: str) -> int:
    return int.from_bytes(hashlib.blake2b(text.encode("utf-8"), digest_size=8).digest(), "little")


def pick_subj(rng: random.Random, split: str, num: Optional[str] = None) -> Tuple[str, str]:
    num = num or rng.choice(["sg", "pl"])
    if num == "sg":
        return rng.choice(SG_SUBJ_NOUNS[split] + NAMES[split]), "sg"
    n1, n2 = rng.sample(NAMES[split], 2)
    return rng.choice(PL_SUBJ_NOUNS[split] + [f"{n1} and {n2}"]), "pl"


def be_pres(subj: str, num: str) -> str:
    if subj == "I":
        return "am"
    return "is" if num == "sg" else "are"


def be_past(subj: str, num: str) -> str:
    if subj == "I":
        return "was"
    return "was" if num == "sg" else "were"


def pres_verb(v: Tuple, num: str) -> str:
    return v[1] if num == "sg" else v[0]


def subj_pronoun_obj(subj: str, num: str) -> str:
    s = subj.lower()
    if s == "i":
        return "me"
    if s == "he":
        return "him"
    if s == "she":
        return "her"
    if s == "we":
        return "us"
    if num == "pl":
        return "them"
    return "him" if rng_flip(subj) else "her"


def rng_flip(s: str) -> bool:
    return sum(ord(c) for c in s) % 2 == 0


def pick_time_past(rng: random.Random, split: str) -> str:
    if split == "train":
        return rng.choice([
            "yesterday", "last week", "last night", "last month", "last Sunday",
            "two days ago", "yesterday morning", "last Friday", "an hour ago", "earlier today",
        ])
    return rng.choice([
        "last Tuesday", "three days ago", "last Saturday", "yesterday afternoon",
        "last semester", "the other day", "last Wednesday",
    ])


def pick_time_hab(rng: random.Random, split: str) -> str:
    if split == "train":
        return rng.choice([
            "", "every day", "every morning", "on Sundays", "after school",
            "twice a week", "before dinner", "in the afternoon",
        ])
    return rng.choice(["", "every evening", "on Saturdays", "every weekend", "after lunch", "daily"])


def build_clean_sentence(rng: random.Random, split: str) -> Tuple[str, str, str]:
    """Return (sentence, kind, scenario_context)."""
    mode = rng.randrange(12)
    s, n = pick_subj(rng, split)
    v = rng.choice(VERBS)
    c = rng.choice(v[5])
    if mode == 0:
        adv = rng.choice(["", "", "usually", "often", "always", "sometimes"])
        return join_sent(s, adv, pres_verb(v, n), c, pick_time_hab(rng, split)), "s", "daily_conversation"
    if mode == 1:
        t = pick_time_past(rng, split)
        sent = join_sent(t + ",", s, v[2], c) if rng.random() < 0.45 else join_sent(s, v[2], c, t)
        return sent, "s", "ielts_part2"
    if mode == 2:
        mod = rng.choice(["can", "will", "should", "would like to", be_pres(s, n) + " going to"])
        return join_sent(s, mod, v[0], c), "s", "daily_conversation"
    if mode == 3:
        aux = "doesn't" if n == "sg" else "don't"
        return join_sent(s, aux, v[0], c, pick_time_hab(rng, split)), "s", "daily_conversation"
    if mode == 4:
        aux = "does" if n == "sg" else "do"
        return join_sent(aux, s, v[0], c, end="?"), "q", "daily_conversation"
    if mode == 5:
        _, drink_a = rng.choice(CAFE_DRINKS)
        size = rng.choice(["small", "medium", "large", ""])
        temp = rng.choice(["hot", "iced", ""])
        mod = " ".join(x for x in (size, temp) if x)
        item = f"{art(mod)} {mod} {drink_a.split(' ', 1)[1]}" if mod else drink_a
        lead = rng.choice(["Could I have", "I'd like", "Can I get", "May I order"])
        please = rng.choice([", please", ""])
        end = "?" if lead.startswith(("Could", "Can", "May")) else "."
        return join_sent(lead, item + please, end=end), "q", "coffee_shop"
    if mode == 6:
        place = rng.choice(PLACES)
        q = rng.choice([
            f"Could you tell me how to get to the {place}?",
            f"Excuse me, where is the nearest {place}?",
            f"How long does it take to walk to the {place}?",
            f"Is there {art(place)} {place} near here?",
        ])
        return q, "q", "asking_directions"
    if mode == 7:
        adj = rng.choice(ADJECTIVES)
        sg, _ = rng.choice(COUNTABLE_NOUNS)
        return join_sent("there is", art(adj), adj, sg, "near the", rng.choice(PLACES)), "s", "asking_directions"
    if mode == 8:
        adj = rng.choice(["tired", "happy", "proud", "excited", "nervous", "ready", "busy", "helpful", "polite"])
        deg = rng.choice(["", "very", "really", "quite"])
        return join_sent(s, be_pres(s, n), deg, adj, rng.choice(["today", "now", ""])), "s", "daily_conversation"
    if mode == 9:
        short_replies = [
            "Yes, please.", "No, thank you.", "For here, please.", "To go, thanks.",
            "Medium, iced, please.", "Sounds great!", "That works for me.",
            "Yes, I'd like a receipt.", "Sure, let's do that.", "Of course, no problem.",
            "With oat milk, please.", "Yes, I agree with that.", "Thank you so much!",
            "Could I pay by card?", "Walk two blocks and turn left.",
        ]
        return rng.choice(short_replies), "s", "coffee_shop"
    if mode == 10:
        topic = rng.choice(["solar water filter", "science experiment", "career plan", "online learning", "digital tools", "teamwork"])
        return join_sent(s, rng.choice(["think", "believe", "feel", "know"]), "that", topic, "is", rng.choice(["useful", "important", "helpful", "practical"])), "s", "science_project"
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    return join_sent(s, rng.choice(["found", "bought", "needed", "saw"]), art(adj), adj, sg), "s", "daily_conversation"


# --------------------------------------------------------------------------- #
# 56 Label Generators: each returns (wrong, corrected, lemma, ctx)
# --------------------------------------------------------------------------- #
def gen_natural_phrasing(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    s, kind, ctx = build_clean_sentence(rng, split)
    if len(s.split()) > 3:
        s, _ = decorate(rng, split, kind, s, s)
    return s, s, "clean_" + s.split()[0].lower(), ctx


STIFF_TEMPLATES = [
    ("I would be most appreciative if you could provide {subj_obj} with {drink_a}.", "Could I have {drink_a}, please?", "coffee_shop", "appreciative"),
    ("I am desirous of purchasing {drink_a} at the {place} today.", "I'd like to buy {drink_a} at the {place} today.", "coffee_shop", "desirous"),
    ("Greetings, could you kindly inform me of the precise location of the {place}?", "Hi, could you tell me where the {place} is?", "asking_directions", "greetings"),
    ("Permit me to express my sincere gratitude for your prompt assistance with the {noun}.", "Thanks so much for helping with the {noun}.", "daily_conversation", "gratitude"),
    ("I am currently experiencing considerable fatigue due to my {adj} {noun} tasks.", "I'm really tired from my {adj} {noun} work right now.", "daily_conversation", "fatigue"),
    ("Upon arriving at the {place}, {subj_l} proceeded to select {drink_a}.", "When {subj_l} got to the {place}, {subj_l} ordered {drink_a}.", "coffee_shop", "establishment"),
    ("It is imperative that {subj_l} complete this {adj} {noun} prior to tomorrow morning.", "{subj} really need to finish this {adj} {noun} before tomorrow morning.", "science_project", "imperative"),
    ("Do you possess knowledge regarding whether the {place} remains open at this hour?", "Do you know if the {place} is still open right now?", "asking_directions", "possess"),
    ("I am in complete agreement with the {adj} proposition {name} articulated.", "I totally agree with the {adj} point {name} just made.", "ielts_part3", "proposition"),
    ("Kindly furnish me with the {noun} upon completion of the transaction at the {place}.", "Could I get the {noun} after paying at the {place}, please?", "coffee_shop", "furnish"),
]


def gen_stiff_formal(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    stiff, nat, ctx, key = rng.choice(STIFF_TEMPLATES)
    _, drink_a = rng.choice(CAFE_DRINKS)
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    name = rng.choice(NAMES[split])
    subj, _ = pick_subj(rng, split, "pl")
    subj_l = "I" if subj == "I" else subj[0].lower() + subj[1:]
    w = stiff.format(drink_a=drink_a, place=place, noun=noun, adj=adj, name=name, subj=cap(subj), subj_l=subj_l, subj_obj="me")
    c = nat.format(drink_a=drink_a, place=place, noun=noun, adj=adj, name=name, subj=cap(subj), subj_l=subj_l, subj_obj="me")
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, ctx


def _corrupt_single_char(word: str, rng: random.Random) -> Optional[str]:
    low = word.lower()
    if len(low) < 4 or not low.isalpha():
        return None
    op = rng.randrange(3)
    if op == 0:  # duplicate a letter (helllo, pleasse, cofee)
        idx = rng.randrange(1, len(low) - 1)
        cand = low[:idx] + low[idx] + low[idx:]
    elif op == 1 and len(low) >= 5:  # drop an interior vowel/letter (cofe, watr)
        idx = rng.randrange(1, len(low) - 1)
        cand = low[:idx] + low[idx + 1 :]
    else:  # substitute a nearby keyboard char
        neigh = {"e": "r", "r": "t", "t": "y", "a": "s", "s": "d", "o": "p", "i": "o", "n": "m", "l": "k", "c": "v"}
        idxs = [i for i, ch in enumerate(low[1:-1], 1) if ch in neigh]
        if not idxs:
            idx = rng.randrange(1, len(low) - 1)
            cand = low[:idx] + low[idx] + low[idx:]
        else:
            idx = rng.choice(idxs)
            cand = low[:idx] + neigh[low[idx]] + low[idx + 1 :]
    if cand == low or cand in VALID_WORDS:
        return None
    return cap(cand) if word[0].isupper() else cand


SPECIAL_SINGLE_TYPOS = [
    ("hello", "helllo"), ("hello", "helo"), ("coffee", "cofe"), ("coffee", "cofffe"),
    ("please", "pleasse"), ("thanks", "thankss"), ("water", "watr"), ("sorry", "sorrry"),
    ("good", "goood"), ("latte", "lattee"), ("morning", "mornng"), ("order", "ordr"),
    ("sugar", "sugr"), ("drink", "drnk"), ("school", "schol"), ("student", "studnt"),
]


def gen_typo_single_char(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    if rng.random() < 0.25:
        good_w, bad_w = rng.choice(SPECIAL_SINGLE_TYPOS)
        if good_w == "hello":
            base = rng.choice([
                f"{cap(good_w)}, I'd like an iced coffee.",
                f"{cap(good_w)}, how can I get to the station?",
                f"{cap(good_w)}, could I have a latte?",
                f"{cap(good_w)}, is there a pharmacy near here?",
            ])
            w = base.replace(cap(good_w), cap(bad_w), 1)
            return w, base, good_w, "coffee_shop"
        if good_w == "coffee":
            lead = rng.choice(["Could I have a", "I'd like a", "Can I get an iced", "I usually drink"])
            tail = rng.choice([", please.", " every morning.", " with oat milk.", " to go."])
            c = f"{lead} {good_w}{tail}"
            w = f"{lead} {bad_w}{tail}"
            return w, c, good_w, "coffee_shop"
    for _ in range(12):
        clean, kind, ctx = build_clean_sentence(rng, split)
        clean, _ = decorate(rng, split, kind, clean, clean)
        toks = clean.split(" ")
        idxs = [i for i, t in enumerate(toks) if t.isalpha() and len(t) >= 4]
        if not idxs:
            continue
        i = rng.choice(idxs)
        bad_tok = _corrupt_single_char(toks[i], rng)
        if bad_tok:
            w_toks = list(toks)
            w_toks[i] = bad_tok
            return " ".join(w_toks), clean, toks[i].lower(), ctx
    return "Helllo, could I get a cofe?", "Hello, could I get a coffee?", "hello", "coffee_shop"


KNOWN_TRANSPOSITIONS = [
    ("the", "teh"), ("what", "waht"), ("want", "wnat"), ("like", "liek"),
    ("receive", "recieve"), ("friend", "freind"), ("their", "thier"), ("because", "becuase"),
    ("student", "studnet"), ("please", "pelase"), ("coffee", "cofefe"), ("order", "odrer"),
    ("morning", "monring"), ("library", "lirbary"), ("project", "porject"), ("teacher", "taecher"),
    ("science", "scinece"), ("weather", "waether"), ("station", "staiton"), ("between", "betweem"),
]


def gen_typo_transposition(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    for _ in range(12):
        clean, kind, ctx = build_clean_sentence(rng, split)
        clean, _ = decorate(rng, split, kind, clean, clean)
        toks = clean.split(" ")
        for good_w, bad_w in KNOWN_TRANSPOSITIONS:
            for i, t in enumerate(toks):
                if t.lower() == good_w:
                    w_toks = list(toks)
                    w_toks[i] = cap(bad_w) if t[0].isupper() else bad_w
                    return " ".join(w_toks), clean, good_w, ctx
        idxs = [i for i, t in enumerate(toks) if t.isalpha() and len(t) >= 5]
        if idxs:
            i = rng.choice(idxs)
            t = toks[i]
            low = t.lower()
            pos = rng.randrange(1, len(low) - 2)
            if low[pos] != low[pos + 1]:
                swapped = low[:pos] + low[pos + 1] + low[pos] + low[pos + 2 :]
                if swapped not in VALID_WORDS:
                    w_toks = list(toks)
                    w_toks[i] = cap(swapped) if t[0].isupper() else swapped
                    return " ".join(w_toks), clean, low, ctx
    subj, _ = pick_subj(rng, split)
    good_w, bad_w = rng.choice(KNOWN_TRANSPOSITIONS)
    c = join_sent(subj, "checked", "the", "schedule" if good_w == "the" else good_w, "today")
    w = c.replace(good_w, bad_w, 1)
    if w == c:
        return "Teh coffee here is really fresh.", "The coffee here is really fresh.", "the", "coffee_shop"
    return w, c, good_w, "daily_conversation"


HOMOPHONE_FRAMES = [
    ("{name} put {w} {noun} on the desk near the {place}.", "their", "there", "their", "daily_conversation"),
    ("Look over {w}, right next to the {place}.", "there", "their", "there", "asking_directions"),
    ("{w} going to the {place} with {name} now.", "They're", "Their", "theyre", "daily_conversation"),
    ("Is this {w} {adj} {noun} on the counter?", "your", "you're", "your", "coffee_shop"),
    ("I think {w} right about this {adj} {noun}.", "you're", "your", "youre", "science_project"),
    ("The {place} opened {w} new {noun} room today.", "its", "it's", "its", "coffee_shop"),
    ("{w} too sweet for {name} without extra ice.", "It's", "Its", "its", "coffee_shop"),
    ("This {drink} is {w} sweet for {name} today.", "too", "to", "too", "coffee_shop"),
    ("{subj} want to {w} {art_n} {adj} {noun}.", "buy", "by", "buy", "daily_conversation"),
    ("Can {name} {w} what the barista said about {drink_a}?", "hear", "here", "hear", "coffee_shop"),
    ("Wait right {w} near the {place} entrance.", "here", "hear", "here", "coffee_shop"),
    ("I don't {w} where the nearest {place} is.", "know", "no", "know", "asking_directions"),
    ("Turn {w} at the {place} to find the exit.", "right", "write", "right", "asking_directions"),
    ("Please {w} {name}'s name on the {noun}.", "write", "right", "write", "coffee_shop"),
    ("{name} prefers {drink_a} more {w} hot tea.", "than", "then", "than", "coffee_shop"),
    ("Don't {w} your {adj} {noun} near the {place}.", "lose", "loose", "lose", "daily_conversation"),
    ("The {w} near the {place} is warm this morning.", "weather", "whether", "weather", "daily_conversation"),
    ("{subj} waited an {w} outside the {place}.", "hour", "our", "hour", "asking_directions"),
]


def gen_homophone(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    tmpl, good, bad, key, ctx = rng.choice(HOMOPHONE_FRAMES)
    name = rng.choice(NAMES[split])
    subj, _ = pick_subj(rng, split, "pl")
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    place = rng.choice(PLACES)
    drink, drink_a = rng.choice(CAFE_DRINKS)
    fmt_kwargs = dict(
        name=name, subj=cap(subj), noun=noun, adj=adj,
        art_n=art(adj), place=place, drink=drink, drink_a=drink_a,
    )
    c = tmpl.format(w=good, **fmt_kwargs)
    w = tmpl.format(w=bad, **fmt_kwargs)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, ctx


VOWEL_DOUBLE_PAIRS = [
    ("beginning", "begining"), ("until", "untill"), ("tomorrow", "tommorrow"),
    ("tomorrow", "tomorow"), ("really", "realy"), ("always", "alway"),
    ("definitely", "definately"), ("separate", "seperate"), ("environment", "enviroment"),
    ("government", "goverment"), ("experience", "experiance"), ("recommend", "recomend"),
    ("different", "diffrent"), ("interested", "intrested"), ("restaurant", "restuarant"),
    ("grammar", "grammer"), ("calendar", "calender"), ("cappuccino", "capuccino"),
    ("espresso", "expresso"), ("receipt", "reciept"), ("croissant", "croisant"),
    ("because", "becasue"), ("which", "wich"), ("career", "carreer"),
]


def gen_vowel_double(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    good, bad = rng.choice(VOWEL_DOUBLE_PAIRS)
    subj, num = pick_subj(rng, split)
    frames = [
        (f"{cap(subj)} {be_pres(subj, num)} {bad} in science.", f"{cap(subj)} {be_pres(subj, num)} {good} in science.", "science_project") if good == "interested" else None,
        (f"Could I have a {bad}, please?", f"Could I have a {good}, please?", "coffee_shop") if good in {"cappuccino", "espresso", "croissant", "receipt"} else None,
        (f"{cap(subj)} {pres_verb(('visit', 'visits'), num)} that {bad}.", f"{cap(subj)} {pres_verb(('visit', 'visits'), num)} that {good}.", "daily_conversation") if good == "restaurant" else None,
        (f"{cap(subj)} said it was {bad} from last year.", f"{cap(subj)} said it was {good} from last year.", "ielts_part2") if good == "different" else None,
        (f"We will start the project {bad}.", f"We will start the project {good}.", "science_project") if good == "tomorrow" else None,
        (f"{cap(subj)} {bad} {pres_verb(('drink', 'drinks'), num)} iced coffee.", f"{cap(subj)} {good} {pres_verb(('drink', 'drinks'), num)} iced coffee.", "coffee_shop") if good in {"really", "always"} else None,
    ]
    valid_frames = [f for f in frames if f is not None]
    if valid_frames:
        w, c, ctx = rng.choice(valid_frames)
    else:
        c = join_sent(subj, "talked about", good, "in class today")
        w = c.replace(good, bad, 1)
        ctx = "daily_conversation"
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, good, ctx


def gen_capitalization(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    mode = rng.randrange(3)
    if mode == 0:
        clean, kind, ctx = build_clean_sentence(rng, split)
        if not clean.startswith("I "):
            clean = "I " + rng.choice(["like", "want to order", "need to find", "usually study", "enjoy"]) + " " + rng.choice(["an iced coffee", "the library", "science projects", "English podcasts"]) + "."
            kind, ctx = "s", "daily_conversation"
        w = "i " + clean[2:]
        return w, clean, "I_cap", ctx
    if mode == 1:
        clean, kind, ctx = build_clean_sentence(rng, split)
        if clean[0].isupper() and not clean.startswith("I "):
            w = clean[0].lower() + clean[1:]
            return w, clean, "start_cap", ctx
        return "could I have a latte, please?", "Could I have a latte, please?", "start_cap", "coffee_shop"
    proper, low = rng.choice([
        ("Monday", "monday"), ("Friday", "friday"), ("Sunday", "sunday"),
        ("English", "english"), ("Vietnam", "vietnam"), ("Hanoi", "hanoi"), ("IELTS", "ielts"),
    ])
    subj, num = pick_subj(rng, split)
    c = join_sent(subj, pres_verb(("study", "studies"), num), proper, "every week") if proper in {"English", "IELTS"} else join_sent(subj, "went to", proper, "last month") if proper in {"Vietnam", "Hanoi"} else join_sent("The meeting is on", proper, "morning")
    w = c.replace(proper, low, 1)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, proper.lower(), "daily_conversation"


APOSTROPHE_PAIRS = [
    ("don't", "dont"), ("can't", "cant"), ("won't", "wont"), ("didn't", "didnt"),
    ("doesn't", "doesnt"), ("isn't", "isnt"), ("aren't", "arent"), ("I'm", "Im"),
    ("I'd", "Id"), ("I'll", "Ill"), ("I've", "Ive"), ("you're", "youre"),
    ("they're", "theyre"), ("let's", "lets"), ("that's", "thats"), ("what's", "whats"),
]


def gen_punctuation_apostrophe(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    good, bad = rng.choice(APOSTROPHE_PAIRS)
    if good == "I'd":
        _, drink_a = rng.choice(CAFE_DRINKS)
        c = f"I'd like {drink_a}, please."
        w = f"Id like {drink_a}, please."
        ctx = "coffee_shop"
    elif good == "I'm":
        adj = rng.choice(["tired", "ready", "interested in science", "looking for the library", "excited"])
        c = f"I'm {adj} today."
        w = f"Im {adj} today."
        ctx = "daily_conversation"
    elif good == "don't":
        item = rng.choice(["sugar", "ice", "milk", "coffee after noon", "much time"])
        c = f"I don't want {item}, thanks."
        w = f"I dont want {item}, thanks."
        ctx = "coffee_shop"
    elif good == "can't":
        v = rng.choice(VERBS)
        c = join_sent("I", "can't", v[0], rng.choice(v[5]), "today")
        w = c.replace("can't", "cant", 1)
        ctx = "daily_conversation"
    else:
        c = join_sent(good, "go to the", rng.choice(PLACES)) if good == "let's" else join_sent("I", good, rng.choice(["understand this lesson", "know the answer", "have a card"])) if good in {"didn't", "won't"} else join_sent(good, "a really good idea") if good == "that's" else join_sent("She", good, "drink coffee at night") if good == "doesn't" else join_sent("It", good, "too far from here") if good == "isn't" else join_sent(good, "my favourite drink") if good == "what's" else join_sent(good, "going to the library now")
        w = c.replace(good, bad, 1)
        ctx = "daily_conversation"
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, bad, ctx


KEYBOARD_MASH_SEEDS = [
    "dbshfvf", "asdfgh", "qwertyu", "zxcvbn", "kjhgfd", "pqowie", "mnbvcx",
    "fghjkl", "vbnmxc", "xczvbn", "sdfghj", "rtyuiop", "ghjklm", "qazwsx",
    "edcrfv", "tgbyhn", "ujmik", "plmokn", "bvcxz", "hjkldf",
]


def gen_non_word_gibberish(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    mode = rng.randrange(4)
    if mode == 0:
        tok = rng.choice(KEYBOARD_MASH_SEEDS)
        if rng.random() < 0.65:
            consonants = "bcdfghjklmnpqrstvwxz"
            tok = "".join(rng.choice(consonants) for _ in range(rng.randint(5, 9)))
        w = tok
    elif mode == 1:
        consonants = "bcdfghjklmnpqrstvwxz"
        n_words = rng.randint(2, 4)
        w = " ".join("".join(rng.choice(consonants + "aeiou"[:1 if rng.random() < 0.1 else 0]) for _ in range(rng.randint(4, 8))) for _ in range(n_words))
    elif mode == 2:
        ch = rng.choice("bcdfgjkmnpqrstvwxz")
        w = ch * rng.randint(5, 10)
    else:
        w = "".join(rng.choice("asdfghjklqwrtypzxcvbnm1234567890") for _ in range(rng.randint(6, 12)))
    if w.lower() in VALID_WORDS:
        w = "dbshfvf"
    c = "[unintelligible input — please enter a clear English response]"
    return w, c, "gibberish", rng.choice(SCENARIO_CONTEXTS)


VIET_CODE_SWITCH = [
    ("Cho tôi một ly cà phê sữa đá.", "Could I have an iced milk coffee, please?", "coffee_shop"),
    ("I want order một ly trà sữa ít đường.", "I'd like to order a milk tea with less sugar.", "coffee_shop"),
    ("Cái này bao nhiêu tiền vậy?", "How much does this cost?", "coffee_shop"),
    ("Excuse me, nhà vệ sinh ở đâu?", "Excuse me, where is the restroom?", "asking_directions"),
    ("I don't biết đường đi tới thư viện.", "I don't know the way to the library.", "asking_directions"),
    ("Toi muon mua mot ly ca phe nong.", "I'd like to buy a hot coffee, please.", "coffee_shop"),
    ("Xin chào, hôm nay có món gì ngon?", "Hello, what do you recommend today?", "coffee_shop"),
    ("Em lấy thêm đá và ít đường nhé.", "Could I get extra ice and less sugar, please?", "coffee_shop"),
    ("Cảm ơn bạn rất nhiều nha.", "Thank you very much.", "daily_conversation"),
    ("We are doing bài tập khoa học about lọc nước.", "We are doing a science project about water filtration.", "science_project"),
    ("Mình nghĩ công nghệ giúp học sinh học tốt hơn.", "I think technology helps students learn better.", "ielts_part3"),
    ("Cho mình thanh toán bằng thẻ được không?", "Can I pay by card, please?", "coffee_shop"),
]


def gen_code_switching(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    if rng.random() < 0.45:
        vi_base, en_corr, ctx = rng.choice(VIET_CODE_SWITCH)
        if rng.random() < 0.65:
            vi_base, en_corr = decorate(rng, split, "q" if vi_base.endswith("?") else "s", vi_base, en_corr)
        return vi_base, en_corr, "viet_l1", ctx
    vn_pairs = [
        ("cà phê sữa đá", "iced milk coffee", "coffee_shop"),
        ("trà sữa ít đường", "milk tea with less sugar", "coffee_shop"),
        ("không biết đường", "don't know the way", "asking_directions"),
        ("bao nhiêu tiền", "how much", "coffee_shop"),
        ("bài tập khoa học", "science homework", "science_project"),
        ("thư viện trường", "the school library", "asking_directions"),
        ("món ngon hôm nay", "today's special", "coffee_shop"),
        ("rất thú vị", "very interesting", "ielts_part3"),
        ("lọc nước sạch", "clean water filtration", "science_project"),
        ("phương tiện công cộng", "public transport", "ielts_part3"),
    ]
    vn_phrase, en_phrase, ctx = rng.choice(vn_pairs)
    subj, num = pick_subj(rng, split)
    templates = [
        (f'{cap(subj)} {pres_verb(("want", "wants"), num)} "{vn_phrase}" near the {place}.',
         f'{cap(subj)} {pres_verb(("want", "wants"), num)} {en_phrase} near the {place}.'),
        (f'{name} asked about {vn_phrase} for the {noun}.',
         f'{name} asked about {en_phrase} for the {noun}.'),
        (f'Excuse me, where is {vn_phrase}?',
         f'Excuse me, where is {en_phrase}?'),
    ]
    w, c = rng.choice(templates)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, "viet_mix", ctx


SEMANTIC_CONFUSIONS = [
    ("Could you borrow {name} your {noun} at the {place}?", "Could you lend {name} your {noun} at the {place}?", "borrow_lend", "daily_conversation"),
    ("Please take this {adj} {noun} to {name} when you arrive.", "Please bring this {adj} {noun} to {name} when you arrive.", "bring_take", "daily_conversation"),
    ("{name} learned us how to build a {noun} at the {place}.", "{name} taught us how to build a {noun} at the {place}.", "learn_teach", "science_project"),
    ("{name} always says me the truth about the {noun}.", "{name} always tells me the truth about the {noun}.", "say_tell", "ielts_part2"),
    ("{subj} {want} to hear some English music near the {place}.", "{subj} {want} to listen to some English music near the {place}.", "hear_listen", "daily_conversation"),
    ("Yesterday {name} looked a great movie near the {place}.", "Yesterday {name} watched a great movie near the {place}.", "look_watch", "daily_conversation"),
    ("{name} wins a lot of money working near the {place}.", "{name} earns a lot of money working near the {place}.", "win_earn", "career_orientation"),
    ("This {adj} {noun} costed {name} two hours to fix.", "It took {name} two hours to fix this {adj} {noun}.", "cost_take", "daily_conversation"),
    ("{name} was very boring during the {adj} {noun} talk.", "{name} was very bored during the {adj} {noun} talk.", "bored_boring", "daily_conversation"),
    ("This {noun} about the {place} is really interested.", "This {noun} about the {place} is really interesting.", "interested_interesting", "science_project"),
    ("The ticket to the {place} is very economic for students.", "The ticket to the {place} is very economical for students.", "economic", "asking_directions"),
]


def gen_wrong_word_choice(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key, ctx = rng.choice(SEMANTIC_CONFUSIONS)
    name = rng.choice(NAMES[split])
    subj, num = pick_subj(rng, split)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    place = rng.choice(PLACES)
    want = pres_verb(("want", "wants"), num)
    w = w_t.format(name=name, subj=cap(subj), noun=noun, adj=adj, place=place, want=want)
    c = c_t.format(name=name, subj=cap(subj), noun=noun, adj=adj, place=place, want=want)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, ctx


COLLOCATION_ERRORS = [
    ("There is a strong rain outside the {place} right now.", "There is heavy rain outside the {place} right now.", "strong_rain", "daily_conversation"),
    ("{subj} {make} homework about the {noun} every evening.", "{subj} {do} homework about the {noun} every evening.", "make_homework", "daily_conversation"),
    ("{subj} {make} a photo of the {place}.", "{subj} {take} a photo of the {place}.", "make_photo", "asking_directions"),
    ("{name} should eat medicine before going to the {place}.", "{name} should take medicine before going to the {place}.", "eat_medicine", "daily_conversation"),
    ("{subj} usually {drink} soup near the {place}.", "{subj} usually {have} soup near the {place}.", "drink_soup", "daily_conversation"),
    ("{name} has to give a {adj} exam near the {place}.", "{name} has to take a {adj} exam near the {place}.", "give_exam", "career_orientation"),
    ("{name} saw a strange dream about a {noun} last night.", "{name} had a strange dream about a {noun} last night.", "see_dream", "ielts_part2"),
    ("There was a heavy wind near the {place} yesterday.", "There was a strong wind near the {place} yesterday.", "heavy_wind", "daily_conversation"),
    ("Please open the light in the {place} for {name}.", "Please turn on the light in the {place} for {name}.", "open_light", "science_project"),
    ("Please close the air conditioner in the {place} now.", "Please turn off the air conditioner in the {place} now.", "close_ac", "science_project"),
    ("{name} doesn't want to do a mistake with the {noun}.", "{name} doesn't want to make a mistake with the {noun}.", "do_mistake", "career_orientation"),
    ("{subj} {need} to do a final decision about the {noun}.", "{subj} {need} to make a final decision about the {noun}.", "do_decision", "science_project"),
]


def gen_unnatural_collocation(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key, ctx = rng.choice(COLLOCATION_ERRORS)
    subj, num = pick_subj(rng, split)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    kw = dict(
        subj=cap(subj), name=name, place=place, noun=noun, adj=adj,
        make=pres_verb(("make", "makes"), num),
        do=pres_verb(("do", "does"), num),
        take=pres_verb(("take", "takes"), num),
        drink=pres_verb(("drink", "drinks"), num),
        have=pres_verb(("have", "has"), num),
        need=pres_verb(("need", "needs"), num),
    )
    w = w_t.format(**kw)
    c = c_t.format(**kw)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, key, ctx


def gen_awkward_request(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    drink_bare, drink_a = rng.choice(CAFE_DRINKS)
    food_bare, food_a = rng.choice(CAFE_FOODS)
    mode = rng.randrange(6)
    if mode == 0:
        w = rng.choice([f"I want {drink_a}.", f"I want a cofe.", f"I want {drink_bare}."])
        c = rng.choice([f"I'd like {drink_a}, please.", f"Could I have {drink_a}, please?"])
        if "cofe" in w:
            c = "I'd like a coffee, please."
        return w, c, "want_order", "coffee_shop"
    if mode == 1:
        w = f"Give me {drink_a}."
        c = f"Could I have {drink_a}, please?"
    elif mode == 2:
        w = f"I take {food_a} and {drink_a}."
        c = f"I'll have {food_a} and {drink_a}, please."
    elif mode == 3:
        w = f"For me {drink_a}."
        c = f"I'd like {drink_a}, please."
    elif mode == 4:
        w = f"Bring me the {rng.choice(['menu', 'receipt', 'bill', 'sugar', 'water'])}."
        c = w.replace("Bring me", "Could you bring me")[:-1] + ", please?"
    else:
        place = rng.choice(PLACES)
        w = f"Tell me where is the {place}."
        c = f"Could you tell me where the {place} is?"
        return w, c, "blunt_dir", "asking_directions"
    w, c = decorate(rng, split, "s", w, c)
    return w, c, "blunt_order", "coffee_shop"


CALQUE_ITEMS = [
    ("{subj} very {like} {obj}.", "{subj} really {like} {obj}.", "very_like", "daily_conversation"),
    ("{subj} {have} {age} years old.", "{subj} {be} {age} years old.", "years_old", "daily_conversation"),
    ("{subj} from Vietnam.", "{subj} {be} from Vietnam.", "from_vn", "daily_conversation"),
    ("You eat lunch already?", "Have you eaten lunch yet?", "eat_already", "daily_conversation"),
    ("How much price is this {item}?", "How much is this {item}?", "much_price", "coffee_shop"),
    ("How many cost for {drink_a}?", "How much does {drink_a} cost?", "many_cost", "coffee_shop"),
    ("We have homework many this week.", "We have a lot of homework this week.", "hw_many", "science_project"),
    ("{subj} bought {art_n} {noun} {adj} yesterday.", "{subj} bought {art_a} {adj} {noun} yesterday.", "noun_adj", "daily_conversation"),
    ("{subj} {speak} English very good.", "{subj} {speak} English very well.", "speak_good", "ielts_part3"),
    ("{subj} study hardly for the exam.", "{subj} study hard for the exam.", "study_hardly", "career_orientation"),
]


def gen_calque(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key, ctx = rng.choice(CALQUE_ITEMS)
    subj, num = pick_subj(rng, split)
    _, drink_a = rng.choice(CAFE_DRINKS)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    obj = rng.choice(["iced coffee", "science", "music", "badminton", "math", "street food"])
    w = w_t.format(
        subj=cap(subj), like=pres_verb(("like", "likes"), num), obj=obj,
        have="has" if num == "sg" else "have", age=rng.randint(15, 22),
        item=noun, drink_a=drink_a, art_n=art(noun), noun=noun, adj=adj,
        speak=pres_verb(("speak", "speaks"), num),
    )
    c = c_t.format(
        subj=cap(subj), like=pres_verb(("like", "likes"), num), obj=obj,
        be=be_pres(subj, num), age=rng.randint(15, 22),
        item=noun, drink_a=drink_a, art_a=art(adj), noun=noun, adj=adj,
        speak=pres_verb(("speak", "speaks"), num),
    )
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, ctx


SLANG_PAIRS = [
    ("Yo, gimme {drink_a} near the {place} real quick.", "Hi, could I get {drink_a} near the {place}, please?", "coffee_shop"),
    ("Bruh, where u at? Tell {name} the way to the {place}.", "Excuse me, could you tell {name} the way to the {place}?", "asking_directions"),
    ("{name} dunno what the teacher wants for the {noun} tbh.", "{name} isn't sure what the teacher expects for the {noun}.", "science_project"),
    ("Plz lemme know asap if {name} wanna check the {noun}.", "Please let me know soon if {name} wants to check the {noun}.", "science_project"),
    ("Thx bro, that {drink} from the {place} slaps!", "Thanks very much, that {drink} from the {place} is great!", "coffee_shop"),
    ("Nah, {name} ain't got no cash for {drink_a}.", "No, {name} doesn't have any cash for {drink_a}.", "coffee_shop"),
    ("Gonna grab some {food} near the {place}, ya comin?", "I'm going to get some {food} near the {place}; are you coming?", "daily_conversation"),
]


def gen_too_informal(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, ctx = rng.choice(SLANG_PAIRS)
    drink, drink_a = rng.choice(CAFE_DRINKS)
    food, _ = rng.choice(CAFE_FOODS)
    place = rng.choice(PLACES)
    name = rng.choice(NAMES[split])
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    w = w_t.format(drink=drink, drink_a=drink_a, food=food, place=place, name=name, noun=noun)
    c = c_t.format(drink=drink, drink_a=drink_a, food=food, place=place, name=name, noun=noun)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, "slang", ctx


TOO_FORMAL_PAIRS = [
    ("Henceforth, {name} shall partake of {drink_a} at this {place}.", "{name} will have {drink_a} at this {place}, please.", "coffee_shop"),
    ("Kindly bestow upon {name} {drink_a} and a {noun} without delay.", "Could {name} have {drink_a} and a {noun}, please?", "coffee_shop"),
    ("Pray tell, whither lies the nearest {place} from this {noun} shop?", "Excuse me, where is the nearest {place} from here?", "asking_directions"),
    ("Thou art exceedingly gracious in guiding {name} to the {place}.", "Thank you for helping {name} find the {place}.", "asking_directions"),
    ("{name} hereby submits concurrence regarding our {adj} {noun}.", "{name} agrees with our plan for the {adj} {noun}.", "science_project"),
]


def gen_too_formal(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, ctx = rng.choice(TOO_FORMAL_PAIRS)
    _, drink_a = rng.choice(CAFE_DRINKS)
    place = rng.choice(PLACES)
    name = rng.choice(NAMES[split])
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    w = w_t.format(drink_a=drink_a, place=place, name=name, noun=noun, adj=adj)
    c = c_t.format(drink_a=drink_a, place=place, name=name, noun=noun, adj=adj)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, "archaic", ctx


PLEONASM_PAIRS = [
    ("Please return back the {adj} {noun} to {name} tomorrow.", "Please return the {adj} {noun} to {name} tomorrow.", "return_back"),
    ("Could you repeat that {noun} question again for {name}?", "Could you repeat that {noun} question for {name}?", "repeat_again"),
    ("{subj} entered inside the {place} with {name} together.", "{subj} entered the {place} with {name}.", "enter_inside"),
    ("Please reply back to {name}'s message about the {place}.", "Please reply to {name}'s message about the {place}.", "reply_back"),
    ("Let's discuss about our {adj} {noun} near the {place}.", "Let's discuss our {adj} {noun} near the {place}.", "discuss_about"),
    ("The {place} gave {name} a free gift with {drink_a}.", "The {place} gave {name} a gift with {drink_a}.", "free_gift"),
    ("{subj} must combine together the {noun} and the chart.", "{subj} must combine the {noun} and the chart.", "combine_together"),
    ("This new {noun} from the {place} is more better than before.", "This new {noun} from the {place} is better than before.", "more_better"),
]


def gen_pleonasm(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key = rng.choice(PLEONASM_PAIRS)
    subj, _ = pick_subj(rng, split)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    _, drink_a = rng.choice(CAFE_DRINKS)
    kw = dict(subj=cap(subj), name=name, place=place, noun=noun, adj=adj, drink_a=drink_a)
    w = w_t.format(**kw)
    c = c_t.format(**kw)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, "daily_conversation"


def gen_missing_content_word(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    be = be_pres(subj, num)
    mode = rng.randrange(4)
    if mode == 0:
        adj = rng.choice(["very happy", "really tired", "very busy", "so excited", "quite sure", "very helpful"])
        w = join_sent(subj, adj, rng.choice(["today", "right now", ""]))
        c = join_sent(subj, be, adj, rng.choice(["today", "right now", ""]))
        return w, c, "missing_be", "daily_conversation"
    if mode == 1:
        _, drink_a = rng.choice(CAFE_DRINKS)
        w = f"I {drink_a}, please."
        c = f"I would like {drink_a}, please."
        return w, c, "missing_verb", "coffee_shop"
    if mode == 2:
        place = rng.choice(PLACES)
        w = join_sent(subj, "to the", place, "every morning")
        c = join_sent(subj, pres_verb(("walk", "walks"), num), "to the", place, "every morning")
        return w, c, "missing_main_verb", "asking_directions"
    w = join_sent("The coffee", "really delicious today")
    c = join_sent("The coffee is", "really delicious today")
    return w, c, "missing_copula", "coffee_shop"


IDIOM_ERRORS = [
    ("In the other hand, {name} thinks the {place} helps students.", "On the other hand, {name} thinks the {place} helps students.", "other_hand", "ielts_part3"),
    ("By my opinion, a good {noun} matters near the {place}.", "In my opinion, a good {noun} matters near the {place}.", "my_opinion", "science_project"),
    ("From my view of point, the {place} is essential for {name}.", "From my point of view, the {place} is essential for {name}.", "pov", "ielts_part3"),
    ("{subj} should take care about the {adj} {noun}.", "{subj} should take care of the {adj} {noun}.", "take_care", "ielts_part3"),
    ("{name} will make a small party near the {place}.", "{name} will have a small party near the {place}.", "make_party", "daily_conversation"),
    ("Thank you {name}, you are welcome to my pleasure.", "Thank you {name}, it's my pleasure.", "pleasure", "daily_conversation"),
    ("At the final of the day, {name} finished the {noun}.", "At the end of the day, {name} finished the {noun}.", "end_day", "career_orientation"),
]


def gen_idiom_error(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key, ctx = rng.choice(IDIOM_ERRORS)
    subj, _ = pick_subj(rng, split)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    kw = dict(subj=cap(subj), name=name, place=place, noun=noun, adj=adj)
    w = w_t.format(**kw)
    c = c_t.format(**kw)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, key, ctx


QUANTIFIER_ERRORS = [
    ("How many money does {drink_a} at the {place} cost?", "How much money does {drink_a} at the {place} cost?", "many_money", "coffee_shop"),
    ("{name} doesn't have many time to finish the {noun}.", "{name} doesn't have much time to finish the {noun}.", "many_time", "science_project"),
    ("There are too much people inside the {place} right now.", "There are too many people inside the {place} right now.", "much_people", "coffee_shop"),
    ("{name} gave me a few advice about the {noun}.", "{name} gave me a little advice about the {noun}.", "few_advice", "career_orientation"),
    ("{name} needs two cup of {drink} at the {place}.", "{name} needs two cups of {drink} at the {place}.", "two_cup", "coffee_shop"),
    ("There are less {pl_noun} at the {place} today.", "There are fewer {pl_noun} at the {place} today.", "less_students", "daily_conversation"),
    ("Can {name} have a little {pl_noun} near the {place}?", "Can {name} have a few {pl_noun} near the {place}?", "little_packets", "coffee_shop"),
]


def gen_wrong_quantifier(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key, ctx = rng.choice(QUANTIFIER_ERRORS)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, pl_noun = rng.choice(COUNTABLE_NOUNS)
    drink, drink_a = rng.choice(CAFE_DRINKS)
    kw = dict(name=name, place=place, noun=noun, pl_noun=pl_noun, drink=drink, drink_a=drink_a)
    w = w_t.format(**kw)
    c = c_t.format(**kw)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, ctx


def gen_sva(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    v = rng.choice([x for x in VERBS if x[2] != x[0]])
    comp = rng.choice(v[5])
    mode = rng.randrange(4)
    if mode == 0:
        subj, _ = pick_subj(rng, split, "sg")
        c = join_sent(subj, v[1], comp, pick_time_hab(rng, split))
        w = join_sent(subj, v[0], comp, pick_time_hab(rng, split))
    elif mode == 1:
        subj, _ = pick_subj(rng, split, "pl")
        if subj == "I":
            subj = "they"
        c = join_sent(subj, v[0], comp, pick_time_hab(rng, split))
        w = join_sent(subj, v[1], comp, pick_time_hab(rng, split))
    elif mode == 2:
        subj, num = pick_subj(rng, split)
        good_aux, bad_aux = ("doesn't", "don't") if num == "sg" else ("don't", "doesn't")
        c = join_sent(subj, good_aux, v[0], comp)
        w = join_sent(subj, bad_aux, v[0], comp)
    else:
        _, pl_n = rng.choice(COUNTABLE_NOUNS)
        place = rng.choice(PLACES)
        c = join_sent("there are many", pl_n, "near the", place)
        w = join_sent("there is many", pl_n, "near the", place)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, v[0], "daily_conversation"


def gen_wrong_tense_past_present(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    v = rng.choice([x for x in VERBS if x[2] != x[0]])
    comp = rng.choice(v[5])
    subj, num = pick_subj(rng, split)
    if rng.random() < 0.5:
        c = join_sent(subj, "will", v[0], comp, "tomorrow")
        w = join_sent(subj, v[2], comp, "tomorrow")
    else:
        c = join_sent("Every day,", subj, pres_verb(v, num), comp)
        w = join_sent("Every day,", subj, v[2], comp)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, v[0], "daily_conversation"


def gen_missing_past_marker(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    v = rng.choice([x for x in VERBS if x[2] != x[0]])
    comp = rng.choice(v[5])
    subj, _ = pick_subj(rng, split)
    t = pick_time_past(rng, split)
    if rng.random() < 0.5:
        c = join_sent(t + ",", subj, v[2], comp)
        w = join_sent(t + ",", subj, v[0], comp)
    else:
        c = join_sent(subj, v[2], comp, t)
        w = join_sent(subj, v[0], comp, t)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, v[0], "ielts_part2"


STATIVE_VERBS = [
    ("know", "knows", "knowing", "the answer"),
    ("want", "wants", "wanting", "an iced coffee"),
    ("like", "likes", "liking", "green tea"),
    ("love", "loves", "loving", "science"),
    ("need", "needs", "needing", "some water"),
    ("understand", "understands", "understanding", "this question"),
    ("belong", "belongs", "belonging", "to the club"),
    ("prefer", "prefers", "preferring", "hot tea"),
]


def gen_wrong_aspect(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    base, s3, prog, obj = rng.choice(STATIVE_VERBS)
    subj, num = pick_subj(rng, split)
    be = be_pres(subj, num)
    c = join_sent(subj, s3 if num == "sg" else base, obj, "right now")
    w = join_sent(subj, be, prog, obj, "right now")
    w, c = decorate(rng, split, "s", w, c)
    return w, c, base, "daily_conversation"


def gen_missing_auxiliary(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    v = rng.choice(VERBS)
    comp = rng.choice(v[5])
    subj, num = pick_subj(rng, split)
    if subj == "I":
        subj, num = "you", "pl"
    mode = rng.randrange(3)
    if mode == 0:
        wh = rng.choice(["where", "why", "when"])
        c = join_sent(wh, be_pres(subj, num), subj, v[4], "now", end="?")
        w = join_sent(wh, subj, v[4], "now", end="?")
    elif mode == 1:
        aux = "does" if num == "sg" else "do"
        c = join_sent("What", aux, subj, v[0], "after class", end="?")
        w = join_sent("What", subj, v[0], "after class", end="?")
    else:
        aux = "has" if num == "sg" else "have"
        c = join_sent(subj, aux, "been studying English for two years")
        w = join_sent(subj, "been studying English for two years")
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, v[0], "daily_conversation"


def gen_wrong_verb_after_aux_modal(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    v = rng.choice([x for x in VERBS if x[2] != x[0]])
    comp = rng.choice(v[5])
    subj, num = pick_subj(rng, split)
    mode = rng.randrange(3)
    if mode == 0:
        c = join_sent(subj, "didn't", v[0], comp, "yesterday")
        w = join_sent(subj, "didn't", v[2], comp, "yesterday")
    elif mode == 1:
        mod = rng.choice(["can", "will", "should", "must", "could"])
        c = join_sent(subj, mod, v[0], comp)
        w = join_sent(subj, mod, rng.choice(["to " + v[0], v[1], v[2]]), comp)
    else:
        aux = "has" if num == "sg" else "have"
        c = join_sent(subj, aux, v[3], comp)
        w = join_sent(subj, aux, v[2] if v[2] != v[3] else v[0], comp)
        if w == c:
            w = join_sent(subj, "didn't", v[2], comp)
            c = join_sent(subj, "didn't", v[0], comp)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, v[0], "daily_conversation"


GERUND_VERBS = [("enjoy", "enjoys", "enjoyed"), ("finish", "finishes", "finished"), ("practice", "practices", "practiced"), ("avoid", "avoids", "avoided"), ("suggest", "suggests", "suggested")]
INF_VERBS = [("want", "wants", "wanted"), ("decide", "decides", "decided"), ("hope", "hopes", "hoped"), ("plan", "plans", "planned"), ("learn", "learns", "learned")]


def gen_gerund_vs_infinitive(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    v2 = rng.choice(VERBS)
    comp = rng.choice(v2[5])
    if rng.random() < 0.5:
        gv = rng.choice(GERUND_VERBS)
        c = join_sent(subj, gv[1] if num == "sg" else gv[0], v2[4], comp)
        w = join_sent(subj, gv[1] if num == "sg" else gv[0], "to", v2[0], comp)
    else:
        iv = rng.choice(INF_VERBS)
        c = join_sent(subj, iv[1] if num == "sg" else iv[0], "to", v2[0], comp)
        w = join_sent(subj, iv[1] if num == "sg" else iv[0], v2[4], comp)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, v2[0], "daily_conversation"


PASSIVE_VERBS = [
    ("The {adj} {noun}", "was", "written", "wrote", "by {name}"),
    ("The {drink}", "was", "made", "make", "at the {place}"),
    ("This {adj} {noun}", "can be", "completed", "complete", "by {name}"),
    ("The water filter", "is", "built", "build", "by {name} at the {place}"),
    ("The {food}", "was", "eaten", "ate", "before noon by {name}"),
    ("The {noun}", "was", "checked", "check", "near the {place}"),
    ("These {pl_noun}", "were", "taken", "took", "by {name} at the {place}"),
]


def gen_passive_active(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj_t, aux, pp, bad_v, tail_t = rng.choice(PASSIVE_VERBS)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, pl_noun = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    drink, _ = rng.choice(CAFE_DRINKS)
    food, _ = rng.choice(CAFE_FOODS)
    kw = dict(name=name, place=place, noun=noun, pl_noun=pl_noun, adj=adj, drink=drink, food=food)
    subj = subj_t.format(**kw)
    tail = tail_t.format(**kw)
    if aux == "can be":
        c = join_sent(subj, "can be", pp, tail)
        w = join_sent(subj, "can", bad_v, tail)
    else:
        c = join_sent(subj, aux, pp, tail)
        w = join_sent(subj, aux, bad_v, tail)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, pp, "science_project"


MODAL_ERRORS = [
    ("You must give {name} {drink_a} at the {place} now.", "Could {name} have {drink_a} at the {place}, please?", "must_polite", "coffee_shop"),
    ("{subj} must to finish the {adj} {noun} today.", "{subj} must finish the {adj} {noun} today.", "must_to", "science_project"),
    ("{name} would can help you with the {adj} {noun}.", "{name} could help you with the {adj} {noun}.", "would_can", "science_project"),
    ("{name} should to review the {noun} near the {place}.", "{name} should review the {noun} near the {place}.", "should_to", "career_orientation"),
    ("Can {name} must sign the {noun} at the {place}?", "Does {name} need to sign the {noun} at the {place}?", "can_must", "daily_conversation"),
]


def gen_modal_error(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key, ctx = rng.choice(MODAL_ERRORS)
    subj, _ = pick_subj(rng, split)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    _, drink_a = rng.choice(CAFE_DRINKS)
    kw = dict(subj=cap(subj), name=name, place=place, noun=noun, adj=adj, drink_a=drink_a)
    w = w_t.format(**kw)
    c = c_t.format(**kw)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, key, ctx


CONDITIONAL_ERRORS = [
    ("If I will see {name} near the {place}, I will bring the {noun}.", "If I see {name} near the {place}, I will bring the {noun}.", "if_will"),
    ("If I was {name}, I would study near the {place}.", "If I were {name}, I would study near the {place}.", "if_was"),
    ("If {name} would check the {noun}, we would finish faster.", "If {name} checked the {noun}, we would finish faster.", "if_would"),
    ("If it will rain at the {place}, {name} will stay inside.", "If it rains at the {place}, {name} will stay inside.", "if_rain"),
    ("If {name} had more time yesterday, {name} would help with the {noun}.", "If {name} had had more time yesterday, {name} would have helped with the {noun}.", "if_past"),
]


def gen_conditional(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    w_t, c_t, key = rng.choice(CONDITIONAL_ERRORS)
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    noun, _ = rng.choice(COUNTABLE_NOUNS)
    w = w_t.format(name=name, place=place, noun=noun)
    c = c_t.format(name=name, place=place, noun=noun)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, key, "ielts_part3"


def gen_missing_article(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(ADJECTIVES)
    if rng.random() < 0.55:
        v = rng.choice([("want", "wants", "wanted"), ("need", "needs", "needed"), ("bought", "bought", "bought"), ("found", "finds", "found")])
        verb_f = v[1] if num == "sg" else v[0]
        use_adj = adj if rng.random() < 0.5 else ""
        head = use_adj or sg
        c = join_sent(subj, verb_f, art(head), use_adj, sg)
        w = join_sent(subj, verb_f, use_adj, sg)
    else:
        place = rng.choice(PLACES)
        c = join_sent(subj, pres_verb(("go", "goes"), num), "to the", place)
        w = join_sent(subj, pres_verb(("go", "goes"), num), "to", place)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "daily_conversation"


def gen_wrong_article(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    mode = rng.randrange(3)
    if mode == 0:
        sg, _ = rng.choice(COUNTABLE_NOUNS)
        good_a = art(sg)
        bad_a = "an" if good_a == "a" else "a"
        c = join_sent(subj, "bought", good_a, sg, "yesterday")
        w = join_sent(subj, "bought", bad_a, sg, "yesterday")
        return w, c, sg, "daily_conversation"
    if mode == 1:
        uncount = rng.choice(["milk", "coffee", "water", "advice", "homework", "sugar", "music", "information"])
        c = join_sent(subj, pres_verb(("need", "needs"), num), uncount)
        w = join_sent(subj, pres_verb(("need", "needs"), num), art(uncount), uncount)
        return w, c, uncount, "coffee_shop"
    proper = rng.choice(["Vietnam", "Hanoi", "breakfast", "lunch", "English", "school"])
    c = join_sent(subj, "went to", proper) if proper in {"Vietnam", "Hanoi", "school"} else join_sent(subj, "had", proper, "at seven")
    w = c.replace(proper, "the " + proper, 1)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, proper, "daily_conversation"


def gen_plural_omission(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    sg, pl = rng.choice(COUNTABLE_NOUNS)
    q = rng.choice(["two", "three", "four", "many", "several", "a few", "five"])
    verb = rng.choice([("need", "needs"), ("bought", "bought"), ("have", "has"), ("found", "found"), ("saw", "saw")])
    vf = verb[1] if num == "sg" else verb[0]
    c = join_sent(subj, vf, q, pl)
    w = join_sent(subj, vf, q, sg)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "daily_conversation"


UNCOUNTABLE_BAD_PLURALS = [
    ("information", "informations"), ("advice", "advices"), ("homework", "homeworks"),
    ("furniture", "furnitures"), ("equipment", "equipments"), ("knowledge", "knowledges"),
    ("luggage", "luggages"), ("research", "researches"), ("vocabulary", "vocabularies"),
]


def gen_uncountable_pluralized(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    good, bad = rng.choice(UNCOUNTABLE_BAD_PLURALS)
    subj, num = pick_subj(rng, split)
    vf = pres_verb(("need", "needs"), num) if rng.random() < 0.5 else "found"
    c = join_sent(subj, vf, "some", good, "for the project")
    w = join_sent(subj, vf, "some", bad, "for the project")
    w, c = decorate(rng, split, "s", w, c)
    return w, c, good, "science_project"


def gen_pronoun_case(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    mode = rng.randrange(5)
    if mode == 0:
        w = f"Me and {name} went to the {place}."
        c = f"{name} and I went to the {place}."
    elif mode == 1:
        adj = rng.choice(ADJECTIVES)
        w = f"Him is very {adj} in class."
        c = f"He is very {adj} in class."
    elif mode == 2:
        _, drink_a = rng.choice(CAFE_DRINKS)
        w = f"Her ordered {drink_a} at the counter."
        c = f"She ordered {drink_a} at the counter."
    elif mode == 3:
        w = f"Please pass the {sg} to I."
        c = f"Please pass the {sg} to me."
    else:
        w = f"Them are working on the {sg} right now."
        c = f"They are working on the {sg} right now."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, f"pron_case_{mode}", "daily_conversation"


def gen_possessive_error(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    mode = rng.randrange(3)
    if mode == 0:
        poss, of = rng.choice([("my", "of me"), ("his", "of him"), ("her", "of her"), ("our", "of us"), ("their", "of them")])
        c = join_sent(name, "borrowed", poss, sg, "yesterday")
        w = join_sent(name, "borrowed", "the", sg, of, "yesterday")
    elif mode == 1:
        c = join_sent("That is", name + "'s", sg)
        w = join_sent("That is the", sg, "of", name)
    else:
        c = join_sent("My friend's", sg, "is on the table")
        w = join_sent("My friend", sg, "is on the table")
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "daily_conversation"


def gen_pronoun_reference(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    n1, n2 = rng.sample(NAMES[split], 2)
    sg, pl = rng.choice(COUNTABLE_NOUNS)
    mode = rng.randrange(3)
    if mode == 0:
        w = f"{n1} told {n2} that he forgot the {sg}."
        c = f'{n1} told {n2}, "I forgot the {sg}."'
    elif mode == 1:
        w = f"A student should always bring its {sg} to class."
        c = f"A student should always bring their {sg} to class."
    else:
        w = f"Everyone left their {pl} near the {rng.choice(PLACES)}, and it broke."
        c = f"Everyone left their {pl} near the {rng.choice(PLACES)}, and one of them broke."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "ielts_part2"


def gen_demonstrative_determiner(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    sg, pl = rng.choice(COUNTABLE_NOUNS)
    subj, num = pick_subj(rng, split)
    mode = rng.randrange(3)
    if mode == 0:
        d_good, d_bad = rng.choice([("these", "this"), ("those", "that")])
        c = join_sent(subj, pres_verb(("like", "likes"), num), d_good, pl)
        w = join_sent(subj, pres_verb(("like", "likes"), num), d_bad, pl)
    elif mode == 1:
        d_good, d_bad = rng.choice([("this", "these"), ("that", "those")])
        c = join_sent(subj, pres_verb(("need", "needs"), num), d_good, sg)
        w = join_sent(subj, pres_verb(("need", "needs"), num), d_bad, sg)
    else:
        c = join_sent("We don't have any", pl, "left")
        w = join_sent("We don't have some", pl, "left")
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "daily_conversation"


def gen_reflexive_pronoun(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    mode = rng.randrange(4)
    if mode == 0:
        w = f"I hurt me while fixing the {sg}."
        c = f"I hurt myself while fixing the {sg}."
    elif mode == 1:
        w = f"{name} built the {sg} by hisself."
        c = f"{name} built the {sg} by himself."
    elif mode == 2:
        subj, _ = pick_subj(rng, split, "pl")
        if subj == "I":
            subj = "They"
        w = f"{cap(subj)} prepared the {sg} by theirselves."
        c = f"{cap(subj)} prepared the {sg} by themselves."
    else:
        w = f"{name} looked at her in the {rng.choice(PLACES)} mirror."
        c = f"{name} looked at herself in the {rng.choice(PLACES)} mirror."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "daily_conversation"


def gen_relative_pronoun(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    place = rng.choice(PLACES)
    adj = rng.choice(ADJECTIVES)
    mode = rng.randrange(4)
    if mode == 0:
        w = f"The person which helped {name} was very {adj}."
        c = f"The person who helped {name} was very {adj}."
    elif mode == 1:
        w = f"The {sg} who {name} bought yesterday is {adj}."
        c = f"The {sg} which {name} bought yesterday is {adj}."
    elif mode == 2:
        w = f"That is the {place} which {name} usually studies."
        c = f"That is the {place} where {name} usually studies."
    else:
        w = f"The student which {sg} was lost felt worried."
        c = f"The student whose {sg} was lost felt worried."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "daily_conversation"


def gen_wrong_prep_time_place(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    prep, obj, wrongs = rng.choice([
        ("on", "Monday", "in at"), ("on", "Friday morning", "in at"), ("on", "Sunday", "in at"),
        ("in", "the morning", "at on"), ("in", "the afternoon", "at on"), ("in", "January", "on at"),
        ("at", "seven o'clock", "in on"), ("at", "night", "in on"), ("at", "the bus stop", "in on"),
        ("on", "the left", "in at"), ("on", "the right", "in at"), ("at", "the traffic light", "in on"),
    ])
    bad = rng.choice(wrongs.split())
    if obj in {"Monday", "Friday morning", "Sunday", "seven o'clock", "January"}:
        lead = rng.choice(["The class starts", "Our team meets", "I arrive at school"])
    elif obj in {"the morning", "the afternoon", "night"}:
        lead = rng.choice(["I drink iced coffee", "We study English", "She reads books"])
    else:
        lead = rng.choice(["Turn", "Wait", "The coffee shop is"])
    c = join_sent(lead, prep, obj)
    w = join_sent(lead, bad, obj)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, obj, "asking_directions"


VERB_ADJ_PREP_PAIRS = [
    ("interested", "in", "on about", "be", ["robotics", "science", "history", "music"]),
    ("good", "at", "in on", "be", ["math", "chess", "public speaking", "cooking"]),
    ("afraid", "of", "from with", "be", ["big dogs", "making mistakes", "the dark"]),
    ("depend", "on", "of in", "v", ["the weather", "online maps", "teamwork"]),
    ("arrive", "at", "to in", "v", ["the station", "school", "the cafe"]),
    ("different", "from", "with of", "be", ["the old plan", "other cafes", "my guess"]),
    ("proud", "of", "about for", "be", ["our project", "my sister", "the result"]),
    ("married", "to", "with of", "be", ["a doctor", "an engineer", "a teacher"]),
]


def gen_wrong_prep_colloc(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    head, prep, wrongs, kind_v, objs = rng.choice(VERB_ADJ_PREP_PAIRS)
    subj, num = pick_subj(rng, split)
    obj = rng.choice(objs)
    bad = rng.choice(wrongs.split())
    if kind_v == "be":
        lead = f"{subj} {be_pres(subj, num)} {head}"
    else:
        lead = f"{subj} {pres_verb((head, head + 's'), num)}"
    c = join_sent(lead, prep, obj)
    w = join_sent(lead, bad, obj)
    w, c = decorate(rng, split, "s", w, c)
    return w, c, head, "daily_conversation"


def gen_missing_or_extra_prep(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    mode = rng.randrange(4)
    if mode == 0:
        obj = rng.choice(["music", "podcasts", "the teacher", "English songs"])
        c = join_sent(subj, pres_verb(("listen", "listens"), num), "to", obj)
        w = join_sent(subj, pres_verb(("listen", "listens"), num), obj)
    elif mode == 1:
        obj = rng.choice(["the bus", "my friend", "the train", "the barista"])
        c = join_sent(subj, pres_verb(("wait", "waits"), num), "for", obj)
        w = join_sent(subj, pres_verb(("wait", "waits"), num), obj)
    elif mode == 2:
        c = join_sent(subj, "went home after school")
        w = join_sent(subj, "went to home after school")
    else:
        c = join_sent("Please explain", rng.choice(["this rule", "the route"]), "to me")
        w = join_sent("Please explain me", rng.choice(["this rule", "the route"]))
    w, c = decorate(rng, split, "s", w, c)
    return w, c, "prep_ins_del", "daily_conversation"


def gen_question_inversion(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    mode = rng.randrange(4)
    if mode == 0:
        subj, num = pick_subj(rng, split)
        if subj == "I":
            subj, num = "you", "pl"
        v = rng.choice(VERBS)
        wh = rng.choice(["Where", "When", "Why"])
        c = join_sent(wh, be_pres(subj, num), subj, v[4], end="?")
        w = join_sent(wh, subj, be_pres(subj, num), v[4], end="?")
    elif mode == 1:
        place = rng.choice(PLACES)
        c = f"Could you tell me where the {place} is?"
        w = f"Could you tell me where is the {place}?"
    elif mode == 2:
        word = rng.choice(["hypothesis", "sustainability", "espresso", "calque"])
        c = f"What does {word} mean?"
        w = f"What means {word}?"
    else:
        item = rng.choice(["coffee", "latte", "sandwich", "ticket"])
        c = f"How much does this {item} cost?"
        w = f"How much this {item} costs?"
    w, c = decorate(rng, split, "q", w, c)
    return w, c, "inversion", "asking_directions"


def gen_adverb_modifier_placement(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    v = rng.choice(VERBS)
    comp = rng.choice(v[5])
    mode = rng.randrange(3)
    if mode == 0:
        adv = rng.choice(["always", "usually", "often", "never"])
        c = join_sent(subj, adv, pres_verb(v, num), comp)
        w = join_sent(subj, pres_verb(v, num), comp, adv)
    elif mode == 1:
        c = join_sent(subj, v[2], comp, "yesterday")
        w = join_sent(subj, "yesterday", v[2], comp)
    else:
        c = join_sent(subj, pres_verb(("speak", "speaks"), num), "English very well")
        w = join_sent(subj, pres_verb(("speak", "speaks"), num), "very well English")
    w, c = decorate(rng, split, "s", w, c)
    return w, c, "adv_place", "daily_conversation"


def gen_run_on_comma_splice(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    _, drink_a = rng.choice(CAFE_DRINKS)
    adj = rng.choice(["delicious", "refreshing", "popular", "affordable", "warm"])
    c = f"{cap(subj)} {pres_verb(('like', 'likes'), num)} {drink_a} because it is {adj}."
    if rng.random() < 0.5:
        w = f"{cap(subj)} {pres_verb(('like', 'likes'), num)} {drink_a}, it is {adj}."
    else:
        w = f"{cap(subj)} {pres_verb(('like', 'likes'), num)} {drink_a} it is {adj}."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, "comma_splice", "coffee_shop"


def gen_sentence_fragment(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    v = rng.choice(VERBS)
    comp = rng.choice(v[5])
    _, drink_a = rng.choice(CAFE_DRINKS)
    place = rng.choice(PLACES)
    mode = rng.randrange(4)
    if mode == 0:
        w = f"Because {subj} wanted {drink_a}."
        c = f"{cap(subj)} went to the {place} because {subj} wanted {drink_a}."
    elif mode == 1:
        w = f"Although {subj} {v[2]} {comp}."
        c = f"Although {subj} {v[2]} {comp}, {subj} still finished on time."
    elif mode == 2:
        adj = rng.choice(ADJECTIVES)
        sg, _ = rng.choice(COUNTABLE_NOUNS)
        w = f"Which is very {adj} for students."
        c = f"That {sg} is very {adj} for students."
    else:
        w = f"When {subj} went to the {place} yesterday."
        c = f"{cap(subj)} met a friend when {subj} went to the {place} yesterday."
    return w, c, v[0], "ielts_part2"


def gen_negation_error(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    mode = rng.randrange(3)
    if mode == 0:
        noun = rng.choice(["cash", "sugar", "time", "milk", "homework", "questions"])
        c = join_sent(subj, "doesn't" if num == "sg" else "don't", "have any", noun)
        w = join_sent(subj, "doesn't" if num == "sg" else "don't", "have no", noun)
    elif mode == 1:
        v = rng.choice(["like", "know", "want", "need", "have"])
        comp = rng.choice(["coffee", "the answer", "sugar", "more ice", "help"])
        c = join_sent(subj, "doesn't" if num == "sg" else "don't", v, comp)
        w = join_sent(subj, "no", v, comp)
    else:
        v = rng.choice(["know", "agree", "understand", "remember"])
        c = join_sent(subj, "doesn't" if num == "sg" else "don't", v, "that")
        w = join_sent(subj, "not", v, "that")
    w, c = decorate(rng, split, "s", w, c)
    return w, c, "negation", "daily_conversation"


def gen_conjunction_error(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    v = rng.choice(VERBS)
    comp = rng.choice(v[5])
    place = rng.choice(PLACES)
    adj = rng.choice(ADJECTIVES)
    mode = rng.randrange(4)
    if mode == 0:
        w = f"Because it was raining, so {subj} stayed at the {place}."
        c = f"Because it was raining, {subj} stayed at the {place}."
    elif mode == 1:
        w = f"Although the {rng.choice(COUNTABLE_NOUNS)[0]} was {adj}, but {subj} {v[2]} {comp}."
        c = f"Although the {rng.choice(COUNTABLE_NOUNS)[0]} was {adj}, {subj} {v[2]} {comp}."
    elif mode == 2:
        w = f"Despite of the noise at the {place}, {subj} {v[2]} {comp}."
        c = f"Despite the noise at the {place}, {subj} {v[2]} {comp}."
    else:
        w = f"In spite the bad weather, {subj} walked to the {place}."
        c = f"In spite of the bad weather, {subj} walked to the {place}."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, v[0], "ielts_part3"


COMP_ADJ = [
    ("fast", "faster", "fastest"), ("cheap", "cheaper", "cheapest"), ("good", "better", "best"),
    ("bad", "worse", "worst"), ("easy", "easier", "easiest"), ("big", "bigger", "biggest"),
    ("cold", "colder", "coldest"), ("hot", "hotter", "hottest"), ("tall", "taller", "tallest"),
]


def gen_comparative_superlative(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    base, comp, sup = rng.choice(COMP_ADJ)
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    item = rng.choice(["iced tea", "this bus route", "the new app", f"this {sg}", "the library"])
    if rng.random() < 0.6:
        c = f"{cap(item)} is {comp} than the old one."
        bad = rng.choice([f"more {base}", f"more {comp}", base + "er" if base in {"good", "bad"} else f"more {comp}"])
        w = f"{cap(item)} is {bad} than the old one."
    else:
        c = f"{cap(item)} is the {sup} option here."
        bad = rng.choice([f"most {base}", f"most {sup}", f"the {base}est" if base in {"good", "bad"} else f"most {sup}"])
        w = f"{cap(item)} is {bad} option here."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, base, "daily_conversation"


def gen_reported_speech(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    place = rng.choice(PLACES)
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    adj = rng.choice(["busy", "tired", "ready", "happy", "late"])
    mode = rng.randrange(4)
    if mode == 0:
        w = f"{name} asked me where do I study."
        c = f"{name} asked me where I studied."
    elif mode == 1:
        w = f"{name} told me that she is {adj} yesterday."
        c = f"{name} told me that she was {adj} yesterday."
    elif mode == 2:
        w = f"{name} asked where was the {place}."
        c = f"{name} asked where the {place} was."
    else:
        w = f"{name} asked did I finish the {sg}."
        c = f"{name} asked whether I had finished the {sg}."
    w, c = decorate(rng, split, "s", w, c)
    return w, c, sg, "ielts_part2"


def gen_phrasal_verb(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    subj, num = pick_subj(rng, split)
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    place = rng.choice(PLACES)
    mode = rng.randrange(5)
    if mode == 0:
        w = f"Please turn off it before leaving the {place}."
        c = f"Please turn it off before leaving the {place}."
    elif mode == 1:
        w = f"{cap(subj)} will pick up him from the {place}."
        c = f"{cap(subj)} will pick him up from the {place}."
    elif mode == 2:
        w = f"{cap(subj)} woke out early to clean the {sg}."
        c = f"{cap(subj)} woke up early to clean the {sg}."
    elif mode == 3:
        w = f"Can you fill out in this {sg} form?"
        c = f"Can you fill out this {sg} form?"
    else:
        w = f"We must look after for the {sg} carefully."
        c = f"We must look after the {sg} carefully."
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, sg, "daily_conversation"


def gen_tag_question(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    name = rng.choice(NAMES[split])
    _, drink_a = rng.choice(CAFE_DRINKS)
    place = rng.choice(PLACES)
    adj = rng.choice(ADJECTIVES)
    mode = rng.randrange(4)
    if mode == 0:
        w = f"You like {drink_a}, isn't it?"
        c = f"You like {drink_a}, don't you?"
    elif mode == 1:
        w = f"{name} is very {adj}, doesn't she?"
        c = f"{name} is very {adj}, isn't she?"
    elif mode == 2:
        w = f"{name} went to the {place}, didn't it?"
        c = f"{name} went to the {place}, didn't he?"
    else:
        w = f"Let's walk to the {place}, isn't it?"
        c = f"Let's walk to the {place}, shall we?"
    return w, c, f"tag_{mode}", "daily_conversation"


def gen_pragmatic_mismatch(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    place = rng.choice(PLACES)
    _, drink_a = rng.choice(CAFE_DRINKS)
    sg, _ = rng.choice(COUNTABLE_NOUNS)
    name = rng.choice(NAMES[split])
    adj = rng.choice(ADJECTIVES)
    mode = rng.randrange(4)
    if mode == 0:
        ctx = "coffee_shop"
        w = f"[{ctx}] {name}, turn left at the {place} near the {adj} {sg}."
        c = f"[{ctx}] {name}, I'd like {drink_a}, please."
    elif mode == 1:
        ctx = "asking_directions"
        w = f"[{ctx}] Yes {name}, I'd like {drink_a} with {adj} {sg}."
        c = f"[{ctx}] {name}, walk straight ahead past the {place}."
    elif mode == 2:
        ctx = "science_project"
        w = f"[{ctx}] {name}'s {adj} {sg} is iced and costs five dollars."
        c = f"[{ctx}] {name} can bring the {sg} for our water filter."
    else:
        ctx = "career_orientation"
        w = f"[{ctx}] The {place} sells {adj} croissants to {name} every morning."
        c = f"[{ctx}] {name} is interested in studying computer science and math."
    return w, c, f"prag_{mode}", ctx


DROPPED_CODA_PAIRS = [
    ("last", "las"), ("first", "firs"), ("best", "bes"), ("next", "nex"), ("most", "mos"),
    ("fast", "fas"), ("just", "jus"), ("hard", "har"), ("cold", "col"), ("good", "goo"),
    ("old", "ol"), ("lot", "lo"), ("kind", "kin"), ("world", "worl"), ("card", "car"),
    ("friend", "frend"), ("work", "wrok"), ("first", "frist"), ("second", "secon"),
    ("student", "studen"), ("breakfast", "breakfas"), ("restaurant", "restauran"),
    ("important", "importan"), ("different", "differen"), ("receipt", "receip"),
    ("iced", "ice"), ("fried", "fry"), ("used", "use"),
]


def gen_final_consonant_slip(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    good, bad = rng.choice(DROPPED_CODA_PAIRS)
    if good == "iced":
        drink = rng.choice(["coffee", "latte", "tea", "matcha", "americano"])
        c = f"Could I have an iced {drink}, please?"
        w = f"Could I have an ice {drink}, please?"
        return w, c, "iced", "coffee_shop"
    if good == "card":
        c = "Can I pay by card at the counter?"
        w = "Can I pay by car at the counter?"
        return w, c, "card", "coffee_shop"
    if good in {"last", "next"}:
        noun = rng.choice(["week", "Monday", "Friday", "month", "night"])
        c = f"We finished the science project {good} {noun}."
        w = f"We finished the science project {bad} {noun}."
        return w, c, good, "science_project"
    if good in {"first", "second"}:
        c = f"This is my {good} time ordering here."
        w = f"This is my {bad} time ordering here."
        return w, c, good, "coffee_shop"
    if good == "friend":
        name = rng.choice(NAMES[split])
        c = f"{name} is my best friend."
        w = f"{name} is my best {bad}."
        return w, c, good, "ielts_part2"
    if good == "cold":
        c = "Do you have any cold drinks today?"
        w = "Do you have any col drinks today?"
        return w, c, good, "coffee_shop"
    subj, num = pick_subj(rng, split)
    c = join_sent(subj, "thought", good, "was very", rng.choice(["useful", "important", "clear"])) if good == "work" else join_sent(subj, "said it is", good, "for everyone")
    if good not in c:
        c = f"We need the {good} before class."
    w = c.replace(good, bad, 1)
    w, c = decorate(rng, split, "q" if w.endswith("?") else "s", w, c)
    return w, c, good, "daily_conversation"


def gen_garbled_syntax(rng: random.Random, split: str) -> Tuple[str, str, str, str]:
    templates = [
        ("coffee want I morning every drink", "I want to drink coffee every morning.", "coffee_shop"),
        ("library go tomorrow she to will", "She will go to the library tomorrow.", "asking_directions"),
        ("very is this project science good", "This science project is very good.", "science_project"),
        ("latte iced please one me give", "Could I have one iced latte, please?", "coffee_shop"),
        ("station where bus is nearest tell", "Could you tell me where the nearest bus station is?", "asking_directions"),
        ("english practice every should we speaking day", "We should practice speaking English every day.", "career_orientation"),
    ]
    base_w, base_c, ctx = rng.choice(templates)
    words = base_w.split(" ")
    if rng.random() < 0.7:
        rng.shuffle(words)
        if words == base_c.lower().rstrip(".?!").split(" "):
            words.reverse()
    return " ".join(words), base_c, "garbled", ctx


GENERATORS: Dict[str, Callable[[random.Random, str], Tuple[str, str, str, str]]] = {
    "natural_phrasing": gen_natural_phrasing,
    "grammatically_valid_but_formal_or_stiff": gen_stiff_formal,
    "spelling_typo_single_char": gen_typo_single_char,
    "spelling_typo_transposition": gen_typo_transposition,
    "spelling_homophone_confusion": gen_homophone,
    "spelling_vowel_or_double_letter": gen_vowel_double,
    "capitalization_error": gen_capitalization,
    "punctuation_or_apostrophe_error": gen_punctuation_apostrophe,
    "non_word_or_gibberish": gen_non_word_gibberish,
    "code_switching_or_untranslated_l1": gen_code_switching,
    "wrong_word_choice_semantic": gen_wrong_word_choice,
    "unnatural_collocation": gen_unnatural_collocation,
    "awkward_request_or_ordering_phrasing": gen_awkward_request,
    "false_friend_or_literal_calque": gen_calque,
    "wrong_register_too_informal_or_slang": gen_too_informal,
    "wrong_register_too_formal": gen_too_formal,
    "redundant_wording_or_pleonasm": gen_pleonasm,
    "missing_key_content_word": gen_missing_content_word,
    "idiom_or_fixed_expression_error": gen_idiom_error,
    "wrong_quantifier_or_measure_word": gen_wrong_quantifier,
    "subject_verb_agreement_error": gen_sva,
    "wrong_tense_past_vs_present": gen_wrong_tense_past_present,
    "missing_past_tense_marker": gen_missing_past_marker,
    "wrong_continuous_vs_simple_aspect": gen_wrong_aspect,
    "missing_auxiliary_or_helping_verb": gen_missing_auxiliary,
    "wrong_verb_form_after_auxiliary_or_modal": gen_wrong_verb_after_aux_modal,
    "gerund_vs_infinitive_error": gen_gerund_vs_infinitive,
    "passive_vs_active_voice_error": gen_passive_active,
    "modal_verb_meaning_or_politeness_error": gen_modal_error,
    "conditional_or_hypothetical_error": gen_conditional,
    "missing_article_a_an_the": gen_missing_article,
    "superfluous_or_wrong_article": gen_wrong_article,
    "plural_s_omission_on_countable_noun": gen_plural_omission,
    "uncountable_noun_pluralized_or_counted": gen_uncountable_pluralized,
    "pronoun_case_or_form_error": gen_pronoun_case,
    "possessive_structure_error": gen_possessive_error,
    "pronoun_reference_or_antecedent_unclear": gen_pronoun_reference,
    "demonstrative_or_determiner_error": gen_demonstrative_determiner,
    "reflexive_pronoun_error": gen_reflexive_pronoun,
    "relative_pronoun_error": gen_relative_pronoun,
    "wrong_preposition_in_on_at_time_place": gen_wrong_prep_time_place,
    "wrong_preposition_with_verb_adj_noun": gen_wrong_prep_colloc,
    "missing_or_extra_preposition": gen_missing_or_extra_prep,
    "word_order_question_inversion_error": gen_question_inversion,
    "word_order_adverb_or_modifier_placement": gen_adverb_modifier_placement,
    "run_on_or_comma_splice": gen_run_on_comma_splice,
    "sentence_fragment_or_incomplete_thought": gen_sentence_fragment,
    "negation_error_double_or_wrong_do": gen_negation_error,
    "conjunction_or_connector_error": gen_conjunction_error,
    "comparative_or_superlative_error": gen_comparative_superlative,
    "reported_speech_backshift_or_order_error": gen_reported_speech,
    "phrasal_verb_particle_error": gen_phrasal_verb,
    "tag_question_error": gen_tag_question,
    "pragmatic_mismatch_off_topic_or_non_sequitur": gen_pragmatic_mismatch,
    "final_consonant_or_phonetic_spelling_slip": gen_final_consonant_slip,
    "ambiguous_or_garbled_syntax": gen_garbled_syntax,
}

assert set(GENERATORS.keys()) == set(LABELS_56), "Generator keys must match LABELS_56"


def class_quotas(total: int) -> Dict[str, int]:
    base, extra = divmod(total, len(LABELS_56))
    return {lbl: base + (1 if i < extra else 0) for i, lbl in enumerate(LABELS_56)}


def severity_for(label: str) -> str:
    if label in NON_ERROR_LABELS:
        return "none"
    if label in MINOR_SEVERITY_LABELS:
        return "minor"
    if label in MAJOR_SEVERITY_LABELS:
        return "major"
    return "moderate"


def make_row(
    idx_str: str,
    label: str,
    wrong: str,
    corrected: str,
    lemma: str,
    ctx: str,
    fold: int,
) -> dict:
    sev = severity_for(label)
    pause = 0 if label in NO_PAUSE_LABELS else 1
    if label == "natural_phrasing":
        err_span, cor_span = "", ""
        corrected = wrong
    elif label in {"non_word_or_gibberish", "code_switching_or_untranslated_l1", "pragmatic_mismatch_off_topic_or_non_sequitur"}:
        err_span, cor_span = wrong, corrected
    else:
        err_span, cor_span = minimal_span(wrong, corrected)
    return {
        "id": idx_str,
        "sentence": wrong,
        "corrected_sentence": corrected,
        "error_category": label,
        "error_span": err_span,
        "correction_span": cor_span,
        "severity": sev,
        "should_pause": pause,
        "scenario_context": ctx,
        "frame_id": f"v3_{label}|{lemma}",
        "fold": fold,
    }


def _surface_variants(rng: random.Random, split: str, label: str, wrong: str, corrected: str) -> Tuple[str, str]:
    """Add disjoint conversational framing/tags so every label scales cleanly to 1M+ samples."""
    if label in {"non_word_or_gibberish"}:
        return wrong, corrected
    if split == "train":
        tags_pre = [
            "Well, ", "Actually, ", "Honestly, ", "You know, ", "By the way, ", "So, ",
            "Right now, ", "In fact, ", "For me, ", "I mean, ", "As I said, ", "Look, ",
            "Frankly, ", "To be honest, ", "Believe me, ", "In our group, ", "Wait, ",
            "On Monday, ", "On Tuesday, ", "On Wednesday, ", "On Thursday, ", "On Friday, ",
        ]
        tags_post = [
            " right now", " today", " this week", " at school", " at home", " with friends",
            " before class", " after lunch", " this morning", " in class", " on weekdays",
            " at the cafe", " for the project", " before dinner", " after school", " every morning",
        ]
        speakers = [f"{n} said, " for n in NAMES["train"][:15]]
    else:
        tags_pre = [
            "Listen, ", "Truthfully, ", "Hmm, ", "Normally, ", "Basically, ",
            "Just so you know, ", "Usually, ", "Generally, ", "Actually speaking, ",
            "On Saturday, ", "On Sunday, ",
        ]
        tags_post = [
            " nowadays", " this semester", " after break", " in town", " on the weekend",
            " this afternoon", " before noon", " at the library", " during practice",
        ]
        speakers = [f"{n} said, " for n in NAMES["test"][:10]]

    if label != "capitalization_error" and rng.random() < 0.8:
        p = rng.choice(speakers if rng.random() < 0.4 else tags_pre)
        wrong = p + lower_first(wrong)
        corrected = p + lower_first(corrected)
    if rng.random() < 0.8 and wrong[-1] in ".?!" and label != "sentence_fragment_or_incomplete_thought":
        t = rng.choice(tags_post)
        if t.strip() not in wrong.lower():
            wrong = wrong[:-1] + t + wrong[-1]
            corrected = corrected[:-1] + t + corrected[-1]
    if rng.random() < 0.55 and wrong[-1] in ".?!":
        t2 = rng.choice([" actually", " really", " though", " today", " please"] if split == "train" else [" indeed", " too", " right"])
        if t2.strip() not in wrong.lower():
            wrong = wrong[:-1] + "," + t2 + wrong[-1]
            corrected = corrected[:-1] + "," + t2 + corrected[-1]
    return wrong, corrected


def generate_split_sharded(
    split: str,
    total_rows: int,
    shard_size: int,
    out_dir: str,
    fmt: str,
    seed: int,
    blocked_hashes: Optional[Set[int]] = None,
) -> Tuple[Counter, Set[int]]:
    rng = random.Random(seed)
    quotas = class_quotas(total_rows)
    n_shards = max(1, (total_rows + shard_size - 1) // shard_size)
    shard_dir = os.path.join(out_dir, f"{split}_shards")
    os.makedirs(shard_dir, exist_ok=True)

    ext = "csv" if fmt == "csv" else "jsonl"
    shard_paths = [os.path.join(shard_dir, f"{split}_{i:03d}.{ext}") for i in range(n_shards)]
    handles = [open(p, "w", newline="", encoding="utf-8") for p in shard_paths]
    writers = [csv.DictWriter(h, fieldnames=COLUMNS) for h in handles] if fmt == "csv" else None
    if writers:
        for w in writers:
            w.writeheader()

    seen_hashes: Set[int] = set()
    blocked = blocked_hashes or set()
    counts: Counter = Counter()
    row_counter = 0

    try:
        for label in LABELS_56:
            need = quotas[label]
            gen_fn = GENERATORS[label]
            have = 0
            attempts = 0
            while have < need:
                attempts += 1
                w, c, lemma, ctx = gen_fn(rng, split)
                if label != "natural_phrasing" and w == c:
                    continue
                hw = hash64(w)
                hc = hash64(c)
                if hw in seen_hashes or hw in blocked or (split == "train" and hc in blocked):
                    w, c = _surface_variants(rng, split, label, w, c)
                    hw = hash64(w)
                    hc = hash64(c)
                # Never allow train/test overlap under any circumstances
                if hw in blocked:
                    continue
                if split == "train" and hc in blocked and label != "natural_phrasing" and attempts < need * 10:
                    continue
                if hw in seen_hashes:
                    if attempts < need * 12:
                        continue
                    # Disambiguate with a split-safe turn tag only if retry cap is reached
                    w = f"{rng.choice(NAMES[split])} noted, {lower_first(w)}" if label != "capitalization_error" else w + f" ({rng.choice(NAMES[split]).lower()})"
                    hw = hash64(w)
                    if hw in blocked or hw in seen_hashes:
                        continue
                seen_hashes.add(hw)
                if split == "test":
                    seen_hashes.add(hc)

                row_counter += 1
                have += 1
                counts[label] += 1
                fold = -1 if split == "test" else stable_fold(lemma)
                row = make_row(
                    f"{split}_{row_counter:07d}",
                    label,
                    w,
                    c,
                    lemma,
                    ctx,
                    fold,
                )
                shard_idx = rng.randrange(n_shards)
                if writers:
                    writers[shard_idx].writerow(row)
                else:
                    handles[shard_idx].write(json.dumps(row, ensure_ascii=False) + "\n")
    finally:
        for h in handles:
            h.close()

    return counts, seen_hashes


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate 56-label 1M/50k sharded dataset for Agent A2.")
    parser.add_argument("--out-dir", default=os.path.join(os.getcwd(), "a2_data"))
    parser.add_argument("--train-size", type=int, default=DEFAULT_TRAIN_SIZE)
    parser.add_argument("--test-size", type=int, default=DEFAULT_TEST_SIZE)
    parser.add_argument("--shard-size", type=int, default=DEFAULT_SHARD_SIZE)
    parser.add_argument("--format", choices=["jsonl", "csv"], default="jsonl")
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args()

    t0 = time.time()
    os.makedirs(args.out_dir, exist_ok=True)

    print(f"[1/2] Generating test split ({args.test_size:,} rows across {len(LABELS_56)} labels)...")
    test_counts, test_hashes = generate_split_sharded(
        split="test",
        total_rows=args.test_size,
        shard_size=args.shard_size,
        out_dir=args.out_dir,
        fmt=args.format,
        seed=args.seed + 1,
        blocked_hashes=None,
    )
    print(f"      Test done in {time.time() - t0:.1f}s | unique hashes: {len(test_hashes):,}")

    t1 = time.time()
    print(f"[2/2] Generating train split ({args.train_size:,} rows across {len(LABELS_56)} labels)...")
    train_counts, train_hashes = generate_split_sharded(
        split="train",
        total_rows=args.train_size,
        shard_size=args.shard_size,
        out_dir=args.out_dir,
        fmt=args.format,
        seed=args.seed,
        blocked_hashes=test_hashes,
    )
    print(f"      Train done in {time.time() - t1:.1f}s | unique sentences: {len(train_hashes):,}")

    overlap = len(train_hashes & test_hashes)
    assert overlap == 0, f"Leakage detected: {overlap} overlapping hashes!"
    assert sum(train_counts.values()) == args.train_size
    assert sum(test_counts.values()) == args.test_size
    assert set(train_counts.keys()) == set(LABELS_56)
    assert set(test_counts.keys()) == set(LABELS_56)

    manifest = {
        "schema_version": "3.0",
        "num_labels": len(LABELS_56),
        "labels": LABELS_56,
        "train_size": args.train_size,
        "test_size": args.test_size,
        "shard_size": args.shard_size,
        "format": args.format,
        "train_shards": sorted(os.listdir(os.path.join(args.out_dir, "train_shards"))),
        "test_shards": sorted(os.listdir(os.path.join(args.out_dir, "test_shards"))),
        "train_label_counts": dict(train_counts),
        "test_label_counts": dict(test_counts),
        "zero_train_test_overlap_verified": True,
    }
    manifest_path = os.path.join(args.out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)

    print(f"All assertions passed in {time.time() - t0:.1f}s -> {args.out_dir}")
    print(f"Manifest written to {manifest_path}")


if __name__ == "__main__":
    main()
