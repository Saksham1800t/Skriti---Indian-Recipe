"""Deterministic course classifier (Breakfast / Main Course / Snack / Dessert / Side / Beverage).

A title is named after its LAST dish word ("buttermilk curry" is a curry, "coffee cake" is a cake,
"chutney sandwich" is a sandwich), so we take the right-most keyword of the title's head - the part
before "with", "in", "topped" ... - and only fall back to the rest of the title if the head has none.
"""
from __future__ import annotations

import re

KEYWORDS: dict[str, list[str]] = {
    "Beverage": [
        "lassi", "smoothie", "shake", "milkshake", "juice", "tea", "chai", "coffee", "latte", "cappuccino", "cooler",
        "lemonade", "sharbat", "sherbet", "mocktail", "soup shot", "buttermilk", "chaas", "thandai", "kadha", "punch",
        "drink", "squash drink", "panna", "frappe", "milk",
    ],
    "Dessert": [
        "halwa", "kheer", "payasam", "payesam", "ladoo", "laddu", "laddoo", "barfi", "burfi", "cake", "cupcake",
        "cheesecake", "pudding", "ice cream", "cookie", "brownie", "jalebi", "gulab jamun", "mousse", "rasgulla",
        "rosogolla", "shrikhand", "peda", "mithai", "tart", "pie", "custard", "kulfi", "brittle", "chikki", "sheera",
        "muffin", "fudge", "truffle", "tiramisu", "panna cotta", "trifle", "parfait", "crumble", "rabri", "modak",
        "sandesh", "rasmalai", "falooda", "donut", "doughnut", "meringue", "sorbet", "gelato", "candy", "cobbler",
        "apple crisp", "berry crisp", "peach crisp", "rhubarb crisp", "blondie", "biscotti", "macaroon", "frosting", "icing", "imarti", "gujiya", "karanji", "malpua",
        "mysore pak", "son papdi", "phirni", "sweet", "baklava", "meetha",
    ],
    "Breakfast": [
        "upma", "poha", "idli", "dosa", "uttapam", "paratha", "parantha", "cheela", "chilla", "pancake", "omelette",
        "omelet", "porridge", "toast", "breakfast", "pongal", "thepla", "appam", "puttu", "waffle", "cereal",
        "granola", "muesli", "bhurji", "idiyappam", "paniyaram", "adai", "pesarattu", "frittata", "oats", "oatmeal",
    ],
    "Side": [
        "raita", "chutney", "salad", "pickle", "achar", "papad", "dip", "podi", "salsa", "sauce", "relish", "dressing",
        "slaw", "coleslaw", "guacamole", "hummus", "pachadi", "thogayal", "togayal", "thuvaiyal", "thuvayal", "gojju", "kosambari",
        "kachumber", "koshimbir", "jam", "spread", "seasoning", "masala powder", "spice mix", "pesto", "vinaigrette",
        "marinade",
    ],
    "Snack": [
        "pakora", "pakoda", "bhajiya", "tikki", "cutlet", "samosa", "chaat", "vada", "sandwich", "roll", "kachori",
        "dhokla", "khandvi", "chips", "popcorn", "kebab", "kabab", "bhel", "puri", "fritter", "nugget", "bite",
        "energy bite", "taco", "nacho", "quesadilla", "wrap", "burger", "pizza", "bruschetta", "croquette", "momo",
        "spring roll", "manchurian", "tortilla chips", "canape", "ball", "slider", "popper", "wedge", "fries",
        "french fries", "mathri", "namkeen", "murukku", "chakli", "bonda", "bajji", "pav", "garlic bread", "toastie",
        "frankie", "sev", "bhakarwadi", "crostini", "crackers", "puff", "appetizer", "whirl", "energy bar", "granola bar",
    ],
    # "Main Course" words exist so they can out-rank an earlier snack/side/drink word.
    "Main Course": [
        "curry", "sabzi", "sabji", "subzi", "shaak", "saagu", "gravy", "masala", "korma", "kurma", "kofta", "kadhi",
        "kuzhambu", "kulambu", "sambar", "sambhar", "rasam", "dal", "daal", "soup", "stew", "casserole", "pasta",
        "spaghetti", "penne", "macaroni", "fettuccine", "linguine", "lasagna", "lasagne", "noodle", "risotto", "rice",
        "pulao", "pulav", "biryani", "khichdi", "chicken", "mutton", "fish", "prawn", "shrimp", "keema", "quiche",
        "pot pie", "cottage pie", "shepherds pie", "enchilada", "burrito", "gnocchi", "ravioli", "paella", "tortellini",
    ],
}

