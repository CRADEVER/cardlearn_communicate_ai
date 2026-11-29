#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_a2_dataset_v2.py  -  compositional training data for Agent A2
=====================================================================
Keep this file next to generate_a2_dataset.py (v1), which it imports.

  test.csv   byte-identical to v1 (rebuilt with the v1 code and seed), so old and new
             scores are comparable.
  train.csv  100,000 rows: ~20 % v1 train frames + ~80 % compositional sentences.
             Adds the column `fold` (0-4) for grouped cross-validation.

Why: v1 had 11 distinct dropped-consonant word pairs and 9 agreement pairs, so the model
memorised words. Here ONE grammar produces clean sentences and general error OPERATORS
corrupt them, over a few hundred target words.

Leakage control
  * HELD_OUT words (the error targets of the v1 test set in dropped-consonant, agreement,
    past-tense and some preposition / word-order frames) are never corrupted by the
    compositional engine (checked per operator, not as a ban on the word everywhere).
    v1 frames are reused unchanged (they already share las->last).
  * No train sentence or corrected sentence equals a test sentence or corrected sentence.
  * CAVEAT: v2 was written after reading the v1 test templates, so v1 test.csv is now a
    DEVELOPMENT test. Report final claims on a new, independently written blind set.

Run:  python generate_a2_dataset_v2.py
"""
import hashlib
import os
import random
import re
from collections import Counter, defaultdict

import generate_a2_dataset as v1

SEED = 20261129
N_FOLDS = 5
LEGACY_SHARE = 0.20
COLUMNS = v1.COLUMNS + ["fold"]

# Never corrupted by the compositional engine (see docstring).
HELD_OUT = {
    "dfc": {"good", "old", "lot", "kind", "world", "card", "last"},
    "verb": {"watch", "work", "plan", "belong", "drink", "stop",          # agreement
             "cook", "fix", "take", "write", "meet", "feel",              # past tense
             "listen", "wait", "look", "enjoy"},                          # preposition / calque
    "adj_noun": {"scarf", "shirt", "hat", "sweater", "raincoat", "cap"},  # noun-adjective order
}

# --------------------------------------------------------------------------- #
# Lexicon
# --------------------------------------------------------------------------- #
# base | third person | past | complements (separated by ;)
_VERBS = """
play|plays|played|football;the guitar;chess;badminton in the yard
read|reads|read|a short story;comic books;science magazines;the school newsletter
eat|eats|ate|breakfast at home;noodles for lunch;fresh fruit;rice with fish
go|goes|went|to school;to the library;to the post office;home early
get up|gets up|got up|at six o'clock;very early;before sunrise
do|does|did|the homework;the dishes;morning exercise
make|makes|made|a poster;breakfast for the family;a paper plane
help|helps|helped|the neighbours;a new student;with the housework
study|studies|studied|English;math at the library;for the science test
visit|visits|visited|the art museum;an old temple;a close friend
clean|cleans|cleaned|the classroom;the kitchen;the front yard
walk|walks|walked|to school;in the park;around the lake
ride|rides|rode|a bike to school;a horse at the farm
drive|drives|drove|to the airport;a small truck
sing|sings|sang|in the school choir;pop songs;a folk song
dance|dances|danced|at the school party;with a partner
draw|draws|drew|a map of the school;funny cartoons;a green plant
paint|paints|painted|the garden gate;a picture of the sea
teach|teaches|taught|English to children;a math class;the new student
learn|learns|learned|ten new words;to swim;about plant growth
buy|buys|bought|fresh bread;a birthday gift;some vegetables
sell|sells|sold|flowers at the market;hot soup;second-hand books
open|opens|opened|the window;the front door;a new account
close|closes|closed|the back door;the shop at nine
call|calls|called|the dentist;a close friend;the head teacher
ask|asks|asked|a difficult question;for help;the way to the bank
answer|answers|answered|the phone;every question
run|runs|ran|in the park;five kilometres;to the bus stand
swim|swims|swam|in the school pool;near the island
jog|jogs|jogged|around the pond;in the early morning
sleep|sleeps|slept|for eight hours;on the soft sofa
finish|finishes|finished|the history report;the housework;a long book
start|starts|started|the first lesson;a new project;work at seven
arrive|arrives|arrived|at school early;at the station on time
leave|leaves|left|home at seven;the camp before dark
bring|brings|brought|a packed lunch;a warm coat;the sports equipment
carry|carries|carried|a heavy box;the water bucket
wear|wears|wore|a school uniform;a red mask;a leather belt
speak|speaks|spoke|English in class;to the tourist;very softly
talk|talks|talked|about the weekend;to the dentist
tell|tells|told|a funny story;the truth;a joke at lunch
like|likes|liked|sweet food;the art class;fresh milk
love|loves|loved|small animals;the sound of rain;this island
want|wants|wanted|to join the art club;a glass of milk;a quiet desk
need|needs|needed|a new desk;more sleep;some help with math
have|has|had|a piano lesson;a sore hand;a big test
know|knows|knew|the right answer;the shortest road;that artist
live|lives|lived|near the park;in a small apartment;next to the bank
grow|grows|grew|vegetables in the yard;a lemon plant
water|waters|watered|the young plants;the flower bed
feed|feeds|fed|the dog;the birds in the garden
send|sends|sent|an email to the school;a post card home
receive|receives|received|a nice gift;a letter from abroad
use|uses|used|a computer;an online map;the new desk lamp
borrow|borrows|borrowed|books from the library;a bike from a friend
return|returns|returned|the library book;home after dark
join|joins|joined|the art club;a volunteer group
practise|practises|practised|speaking English;the dance steps
review|reviews|reviewed|the whole lesson;the word list
check|checks|checked|the answers;the train times;the shopping list
share|shares|shared|a desk with a classmate;notes after class
build|builds|built|model planes;a sand castle;a small tent
collect|collects|collected|old stamps;plastic bottles
save|saves|saved|money for a gift;every file
spend|spends|spent|time with the family;an hour at the gym
choose|chooses|chose|a healthy snack;a seat near the front
sit|sits|sat|near the window;on the ground
stand|stands|stood|near the board;at the front desk
catch|catches|caught|the early bus;a small fish
miss|misses|missed|the first bus;the art lesson
win|wins|won|the chess game;first prize
lose|loses|lost|the house key;the last match
prepare|prepares|prepared|dinner for the family;a short speech
wash|washes|washed|the dirty plates;the family car
repair|repairs|repaired|a broken chair;the garden fence
fly|flies|flew|a kite in the field;to the island
climb|climbs|climbed|the small hill;a tall tree
show|shows|showed|the photos to everyone;a visitor around
explain|explains|explained|the grammar point;the game rules
try|tries|tried|a new dish;the climbing wall
count|counts|counted|the empty seats;the coins in the box
lift|lifts|lifted|the heavy box;the school bag
hunt|hunts|hunted|for sea shells;for a cheap gift
rent|rents|rented|a small tent;a room near school
print|prints|printed|the essay;a colour map
plant|plants|planted|a young tree;some flowers
mend|mends|mended|the torn net;a school bag
fold|folds|folded|the clean clothes;a paper boat
hold|holds|held|the baby;a monthly meeting
find|finds|found|a quiet spot;the answer online
pack|packs|packed|a lunch box;the camping bag
book|books|booked|a train ticket;a table for dinner
cut|cuts|cut|the fruit;some coloured paper
"""
VERBS = []
for line in _VERBS.strip().splitlines():
    b, s3, past, comps = line.split("|")
    if b.split()[0] not in HELD_OUT["verb"]:
        VERBS.append((b, s3, past, comps.split(";")))

THINGS = ("desk mask list post gift shelf map test nest tent belt lamp stamp board net tool kite "
          "box bag book pen bell key coat boot hat watchband bucket ticket blanket pocket basket "
          "jacket skirt shirt sock cup plate fork knife clock chart report poster robot tablet "
          "laptop helmet racket magnet carpet cabinet notebook backpack dictionary").split()
PEOPLE = ("student parent artist dentist tourist friend husband child scientist pianist florist "
          "guard chef nurse pilot captain assistant visitor servant cyclist neighbour teacher "
          "doctor farmer singer dancer").split()
PLACES = ("park bank forest island pond yard field restaurant apartment market post-office camp "
          "bookshop school library museum gym farm hotel airport station garden stadium cafe "
          "clinic factory theatre bridge").split()
PLACES = [p.replace("-", " ") for p in PLACES]

THING_ADJ = ("soft bright light flat short broken new small big blue red green pink cheap expensive "
             "useful heavy clean dirty black white round modern wooden plastic strange perfect "
             "different important").split()
PEOPLE_ADJ = ("smart honest patient quiet polite brilliant silent excellent young tall friendly "
              "careful clever funny helpful lazy brave shy creative cheerful proud confident "
              "pleasant important").split()
PLACE_ADJ = ("quiet wild vast modern ancient small big famous crowded peaceful beautiful clean "
             "noisy distant pleasant different perfect bright new").split()
STATE_ADJ = ("tired happy proud upset afraid hungry sick glad bored calm excited nervous ready busy "
             "late confident sad worried sleepy thirsty").split()
UNCOUNT = ("homework exercises tests projects reports chores lessons assignments tasks "
           "meetings emails photos stamps plants").split()

SG_SUBJ = ["he", "she", "my brother", "my sister", "my father", "my mother", "the teacher",
           "our monitor", "my best friend", "the new student", "my uncle", "my aunt",
           "his cousin", "her neighbour", "our coach", "the little child"]
PL_SUBJ = ["I", "we", "they", "my friends", "my parents", "the students", "my cousins",
           "many people", "the children", "our neighbours", "his classmates", "most students",
           "the young artists"]
TIMES_HAB = ["", "every day", "every morning", "every evening", "on Sundays", "after school",
             "at the weekend", "twice a week", "before dinner", "in the afternoon",
             "during the summer", "on Friday nights"]
FREQ = ["", "", "usually", "often", "always", "sometimes", "never", "rarely"]
TIMES_PAST = ["yesterday", "last week", "last night", "last month", "last Sunday",
              "two days ago", "a week ago", "yesterday morning", "last summer",
              "this time last year", "last Friday", "an hour ago"]
TIMES_FUT = ["", "tomorrow", "next week", "tonight", "this weekend", "after class", "soon"]
MODALS = ["can", "will", "should", "must", "might", "would like to", "is going to"]

# verb + object that make sense after both "where" and "when"
WHERE_WHEN = [("study", "English"), ("buy", "fresh bread"), ("practise", "speaking"),
              ("play", "football"), ("eat", "fresh fruit"), ("read", "comic books"),
              ("sell", "hot soup"), ("learn", "to swim"), ("paint", "a picture of the sea"),
              ("meet", ""), ("sing", "pop songs"), ("repair", "a broken chair"),
              ("teach", "a math class"), ("wash", "the family car"), ("do", "the homework")]
WHERE_WHEN = [x for x in WHERE_WHEN if x[0] not in HELD_OUT["verb"]]

# head word | correct preposition | wrong prepositions | sentence frame ({S} subject, {be}, {V:..})
_COLL = [
    ("good", "at", "in on", "be", ["math", "drawing", "chess", "public speaking", "swimming"]),
    ("interested", "in", "on about", "be", ["history", "robotics", "painting", "the art class"]),
    ("afraid", "of", "from with", "be", ["big dogs", "the dark", "deep water", "spiders"]),
    ("proud", "of", "for with", "be", ["the team", "this result", "the school", "the project"]),
    ("famous", "for", "about with", "be", ["its fresh fruit", "this song", "the painting"]),
    ("tired", "of", "about for", "be", ["junk food", "the long wait", "this noise"]),
    ("different", "from", "with of", "be", ["the others", "last year's group", "that class"]),
    ("similar", "to", "with as", "be", ["the others", "that design", "the first plan"]),
    ("fond", "of", "with in", "be", ["small animals", "folk music", "this garden"]),
    ("keen", "on", "in of", "be", ["sports", "photography", "the new club"]),
    ("responsible", "for", "of about", "be", ["the class fund", "the garden", "this report"]),
    ("worried", "about", "of on", "be", ["the test", "the weather", "the results"]),
    ("angry", "with", "on of", "be", ["the noisy boys", "that driver", "a classmate"]),
    ("married", "to", "with of", "be", ["a doctor", "a famous artist", "a teacher"]),
    ("depend", "on", "of in", "depend|depends", ["the weather", "public transport", "online maps"]),
    ("arrive", "at", "to in", "arrive|arrives", ["the station", "school", "the camp", "the museum"]),
    ("agree", "with", "for about", "agree|agrees", ["the teacher", "this idea", "the plan"]),
    ("apologise", "for", "about of", "apologise|apologises", ["the delay", "the mistake"]),
    ("apply", "for", "to in", "apply|applies", ["a summer job", "the scholarship"]),
    ("believe", "in", "on at", "believe|believes", ["hard training", "good luck", "teamwork"]),
    ("care", "about", "to on", "care|cares", ["the environment", "good health", "other people"]),
    ("complain", "about", "for on", "complain|complains", ["the noise", "the food", "the heat"]),
    ("consist", "of", "from in", "consist|consists", ["ten members", "three parts"]),
    ("dream", "about", "at for", "dream|dreams", ["a trip abroad", "a new house"]),
    ("laugh", "at", "to on", "laugh|laughs", ["the funny joke", "that cartoon"]),
    ("pay", "for", "to about", "pay|pays", ["the tickets", "the new lamp", "lunch"]),
    ("search", "for", "about of", "search|searches", ["the lost key", "a cheap room"]),
    ("succeed", "in", "on to", "succeed|succeeds", ["business", "the final round"]),
    ("suffer", "from", "of with", "suffer|suffers", ["headaches", "a bad cold"]),
    ("think", "about", "to at", "think|thinks", ["the problem", "the next step"]),
    ("talk", "about", "for at", "talk|talks", ["the new film", "the school trip"]),
    ("ask", "for", "to on", "ask|asks", ["more time", "a glass of milk"]),
]
FORMS = {}                       # inflected form -> base (for grouping v1 rows by lemma)
for _b, _s, _p, _ in VERBS:
    for _f in (_b, _s, _p):
        FORMS.setdefault(_f.split()[0], _b.split()[0])


# --------------------------------------------------------------------------- #
# Small helpers
# --------------------------------------------------------------------------- #
def art(word):
    if word.startswith(("hon", "hour")):
        return "an"
    if word.startswith(("uni", "use")):
        return "a"
    return "an" if word[0] in "aeiou" else "a"


def cap(s):
    return s[0].upper() + s[1:]


def sent(*parts, end="."):
    return cap(" ".join(p for p in parts if p)) + end


def subject(rng, number=None):
    number = number or rng.choice(["sg", "pl"])
    if number == "sg":
        s = rng.choice(SG_SUBJ + v1.NAMES["train"])
    else:
        names = rng.sample(v1.NAMES["train"], 2)
        s = rng.choice(PL_SUBJ + ["%s and %s" % tuple(names)])
    return s, number


def noun_phrase(rng):
    nouns, adjs = rng.choice([(THINGS, THING_ADJ), (PEOPLE, PEOPLE_ADJ), (PLACES, PLACE_ADJ)])
    return rng.choice(adjs), rng.choice(nouns)


def pres(v, num):
    return v[1] if num == "sg" else v[0]


def be_now(subj, num):
    return "am" if subj == "I" else ("is" if num == "sg" else "are")


# --------------------------------------------------------------------------- #
# Clean grammar: shared carrier sentences for "none" and dropped-consonant
# --------------------------------------------------------------------------- #
def clean_sentence(rng):
    s, n = subject(rng)
    v = rng.choice(VERBS)
    c = rng.choice(v[3])
    k = rng.randrange(10)
    if k == 0:
        return sent(s, rng.choice(FREQ), pres(v, n), c, rng.choice(TIMES_HAB))
    if k == 1:
        t = rng.choice(TIMES_PAST)
        if rng.random() < .5:
            return sent(t + ",", s, v[2], c)
        return sent(s, v[2], c, t)
    if k == 2:
        m = rng.choice(MODALS)
        if m == "is going to":
            m = be_now(s, n) + " going to"
        return sent(s, m, v[0], c, rng.choice(TIMES_FUT))
    if k == 3:
        return sent(s, "doesn't" if n == "sg" else "don't", v[0], c, rng.choice(TIMES_HAB))
    if k == 4:
        return sent("does" if n == "sg" else "do", s, v[0], c, rng.choice(TIMES_HAB), end="?")
    if k == 5:
        return sent(s, "didn't", v[0], c, rng.choice(TIMES_PAST))
    if k == 6:
        adj, noun = noun_phrase(rng)
        verb = rng.choice([("see", "sees", "saw"), ("find", "finds", "found"),
                           ("need", "needs", "needed"), ("like", "likes", "liked")])
        form = verb[2] if rng.random() < .5 else pres(verb, n)
        t = rng.choice(TIMES_PAST if form == verb[2] else TIMES_HAB)
        return sent(s, form, art(adj), adj, noun, t)
    if k == 7:
        adj, noun = noun_phrase(rng)
        return sent("there is", art(adj), adj, noun, "near the", rng.choice(PLACES))
    if k == 8:
        return sent(s, be_now(s, n), rng.choice(["", "very", "really", "a little"]),
                    rng.choice(STATE_ADJ), rng.choice(["today", "now", "this evening", ""]))
    adj = rng.choice(PEOPLE_ADJ)
    noun = rng.choice(PEOPLE)
    s, n = subject(rng, "sg")
    return sent(s, "is", art(adj), adj, noun)


# --------------------------------------------------------------------------- #
# Error operators -> (correct, wrong, severity, target_lemma, construction)
# --------------------------------------------------------------------------- #
def op_agreement(rng):
    k = rng.choices(range(8), weights=[34, 14, 10, 10, 8, 8, 8, 8])[0]
    v = rng.choice(VERBS)
    c = rng.choice(v[3])
    lemma = v[0].split()[0]
    if k in (0, 1):                       # bare present tense, both directions
        while v[2] == v[0]:                # "he read / cut" would be valid past tense
            v = rng.choice(VERBS)
        c, lemma = rng.choice(v[3]), v[0].split()[0]
        s, n = subject(rng, "sg" if k == 0 else "pl")
        a, t = rng.choice(FREQ), rng.choice(TIMES_HAB)
        good, bad = (v[1], v[0]) if n == "sg" else (v[0], v[1])
        return sent(s, a, good, c, t), sent(s, a, bad, c, t), "moderate", lemma, "sva_pres_" + n
    if k == 2:                            # do-support negation
        s, n = subject(rng)
        good, bad = ("doesn't", "don't") if n == "sg" else ("don't", "doesn't")
        t = rng.choice(TIMES_HAB)
        return sent(s, good, v[0], c, t), sent(s, bad, v[0], c, t), "moderate", lemma, "sva_neg"
    if k == 3:                            # questions
        s, n = subject(rng)
        good, bad = ("does", "do") if n == "sg" else ("do", "does")
        t = rng.choice(TIMES_HAB)
        if rng.random() < .5:
            return (sent(good, s, v[0], c, t, end="?"), sent(bad, s, v[0], c, t, end="?"),
                    "moderate", lemma, "sva_q_aux")
        return _q_double(rng, v, c, t, lemma)
    if k == 4:                            # existential, both directions
        place = rng.choice(PLACES)
        if rng.random() < .5:
            adj, noun = noun_phrase(rng)
            good, bad, rest = "is", "are", "%s %s %s" % (art(adj), adj, noun)
        else:
            noun = rng.choice(THINGS + PEOPLE)
            plural = noun + ("es" if noun.endswith(("s", "x", "ch")) else "s")
            if noun.endswith("y"):
                plural = noun[:-1] + "ies"
            if noun == "child":
                plural = "children"
            if noun == "knife":
                plural = "knives"
            good, bad = "are", "is"
            rest = "%s %s" % (rng.choice(["many", "some", "two", "several", "a few"]), plural)
        tail = rng.choice(["near the " + place, "in the " + place, "at the " + place])
        return (sent("there", good, rest, tail), sent("there", bad, rest, tail),
                "minor", noun, "sva_there")
    if k == 5:                            # be + adjective
        s, n = subject(rng)
        if s == "I":
            s, n = "we", "pl"
        adj = rng.choice(STATE_ADJ)
        past = rng.random() < .4
        pair = ("was", "were") if past else ("is", "are")
        good, bad = pair if n == "sg" else pair[::-1]
        deg = rng.choice(["", "very", "really", "so"])
        t = rng.choice(TIMES_PAST) if past else rng.choice(["today", "now", ""])
        return sent(s, good, deg, adj, t), sent(s, bad, deg, adj, t), "minor", adj, "sva_be"
    if k == 6:                            # head noun vs. nearest noun
        noun = rng.choice(THINGS)
        if noun.endswith(("s", "x", "ch", "y", "fe")):
            noun = "desk"
        adj = rng.choice(THING_ADJ)
        where = rng.choice(["on the table", "in the box", "near the door", "on the shelf",
                            "in this room", "under the chair"])
        if rng.random() < .5:
            head, good, bad = "the %ss %s" % (noun, where), "are", "is"
        else:
            head, good, bad = "one of the %ss" % noun, "is", "are"
        return sent(head, good, adj), sent(head, bad, adj), "minor", noun, "sva_head"
    s, n = subject(rng)                   # 3sg after a modal
    m = rng.choice(["can", "will", "should", "must", "might"])
    t = rng.choice(TIMES_FUT)
    return sent(s, m, v[0], c, t), sent(s, m, v[1], c, t), "moderate", lemma, "sva_modal"


def _q_double(rng, v, c, t, lemma):
    s = rng.choice(SG_SUBJ + v1.NAMES["train"])
    return (sent("does", s, v[0], c, t, end="?"), sent("does", s, v[1], c, t, end="?"),
            "moderate", lemma, "sva_q_double")


def op_past(rng):
    t = rng.choice(TIMES_PAST)
    if rng.random() < .08:
        s, n = subject(rng)
        if s == "I":
            s, n = "we", "pl"
        adj = rng.choice(STATE_ADJ)
        good = "was" if n == "sg" else "were"
        return (sent(s, good, adj, t), sent(s, be_now(s, n), adj, t), "moderate", adj, "past_be")
    while True:
        v = rng.choice(VERBS)
        if v[2] != v[0]:
            break
    s, _ = subject(rng)
    c = rng.choice(v[3])
    extra = rng.choice(["", "", "also", "then", "finally"])
    if rng.random() < .5:
        a, b = sent(t + ",", s, extra, v[2], c), sent(t + ",", s, extra, v[0], c)
    else:
        a, b = sent(s, extra, v[2], c, t), sent(s, extra, v[0], c, t)
    return a, b, "moderate", v[0].split()[0], "past_verb"


def op_article_prep(rng):
    k = rng.choices(range(5), weights=[30, 10, 25, 20, 15])[0]
    s, n = subject(rng)
    if k in (0, 1):
        adj, noun = noun_phrase(rng)
        verb = rng.choice([("see", "sees", "saw"), ("find", "finds", "found"),
                           ("need", "needs", "needed"), ("want", "wants", "wanted"),
                           ("draw", "draws", "drew"), ("remember", "remembers", "remembered")])
        past = rng.random() < .5
        form = verb[2] if past else pres(verb, n)
        t = rng.choice(TIMES_PAST if past else TIMES_HAB)
        use_adj = adj if rng.random() < .7 else ""
        head = use_adj or noun
        good = sent(s, form, art(head), use_adj, noun, t)
        if k == 0:
            return good, sent(s, form, use_adj, noun, t), "minor", noun, "art_drop"
        wrong = "an" if art(head) == "a" else "a"
        return good, sent(s, form, wrong, use_adj, noun, t), "minor", noun, "art_a_an"
    if k in (2, 3):
        head, prep, wrongs, verb, objs = rng.choice(_COLL)
        obj = rng.choice(objs)
        if verb == "be":
            pre = "%s %s" % (rng.choice([be_now(s, n), "was" if n == "sg" or s == "I" else "were"]),
                             rng.choice(["", "very", "really"]))
            if head == "married":
                pre = pre.split()[0]
            pre = (pre.strip() + " " + head)
        else:
            base, third = verb.split("|")
            pre = rng.choice([third if n == "sg" else base, "will " + base, "may " + base])
        t = rng.choice(["", "", "now", "these days", "sometimes"]) if verb == "be" else \
            rng.choice(["", "", "this week", "sometimes"])
        t = "" if t == "now" and pre.startswith(("was", "were")) else t
        good = sent(s, pre, prep, obj, t)
        if k == 2:
            bad = rng.choice(wrongs.split())
            return good, sent(s, pre, bad, obj, t), "moderate", head, "prep_sub"
        return good, sent(s, pre, obj, t), "moderate", head, "prep_drop"
    prep, when, wrongs = rng.choice(
        [("on", d, "in at") for d in ("Monday", "Tuesday", "Friday", "Sunday", "Saturday morning",
                                      "my birthday", "the second of May")]
        + [("in", m, "on at") for m in ("January", "March", "June", "September", "the summer", "2027")]
        + [("at", h, "in on") for h in ("seven o'clock", "noon", "midnight", "half past eight")])
    event = rng.choice(["the art class", "the school trip", "the big match", "the club meeting",
                        "the swimming lesson", "the music show", "the charity run"])
    lead = rng.choice(["%s starts" % event, "%s will start" % event, "we have %s" % event,
                       "they hold %s" % event])
    good = sent(lead, prep, when)
    if prep != "at" or rng.random() < .7:
        return good, sent(lead, rng.choice(wrongs.split()), when), "moderate", when, "prep_time_sub"
    return good, sent(lead, when), "moderate", when, "prep_time_drop"


def op_calque(rng):
    k = rng.choices(range(8), weights=[22, 14, 10, 14, 10, 14, 8, 8])[0]
    s, n = subject(rng)
    if k == 0:                            # noun before adjective
        adj, noun = noun_phrase(rng)
        while noun in HELD_OUT["adj_noun"]:
            adj, noun = noun_phrase(rng)
        deg = rng.choice(["", "", "very", "really"])
        verb = rng.choice([("see", "sees", "saw"), ("find", "finds", "found"),
                           ("need", "needs", "needed"), ("like", "likes", "liked")])
        past = rng.random() < .5
        form = verb[2] if past else pres(verb, n)
        t = rng.choice(TIMES_PAST if past else TIMES_HAB)
        if rng.random() < .3:
            s, n = subject(rng, "sg")
            form, t = "is", ""
        a = art(deg or adj)
        return (sent(s, form, a, deg, adj, noun, t), sent(s, form, art(noun), noun, deg, adj, t),
                "moderate", noun, "calque_adj")
    v = rng.choice(VERBS)
    c = rng.choice(v[3])
    lemma = v[0].split()[0]
    if k == 1:                            # time phrase between subject and verb
        past = rng.random() < .5
        t = rng.choice(["yesterday", "this morning", "last night"] if past else
                       ["every day", "every morning", "every evening", "every week"])
        form = v[2] if past else pres(v, n)
        return sent(s, form, c, t), sent(s, t, form, c), "moderate", lemma, "calque_time"
    if k == 2:                            # "always" at the end
        form, t = pres(v, n), rng.choice(["", "in the morning", "after school"])
        return sent(s, "always", form, c, t), sent(s, form, c, "always", t), \
            "moderate", lemma, "calque_always"
    if k == 3:                            # very + verb
        verb = rng.choice([("like", "likes"), ("love", "loves"), ("want", "wants"),
                           ("need", "needs"), ("miss", "misses"), ("hate", "hates"),
                           ("prefer", "prefers"), ("respect", "respects")])
        obj = rng.choice(["this " + rng.choice(THINGS), "the " + rng.choice(PLACES),
                          "that " + rng.choice(PEOPLE), "sweet food", "folk music", "the sea"])
        form = pres(verb, n)
        return sent(s, "really", form, obj), sent(s, "very", form, obj), \
            "moderate", verb[0], "calque_very"
    if k == 4:                            # possessor after noun
        poss, of = rng.choice([("my", "of me"), ("his", "of him"), ("her", "of her"),
                               ("our", "of us"), ("their", "of them")])
        form = rng.choice(["likes", "found", "saw", "needs", "borrowed", "remembers"])
        noun = rng.choice(THINGS if form == "borrowed" else THINGS + PEOPLE)
        who, _ = subject(rng, "sg")
        t = rng.choice(["", "yesterday"]) if form.endswith("d") or form == "saw" else ""
        return (sent(who, form, poss, noun, t), sent(who, form, noun, of, t),
                "moderate", noun, "calque_poss")
    if k == 5:                            # wh- in situ
        wh = rng.choice(["where", "when", "what"])
        if s == "I":
            s, n = "you", "pl"
        past = rng.random() < .4
        aux = "did" if past else ("does" if n == "sg" else "do")
        form = v[2] if past else pres(v, n)
        if wh == "what":
            head = rng.choice(["buy", "read", "need", "draw", "find", "choose", "bring", "sell"])
            vv = next(x for x in VERBS if x[0] == head)
            form = vv[2] if past else pres(vv, n)
            return (sent("what", aux, s, head, end="?"), sent(s, form, "what", end="?"),
                    "major", head, "calque_what")
        vb, obj = rng.choice(WHERE_WHEN)
        v = next(x for x in VERBS if x[0] == vb)
        c, lemma, form = obj, vb, v[2] if past else pres(v, n)
        return (sent(wh, aux, s, v[0], c, end="?"), sent(s, form, c, wh, end="?"),
                "major", lemma, "calque_wh")
    if k == 6:                            # quantifier after noun
        noun = rng.choice(UNCOUNT)
        t = rng.choice(["this week", "today", "this month", "tonight", "now", ""])
        form = rng.choice([("have", "has"), ("need", "needs"), ("get", "gets")])
        form = pres(form, n)
        q = rng.choice(["a lot of", "so many"]) if noun.endswith("s") else "a lot of"
        return (sent(s, form, q, noun, t), sent(s, form, noun, "many", t),
                "moderate", noun, "calque_many")
    adj = rng.choice(STATE_ADJ + PEOPLE_ADJ)
    deg = rng.choice(["very", "extremely"])   # degree word after adjective ("too" = "also": ambiguous)
    t = rng.choice(["", "today", "this evening"])
    form = be_now(s, n)
    return sent(s, form, deg, adj, t), sent(s, form, adj, deg, t), "moderate", adj, "calque_degree"


# ----- dropped final consonant: corrupt ANY eligible word of a clean sentence ----- #
CLUSTERS = ("st", "nd", "ld", "rd", "nt", "lt", "ft", "ct", "pt", "xt", "sk", "nk", "lk",
            "mp", "lp", "rk", "rt", "lf")
FUNCTION_WORDS = {
    "and", "can", "will", "must", "would", "should", "might", "don't", "doesn't", "didn't",
    "that", "it", "at", "not", "but", "what", "did", "had", "got", "went", "sent", "spent",
    "built", "held", "found", "told", "sold", "stood", "lent", "slept", "left", "lost",
    "taught", "caught", "bought", "brought", "sat", "ran", "fed", "read", "want",
}
INFLECTED = {w for v in VERBS for w in (v[2].split()[0],) if v[2] != v[0]}


def truncations(word):
    """Orthographic simulation of a missing coda. Returns the truncated form or None."""
    w = word
    if (not w.isalpha() or not w.islower() or len(w) < 3 or w in HELD_OUT["dfc"]
            or w in HELD_OUT["verb"] or w in FUNCTION_WORDS or w in INFLECTED
            or w.endswith("ed")):
        return None
    if w.endswith(CLUSTERS):
        return w[:-1]
    if w[-1] in "tdkp" and w[-2] in "aeiou":
        return w[:-1]
    if w.endswith("ck"):
        return w[:-2]
    return None


class DroppedConsonant:
    """Picks the target WORD first (uniformly), then a clean sentence containing it."""

    def __init__(self, rng, n_pool=250_000):
        index = defaultdict(list)
        for _ in range(n_pool):
            s = clean_sentence(rng)
            words = s[:-1].split(" ")
            for i, w in enumerate(words):
                if truncations(w):
                    index[w].append((s, i))
        self.index = {w: v for w, v in index.items() if len(v) >= 20}
        self.words = sorted(self.index)

    def __call__(self, rng):
        w = rng.choice(self.words)
        s, i = rng.choice(self.index[w])
        words = s[:-1].split(" ")
        words[i] = truncations(w)
        return s, " ".join(words) + s[-1], "moderate", w, "dfc_cluster" if w.endswith(CLUSTERS) else "dfc_coda"


# --------------------------------------------------------------------------- #
# Assembly
# --------------------------------------------------------------------------- #
def minimal_span(wrong, correct):
    """Smallest word span (non-empty on both sides) with wrong.replace(err, cor, 1) == correct."""
    a, b = wrong.split(" "), correct.split(" ")
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    j = 0
    while j < min(len(a), len(b)) - i and a[-1 - j] == b[-1 - j]:
        j += 1
    while True:
        e, c = " ".join(a[i:len(a) - j]), " ".join(b[i:len(b) - j])
        if e and c:
            if e[-1] in ".?," and c[-1] == e[-1]:
                e, c = e[:-1], c[:-1]
            if e and c and wrong.replace(e, c, 1) == correct:
                return e, c
        if i > 0:
            i -= 1
        elif j > 0:
            j -= 1
        else:
            return wrong, correct


def stable_fold(key):
    return int(hashlib.md5(key.lower().encode()).hexdigest(), 16) % N_FOLDS


def legacy_key(cat, err, cor, fid):
    """Group v1 rows by the same lemma key as compositional rows where possible."""
    e, c = err.lower().split(), cor.lower().split()
    if cat == "dropped_final_consonant":
        for x, y in zip(e, c):
            if x != y:
                return y.strip(".,?")
    if cat in ("past_tense_omission", "subject_verb_agreement"):
        for w in e + c:
            if w in FORMS and w not in ("is", "are"):
                return FORMS[w]
    return fid


def make_row(cat, sentence, corrected, err, cor, sev, fid, fold):
    return {"sentence": sentence, "corrected_sentence": corrected, "error_category": cat,
            "error_span": err, "correction_span": cor, "severity": sev,
            "should_pause": int(sev in v1.PAUSE_SEVERITIES), "frame_id": fid, "fold": fold}


def build_train(test_rows, total=v1.TRAIN_ROWS):
    rng = random.Random(SEED)
    counts = v1.class_counts(total)
    blocked = {r["sentence"] for r in test_rows} | {r["corrected_sentence"] for r in test_rows}
    seen, corrected_fold, rows = set(), {}, []

    def accept(row):
        s, c, f = row["sentence"], row["corrected_sentence"], row["fold"]
        if s in seen or s in blocked or c in blocked or corrected_fold.get(c, f) != f:
            return False
        # a corrected sentence and every corruption of it stay in one fold
        if s in corrected_fold and corrected_fold[s] != f:
            return False
        seen.add(s)
        corrected_fold[c] = f
        rows.append(row)
        return True

    ops = {"article_preposition": op_article_prep,
           "dropped_final_consonant": DroppedConsonant(rng),
           "past_tense_omission": op_past,
           "subject_verb_agreement": op_agreement,
           "vietnamese_word_order_calque": op_calque}
    frames = v1.build_frames("train", v1.TRAIN_SPEC)
    none_quota = v1.class_counts(total)["none"]
    per_cat_none = {c: none_quota // 5 + (i < none_quota % 5)
                    for i, c in enumerate(v1.ERROR_CATEGORIES)}

    for cat in v1.ERROR_CATEGORIES:
        for label, need in ((cat, counts[cat]), ("none", per_cat_none[cat])):
            have = 0
            # (a) v1 frames
            pool = v1.sample_class(frames[cat], int(need * LEGACY_SHARE), cat, rng, set(), blocked)
            for r in pool:
                fold = stable_fold(legacy_key(cat, r["error_span"], r["correction_span"], r["frame_id"]))
                c = r["corrected_sentence"]
                if label == "none":
                    row = make_row("none", c, c, "", "", "none", r["frame_id"], fold)
                else:
                    row = make_row(cat, r["sentence"], c, r["error_span"], r["correction_span"],
                                   r["severity"], r["frame_id"], fold)
                have += accept(row)
            # (b) compositional
            tries = 0
            while have < need:
                tries += 1
                if tries > need * 60:
                    raise RuntimeError("cannot fill %s/%s (%d of %d)" % (label, cat, have, need))
                cor, bad, sev, lemma, constr = ops[cat](rng)
                if label == "none" and rng.random() < .35:       # extra generic hard negatives
                    cor, constr = clean_sentence(rng), "clean"
                    lemma = cor
                if rng.random() < .5:
                    kind = "q" if cor.endswith("?") else "s"
                    o = rng.choice(v1.OPENERS["train"][kind])
                    cor, bad = o + v1.lower_first(cor), o + v1.lower_first(bad)
                fold = stable_fold(lemma)
                fid = "v2_%s|%s" % (constr, lemma if constr != "clean" else "x")
                if label == "none":
                    row = make_row("none", cor, cor, "", "", "none", fid, fold)
                else:
                    if bad == cor:
                        continue
                    e, c = minimal_span(bad, cor)
                    row = make_row(cat, bad, cor, e, c, sev, fid, fold)
                have += accept(row)

    # an erroneous sentence must never also exist as a correct ("none") sentence
    correct = {r["corrected_sentence"] for r in rows}
    clash = [r for r in rows if r["error_category"] != "none" and r["sentence"] in correct]
    assert not clash, "label conflict, e.g. %r" % (clash[:3],)
    rng.shuffle(rows)
    for i, r in enumerate(rows, 1):
        r["id"] = "train_%06d" % i
    return rows


def rebuild_v1_test():
    rng = random.Random(v1.SEED)
    tr_frames = v1.build_frames("train", v1.TRAIN_SPEC)
    te_frames = v1.build_frames("test", v1.TEST_SPEC)
    old = v1.generate_split(tr_frames, v1.TRAIN_ROWS, rng, blocked=set(), prefix="train")
    blocked = {r["sentence"] for r in old} | {r["corrected_sentence"] for r in old}
    return v1.generate_split(te_frames, v1.TEST_ROWS, rng, blocked=blocked, prefix="test")


def edit_pair(r):
    a = re.findall(r"[a-z0-9']+", r["sentence"].lower())
    b = re.findall(r"[a-z0-9']+", r["corrected_sentence"].lower())
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    j = 0
    while j < min(len(a), len(b)) - i and a[-1 - j] == b[-1 - j]:
        j += 1
    return " ".join(a[i:len(a) - j]), " ".join(b[i:len(b) - j])


def write(path, rows, columns):
    import csv
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=columns)
        w.writeheader()
        for r in rows:
            w.writerow({c: r[c] for c in columns})


def main():
    out = v1.OUT_DIR
    test_rows = rebuild_v1_test()
    train_rows = build_train(test_rows)

    v1.check_rows(train_rows, v1.TRAIN_ROWS, "train")
    v1.check_rows(test_rows, v1.TEST_ROWS, "test")
    tr_all = {r["sentence"] for r in train_rows} | {r["corrected_sentence"] for r in train_rows}
    te_all = {r["sentence"] for r in test_rows} | {r["corrected_sentence"] for r in test_rows}
    assert not (tr_all & te_all), "train/test sentence overlap"
    fold_of = {}
    for r in train_rows:
        assert fold_of.setdefault(r["corrected_sentence"], r["fold"]) == r["fold"], "pair split across folds"
    for r in train_rows:
        if r["frame_id"].startswith("v2_dfc"):
            word = r["frame_id"].split("|")[1]
            assert word not in HELD_OUT["dfc"], "held-out word corrupted: " + word

    write(os.path.join(out, "train.csv"), train_rows, COLUMNS)
    write(os.path.join(out, "test.csv"), test_rows, v1.COLUMNS)

    v1.summarize("train", train_rows)
    v1.summarize("test", test_rows)
    print("\nfold sizes:", dict(sorted(Counter(r["fold"] for r in train_rows).items())))
    print("\n%-30s %18s %26s" % ("class", "train word edits", "test rows w/ edit in train"))
    for cat in v1.ERROR_CATEGORIES:
        seen = {edit_pair(r) for r in train_rows if r["error_category"] == cat}
        te = [r for r in test_rows if r["error_category"] == cat]
        hit = sum(edit_pair(r) in seen for r in te) / len(te)
        print("%-30s %18d %25.1f%%" % (cat, len(seen), 100 * hit))
    print("\nAll assertions passed. -> %s/{train,test}.csv" % out)


if __name__ == "__main__":
    main()
