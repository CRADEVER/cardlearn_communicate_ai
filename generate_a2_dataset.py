#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_a2_dataset.py
======================
Dataset generator for "Agent A2": an English-speaking error classifier and
pause predictor for Vietnamese high-school learners (KHKT science fair project).

Outputs (written next to this script):
    train.csv  (100,000 rows)
    test.csv   ( 10,000 rows)

Columns:
    id, sentence, corrected_sentence, error_category, error_span,
    correction_span, severity, should_pause

Design
------
* Every error category has hand-written FRAMES (templates). Each frame carries
  one marker  [[correct|erroneous]]  that says exactly what the error is, plus
  coherent fill tuples, so sentences stay natural (no random slot-filling).
* TRAIN and TEST use completely different frame pools (and different names,
  openers and tails), so no template is shared between the two files.
* "none" rows are the *correct* versions of frames from the same pool, so the
  classifier has to detect the error instead of memorising topics.
* severity in {none, minor, moderate, major};
  should_pause = 1 for moderate/major (errors that block comprehension or are
  likely to fossilise), 0 for minor and for "none".
* Assertions at the end verify counts, balance, zero overlap and span validity.

Run:  python generate_a2_dataset.py
"""

import csv
import os
import random
import re
from collections import Counter

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #
SEED = 20260611
TRAIN_ROWS = 100_000
TEST_ROWS = 10_000

try:
    OUT_DIR = os.path.dirname(os.path.abspath(__file__))
except NameError:  # e.g. notebook
    OUT_DIR = os.getcwd()

COLUMNS = [
    "id", "sentence", "corrected_sentence", "error_category",
    "error_span", "correction_span", "severity", "should_pause",
    "frame_id",   # template id: error rows AND their "none" siblings share it (group key for splits)
]
CATEGORIES = [
    "none",
    "article_preposition",
    "dropped_final_consonant",
    "past_tense_omission",
    "subject_verb_agreement",
    "vietnamese_word_order_calque",
]
ERROR_CATEGORIES = CATEGORIES[1:]
SEVERITIES = {"none", "minor", "moderate", "major"}
PAUSE_SEVERITIES = {"moderate", "major"}

# --------------------------------------------------------------------------- #
# Shared vocabulary pools (train / test are disjoint where it matters)
# --------------------------------------------------------------------------- #
NAMES = {
    "train": ["Linh", "Minh", "Nam", "Lan", "Huy", "Mai", "Duc", "Trang", "Khoa", "Ha",
              "Phuong", "Tuan", "Binh", "Chi", "Dat", "Giang", "Hung", "Khanh", "Loan", "Quan"],
    "test": ["Hoa", "Long", "Thao", "Quang", "Vy", "Dung", "Hieu", "Ngoc", "Son", "Yen"],
}
# Subjects that take plural / "I" verb forms (base verb is correct in the present).
PLS = {
    "train": ["I", "We", "My sister and I", "My friends", "My classmates", "My cousins",
              "Many students", "My teammates", "My neighbours", "Some of my friends",
              "The students", "Most of us", "My brothers and I", "My parents and I",
              "My two brothers", "Both of my parents"],
    "test": ["I", "We", "My roommates", "Our neighbours", "My two cousins",
             "Several students", "The twins", "Those students"],
}
ALL_NAMES = set(NAMES["train"]) | set(NAMES["test"])

OPENERS = {
    "train": {
        "s": ["Honestly, ", "Actually, ", "To be honest, ", "Well, ", "You know, ",
              "By the way, ", "Anyway, ", "Oh, ", "So, ", "Frankly, ", "Okay, ", "Look, ",
              "Right, ", "Believe it or not, ", "Funny enough, ", "Yeah, ",
              "As a matter of fact, ", "Quite honestly, "],
        "q": ["Excuse me, ", "Hi, ", "Hello, ", "Sorry, ", "Hi there, ", "Pardon me, "],
    },
    "test": {
        "s": ["Really, ", "In fact, ", "Sure, ", "Truthfully, ", "Listen, ", "Hmm, ",
              "Interestingly, ", "Just so you know, "],
        "q": ["Good morning, ", "Good afternoon, ", "Hey, ", "Um, ", "Sorry to bother you, "],
    },
}

# Optional tails (inserted before the final punctuation mark).
T0 = ("",)
TR_PRES = ("", " these days")
TR_PAST = ("", " with my family")
TR_UNI = ("", " in Hanoi", " in Hue", " in Da Nang")
TR_LIB = ("", " at the library")
TR_ORDER = ("", ", please", " to take away")
TR_FROM = ("", " from here")
TE_PRES = ("", " nowadays")
TE_Q_MOMENT = ("", " when you have a moment")
TE_Q_THANKS = ("", ", thanks")

# --------------------------------------------------------------------------- #
# Frame specifications
#   (kind, template, fills, severity[, tails])
#   kind: "s" = statement (neutral discourse openers), "q" = question/request
#   Template slots: {0},{1},{2} fill tuple | {name} 3sg subject | {pl} plural
#   subject | {pl_l} same, lower-cased for mid-sentence use.
#   Marker: [[correct|erroneous]]  (exactly one per template)
# --------------------------------------------------------------------------- #
TRAIN_SPEC = {
    # ------------------------------------------------------------------ #
    "article_preposition": [
        ("s", "{pl} [[go to the {0}|go to {0}]] every {1}.",
         [("library", "Saturday"), ("gym", "evening"), ("market", "Sunday"),
          ("supermarket", "weekend"), ("cinema", "Friday"), ("park", "morning"),
          ("swimming pool", "Tuesday"), ("bookstore", "Thursday")], "minor", TR_PRES),
        ("s", "{name} wants to [[buy {0}|buy {1}]] for the new semester.",
         [("a laptop", "laptop"), ("a calculator", "calculator"),
          ("an English dictionary", "English dictionary"), ("a backpack", "backpack"),
          ("a notebook", "notebook"), ("a desk lamp", "desk lamp"),
          ("a tablet", "tablet"), ("an electronic dictionary", "electronic dictionary")],
         "minor"),
        ("s", "{name} is [[good at {0}|good in {0}]] and always gets high marks.",
         ["math", "physics", "chemistry", "biology", "English", "programming",
          "history", "geography"], "moderate"),
        ("s", "The speaking test is [[on {0}|in {0}]], so {pl_l} must prepare tonight.",
         ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
          "Monday morning", "Friday afternoon"], "moderate"),
        ("s", "{name} is really [[interested in {0}|interested on {0}]] because it is useful for the future.",
         ["robotics", "coding", "space science", "renewable energy", "mobile apps",
          "artificial intelligence", "chemistry experiments", "environmental science"],
         "moderate"),
        ("s", "{pl} [[arrive at {0}|arrive to {0}]] before {1}.",
         [("school", "seven o'clock"), ("the bus stop", "six thirty"),
          ("the library", "eight"), ("the airport", "noon"), ("the station", "seven"),
          ("the cafe", "nine o'clock"), ("the gym", "six"),
          ("the language centre", "half past six")], "moderate"),
        ("s", "{pl} often [[depend on {0}|depend of {0}]] to practise English at home.",
         ["podcasts", "online dictionaries", "YouTube videos", "learning apps", "subtitles",
          "English songs", "flashcards", "audio books"], "moderate", TR_PRES),
        ("s", "{name} [[found {0}|found {1}]] under the desk yesterday.",
         [("a wallet", "wallet"), ("a pencil case", "pencil case"), ("an umbrella", "umbrella"),
          ("a notebook", "notebook"), ("a charger", "charger"),
          ("a water bottle", "water bottle"), ("a key", "key"), ("a calculator", "calculator")],
         "minor"),
        ("s", "{name} is [[afraid of {0}|afraid from {0}]].",
         ["speaking in public", "failing the exam", "big dogs", "deep water", "heights",
          "thunder", "making mistakes", "the dark"], "moderate"),
        ("q", "Could I [[have {0}|have {1}]]?",
         [("a latte", "latte"), ("a glass of water", "glass of water"),
          ("a cup of tea", "cup of tea"), ("an iced coffee", "iced coffee"),
          ("a bowl of pho", "bowl of pho"), ("a bottle of water", "bottle of water"),
          ("a milk tea", "milk tea"), ("an orange juice", "orange juice")], "minor", TR_ORDER),
        ("q", "How can I [[get to the {0}|get to {0}]]?",
         ["bus station", "post office", "city library", "night market", "nearest pharmacy",
          "shopping mall", "science museum", "main square"], "minor", TR_FROM),
        ("q", "Is [[there {0}|there {1}]] near here?",
         [("a pharmacy", "pharmacy"), ("a bank", "bank"), ("an ATM", "ATM"),
          ("a bookstore", "bookstore"), ("a coffee shop", "coffee shop"),
          ("a bus stop", "bus stop"), ("an internet cafe", "internet cafe"),
          ("a convenience store", "convenience store")], "minor"),
    ],
    # ------------------------------------------------------------------ #
    "dropped_final_consonant": [
        ("s", "{pl} visited the {0} [[last week|las week]].",
         ["science museum", "art gallery", "history museum", "new library", "language centre",
          "technology fair", "zoo", "aquarium"], "moderate", TR_PAST),
        ("s", "{pl} sometimes eat [[fast food|fas food]] {0}.",
         ["after school", "on the way home", "at the weekend", "during exam week",
          "when there is no time to cook", "at the mall", "before the evening class",
          "on Friday nights"], "moderate"),
        ("s", "{name} said it was the [[first time|firs time]] {0}.",
         ["joining an English club", "speaking in front of the whole class",
          "using a learning app", "visiting a science museum", "ordering coffee in English",
          "presenting in English", "taking a speaking test", "riding the metro"], "moderate"),
        ("s", "{pl} cannot study well in [[cold weather|col weather]] {0}.",
         ["because it is hard to concentrate", "especially in the early morning",
          "unless the room has a heater", "because the classroom is not heated",
          "especially in January", "when the wind is strong",
          "because writing becomes uncomfortable", "even with a thick jacket"], "moderate"),
        ("s", "{name} believes [[hard work|har work]] {0}.",
         ["is the key to a good score", "matters more than talent", "pays off in the end",
          "makes a big difference", "helps students improve their English",
          "is important for every student", "brings better results than luck",
          "is the best way to pass the exam"], "moderate"),
        ("s", "{0} is [[next week|nex week]], so {pl_l} need to get ready.",
         ["The English test", "The science project", "The speaking exam", "The school trip",
          "The robotics contest", "The group presentation", "The mid-term exam",
          "The final quiz"], "moderate"),
        ("s", "{name} is my [[best friend|bes friend]] {0}.",
         ["because we share the same hobbies", "and we sit together in class",
          "and we practise English every evening", "so we always do group projects together",
          "because we trust each other", "and we walk to school together",
          "and we take the same bus", "and we both love robotics"], "moderate"),
        ("s", "{name} thinks [[most students|mos students]] {0}.",
         ["need more time to practise speaking", "enjoy group projects",
          "use phones for studying", "prefer online classes", "feel nervous before exams",
          "like science experiments", "want a quiet place to study",
          "find English grammar difficult"], "moderate"),
        ("s", "{pl} [[just finished|jus finished]] {0}.",
         ["the science project", "today's homework", "the English presentation",
          "the group assignment", "the listening test", "the lab report",
          "the math worksheet", "the speaking practice"], "moderate"),
        ("s", "{name} sits in the [[second row|secon row]] {0}.",
         ["near the whiteboard", "next to the window", "in front of the projector",
          "in every English lesson", "in physics class", "during group study",
          "in the lecture hall", "at the language centre"], "moderate"),
        ("s", "{name} told me to take the [[second turn|secon turn]] {0}.",
         ["on the left", "on the right", "after the bank", "near the bakery",
          "at the traffic light", "before the bridge", "after the school",
          "opposite the park"], "moderate"),
        ("q", "Do you have any [[cold drinks|col drinks]] {0}?",
         ["without sugar", "with less ice", "that are not too sweet",
          "made with fresh fruit", "under thirty thousand dong", "for kids", "with milk"],
         "moderate"),
        ("q", "Where is the [[nearest {0}|neares {0}]]?",
         ["bus stop", "pharmacy", "ATM", "bookstore", "post office", "train station",
          "coffee shop", "supermarket"], "moderate", TR_FROM),
    ],
    # ------------------------------------------------------------------ #
    "past_tense_omission": [
        ("s", "{pl} [[went to {0}|go to {0}]] {1}.",
         [("the market", "yesterday"), ("the library", "last Sunday"),
          ("the cinema", "last Friday"), ("the gym", "yesterday evening"),
          ("the museum", "last weekend"), ("the bookstore", "last Saturday"),
          ("the stadium", "last night"), ("Hue", "last summer")], "moderate", TR_PAST),
        ("s", "Last night, {pl_l} [[studied for {0}|study for {0}]] until midnight.",
         ["the physics test", "the IELTS speaking test", "the chemistry quiz",
          "the history exam", "the math exam", "the English contest", "the biology test",
          "the final exam"], "moderate"),
        ("s", "{pl} [[watched {0}|watch {0}]] after dinner yesterday.",
         ["a documentary about space", "a video about climate change", "an English movie",
          "a lecture on coding", "a science show", "a cooking video", "a talk about robots",
          "a football match"], "moderate", TR_PAST),
        ("s", "Last {0}, {pl_l} [[visited {1}|visit {1}]].",
         [("summer", "a farm near Vinh"), ("weekend", "the science museum"),
          ("month", "an old friend in Hue"), ("year", "relatives in Nghe An"),
          ("Sunday", "the new bookstore"), ("holiday", "a village near Hue"),
          ("week", "a robotics workshop"), ("semester", "a language fair")], "moderate"),
        ("s", "{pl} [[had {0}|have {0}]] for breakfast yesterday morning.",
         ["a bowl of pho", "bread and eggs", "sticky rice", "a banana and milk", "fried rice",
          "noodle soup", "a sandwich", "rice porridge"], "moderate"),
        ("s", "{pl} [[did the {0}|do the {0}]] together last night.",
         ["homework", "dishes", "lab report", "group assignment", "math worksheet",
          "science project", "reading task", "cleaning"], "moderate"),
        ("s", "{pl} [[bought {0}|buy {0}]] {1}.",
         [("a new notebook", "before the semester started"), ("a cheap headset", "last weekend"),
          ("some fruit", "at the market yesterday morning"), ("a lunch box", "yesterday afternoon"),
          ("a school bag", "last week"), ("a pair of sneakers", "last Saturday"),
          ("a charger", "after school yesterday"), ("some stationery", "before class yesterday")],
         "moderate"),
        ("s", "{pl} [[finished the {0}|finish the {0}]] before the deadline yesterday.",
         ["report", "lab work", "slides", "essay", "assignment", "poster", "experiment",
          "worksheet"], "moderate"),
        ("s", "Yesterday, {pl_l} [[told {0} about the trip|tell {0} about the trip]].",
         ["the teacher", "our parents", "the whole class", "the club leader",
          "the principal", "our neighbours", "the group leader", "the coach"], "moderate"),
        ("s", "{pl} [[spoke to {0}|speak to {0}]] {1}.",
         [("an exchange student", "yesterday"), ("the tour guide", "last week"),
          ("our English teacher", "yesterday morning"), ("a foreign visitor", "last Sunday"),
          ("the hotel receptionist", "last night"), ("the librarian", "yesterday afternoon"),
          ("the school principal", "last Monday"), ("a new classmate", "last Tuesday")],
         "moderate"),
    ],
    # ------------------------------------------------------------------ #
    "subject_verb_agreement": [
        ("s", "{name} [[likes {0}|like {0}]] because it is fun and useful.",
         ["playing chess", "coding in Python", "reading science news", "learning new words",
          "drawing diagrams", "building small robots", "watching TED talks",
          "solving puzzles"], "moderate"),
        ("s", "{name} [[doesn't have|don't have]] {0}.",
         ["a laptop at home", "enough time for sports", "a quiet room for study",
          "a printer", "any free time on weekdays", "a bike", "a dictionary",
          "a calculator"], "moderate"),
        ("s", "{name}'s {0} [[studies {1}|study {1}]] at university.",
         [("older brother", "computer science"), ("cousin", "medicine"),
          ("neighbour", "architecture"), ("best friend", "marine biology"),
          ("sister", "engineering"), ("uncle", "law"), ("aunt", "nursing"),
          ("tutor", "design")], "moderate", TR_UNI),
        ("s", "{name} says [[there are many {0}|there is many {0}]] in this {1}.",
         [("shops", "street"), ("students", "school"), ("books", "library"),
          ("cafes", "neighbourhood"), ("tourists", "old town"), ("clubs", "school"),
          ("trees", "park"), ("motorbikes", "city")], "minor"),
        ("s", "{name} and {0} [[study {1}|studies {1}]] together every week.",
         [("my brother", "chemistry"), ("a classmate", "math"), ("two friends", "biology"),
          ("our monitor", "geography"), ("my cousin", "history"),
          ("the whole group", "computer science"), ("another student", "literature"),
          ("a neighbour", "English")], "moderate", TR_LIB),
        ("s", "{name} thinks everyone in {0} [[wants to {1}|want to {1}]].",
         [("my class", "pass the exam"), ("our club", "win the contest"),
          ("this group", "finish early"), ("the team", "get a good score"),
          ("our school", "join the festival"), ("the lab", "use the new equipment"),
          ("this village", "watch the final"), ("the camp", "learn something new")],
         "moderate"),
        ("s", "{name}'s {0} [[doesn't speak {1}|don't speak {1}]].",
         [("father", "English at home"), ("grandmother", "any English"),
          ("sister", "French"), ("uncle", "Chinese"), ("neighbour", "Korean"),
          ("aunt", "German"), ("cousin", "much English"), ("mother", "English at work")],
         "moderate"),
        ("s", "{name} says the {0} in this shop [[are {1}|is {1}]].",
         [("prices", "cheap"), ("drinks", "fresh"), ("noodles", "delicious"),
          ("desserts", "too sweet"), ("cakes", "really good"), ("snacks", "quite expensive"),
          ("fruits", "very fresh"), ("sandwiches", "tasty")], "minor"),
        ("s", "{name} [[has {0}|have {0}]] every {1}.",
         [("English class", "Monday"), ("a speaking club", "Wednesday"),
          ("football practice", "Friday"), ("a math test", "week"),
          ("violin lessons", "Saturday"), ("a science lab", "Tuesday"),
          ("a project meeting", "Thursday"), ("swimming lessons", "Sunday")], "moderate"),
        ("q", "Does this bus [[go to {0}|goes to {0}]]?",
         ["the airport", "Hanoi", "the old quarter", "the train station", "the night market",
          "the science museum", "the city centre", "the beach"], "moderate"),
        ("q", "Does this {0} [[include {1}|includes {1}]]?",
         [("combo", "fries"), ("set", "a dessert"), ("meal", "a drink"),
          ("order", "free Wi-Fi"), ("menu", "a vegetarian option"), ("ticket", "a free map"),
          ("package", "breakfast"), ("tour", "lunch")], "moderate"),
    ],
    # ------------------------------------------------------------------ #
    "vietnamese_word_order_calque": [
        ("s", "{name} bought [[{0}|{1}]] at the school fair.",
         [("a red bag", "a bag red"), ("an old laptop", "a laptop old"),
          ("a small notebook", "a notebook small"), ("a new dictionary", "a dictionary new"),
          ("a blue jacket", "a jacket blue"), ("a cheap headset", "a headset cheap"),
          ("a big backpack", "a backpack big"), ("a useful app", "an app useful")],
         "moderate"),
        ("s", "{pl} want to read [[{0}|{1}]] about {2}.",
         [("an interesting book", "a book interesting", "space travel"),
          ("a useful article", "an article useful", "healthy eating"),
          ("a funny story", "a story funny", "school life"),
          ("a short report", "a report short", "climate change"),
          ("a clear guide", "a guide clear", "exam skills"),
          ("a famous novel", "a novel famous", "a young scientist"),
          ("a simple manual", "a manual simple", "this robot kit"),
          ("a good blog", "a blog good", "learning English")], "moderate"),
        ("s", "{name} often helps [[my {0}|{0} of me]] with homework.",
         ["friend", "brother", "classmate", "cousin", "sister", "neighbour", "roommate",
          "teammate"], "moderate"),
        ("s", "{pl} [[go to {0} every day|every day go to {0}]].",
         ["school", "the language centre", "the library", "the gym", "the market",
          "the park", "the club", "the lab"], "moderate"),
        ("s", "{pl} [[visited {0} yesterday|yesterday visited {0}]].",
         ["the new library", "a local market", "the old quarter", "our grandmother",
          "the zoo", "a science fair", "the museum", "an art gallery"], "moderate"),
        ("s", "{pl} [[really like|very like]] science fiction {0}.",
         ["because the stories are exciting", "because the ideas are creative",
          "because the heroes are brave", "because the plots are surprising",
          "because the worlds are imaginative", "because the technology is cool",
          "because the topics are fresh", "because the endings are clever"], "moderate"),
        ("s", "{pl} [[have a lot of {0}|have {0} many]] this week.",
         ["homework", "exercises", "tests", "projects", "reports", "assignments",
          "quizzes", "presentations"], "moderate"),
        ("s", "{name} [[really likes|very likes]] {0}.",
         ["music", "badminton", "Korean dramas", "street food", "history documentaries",
          "cats", "chess", "mountain hiking"], "moderate"),
        ("s", "{name} [[came to {0} early today|today came to {0} early]].",
         ["class", "the club", "school", "the lab", "the library", "the gym",
          "the English centre", "the exam room"], "moderate"),
        ("s", "{name} [[always drinks {0}|drinks {0} always]] in the morning.",
         ["tea", "milk", "coffee", "warm water", "orange juice", "soy milk", "green tea",
          "hot chocolate"], "moderate"),
        ("s", "In our class, {name} is [[{0}|{1}]].",
         [("a very clever student", "a student very clever"),
          ("a really kind monitor", "a monitor really kind"),
          ("a very hard-working learner", "a learner very hard-working"),
          ("a really funny person", "a person really funny"),
          ("a very careful reader", "a reader very careful"),
          ("an extremely helpful friend", "a friend extremely helpful"),
          ("a very talented artist", "an artist very talented"),
          ("a really creative designer", "a designer really creative")], "moderate"),
        ("q", "[[Where do you {0}|You {0} where]]?",
         ["live", "study English", "buy your books", "have lunch", "practise speaking",
          "go after class", "meet your friends", "wait for the bus"], "major"),
        ("q", "[[When does the {0} start|The {0} starts when]]?",
         ["class", "concert", "workshop", "lesson", "meeting", "speaking test", "show",
          "tour"], "major"),
        ("q", "[[{0}|{1}]]?",
         [("Have you eaten lunch yet", "You eat lunch already"),
          ("Have you done your homework yet", "You do homework already"),
          ("Have you finished the report yet", "You finish the report already"),
          ("Have you had breakfast yet", "You have breakfast already"),
          ("Have you seen the menu yet", "You see the menu already"),
          ("Have you paid the bill yet", "You pay the bill already"),
          ("Have you read the book yet", "You read the book already"),
          ("Have you ordered yet", "You order already")], "major"),
    ],
}

TEST_SPEC = {
    # ------------------------------------------------------------------ #
    "article_preposition": [
        ("s", "{name} is [[the best student in {0}|best student in {0}]] this year.",
         ["our class", "the English club", "the robotics team", "the science club",
          "the whole grade", "our school", "the debate club", "the coding club"], "minor"),
        ("s", "{pl} [[listen to {0}|listen {0}]] on the bus every morning.",
         ["music", "podcasts", "English songs", "the radio", "audiobooks", "the news",
          "pop songs", "language podcasts"], "moderate", TE_PRES),
        ("s", "{name} is [[waiting for {0}|waiting {0}]] at the school gate.",
         ["the bus", "the teacher", "a friend", "a taxi", "the school bus", "the coach",
          "the driver", "the principal"], "moderate"),
        ("s", "{name} [[looks forward to {0}|looks forward {0}]] very much.",
         ["the school trip", "the summer holiday", "the science fair", "the English contest",
          "the camping weekend", "the music festival", "the school party", "the open day"],
         "moderate"),
        ("q", "Could you tell me [[the way to {0}|way to {0}]]?",
         ["the station", "the airport", "the museum", "the post office",
          "the shopping mall", "the night market", "the science museum", "the bus stop"],
         "minor", TE_Q_MOMENT),
        ("q", "I'd [[like {0}|like {1}]] with less sugar.",
         [("an iced latte", "iced latte"), ("a milk tea", "milk tea"),
          ("a mango smoothie", "mango smoothie"), ("a lemon tea", "lemon tea"),
          ("an iced coffee", "iced coffee"), ("a green tea", "green tea"),
          ("an orange juice", "orange juice"), ("a coconut coffee", "coconut coffee")],
         "minor", TE_Q_THANKS),
    ],
    # ------------------------------------------------------------------ #
    "dropped_final_consonant": [
        ("s", "{pl} played badminton [[last night|las night]] {0}.",
         ["after dinner", "at the sports hall", "at the school court", "with the new rackets",
          "until it got dark", "before the rain started", "on the new court",
          "after the evening class"], "moderate"),
        ("s", "{name} said [[good morning|goo morning]] to {0} at the school gate.",
         ["the teacher", "the security guard", "the whole class", "the principal",
          "everyone", "the librarian", "the canteen staff", "the driver"], "moderate"),
        ("s", "{name} lives in one of the [[old houses|ol houses]] in {0}.",
         ["Hoi An", "Hue", "the old quarter", "this village", "Hanoi", "Da Lat", "Sapa",
          "my hometown"], "moderate"),
        ("s", "{pl} learned [[a lot|a lo]] from {0}.",
         ["the science fair", "this online course", "the school exchange programme",
          "last year's project", "the English camp", "the robotics club",
          "the guest speaker", "the field trip"], "moderate"),
        ("s", "{name} is a [[kind person|kin person]] who {0}.",
         ["always helps new students", "shares notes with everyone", "listens before speaking",
          "never laughs at other people's mistakes", "helps in the school garden",
          "comforts friends before exams", "cleans the classroom without being asked",
          "encourages shy classmates"], "moderate"),
        ("s", "{pl} hope to [[see the world|see the worl]] {0}.",
         ["after high school", "after graduation", "one day", "by bicycle",
          "with a small backpack", "before turning thirty", "as a travel writer",
          "after saving enough money"], "moderate"),
        ("q", "Can I [[pay by card|pay by car]]{0}?",
         [" here", " at the counter", " for the drinks", " for this order", " online",
          " for two items", " instead of cash"], "major"),
    ],
    # ------------------------------------------------------------------ #
    "past_tense_omission": [
        ("s", "{pl} [[cooked {0}|cook {0}]] for the whole family {1}.",
         [("fried rice", "on Sunday"), ("spring rolls", "last weekend"),
          ("noodle soup", "yesterday evening"), ("a big dinner", "last night"),
          ("a vegetable stir-fry", "yesterday"), ("grilled fish", "last Saturday"),
          ("sweet soup", "on Mother's Day last year"), ("a fruit salad", "last Friday")],
         "moderate"),
        ("s", "{pl} [[fixed the {0}|fix the {0}]] last night.",
         ["broken chair", "bike tire", "old fan", "phone screen", "loose shelf",
          "laptop charger", "desk lamp", "school bag zipper"], "moderate"),
        ("s", "{pl} [[took the {0}|take the {0}]] to school {1}.",
         [("bus", "yesterday morning"), ("school bus", "yesterday morning"),
          ("early bus", "last Monday"), ("number five bus", "last Thursday"),
          ("shuttle bus", "yesterday"), ("bus", "last Tuesday"),
          ("city bus", "yesterday morning"), ("morning bus", "last Friday")], "moderate"),
        ("s", "{pl} [[wrote a {0}|write a {0}]] about {1} last week.",
         [("short essay", "pollution"), ("blog post", "study habits"),
          ("lab report", "plant growth"), ("summary", "a science article"),
          ("speech", "teamwork"), ("review", "a new book"), ("story", "a lost robot"),
          ("letter", "an English pen pal")], "moderate"),
        ("s", "{pl} [[met {0}|meet {0}]] at the {1} yesterday.",
         [("our old teacher", "bookstore"), ("a tourist", "bus station"),
          ("some foreign students", "language centre"), ("an old friend", "coffee shop"),
          ("the school principal", "front gate"), ("a famous scientist", "science fair"),
          ("my uncle", "market"), ("a new teacher", "library")], "moderate"),
        ("s", "{pl} [[felt very {0}|feel very {0}]] after the exam yesterday.",
         ["tired", "nervous", "relieved", "proud", "happy", "sleepy", "hungry",
          "excited"], "moderate"),
    ],
    # ------------------------------------------------------------------ #
    "subject_verb_agreement": [
        ("s", "{name} [[watches {0}|watch {0}]] every {1}.",
         [("English videos", "night"), ("a science show", "Sunday"), ("the news", "morning"),
          ("football", "weekend"), ("cooking videos", "evening"), ("TED talks", "Saturday"),
          ("a documentary", "Friday"), ("cartoons", "afternoon")], "moderate"),
        ("s", "{name}'s {0} [[works {1}|work {1}]].",
         [("mother", "at a small bank"), ("father", "in a hospital"),
          ("brother", "as a software tester"), ("sister", "at a language centre"),
          ("uncle", "for a travel agency"), ("aunt", "in a primary school"),
          ("cousin", "at a coffee shop"), ("neighbour", "at the post office")], "moderate"),
        ("s", "{name} and {0} [[plan to {1}|plans to {1}]] next month.",
         [("two friends", "visit Hue"), ("a classmate", "start a podcast"),
          ("my cousin", "join a robotics camp"), ("my brother", "open a small shop"),
          ("the whole class", "go camping"), ("the club", "hold a science fair"),
          ("a neighbour", "learn guitar"), ("another student", "take the IELTS exam")],
         "moderate"),
        ("s", "{name} says [[there is a {0}|there are a {0}]] near the school gate.",
         ["bookstore", "coffee shop", "small park", "bus stop", "photocopy shop",
          "pharmacy", "fruit stall", "noodle shop"], "minor"),
        ("s", "{name} says the {0} on the table [[belong to {1}|belongs to {1}]].",
         [("books", "the library"), ("notebooks", "the teacher"), ("markers", "the art club"),
          ("laptops", "the school"), ("keys", "the caretaker"), ("calculators", "the maths club"),
          ("headphones", "the language lab"), ("pens", "the class monitor")], "moderate"),
        ("s", "{name} [[never drinks {0}|never drink {0}]].",
         ["coffee after noon", "soft drinks", "energy drinks", "iced tea at night",
          "milk tea on school days", "sugary juice", "fizzy water", "sweet coffee"],
         "moderate"),
        ("q", "Does this {0} [[stop at {1}|stops at {1}]]?",
         [("bus", "the university"), ("train", "Vinh station"), ("route", "the hospital"),
          ("minibus", "the bus station"), ("express bus", "the airport"),
          ("line", "the old quarter"), ("bus", "the market")], "moderate"),
    ],
    # ------------------------------------------------------------------ #
    "vietnamese_word_order_calque": [
        ("s", "{name} wore [[{0}|{1}]] to school today.",
         [("a long scarf", "a scarf long"), ("a white shirt", "a shirt white"),
          ("a warm hat", "a hat warm"), ("a grey sweater", "a sweater grey"),
          ("a green raincoat", "a raincoat green"), ("a light jacket", "a jacket light"),
          ("a striped shirt", "a shirt striped"), ("a yellow cap", "a cap yellow")],
         "moderate"),
        ("s", "{pl} [[do {0} every morning|every morning do {0}]].",
         ["morning exercises", "speaking practice", "vocabulary review",
          "breathing exercises", "stretching", "homework", "English listening",
          "reading practice"], "moderate"),
        ("s", "{name} borrowed [[my {0}|{0} of me]] yesterday.",
         ["charger", "umbrella", "notebook", "calculator", "dictionary", "ruler",
          "headphones", "textbook"], "moderate"),
        ("s", "{pl} [[really enjoy|very enjoy]] {0} on weekends.",
         ["cycling", "badminton", "hiking", "board games", "cooking", "swimming",
          "reading comics", "drawing"], "moderate"),
        ("s", "{pl} [[bought a new {0} yesterday|yesterday bought a new {0}]].",
         ["bike", "phone", "dictionary", "backpack", "desk", "lamp", "tablet", "jacket"],
         "moderate"),
        ("q", "[[Why are you {0}|You are {0} why]]?",
         ["late", "so tired", "sad", "upset", "worried", "laughing", "studying so late",
          "leaving early"], "major"),
        ("q", "[[How much is {0}|{1} is how much]]?",
         [("this latte", "This latte"), ("the milk tea", "The milk tea"),
          ("that notebook", "That notebook"), ("this backpack", "This backpack"),
          ("a bowl of noodles", "A bowl of noodles"), ("this book", "This book"),
          ("the red jacket", "The red jacket"), ("the small pizza", "The small pizza")],
         "major"),
    ],
}

# --------------------------------------------------------------------------- #
# Frame machinery
# --------------------------------------------------------------------------- #
MARK_RE = re.compile(r"\[\[(.*?)\|(.*?)\]\]")
KEEP_CAPS = {"I"}


class Frame:
    """One template + coherent fills + (subject, opener, tail) decorations."""

    def __init__(self, split, cat, kind, tmpl, fills, sev, tails=T0):
        self.split, self.cat, self.kind, self.tmpl, self.sev = split, cat, kind, tmpl, sev
        self.fid = ""   # assigned in build_frames
        self.fills = [(x,) if isinstance(x, str) else tuple(x) for x in fills]
        self.tails = tuple(tails)
        if "{name}" in tmpl:
            self.subj_kind, self.subjects = "name", NAMES[split]
        elif "{pl" in tmpl:
            self.subj_kind, self.subjects = "pl", PLS[split]
        else:
            self.subj_kind, self.subjects = None, [None]
        self.openers = ("",) + tuple(OPENERS[split][kind])
        self.total = (len(self.fills) * len(self.subjects)
                      * len(self.openers) * len(self.tails))


def lower_first(s):
    """Lower-case the first character unless the first word is I / a name / an acronym."""
    if not s:
        return s
    base = s.split(" ")[0].split("'")[0].strip(",.?!")
    if base in KEEP_CAPS or base in ALL_NAMES or (len(base) > 1 and base.isupper()):
        return s
    return s[0].lower() + s[1:]


def render(f, idx):
    """Deterministically decode idx into one sentence. Returns (sentence, corrected, err, corr)."""
    idx, ti = divmod(idx, len(f.tails))
    idx, oi = divmod(idx, len(f.openers))
    fi, si = divmod(idx, len(f.subjects))
    fill, subj, tail, opener = f.fills[fi], f.subjects[si], f.tails[ti], f.openers[oi]

    kw = {}
    if f.subj_kind == "name":
        kw["name"] = subj
    elif f.subj_kind == "pl":
        kw["pl"] = subj
        kw["pl_l"] = subj if subj == "I" else subj[0].lower() + subj[1:]
    text = f.tmpl.format(*fill, **kw)

    m = MARK_RE.search(text)
    pre, corr, err, post = text[:m.start()], m.group(1), m.group(2), text[m.end():]
    if tail:
        if post and post[-1] in ".?!":
            post = post[:-1] + tail + post[-1]
        else:
            post += tail
    if opener:
        if pre:
            pre = lower_first(pre)
        else:
            corr, err = lower_first(corr), lower_first(err)
    corrected = opener + pre + corr + post
    sentence = opener + pre + err + post
    return sentence, corrected, err, corr


def check_frame(f):
    """Return an error string if the frame is malformed, else None."""
    if not f.tmpl.rstrip().endswith((".", "?")):
        return "template must end with '.' or '?'"
    if len(MARK_RE.findall(f.tmpl)) != 1:
        return "template needs exactly one [[correct|error]] marker"
    if f.sev not in SEVERITIES - {"none"}:
        return "bad severity"
    block = len(f.subjects) * len(f.openers) * len(f.tails)
    try:
        for k in range(len(f.fills)):
            for extra in (0, block - 1):  # first and last decoration for every fill
                s, c, e, cs = render(f, k * block + extra)
                if not e or not cs or s == c or e not in s or cs not in c:
                    return "marker produced an invalid span for fill %d" % k
                if s.replace(e, cs, 1) != c:
                    return "span replacement does not reproduce corrected sentence (fill %d)" % k
    except Exception as exc:  # noqa: BLE001
        return "render failed: %r" % (exc,)
    return None


def build_frames(split, spec):
    out = {}
    for cat, items in spec.items():
        lst = []
        for item in items:
            kind, tmpl, fills, sev = item[:4]
            tails = item[4] if len(item) > 4 else T0
            f = Frame(split, cat, kind, tmpl, fills, sev, tails)
            problem = check_frame(f)
            if problem:
                print("WARNING: dropping frame [%s/%s] %r -> %s" % (split, cat, tmpl, problem))
                continue
            f.fid = "%s_%s_%02d" % (split, cat, len(lst))
            lst.append(f)
        out[cat] = lst
    return out


# --------------------------------------------------------------------------- #
# Sampling
# --------------------------------------------------------------------------- #
def class_counts(total):
    base, extra = divmod(total, len(CATEGORIES))
    return {cat: base + (1 if i < extra else 0) for i, cat in enumerate(CATEGORIES)}


def sample_class(frames, n, cat, rng, seen, blocked):
    """Round-robin over frames (each in random order) until n unique rows are produced."""
    orders = []
    for f in frames:
        o = list(range(f.total))
        rng.shuffle(o)
        orders.append(o)
    ptr = [0] * len(frames)
    active = list(range(len(frames)))
    rows = []
    while len(rows) < n:
        if not active:
            raise RuntimeError(
                "Not enough unique sentences for class %r: produced %d of %d. "
                "Add frames/fills." % (cat, len(rows), n))
        still_active = []
        for fi in active:
            if len(rows) >= n:
                break
            f, o = frames[fi], orders[fi]
            while ptr[fi] < len(o):
                sent, corrected, err, corr = render(f, o[ptr[fi]])
                ptr[fi] += 1
                if cat == "none":
                    sent_out, err_out, corr_out, sev = corrected, "", "", "none"
                else:
                    sent_out, err_out, corr_out, sev = sent, err, corr, f.sev
                if sent_out in seen or sent_out in blocked or corrected in blocked:
                    continue
                seen.add(sent_out)
                rows.append({
                    "sentence": sent_out,
                    "corrected_sentence": corrected,
                    "error_category": cat,
                    "error_span": err_out,
                    "correction_span": corr_out,
                    "severity": sev,
                    "should_pause": 1 if sev in PAUSE_SEVERITIES else 0,
                    "frame_id": f.fid,
                })
                break
            if ptr[fi] < len(o):
                still_active.append(fi)
        active = still_active
    return rows


def generate_split(frames_by_cat, total, rng, blocked, prefix):
    counts = class_counts(total)
    seen = set()
    rows = []
    for cat in ERROR_CATEGORIES:
        rows += sample_class(frames_by_cat[cat], counts[cat], cat, rng, seen, blocked)
    all_frames = [f for cat in ERROR_CATEGORIES for f in frames_by_cat[cat]]
    rows += sample_class(all_frames, counts["none"], "none", rng, seen, blocked)
    rng.shuffle(rows)
    width = len(str(total))
    for i, r in enumerate(rows, 1):
        r["id"] = "%s_%0*d" % (prefix, width, i)
    return rows


def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        for r in rows:
            w.writerow({c: r[c] for c in COLUMNS})


# --------------------------------------------------------------------------- #
# Assertions
# --------------------------------------------------------------------------- #
def check_rows(rows, expected_total, name):
    assert len(rows) == expected_total, "%s: expected %d rows, got %d" % (name, expected_total, len(rows))
    counts = Counter(r["error_category"] for r in rows)
    assert set(counts) == set(CATEGORIES), "%s: wrong category set %s" % (name, set(counts))
    assert max(counts.values()) - min(counts.values()) <= 1, "%s: classes not balanced %s" % (name, counts)
    assert dict(counts) == class_counts(expected_total), "%s: unexpected class counts %s" % (name, counts)
    assert len({r["id"] for r in rows}) == len(rows), "%s: duplicate ids" % name
    assert len({r["sentence"] for r in rows}) == len(rows), "%s: duplicate sentences" % name
    for r in rows:
        s, c = r["sentence"], r["corrected_sentence"]
        e, cs = r["error_span"], r["correction_span"]
        assert r["should_pause"] in (0, 1), (name, r)
        assert r["severity"] in SEVERITIES, (name, r)
        assert s.strip() == s and s, (name, r)
        if r["error_category"] == "none":
            assert e == "" and cs == "" and r["severity"] == "none" and r["should_pause"] == 0, (name, r)
            assert s == c, (name, r)
        else:
            assert e != "" and cs != "" and r["severity"] != "none", (name, r)
            assert s != c, (name, r)
            assert e in s, "error_span not in sentence: %r" % (r,)
            assert cs in c, "correction_span not in corrected: %r" % (r,)
            assert s.replace(e, cs, 1) == c, "span replacement mismatch: %r" % (r,)
            assert r["should_pause"] == (1 if r["severity"] in PAUSE_SEVERITIES else 0), (name, r)


def check_disjoint(train_rows, test_rows, train_frames, test_frames):
    tr_s = {r["sentence"] for r in train_rows}
    te_s = {r["sentence"] for r in test_rows}
    assert not (tr_s & te_s), "sentence overlap between train and test: %d" % len(tr_s & te_s)
    tr_c = {r["corrected_sentence"] for r in train_rows}
    te_c = {r["corrected_sentence"] for r in test_rows}
    assert not (te_s & tr_c) and not (tr_s & te_c) and not (tr_c & te_c), \
        "corrected-sentence overlap between train and test"
    tr_t = {f.tmpl for fs in train_frames.values() for f in fs}
    te_t = {f.tmpl for fs in test_frames.values() for f in fs}
    assert tr_t and te_t and not (tr_t & te_t), "template overlap between train and test"
    assert not (set(NAMES["train"]) & set(NAMES["test"])), "name pools overlap"
    for k in ("s", "q"):
        assert not (set(OPENERS["train"][k]) & set(OPENERS["test"][k])), "opener pools overlap"
    tr_tail = {t for fs in train_frames.values() for f in fs for t in f.tails} - {""}
    te_tail = {t for fs in test_frames.values() for f in fs for t in f.tails} - {""}
    assert not (tr_tail & te_tail), "tail pools overlap: %s" % (tr_tail & te_tail)


def check_files(train_path, test_path):
    for path, n in ((train_path, TRAIN_ROWS), (test_path, TEST_ROWS)):
        with open(path, newline="", encoding="utf-8") as fh:
            reader = csv.DictReader(fh)
            assert reader.fieldnames == COLUMNS, "bad header in %s" % path
            got = list(reader)
        assert len(got) == n, "%s: %d rows on disk, expected %d" % (path, len(got), n)
        for r in got:
            assert r["should_pause"] in ("0", "1")


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def summarize(name, rows):
    print("\n[%s] %d rows" % (name, len(rows)))
    cc = Counter(r["error_category"] for r in rows)
    for cat in CATEGORIES:
        sub = [r for r in rows if r["error_category"] == cat]
        sev = Counter(r["severity"] for r in sub)
        pause = sum(r["should_pause"] for r in sub)
        print("  %-30s n=%-6d pause=%-6d severity=%s" % (cat, cc[cat], pause, dict(sev)))


def main():
    rng = random.Random(SEED)
    train_frames = build_frames("train", TRAIN_SPEC)
    test_frames = build_frames("test", TEST_SPEC)

    train_rows = generate_split(train_frames, TRAIN_ROWS, rng, blocked=set(), prefix="train")
    blocked = {r["sentence"] for r in train_rows} | {r["corrected_sentence"] for r in train_rows}
    test_rows = generate_split(test_frames, TEST_ROWS, rng, blocked=blocked, prefix="test")

    train_path = os.path.join(OUT_DIR, "train.csv")
    test_path = os.path.join(OUT_DIR, "test.csv")
    write_csv(train_path, train_rows)
    write_csv(test_path, test_rows)

    # ---- built-in assertions ------------------------------------------------
    check_rows(train_rows, TRAIN_ROWS, "train")
    check_rows(test_rows, TEST_ROWS, "test")
    check_disjoint(train_rows, test_rows, train_frames, test_frames)
    check_files(train_path, test_path)

    summarize("train", train_rows)
    summarize("test", test_rows)
    print("\nFrames: train=%d, test=%d (templates disjoint)" % (
        sum(len(v) for v in train_frames.values()), sum(len(v) for v in test_frames.values())))
    print("All assertions passed.\n  -> %s\n  -> %s" % (train_path, test_path))


if __name__ == "__main__":
    main()