# Phrases whose last word would mislead the right-most rule.
OVERRIDES: list[tuple[str, str]] = [
    ("ice cream sandwich", "Dessert"), ("cake pop", "Dessert"), ("pie crust", "Dessert"), ("cookie dough", "Dessert"),
    ("coconut milk", ""), ("condensed milk", ""), ("milk powder", ""),  # ingredients, not drinks
    ("curry leaves", ""), ("curry leaf", ""), ("masala chai", "Beverage"), ("pot pie", "Main Course"),
    ("payasam", "Dessert"), ("halwa of", "Dessert"), ("english muffin", "Breakfast"), ("on toast", "Breakfast"), ("time snack", "Snack"),
]

# Titles that END like this are a spice mix, not a dish.
SPICE_MIX = re.compile(r"\b(?:chaat masala|garam masala|sambar powder|sambhar powder|rasam powder|masala podi)\s*$")

# Cake / pie / tart / muffin are savoury when the title says so ("fish cake", "onion tart").
WEAK_DESSERT = {"cake", "pie", "tart", "muffin", "parfait"}
SAVOURY = [
    "chicken", "fish", "crab", "salmon", "tuna", "shrimp", "prawn", "idli", "onion", "mushroom", "spinach", "potato",
    "corn", "tomato", "paneer", "vegetable", "veggie", "broccoli", "masala", "savoury", "savory", "pesto", "olive",
    "garlic", "feta", "parmesan", "pizza", "cheesy", "herb", "herbed", "savory", "lentil", "dal", "cheese and", "taco", "tamale", "sausage", "shepherd", "cottage pie",
]

CONNECTORS = re.compile(r"\s+(?:with|in|on|topped with|filled with|stuffed with|served with|for)\s+")


def _hits(text: str) -> list[tuple[int, int, str, str]]:
    found = []
    for course, words in KEYWORDS.items():
        for w in words:
            for m in re.finditer(rf"\b{re.escape(w)}(?:s|es)?\b", text):
                found.append((m.end(), len(w), course, w))
    return found


def _savoury(title: str) -> bool:
    t = title.replace("sweet potato", "sweetpotato").replace("sweet corn", "corn").replace("sweet chilli", "chilli").replace("sweet chili", "chili")
    if re.search(r"\b(?:sweet|chocolate|choco)\b", t):
        return False
    return any(re.search(rf"\b{re.escape(w)}(?:s|es)?\b", t) for w in SAVOURY)


def classify_course(title: str, default: str = "Main Course") -> str:
    full = re.sub(r"\s+", " ", title.lower().replace("&", " and ").replace("'", "")).strip()
    for phrase, course in OVERRIDES:
        if phrase in full:
            if course:
                return course
            full = full.replace(phrase, " ")

    bare = re.sub(r"\([^)]*\)?", " ", full).strip()
    segments = [x.strip() for x in re.split(r"\s*[|\[]\s*", bare) if x.strip()]
    bare = segments[0] if segments else bare
    if SPICE_MIX.search(bare):
        return "Side"
    if bare.startswith("dessert "):
        return "Dessert"
    # Only the dish name decides. What comes after "with" / "in" is an accompaniment, not the course.
    head = CONNECTORS.split(f"{bare} ")[0].strip() or bare
    # a bracketed description ("Chak-Hao Amubi (black rice pudding)") helps when the name has no known word
    described = [CONNECTORS.split(f"{x} ")[0].strip() for x in re.findall(r"\(([^)]*)", full)]

    others = [CONNECTORS.split(f"{x} ")[0].strip() for x in segments[1:]]
    for part in [head, *others, *described]:
        hits = _hits(part)
        # "sweet" only counts when the dish is literally called a sweet ("... Arisi Sweet")
        hits = [h for h in hits if h[3] != "sweet" or re.search(r"\bsweets?\s*$", part)]
        # "milk" only counts when the dish is a flavoured milk ("Badam Milk"), i.e. the last word
        hits = [h for h in hits if h[3] != "milk" or re.search(r"\bmilk\s*$", part)]
        if not hits:
            continue
        _, _, course, word = max(hits)
        if course == "Dessert" and word in WEAK_DESSERT and _savoury(part):
            return "Main Course" if word == "pie" else "Snack"
        return course
    return default
