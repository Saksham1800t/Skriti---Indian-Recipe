"""Authoring source for scripts/aliases.json (the canonical ingredient catalog).

One line per canonical ingredient:

    key | Display name | CAT | flags | cost_inr | icon | alias, alias, ...

CAT   DA Dairy & Paneer . VG Vegetables . AR Aromatics & Roots . SP Spices & Sauces
      GR Grains & Fasting . LP Lentils & Pulses . FN Fruits & Nuts . BK Baking & Sweet
      MT Meat, Fish & Eggs
flags S = pantry staple (assumed by default)   J = NOT Jain safe   V = Vrat (Navratri fasting) safe
      '-' = none
icon  '-' = hand-drawn SVG already provided by the prototype (assets/ingredients/<key>.svg)
      otherwise "template:color:color" - rendered by scripts/generate_ingredient_svgs.py

Run:  python -X utf8 scripts/catalog_dsl.py      (rewrites scripts/aliases.json)

The matcher in build_recipes_db.py finds the LONGEST alias first, so "coconut milk" wins over
"coconut" and "green chilli" over "chilli". Aliases are matched on whole words (a trailing
plural s/es is tolerated).
"""
from __future__ import annotations

import json
from pathlib import Path

CATS = {
    "DA": "Dairy & Paneer",
    "VG": "Vegetables",
    "AR": "Aromatics & Roots",
    "SP": "Spices & Sauces",
    "GR": "Grains & Fasting",
    "LP": "Lentils & Pulses",
    "FN": "Fruits & Nuts",
    "BK": "Baking & Sweet",
    "MT": "Meat, Fish & Eggs",
}

CATALOG = r"""
# ---------------- Dairy & Paneer ----------------
paneer|Paneer|DA|V|80|-|paneer, cottage cheese, chenna, paneer cubes, malai paneer
milk|Milk|DA|V|30|-|milk, full fat milk, whole milk, toned milk, warm milk, cold milk, low fat milk, skimmed milk, soymilk, soy milk, soya milk, almond milk drink, oat milk, rice milk, coconut milk beverage
curd|Curd / Yogurt|DA|V|25|-|curd, yogurt, yoghurt, dahi, hung curd, greek yogurt, plain yogurt, thick curd, sour curd, natural yogurt
butter|Butter|DA|V|55|-|butter, salted butter, unsalted butter, white butter, cold butter, softened butter, margarine
ghee|Ghee|DA|V|90|jar:FDE68A:CA8A04|ghee, desi ghee, clarified butter
cheese|Cheese|DA|-|60|-|cheese, cheddar, cheddar cheese, mozzarella, mozzarella cheese, parmesan, parmesan cheese, ricotta, ricotta cheese, feta, feta cheese, processed cheese, cheese block, cheese slice, cream cheese, mascarpone, mascarpone cheese, pizza cheese, goat cheese, monterey jack, swiss cheese, cheese spread, parmigiano reggiano, romano cheese, queso, queso fresco, fresco, queso blanco, gorgonzola, blue cheese, provolone, provolone cheese, gruyere, asiago, pecorino, pecorino romano, fontina, gouda, havarti, colby, colby jack, pepper jack, cotija, halloumi, paneer cheese, american cheese, velveeta, cheez whiz, nacho cheese
fresh_cream|Fresh Cream|DA|V|35|-|fresh cream, cream, heavy cream, heavy whipping cream, whipping cream, double cream, single cream, malai, sour cream, light cream, half and half, creme fraiche, crème fraîche, whip, whipped cream, cool whip, whipping, half n half, evaporated milk cream, coffee creamer, creamer
khoya|Khoya / Mawa|DA|V|90|block:FEF3C7:D97706|khoya, mawa, khova, milk solids
condensed_milk|Condensed Milk|DA|V|45|block:FFFBEB:CA8A04|condensed milk, sweetened condensed milk, milkmaid, evaporated milk
milk_powder|Milk Powder|DA|V|40|jar:FFFFFF:94A3B8|milk powder, powdered milk, dry milk powder, skim milk powder
buttermilk|Buttermilk|DA|V|20|bottle:F8FAFC:60A5FA|buttermilk, chaas, chaach, chhaas, butter milk

# ---------------- Vegetables ----------------
tomato|Tomato|VG|V|15|-|tomato, tomatoes, cherry tomato, cherry tomatoes, ripe tomato, roma tomato, plum tomato, canned tomatoes, diced tomatoes, crushed tomatoes, tomato wedges, tomato chunks, tomatillo, tomatillos
capsicum|Capsicum|VG|-|20|-|capsicum, bell pepper, bell peppers, green bell pepper, red bell pepper, yellow bell pepper, sweet pepper, green pepper, red pepper, yellow capsicum, red capsicum, shimla mirch, green capsicum, mixed bell peppers, pepperoncini, banana pepper, sweet peppers
peas|Green Peas|VG|-|20|-|green peas, peas, matar, frozen peas, fresh peas, green pea, sweet peas
cabbage|Cabbage|VG|-|18|-|cabbage, red cabbage, purple cabbage, patta gobi, shredded cabbage, napa cabbage, savoy cabbage, muttaikose, coleslaw, coleslaw mix, cole slaw, slaw mix, shredded cabbage mix, cabbage slaw
sweet_corn|Sweet Corn|VG|-|20|-|sweet corn, corn, corn kernels, boiled corn, american corn, baby corn kernels, corn on the cob, frozen corn
raw_banana|Raw Banana|VG|V|15|-|raw banana, kachcha kela, kacha kela, plantain, raw plantain, vazhakkai, green banana, raw bananas
lauki|Bottle Gourd|VG|V|20|-|bottle gourd, lauki, dudhi, doodhi, ghia, opo squash, sorakkai, calabash
cauliflower|Cauliflower|VG|-|25|round:F5F5F4:4ADE80|cauliflower, gobi, gobhi, phool gobi, cauliflower florets, cauliflower floret
brinjal|Brinjal / Eggplant|VG|-|20|round:7E22CE:16A34A|brinjal, eggplant, aubergine, baingan, brinjals, eggsplant, baby brinjal, small brinjal, vangi, kathirikai
okra|Okra / Bhindi|VG|-|25|long:22C55E:15803D|okra, bhindi, lady finger, ladys finger, lady's finger, vendakkai, ladies finger
spinach|Spinach / Palak|VG|-|15|leaf:15803D:4ADE80|spinach, palak, spinach leaves, baby spinach, palak leaves, fresh spinach
cucumber|Cucumber|VG|V|15|long:86EFAC:15803D|cucumber, kheera, kakdi, english cucumber, cucumbers, kirby cucumber
zucchini|Zucchini|VG|-|35|long:84CC16:4D7C0F|zucchini, courgette, green zucchini, yellow zucchini, yellow squash, summer squash
broccoli|Broccoli|VG|-|40|round:16A34A:15803D|broccoli, broccoli florets, broccoli floret
green_beans|Green Beans|VG|-|25|long:4ADE80:15803D|green beans, french beans, beans, string beans, farasbi, fansi, snap beans, runner beans, haricot verts
pumpkin|Pumpkin|VG|V|20|round:F97316:15803D|pumpkin, kaddu, red pumpkin, butternut squash, parangikai, squash, pumpkin puree, sweet pumpkin, acorn squash, pumpkin cubes
bitter_gourd|Bitter Gourd|VG|-|20|long:65A30D:365314|bitter gourd, karela, bitter melon, pavakkai, bittergourd, karele
ridge_gourd|Ridge Gourd|VG|-|20|long:86EFAC:166534|ridge gourd, turai, torai, peerkangai, ridge gourd peel, tori, luffa
drumstick|Drumstick|VG|-|20|long:A3E635:4D7C0F|drumstick, drumsticks, moringa, murungakkai, saijan, shevga
cluster_beans|Cluster Beans|VG|-|20|long:4ADE80:166534|cluster beans, gawar, gawar phali, guar, kothavarangai
pointed_gourd|Pointed Gourd|VG|-|20|round:86EFAC:15803D|pointed gourd, parval, parwal, potol, tindora, ivy gourd, kundru, dondakaya, kovakkai
methi_leaves|Methi Leaves|VG|-|15|leaf:166534:4ADE80|methi leaves, fenugreek leaves, fresh methi, methi, methi bhaji, kasuri methi leaves fresh, methi leaf, fresh fenugreek leaves
amaranth_leaves|Amaranth Leaves|VG|-|15|leaf:16A34A:86EFAC|amaranth leaves, green amaranth leaves, red amaranth leaves, thotakura, keerai, lal saag, cholai
mixed_greens|Lettuce / Salad Greens|VG|-|40|leaf:A3E635:4D7C0F|lettuce, iceberg lettuce, lettuce leaves, romaine, romaine lettuce, salad greens, mixed greens, arugula, rocket leaves, lollo rosso, mesclun, kale, swiss chard, salad leaves, curly lettuce, greens, collard greens, mustard greens, sarson ka saag greens, watercress, endive, radicchio, sorrel, sorrel leaves, gongura, sorrel leaves gongura, chard
celery|Celery|VG|-|25|long:BEF264:4D7C0F|celery, stalks celery, celery stalks, celery stalk, celery leaves, celery sticks
baby_corn|Baby Corn|VG|-|30|long:FDE68A:84CC16|baby corn, baby corns, baby corn pieces
bok_choy|Bok Choy|VG|-|40|leaf:4ADE80:F5F5F4|bok choy, pak choi, chinese cabbage, bok choi, choy sum
olives|Olives|VG|-|60|round:1C1917:57534E|olives, black olives, green olives, sliced olives, kalamata olives, olive slices, jalapeno olives, olive, kalamata, kalamata olives, olive tapenade, tapenade, pimiento stuffed olives
bean_sprouts|Bean Sprouts|VG|-|20|leaf:F5F5F4:A3E635|bean sprouts, moong sprouts, green moong sprouts, sprouts, mixed sprouts, sprouted moong, beansprouts, sprouted beans, alfalfa sprouts
jackfruit|Jackfruit|VG|-|40|round:FACC15:84CC16|jackfruit, kathal, raw jackfruit, young jackfruit, jackfruit seeds, canned jackfruit
mixed_veg|Mixed Vegetables|VG|-|30|round:F97316:16A34A|mixed vegetables, mixed veggies, frozen mixed vegetables, vegetables, assorted vegetables, vegetable mix, mixed veg
asparagus|Asparagus|VG|-|60|long:84CC16:4D7C0F|asparagus, asparagus spears
artichoke|Artichoke Hearts|VG|-|80|round:84CC16:4D7C0F|artichoke, artichoke hearts, artichoke heart
lemon|Lemon / Lime|VG|V|8|-|lemon, lime, nimbu, lemon juice, lime juice, juice of lemon, lemons, limes, lemon zest, lemon wedges, key lime, juice of lime, lemon rind, lime zest, kagzi nimbu, lemon peel
sundried_tomato|Sun-dried Tomato|VG|-|90|round:B91C1C:15803D|sun dried tomato, sun-dried tomatoes, sundried tomato, dried tomato, sun dried tomatoes

# ---------------- Aromatics & Roots ----------------
onion|Onion|AR|J|20|-|onion, onions, red onion, white onion, pearl onion, sambar onion, shallot, shallots, small onion, pyaz, pyaaz, big onion, onion paste, onion powder, yellow onion, sweet onion, chopped onion, caramelized onion, fried onion, onion rings, birista, brown onion, onion slices, vengayam, kanda, red onions
spring_onion|Spring Onion|AR|J|15|herb:16A34A:F5F5F4|spring onion, scallion, scallions, green onion, green onions, onion greens, spring onion greens, spring onions, bulb greens, leek, leeks, chives, spring onion whites, spring onion bulb, stalks spring onion
garlic|Garlic|AR|J|12|-|garlic, cloves garlic, garlic cloves, garlic paste, garlic powder, lehsun, lasun, bud garlic, minced garlic, crushed garlic, garlic clove, garlic flakes, garlic salt, poondu, garlic chives, roasted garlic, whole garlic
ginger|Ginger|AR|J|10|-|ginger, ginger paste, fresh ginger, adrak, ginger juice, dry ginger, dry ginger powder, ginger powder, sonth, grated ginger, ginger root, inji, crystallized ginger, minced ginger, shunti, gingerroot, ginger root, gingerroot fresh, fresh gingerroot
potato|Potato|AR|J,V|20|-|potato, potatoes, aloo, baby potatoes, boiled potato, boiled potatoes, russet potato, new potatoes, batata, aloo cubes, potato cubes, mashed potato, potato wedges, potato (aloo), yukon gold, red potatoes, waxy potatoes, potato skin, urulaikizhangu
sweet_potato|Sweet Potato|AR|J,V|30|round:F97316:9A3412|sweet potato, sweet potatoes, shakarkandi, shakarkand, yam sweet, kumara
carrot|Carrot|AR|J|20|-|carrot, carrots, gajar, grated carrot, baby carrots, carrot juice
beetroot|Beetroot|AR|J|20|round:BE185D:15803D|beetroot, beetroots, beet, beets, chukandar, beet root
radish|Radish / Mooli|AR|J|15|long:F5F5F4:EC4899|radish, mooli, mullangi, daikon, white radish, red radish, daikon radish, radishes, mooli leaves, mullangi leaves, radish leaves
turnip|Turnip|AR|J|20|round:F5F5F4:A855F7|turnip, shalgam, turnips, rutabaga, swede, parsnip, kohlrabi, knol khol
yam|Yam / Arbi|AR|J|30|round:A16207:78350F|yam, arbi, colocasia, colocasia root, elephant yam, suran, taro, taro root, seppankizhangu, suranaikizhangu, jimikand, senai, kachu, yam cubes, cassava, tapioca root
mushroom|Mushroom|AR|J|50|round:D6D3D1:78716C|mushroom, mushrooms, button mushrooms, button mushroom, oyster mushroom, shiitake, shiitake mushrooms, portobello, portabella, cremini, crimini, white mushrooms, baby bella, mushroom caps, canned mushrooms, wild mushrooms, enoki, mushroom soup, cream of mushroom soup
green_chili|Green Chili|AR|V|5|-|green chilli, green chillies, green chilli paste, green chilies, hari mirch, green chili, thai green chilli, serrano, jalapeno, jalapenos, jalapeno pepper, chilli, chillies, chili, chilies, bird eye chilli, birds eye chilli, thai red chilli, red chilli fresh, fresh red chillies, chili peppers, hot peppers, hot pepper, banana peppers, poblano, anaheim, green chili pepper, green chillies paste, chilli paste fresh, green chilli, long green chilli, fresh chilli, fresh chillies, bhavnagri mirch, jalapeno peppers, chile, chiles, chile pepper, chile peppers, green chile, green chiles, pimiento, pimientos, pimento, pimentos, cubanelle
coriander|Coriander Leaves|AR|V|8|-|coriander leaves, coriander, coriander (dhania) leaves, cilantro, dhania leaves, fresh coriander, coriander sprigs, green coriander, cilantro leaves, hara dhania, kothimbir, kothamalli, coriander stems, coriander leaves chopped, chopped coriander, coriander (dhania), coriander stalks
curry_leaves|Curry Leaves|AR|V|5|-|curry leaves, curry leaf, kadi patta, kadipatta, kari patta, karivepillai, curry leaves sprig, fresh curry leaves, curry leaves (kadi patta)
mint|Mint|AR|V|8|herb:16A34A:4ADE80|mint, mint leaves, pudina, fresh mint, mint sprigs, pudina leaves, mint leaf, pudhina, spearmint, peppermint leaves
basil|Basil|AR|V|20|herb:15803D:4ADE80|basil, basil leaves, fresh basil, thai basil, dried basil, dried basil leaves, sweet basil, tulsi, holy basil, thai basil leaves, basil pesto, pesto
parsley|Parsley|AR|V|25|herb:166534:4ADE80|parsley, parsley leaves, fresh parsley, flat leaf parsley, italian parsley, dried parsley, curly parsley, parsley sprigs
dill|Dill|AR|V|15|herb:65A30D:BEF264|dill, dill leaves, suva, dill weed, fresh dill, shepu, sowa, dill sprigs, dried dill
thyme|Thyme & Rosemary|AR|V|35|herb:4D7C0F:A3E635|thyme, thyme leaves, rosemary, fresh thyme, dried thyme, sage, tarragon, marjoram, bay thyme, fresh rosemary, dried rosemary, thyme sprigs, rosemary sprigs
lemongrass|Lemongrass|AR|-|20|long:A3E635:4D7C0F|lemongrass, lemon grass, stalks lemongrass, lemongrass stalks, galangal, kaffir lime leaves, lime leaves, makrut lime leaves, thai ginger, kaffir lime, kaffir lime leaf

# ---------------- Spices, Oils & Sauces ----------------
salt|Salt / Sendha Namak|SP|S,V|2|jar:F8FAFC:94A3B8|salt, sea salt, kosher salt, table salt, sendha namak, rock salt, saindha namak, himalayan salt, iodized salt, pink salt, salt to taste, salt per, salt salt, coarse salt, flaky salt, fine salt, salt as required, salt and pepper, seasoning salt
water|Water|SP|S,V|0|drop:BAE6FD:0284C7|water, warm water, hot water, cold water, ice water, boiling water, ice cubes, ice, lukewarm water, luke warm water, water as needed, water as required, soda water, aerated water, tap water
oil|Cooking Oil|SP|S,V|12|drop:FDE047:CA8A04|oil, sunflower oil, vegetable oil, refined oil, cooking oil, canola oil, groundnut oil, peanut oil, sesame oil, sesame (gingelly) oil, gingelly oil, rice bran oil, corn oil, safflower oil, sunflower oil oil, oil for frying, oil to fry, oil for deep frying, oil as required, soybean oil, til oil, neutral oil, extra oil, nuvvula noone, vegetable shortening, cooking spray, nonstick spray, oil spray, shortening
mustard_oil|Mustard Oil|SP|V|20|drop:FACC15:A16207|mustard oil, sarson ka tel, kachi ghani oil, sarson oil, shorshe tel
olive_oil|Olive Oil|SP|V|60|drop:A3E635:4D7C0F|olive oil, extra virgin olive oil, virgin olive oil, pure olive oil, figaro pure olive oil, evoo, extra-virgin olive oil, light olive oil
coconut_oil|Coconut Oil|SP|V|40|drop:F1F5F9:94A3B8|coconut oil, virgin coconut oil, nariyal tel, velichenna
turmeric|Turmeric (Haldi)|SP|S|3|-|turmeric, turmeric powder, haldi, haldi powder, fresh turmeric, kachi haldi, ground turmeric, manjal, pasupu
cumin|Cumin (Jeera)|SP|S,V|4|-|cumin, cumin seeds, cumin powder, jeera, jeera powder, cumin seeds (jeera), cumin powder (jeera), roasted cumin powder, shahi jeera, ground cumin, black cumin, kala jeera, cumin (jeera) seeds, cumin jeera, jeera seeds, roasted jeera powder, cumin seed, jeeragam, jeerakam, caraway seeds, caraway
red_chili|Red Chili Powder|SP|S|4|-|red chilli powder, red chili powder, red chilli, red chili, dry red chillies, dry red chilli, kashmiri red chilli powder, kashmiri red chilli, byadagi dried chillies, byadagi chilli, kashmiri dry red chillies, kashmiri dry red chilli, cayenne, cayenne pepper, chilli powder, chili powder, lal mirch, red chillies, red chilies, dried red chillies, dry chillies, guntur chilli, whole red chilli, dried chilies, dried chili, red chilli whole, red chillies whole, kashmiri chilli, dry kashmiri chilli, ground red pepper, red pepper flakes powder, sukha lal mirch, mirchi powder, dried chillies, kashmiri mirch, kashmiri chili powder, deggi mirch, chipotle, chipotle chile, chipotle chiles, chipotle pepper, chipotle peppers, chipotle in adobo, ancho chile, ancho chili, guajillo, pasilla
coriander_powder|Coriander Powder|SP|V|4|bowl:92400E:D97706|coriander powder, dhania powder, coriander seeds, coriander (dhania) seeds, ground coriander, coriander (dhania) powder, dhania, dhania seeds, coriander seed, dhaniya powder, coriander seeds (dhania), dhaniya, coriander (dhania) seeds powder, malli
black_pepper|Black Pepper|SP|V|6|bowl:1C1917:57534E|black pepper, pepper, peppercorns, black peppercorns, black pepper powder, white pepper, white pepper powder, black pepper corns, freshly ground black pepper, ground pepper, kali mirch, peppercorn, pepper powder, black pepper ground, black peppercorns ground, crushed pepper, crushed black pepper, milagu, miriyalu, black pepper corn, pepper corns, ground black pepper, cracked black pepper, lemon pepper
mustard_seeds|Mustard Seeds|SP|-|3|-|mustard seeds, rai, mustard, black mustard seeds, yellow mustard seeds, mustard seed, sarson, rai (mustard seeds), brown mustard seeds, rai dana, kadugu, avalu, mohri, mustard powder, ground mustard, dry mustard, black mustard
hing|Hing (Asafoetida)|SP|-|5|-|hing, asafoetida, asafetida, asafoetida (hing), heeng, perungayam, hing powder, asafoetida powder, inguva
garam_masala|Garam Masala|SP|-|8|-|garam masala, garam masala powder, garam masala (homemade), everyday garam masala, shahi garam masala, punjabi garam masala, whole garam masala
kasuri_methi|Kasuri Methi|SP|-|6|-|kasuri methi, dried fenugreek leaves, dried methi, kasuri methi (dried fenugreek leaves), kasoori methi, dry fenugreek leaves, dried methi leaves, kasuri methi leaves, kasuri methi powder
pav_bhaji_masala|Pav Bhaji Masala|SP|-|8|-|pav bhaji masala, bhaji masala, everest pav bhaji masala
chaat_masala|Chaat Masala|SP|-|6|bowl:7C2D12:EA580C|chaat masala, chaat masala powder, chat masala, amchur chaat masala, sandwich masala, jal jeera powder, jaljeera powder
amchur|Amchur|SP|-|5|bowl:A16207:FDE68A|amchur, dry mango powder, amchoor, mango powder, aamchur, amchur powder, amchur (dry mango powder)
ajwain|Ajwain|SP|-|4|bowl:78716C:D6D3D1|ajwain, carom seeds, ajwain seeds, omam, ova, carom seed, bishop's weed, ajwain (carom seeds), ajwain powder
fennel|Fennel (Saunf)|SP|V|4|bowl:3F6212:A3E635|saunf, fennel seeds, fennel, fennel powder, fennel seed, saunf seeds, saunf powder, fennel seeds (saunf), sombu, perun jeerakam, mouri, badi saunf, aniseed, anise seeds
methi_seeds|Methi Seeds|SP|-|3|bowl:A16207:FACC15|methi seeds, fenugreek seeds, methi dana, fenugreek seed, vendhayam, menthulu, uluva, methi powder, fenugreek powder, ground fenugreek, fenugreek
cinnamon|Cinnamon|SP|V|6|bowl:78350F:D97706|cinnamon, dalchini, cinnamon stick, cinnamon powder, cinnamon sticks, ground cinnamon, cassia, cinnamon (dalchini), cinnamon stick (dalchini), pattai, lavangapatta, dalchini powder
cloves|Cloves|SP|V|6|bowl:451A03:92400E|cloves, laung, clove, cloves (laung), ground cloves, whole cloves, laung powder, grambu, lavangam
cardamom|Cardamom|SP|V|10|bowl:166534:BEF264|cardamom, elaichi, cardamom powder, green cardamom, cardamom pods, black cardamom, badi elaichi, brown cardamom, cardamom (elaichi), ground cardamom, elaichi powder, choti elaichi, elakkai, yelakkai, cardamom seeds, cardamom pod, cardamom (elaichi) pods, cardamom pods seeds, black cardamom (badi elaichi), cardamom podsseeds
bay_leaf|Bay Leaf|SP|V|3|leaf:4D7C0F:A3E635|bay leaf, bay leaves, tej patta, tejpatta, indian bay leaf, bay leaf (tej patta), tej patta leaves, malabar leaf, dried bay leaves
star_anise|Star Anise|SP|V|5|bowl:78350F:B45309|star anise, anise, chakra phool, star aniseed, anasi poo
nutmeg|Nutmeg & Mace|SP|V|8|bowl:78350F:D6B98C|nutmeg, jaiphal, mace, javitri, nutmeg powder, mace powder, ground nutmeg, jathikai, jathipatri
saffron|Saffron|SP|V|40|bowl:B45309:F97316|saffron, saffron strands, kesar, saffron threads, saffron strands milk, saffron milk, kumkumapuvu
poppy_seeds|Poppy Seeds|SP|V|15|bowl:E7E5E4:44403C|poppy seeds, khus khus, posto, white poppy seeds, gasagase, khuskhus, poppy seed, kasakasa
sesame_seeds|Sesame Seeds|SP|V|8|bowl:FEF3C7:A16207|sesame seeds, til, sesame, til seeds, white sesame seeds, black sesame seeds, sesame seeds (til seeds), sesame seed, sesame seeds (til seeds) white, ellu, nuvvulu, toasted sesame seeds, tahini, sesame paste
kalonji|Kalonji (Nigella)|SP|-|4|bowl:1C1917:44403C|kalonji, nigella seeds, onion seeds, onion nigella seeds, kalonji (onion nigella seeds), black seeds
sambar_powder|Sambar Powder|SP|-|8|bowl:92400E:EA580C|sambar powder, sambhar powder, sambar masala, sambar podi, sambar masala powder
rasam_powder|Rasam Powder|SP|-|8|bowl:7C2D12:DC2626|rasam powder, rasam masala, rasam podi, rasam powder (homemade)
panch_phoran|Panch Phoran|SP|-|6|bowl:57534E:A8A29E|panch phoran, panch phoron, panchphoron, five spice, five-spice powder, chinese five spice, chinese spice powder, chinese 5 spice, panch puran
tandoori_masala|Tandoori Masala|SP|-|8|bowl:9A3412:EF4444|tandoori masala, tandoori spice, tandoori chicken masala, tikka masala powder, tikka masala, chicken tikka masala powder, tandoori masala powder
curry_powder|Curry Powder|SP|-|8|bowl:A16207:FACC15|curry powder, madras curry powder, curry paste, yellow curry paste, thai red curry paste, thai green curry paste, red curry paste, green curry paste, thai curry paste, massaman curry paste, panang curry paste
masala_blend|Other Masala Blends|SP|-|8|bowl:7C2D12:F59E0B|chole masala, chana masala, biryani masala, kitchen king masala, goda masala, maharashtrian goda masala, meat masala, chicken masala, egg masala, fish masala, sabzi masala, bisi bele bath powder, vangi bath powder, pulao masala, sabji masala, jaljeera masala, kala masala, malvani masala, achari masala, bhuna masala, rajma masala, paneer masala, kashmiri garam masala, mixed spice, mixed spices, taco seasoning, cajun seasoning, curry masala, bengali garam masala, sandwich masala powder, maggi masala, pani puri masala, pani puri masala powder, bombay masala, garlic chilli masala, fajita seasoning, chilli seasoning, spice powder, spice mix, mixed whole spices, thandai masala, tea masala, chai masala, dry spice mix, all spice, allspice, jamaican jerk, adobo seasoning, cumin coriander powder, dhana jeera powder, dhana jeera, adobo, adobo sauce, creole seasoning, old bay seasoning, old bay, steak seasoning, lemon pepper seasoning, greek seasoning, poultry seasoning, ranch seasoning, chili seasoning mix, taco seasoning mix, sumac, za atar, zaatar, ras el hanout, berbere, garam masala blend
chili_flakes|Chili Flakes|SP|-|6|bowl:B91C1C:EF4444|red chilli flakes, chilli flakes, chili flakes, crushed red pepper, red pepper flakes, crushed red chilli, crushed chillies, red chili flakes, crushed chili flakes, dried chilli flakes, paprika, paprika powder, smoked paprika, hot paprika, sweet paprika
oregano|Oregano & Italian Herbs|SP|-|10|-|oregano, dried oregano, mixed herbs, italian seasoning, mixed dried herbs, dried mixed herbs, herbes de provence, oregano & chilli, oregano and chilli, pizza seasoning, italian herbs, dry oregano, mixed italian herbs, pasta seasoning, italian herb, herb mix, dried italian seasoning, dried italian herbs
tamarind|Tamarind|SP|V|8|jar:92400E:451A03|tamarind, imli, tamarind paste, tamarind water, tamarind pulp, tamarind juice, tamarind concentrate, kokum, kokam, malabar tamarind, imli pulp, puli, chintapandu, tamarind marble, tamarind gooseberry, tamarind lemon, aamsul, amsul
soy_sauce|Soy Sauce|SP|-|15|-|soy sauce, dark soy sauce, light soy sauce, soya sauce, light soy, dark soy, tamari, kikkoman, low sodium soy sauce, soy, shoyu, teriyaki sauce, hoisin sauce, oyster sauce, vegetarian oyster sauce, mushroom sauce, mushroom oyster sauce
tomato_sauce|Tomato Puree / Sauce|SP|-|20|-|tomato puree, tomato paste, tomato sauce, tomato ketchup, pasta sauce, tomato pasta sauce, pizza sauce, tomato pulp, tomato basil pasta sauce, pizza pasta sauce, ketchup, marinara, marinara sauce, tomato salsa, salsa, salsa verde, tomato soup, tomato soup mix, tomato soup base, pizza pasta sauce, ready tomato sauce, tomato chutney, tomato chilli sauce, sweet spicy red chilli sauce, tomato chilli sauce, tomato sauce ketchup, canned tomato sauce, red sauce, arrabbiata sauce, enchilada sauce, pasta sauce red, barbecue sauce, bbq sauce, barbeque sauce, pizza sauce canned, spaghetti sauce, picante sauce, picante, taco sauce, chunky salsa, pico de gallo, enchilada, tomato salsa verde, ketchup tomato
chili_sauce|Chili / Schezwan Sauce|SP|-|20|bottle:DC2626:7F1D1D|red chilli sauce, green chilli sauce, sriracha, sriracha sauce, schezwan sauce, szechwan sauce, tabasco, tabasco sauce, tabasco original sauce, hot sauce, chilli garlic sauce, sweet chilli sauce, chili sauce, chilli sauce, red chili sauce, chilli oil, chili oil, sambal oelek, harissa, peri peri sauce, peri peri, buffalo sauce, thai sweet chilli sauce, pepper sauce, sweet red chilli sauce, chilli paste, chili paste, gochujang, red chilli paste, chili garlic sauce, tabasco sauce
vinegar|Vinegar|SP|J|10|bottle:F8FAFC:94A3B8|vinegar, white vinegar, apple cider vinegar, rice vinegar, balsamic vinegar, chilli vinegar, red wine vinegar, white wine vinegar, cider vinegar, rice wine vinegar, malt vinegar, sherry vinegar, balsamic, balsamic glaze, synthetic vinegar
mayonnaise|Mayonnaise|SP|J|25|jar:FEF9C3:A16207|mayonnaise, classic mayonnaise, mayo, eggless mayonnaise, eggless mayo, mayonnaise (with eggs), garlic mayo, nutralite cheesy garlic mayo, cheesy garlic mayo, mint mayo, tandoori mayo, achari mayo, del monte mint mayo, del monte tandoori mayo, del monte cheesy garlic mayo, nutralite garlic oregano, nutralite classic, nutralite cheezza, nutralite, peri peri mayo, mustard mayo, miracle whip, aioli, ranch, ranch dressing mix, tartar sauce, tartare sauce
mustard_sauce|Mustard Sauce|SP|-|20|bottle:FACC15:A16207|mustard sauce, dijon mustard, dijon, kasundi, kasundi mustard sauce, yellow mustard, honey mustard, prepared mustard, whole grain mustard, english mustard, wasabi, horseradish, kasundi mustard, mustard paste
vegetable_stock|Vegetable Stock|SP|-|15|jar:FDE68A:A16207|vegetable stock, stock cube, veg stock, vegetable broth, vegetable stock cube, vegetable stock water, vegetable bouillon, bouillon cube, knorr cube, broth, veg broth, soup stock, stock powder, vegetable stock powder, vegetables stock
coconut_milk|Coconut Milk|SP|V|40|bottle:F8FAFC:94A3B8|coconut milk, coconut cream, thick coconut milk, thin coconut milk, tender coconut water, coconut water, first coconut milk, second coconut milk, coconut milk powder, creamed coconut, light coconut milk, full fat coconut milk, canned coconut milk, thengai paal
chutney|Chutney / Pickle|SP|-|20|jar:16A34A:14532D|green chutney, sweet chutney, chutney, coriander mint chutney, green chutney (coriander mint), sweet chutney (date tamarind), mango chutney, pickle, achar, mango pickle, lime pickle, mixed pickle, date tamarind chutney, tamarind chutney, imli chutney, pickled jalapenos, pickled onions, relish, sweet relish, pickle juice, dill pickle, gherkins, pickles, pickled ginger, kimchi, sauerkraut, capers, caper, sauce chutney
peanut_butter|Peanut Butter|SP|V|60|jar:D97706:92400E|peanut butter, almond butter, nut butter, nutella, hazelnut spread, chocolate spread, creamy peanut butter, crunchy peanut butter, smooth peanut butter, cashew butter, sunflower butter
rose_water|Rose Water|SP|V|20|bottle:FBCFE8:BE185D|rose water, rose syrup, gulkand, kewra water, kewra essence, rose essence, dried rose petals, dried rose, rose petals, rose, rose water syrup, rooh afza, rose petal, edible rose petals, kewra

# ---------------- Grains, Flours & Fasting ----------------
pasta|Pasta|GR|-|40|-|pasta, spaghetti, penne, penne pasta, macaroni, macaroni pasta, fusilli, lasagne, lasagna, lasagna sheets, linguine, fettuccine, spaghetti pasta, farfalle, rigatoni, tagliatelle, orzo, pasta shells, elbow macaroni, ravioli, tortellini, gnocchi, penne rigate, whole wheat pasta, spiral pasta, rotini, cannelloni, bow tie pasta, vermicelli pasta, angel hair pasta, shell pasta
hakka_noodles|Noodles|GR|-|30|-|hakka noodles, noodles, rice noodles, egg noodles, instant noodles, rice vermicelli noodles, rice vermicelli noodles (thin), chow mein noodles, soba noodles, udon noodles, glass noodles, vermicelli noodles, ramen noodles, ramen, noodle, thai rice noodles, pad thai noodles, flat rice noodles, whole wheat noodles, maggi noodles, maggi, wheat noodles, bean thread noodles, cellophane noodles
vermicelli|Vermicelli (Semiya)|GR|-|20|grain:FDE68A:F59E0B|vermicelli, semiya, seviyan, sevai, roasted vermicelli, vermicelli (semiya), sev, sewai, falooda sev, kuttu vermicelli
rice|Rice|GR|-|30|-|rice, basmati rice, cooked rice, idli rice, dosa rice, brown rice, sona masuri rice, jasmine rice, long grain rice, steamed rice, leftover rice, raw rice, boiled rice, parboiled rice, ponni rice, short grain rice, sushi rice, arborio rice, wild rice, white rice, rice grains, black rice, red rice, mattaice, matta rice, kolam rice, seeraga samba rice, gobindobhog rice, sticky rice, glutinous rice, cooked basmati rice, cooked white rice, rice (cooked)
besan|Besan Flour|GR|-|15|-|besan, gram flour, gram flour (besan), chickpea flour, bengal gram flour, besan flour, chana flour, kadalai maavu, senaga pindi, besan (gram flour)
maida|Maida / Flour|GR|-|10|-|maida, flour, all purpose flour, all-purpose flour, plain flour, refined flour, vivatta maida, flour (maida), white flour, cake flour, bread flour, strong flour, self raising flour, self-rising flour, wheat flour (maida), maida flour, pastry flour, plain flour maida, flour for dusting, dusting flour
atta|Whole Wheat Atta|GR|-|12|jar:FDE68A:A16207|wheat flour, atta, whole wheat flour, whole wheat atta, wheat atta, chapati flour, multigrain flour, multigrain atta, whole wheat flour atta, godhi hittu, gehun ka atta, wheat flour (atta), whole-wheat flour, whole meal flour, wholemeal flour, brown flour, semolina flour whole wheat
sooji|Sooji (Rava)|GR|-|10|jar:FEF3C7:CA8A04|sooji, semolina, rava, suji, sooji (semolina rava), semolina (rava), bombay rava, fine rava, upma rava, rawa, ravai, sooji rava, bombay sooji, cream of wheat, semolina flour, durum semolina, rava (semolina), roasted rava, idli rava
bread|Bread / Pav / Pastry|GR|-|35|-|bread, bread slices, pav, pav buns, burger buns, baguette, bread crumbs, wheat brown bread, wheat bread crumbs, brown bread, white bread, bread loaf, ladi pav, hot dog buns, buns, burger bun, pav bun, sandwich bread, whole wheat bread, bread rolls, dinner rolls, ciabatta, focaccia, sourdough bread, garlic bread, bread crumb, breadcrumbs, panko, panko breadcrumbs, french bread, italian bread, toast, croutons, crouton, french loaf, pizza base, pizza dough, pizza crust, pizza bases, pizza dough ball, naan bread, pita bread, pita, puff pastry, puff pastry sheet, pastry sheet, phyllo dough, filo pastry, filo sheets, pie crust, pie shell, pastry dough, shortcrust pastry, crescent rolls, brioche, breadcrumb, bread cubes, bread crumb, matzo, matzoh, matzo meal, crackers, cracker, saltines, saltine crackers, breadsticks, pretzel, pretzels, wonton wrappers, wonton wrapper, egg roll wrappers, spring roll wrappers, spring roll sheets, rice paper
tortilla|Roti / Tortilla|GR|-|25|-|tortilla, tortillas, roti, rotis, chapati, chapatis, taco shells, wraps, wrap, tortilla wraps, flour tortillas, corn tortillas, whole wheat tortilla, phulka, phulkas, paratha, naan, tacos, taco shell, tostadas, tostada, roti dough, leftover roti, leftover chapati, whole wheat tortillas, soft taco shells, rotis chapatis, papad, papadum, appalam, papads
poha|Poha (Flattened Rice)|GR|-|10|grain:FEF3C7:FDE68A|poha, flattened rice, beaten rice, aval, thick poha, thin poha, poha (flattened rice), jada poha, patla poha, avalakki, atukulu, chivda, cornflakes, corn flakes, rice flakes, cereal
oats|Oats|GR|-|20|grain:D6D3D1:F5F5F4|oats, rolled oats, instant oats, oatmeal, instant oats (oatmeal), quick oats, steel cut oats, oat flour, oats flour, rolled oats instant oats, granola, muesli, oat bran, old fashioned oats, porridge oats
corn_flour|Corn Flour|GR|-|12|jar:FFFBEB:CA8A04|corn flour, cornstarch, corn starch, cornflour, arrowroot, arrowroot powder, tapioca starch, custard powder, tapioca flour, potato starch, thickener
rice_flour|Rice Flour|GR|-|12|jar:F8FAFC:94A3B8|rice flour, chawal ka atta, akki hittu, arisi maavu, rice powder, bigilu, glutinous rice flour, idiyappam flour, puttu flour, appam flour, roasted rice flour
sabudana|Sabudana (Sago)|GR|V|20|-|sabudana, tapioca pearls, sago, sabudana (tapioca pearls), sago pearls, javvarisi, saggubiyyam, sabbakki, sabudana pearls, soaked sabudana, tapioca
kuttu|Kuttu Flour|GR|V|25|-|kuttu, kuttu flour, kuttu ka atta, buckwheat flour, buckwheat, buckwheat flour (kuttu ka atta), kuttu atta, buckwheat groats
singhara|Singhara Flour|GR|V|30|jar:E7E5E4:78716C|singhara, singhara flour, singhara atta, water chestnut flour, water chestnut, singhade ka atta, water chestnuts, shingoda
samak_rice|Samak Rice|GR|V|35|grain:FEF3C7:D6D3D1|samak rice, vrat rice, barnyard millet, sama rice, bhagar, vari rice, samo seeds, moraiyo, morio, varai, sanwa millet, barnyard millet (seeds), sama chawal, samvat rice
rajgira|Rajgira (Amaranth)|GR|V|30|jar:FDBA74:C2410C|rajgira, amaranth flour, rajgira flour, rajgira atta, amaranth, amaranth seeds, ramdana, rajgira seeds, rajgira (amaranth flour), amaranth grain, cholai flour, thotakura flour
ragi|Ragi (Finger Millet)|GR|-|25|jar:A16207:78350F|ragi, ragi flour, finger millet, ragi flour (finger millet nagli), nagli, ragi seeds, nachni, ragi atta, finger millet flour, kezhvaragu, mandua, ragi malt
bajra|Bajra / Jowar|GR|-|20|jar:D6D3D1:78716C|bajra, bajra flour, pearl millet, bajra flour ( pearl millet), jowar, jowar flour, sorghum, jowar flour (sorghum), jowar seeds, bajra (seeds), kambu, sajje, millet, foxtail millet, little millet, kodo millet, proso millet, millet flour, millets, jola, cholam, korra, kangni, kutki, bajre ka atta, jowar atta, sorghum flour
makki_atta|Makki Atta (Cornmeal)|GR|-|20|jar:FDE047:CA8A04|makki ka atta, cornmeal, makki ka atta (yellow corn meal flour), yellow corn meal flour, makki atta, corn meal, polenta, maize flour, makai ka atta, corn grits, grits, masa harina, masa, corn flour yellow, yellow cornmeal
dalia|Dalia (Broken Wheat)|GR|-|15|grain:D6B98C:A16207|dalia, broken wheat, wheat (dalia godumai rava), cracked wheat, godumai rava, daliya, lapsi, bulgur, bulgur wheat, couscous, wheat dalia, fada, gehu ka dalia, barley, barley (seeds), pearl barley, jau, farro
puffed_rice|Puffed Rice (Murmura)|GR|-|10|grain:FFFBEB:FDE68A|puffed rice, murmura, mamra, kurmura, muri, pori, borugulu, popped rice, puffed rice (murmura), popcorn, popcorn kernels, makhane puffed
makhana|Makhana (Fox Nuts)|GR|V|60|grain:F8FAFC:94A3B8|makhana, phool makhana, fox nuts, lotus seeds, phool makhana (lotus seeds), makhane, lotus seed, gorgon nut, foxnuts, tamarai vithai
dosa_batter|Idli / Dosa Batter|GR|-|30|jar:FEF3C7:D6D3D1|idli dosa batter, dosa batter, idli batter, batter, fermented batter, appam batter, ready batter, uttapam batter, idli dosa batter (fermented)
quinoa|Quinoa & Seeds|GR|-|70|grain:FDE68A:A16207|quinoa, red quinoa, white quinoa, cooked quinoa, chia seeds, flax seeds, flaxseed, flax seed powder, flax seed powder (flax meal), flax meal, flaxseed meal, linseed, alsi, flax seed, chia seed, hemp seeds, psyllium husk, isabgol, basil seeds, sabja seeds, sabja, tukmaria, falooda seeds

# ---------------- Lentils & Pulses ----------------
toor_dal|Toor Dal|LP|-|20|bowl:CA8A04:FDE047|toor dal, arhar dal, tuvar dal, toor, arhar dal (split toor dal), arhar, split pigeon peas, tur dal, pigeon peas, thuvaram paruppu, kandi pappu, togari bele, tuvar, toor dal (split pigeon pea), toovar dal, pigeon pea, tuvaram paruppu, tuvar dal (arhar dal)
moong_dal|Moong Dal|LP|-|20|bowl:CA8A04:FEF08A|moong dal, yellow moong dal, split moong, green moong dal, moong, mung beans, mung dal, yellow moong dal (split), green moong dal (split), whole moong, sabut moong, moong beans, green gram, whole green gram, moong dal (split), pasi paruppu, pesara pappu, hesaru bele, cherupayar, mung bean, split yellow moong dal, split green gram, moong dal split, chilka moong, green moong whole, mung bean sprouts, whole mung beans, hesaru kaalu
chana_dal|Chana Dal|LP|-|20|bowl:B45309:FACC15|chana dal, bengal gram, gram dal, pottukadalai, chana dal (bengal gram dal), split chickpeas, bengal gram dal, kadalai paruppu, senaga pappu, kadle bele, roasted chana dal, roasted gram, roasted chana, dalia chana, putani, bhuna chana, roasted gram dal, split bengal gram, chana dal split, bengal gram (chana dal), kadlebele, roasted chana dal powder
urad_dal|Urad Dal|LP|-|20|bowl:F5F5F4:57534E|urad dal, white urad dal, black urad dal, black gram, urad, urad dal (split), white urad dal (split), black urad dal (split), ulundu, minapa pappu, uddina bele, ulutham paruppu, whole urad, sabut urad, urad dal whole, urad dal flour, urad flour, black gram dal, split urad, dhuli urad, split black gram, urad gota, minapappu
masoor_dal|Masoor Dal|LP|-|20|bowl:EA580C:FDBA74|masoor dal, red lentils, pink masoor, masoor, red lentil, masoor dal (split), pink masoor dal (split), whole masoor, brown lentils, green lentils, lentils, french lentils, black lentils, puy lentils, red split lentils, malka masoor, masoor dal split, split red lentils, split masoor dal, pink lentils
chickpeas|Chickpeas (Chole)|LP|-|30|bowl:D6B98C:FEF3C7|kabuli chana, white chickpeas, chole, chickpeas, garbanzo, garbanzo beans, kabuli chana (white chickpeas), canned chickpeas, boiled chickpeas, chana masala chickpeas, safed chana, white chana, cooked chickpeas, chhole, chickpea, sundal, konda kadalai, hummus, hommus
kala_chana|Kala Chana|LP|-|25|bowl:78350F:A16207|kala chana, brown chickpeas, black chana, kala chana (brown chickpeas), black chickpeas, desi chana, bengal gram whole, kadalai, kala chana whole, boiled kala chana, brown chana
rajma|Rajma (Kidney Beans)|LP|-|30|bowl:7F1D1D:B91C1C|rajma, kidney beans, rajma (large kidney beans), red kidney beans, canned kidney beans, small red beans, chitra rajma, jammu rajma, black beans, black bean, canned black beans, pinto beans, navy beans, white beans, cannellini beans, great northern beans, butter beans, lima beans, mixed beans, borlotti beans, rajmah, kidney bean, adzuki beans
lobia|Lobia (Black-eyed Peas)|LP|-|25|bowl:F5F5F4:1C1917|lobia, black eyed beans, black eyed peas, black-eyed peas, black eyed beans (lobia), chawli, chawali, cowpeas, karamani, alasandalu, alasande kalu, red lobia, lobia beans, rongi, barbati
soya_chunks|Soya Chunks / Tofu|LP|-|30|bowl:A16207:FDE68A|soya chunks, soy nuggets, soy granules, soy (nuggets), nutrela, soya nuggets, soy chunks, soya granules, soybean, soybeans, soybeans (whole soya dal), tofu, firm tofu, tofu firm, silken tofu, tofu cubes, tempeh, seitan, textured vegetable protein, tvp, soya, soy mince, soya mince, edamame, soy beans, tofu (soya paneer), soya paneer, bean curd, tofu paneer, soybean sprouts, vegetarian mince, veggie crumbles, meatless crumbles, quorn, veggie burger, veggie patties, vegetarian sausage

# ---------------- Fruits & Nuts ----------------
cashews|Cashews|FN|V|90|-|cashews, cashew nuts, cashew, kaju, cashew nut, cashew paste, cashew nuts paste, cashew nuts ground paste, cashew nut paste, cashew powder, cashewnuts, broken cashews, cashew pieces, mundiri, jeedipappu, godambi, roasted cashews, cashew nuts (kaju), cashew nuts powder
peanuts|Peanuts|FN|V|30|-|peanuts, peanut, groundnut, groundnuts, moongphali, roasted peanuts, peanuts (moongphali), raw peanuts, groundnut powder, peanut powder, verkadalai, nelakadalai, shengdana, shengdane, shenga, boiled peanuts, salted peanuts, roasted peanut powder, roasted groundnuts, crushed peanuts, peanut chikki, peanut chutney powder
almonds|Almonds|FN|V|90|nut:FDE68A:A16207|almonds, almond, badam, almonds (badam), badam (almond), almond meal, almond powder, almond meal (badam powder), badam powder, almond flour, almond flakes, sliced almonds, blanched almonds, almond slivers, badam (almond) skin, almond paste, almond extract, almond milk, almond milk (badam milk), badam milk, ground almonds, almond essence, marzipan, badam skin, badam skin removed, almond sticks
pistachios|Pistachios|FN|V|120|nut:86EFAC:65A30D|pistachios, pistachio, pista, pistachio nuts, shelled pistachios, pista nuts, crushed pistachios, pistachios (pista), pistachio powder, chopped pistachios, salted pistachios
walnuts|Walnuts & Pecans|FN|V|100|nut:D6B98C:92400E|walnuts, walnut, akhrot, pecans, pecan, hazelnuts, hazelnut, chopped walnuts, walnut halves, pecan halves, macadamia, macadamia nuts, brazil nuts, pine nuts, pinenuts, chestnuts, chestnut, mixed nuts, nuts, chopped nuts, toasted nuts, walnuts (akhrot), akhrot walnuts, crushed walnuts, walnut pieces, nut mix, chopped pecans
raisins|Raisins|FN|V|40|nut:7E22CE:581C87|raisins, kishmish, sultanas, golden raisins, black raisins, dried currants, currants, seedless raisins, raisins (kishmish), dark raisins, dry grapes, kismis, raisin, currant
dates|Dates|FN|V|50|nut:78350F:451A03|dates, date, khajur, seedless dates, dates (khajur), medjool dates, dry dates, date syrup, date paste, kharjuram, kharjura, dates paste, chopped dates, soft dates, pitted dates, date puree
dried_fruit|Dried Fruit|FN|V|80|nut:F59E0B:92400E|mixed dry fruits, dry fruits, dried fruits, figs, dried figs, anjeer, apricots, dried apricots, prunes, cranberries, dried cranberries, cranberries dried, tutti frutti, dried mango, dried fruit, dry fruit, mixed dried fruit, dried fruit mix, mixed dry fruit, fig, dried cherries, chironji, charoli, melon seeds, magaz, char magaz, chopped dry fruits, dry fruit powder, dry fruits powder, crystallized fruit, candied fruit, candied peel, glace cherries, dry apricots, dry figs, dried plums, dried berries
dry_coconut|Dry Coconut|FN|V|40|round:A16207:451A03|dry coconut, kopra, desiccated coconut, dry coconut (kopra), copra, coconut powder, coconut flakes, shredded coconut, unsweetened coconut, sweetened coconut, dessicated coconut, toasted coconut, coconut chips, dried coconut, kopra powder, dry coconut powder, dry coconut grated
coconut|Coconut|FN|V|25|round:A16207:F5F5F4|coconut, fresh coconut, grated coconut, coconut (fresh), coconut grated, nariyal, coconut pieces, tender coconut, fresh grated coconut, scraped coconut, coconut slices, tender coconut malai, coconut malai, thengai, kobbari, khobra, narkel, fresh coconut grated, coconut shavings, coconut chunks, fresh coconut chunks
banana|Banana|FN|V|8|fruit:FDE047:CA8A04|banana, bananas, ripe banana, ripe bananas, kela, ripe banana (mashed), overripe banana, yellow banana, banana slices, nendran banana, robusta banana, elaichi banana, poovan banana, banana pulp, mashed banana, mashed bananas, over ripe bananas, raw banana flower, banana flower, banana stem
mango|Mango|FN|V|30|fruit:F59E0B:16A34A|mango, ripe mango, mango pulp, aam, mango (ripe), mango pulp (puree), raw mango, kacchi kairi, kaccha aam, mangoes, mango puree, alphonso mango, mango chunks, mango slices, kairi, green mango, mango cubes, mango pulp puree, aamras, canned mango pulp, mango juice, mango kernels
apple|Apple|FN|V|25|fruit:EF4444:16A34A|apple, apples, green apple, red apple, apple slices, apple cubes, apple pulp, apple puree, apple sauce, applesauce, apple juice, apple cider, granny smith apple, apple pie filling, grated apple, apple chunks, diced apple
orange|Orange|FN|V|15|fruit:F97316:15803D|orange, oranges, orange juice, orange zest, orange peel, mandarin, mandarin oranges, tangerine, orange segments, santra, orange rind, sweet lime, mosambi, orange pulp, orange slices, grapefruit, orange essence, orange marmalade, orange peel zest, clementine, blood orange, orange extract, mosambi juice
pineapple|Pineapple|FN|V|30|fruit:FACC15:15803D|pineapple, pineapple chunks, pineapple slices, pineapple juice, canned pineapple, pineapple pieces, crushed pineapple, pineapple rings, ananas, pineapple pulp, fresh pineapple, pineapple tidbits
berries|Berries|FN|V|90|fruit:BE185D:15803D|strawberries, strawberry, blueberries, blueberry, raspberries, raspberry, blackberries, mixed berries, cranberry sauce, berries, frozen berries, strawberry pieces, strawberry puree, blueberry compote, cherries, cherry, fresh strawberries, frozen strawberries, frozen blueberries, fresh berries, boysenberries, gooseberries, amla, amla (nellikai gooseberry), indian gooseberry, nellikai, usirikaya, jamun, karonda
pomegranate|Pomegranate|FN|V|40|fruit:DC2626:15803D|pomegranate, anar, pomegranate seeds, pomegranate fruit kernels, pomegranate arils, pomegranate juice, pomegranate kernels, anar dana, anardana, anardana powder, anardana powder (pomegranate seed powder), pomegranate molasses, dried pomegranate seeds, pomegranate fruit, pomegranate pearls, pomegranate seeds (anar dana)
papaya|Papaya|FN|V|25|fruit:FB923C:15803D|papaya, raw papaya, ripe papaya, papita, papaya cubes, green papaya, kaccha papita, pappali, boppayi, parangi, papaya pulp
grapes|Grapes, Melon & Other Fruit|FN|V|40|fruit:A855F7:15803D|grapes, green seedless grapes, black grapes, red grapes, seedless grapes, grape juice, watermelon, muskmelon, melon, cantaloupe, honeydew, kharbuja, tarbooz, watermelon cubes, watermelon juice, grape, melon balls, melon cubes, sweet melon, kiwi, kiwi fruit, kiwifruit, lychee, litchi, dragon fruit, fruit, fresh fruit, mixed fruit, seasonal fruits, mixed fruits, fruit cocktail, fruit salad, canned fruit, peaches, peach, nectarine, pears, pear, plums, plum, apricot, fresh figs, guava, chikoo, sapota, custard apple, sitaphal, jackfruit ripe, persimmon, passion fruit, canned peaches, canned pears, peach slices, pear slices
avocado|Avocado|FN|V|80|fruit:84CC16:365314|avocado, avocados, ripe avocado, avocado pulp, guacamole, avocado slices, avocado oil, mashed avocado, avocado puree, haas avocado, hass avocado

# ---------------- Baking & Sweeteners ----------------
sugar|Sugar|BK|V|5|jar:FFFFFF:94A3B8|sugar, caster sugar, powdered sugar, icing sugar, brown sugar, demerara sugar, confectioners sugar, confectioner's sugar, palm sugar, mishri, sugar (brown), sugar crystals, granulated sugar, castor sugar, powdered sugar (confectioners sugar), brown sugar (demerara sugar), confectirs sugar, white sugar, raw sugar, rock sugar, sugar syrup, sugar cubes, sanding sugar, sprinkles, vanilla sugar, superfine sugar, light brown sugar, dark brown sugar, turbinado sugar, cane sugar, sugarcane juice, lentil sugar, sugar powder, sweetener, stevia, artificial sweetener, sugar free, sugar-free sweetener, khandsari, sakkarai, panchasara, sugar substitute, splenda, erythritol, monk fruit, sprinkles, sugar sprinkles, frosting, icing, sweetened condensed
jaggery|Jaggery & Syrups|BK|V|10|block:92400E:451A03|jaggery, gur, gud, jaggery powder, grated jaggery, jaggery (gur), vellam, bellam, bella, kithul, palm jaggery, coconut jaggery, date jaggery, nolen gur, patali gur, liquid jaggery, jaggery syrup, molasses, maple syrup, golden syrup, corn syrup, light corn syrup, agave, agave syrup, agave nectar, treacle, black treacle, glucose syrup, glucose, liquid glucose, invert sugar
honey|Honey|BK|J,V|20|jar:F59E0B:92400E|honey, raw honey, organic honey, pure honey, madhu, shahad, thaen, theni, jenu, honey (optional), local honey, wild honey, acacia honey, clover honey, honey dijon
baking_powder|Baking Powder / Soda|BK|V|5|jar:F8FAFC:94A3B8|baking powder, baking soda, soda, eno, enos fruit salt, eno fruit salt, bicarbonate of soda, cooking soda, soda bicarbonate, sodium bicarbonate, appa kharo, meetha soda, soda bicarb, fruit salt
cocoa|Cocoa & Chocolate|BK|-|60|jar:451A03:92400E|cocoa powder, cocoa, dark chocolate, chocolate chips, chocolate, dark chocolate chips, white chocolate, chocolate bar, milk chocolate, semi sweet chocolate chips, cocoa powder unsweetened, unsweetened cocoa, unsweetened chocolate, bittersweet chocolate, semisweet chocolate, cooking chocolate, compound chocolate, choco chips, chocolate syrup, drinking chocolate, chocolate sauce, chocolate powder, cacao, cacao powder, chocolate shavings
vanilla|Vanilla Essence|BK|V|20|bottle:92400E:451A03|vanilla, vanilla extract, vanilla essence, vanilla bean, vanilla pod, vanilla beans, vanilla powder, butterscotch essence, mango essence, pineapple essence

tea_coffee|Tea / Coffee|SP|V|30|jar:78350F:451A03|instant coffee powder, coffee, coffee powder, instant coffee, espresso, espresso powder, filter coffee, coffee decoction, tea, tea leaves, tea powder, tea bags, green tea, chai patti, assam tea, black tea
yeast|Yeast|BK|J|10|jar:FEF3C7:A16207|dry yeast, instant yeast, active dry yeast, yeast, fresh yeast, baker's yeast, bakers yeast, rapid rise yeast

# ---------------- Meat, Fish & Eggs ----------------
egg|Egg|MT|J|8|egg:FFFBEB:FACC15|egg, eggs, egg white, egg whites, egg yolk, egg yolks, boiled egg, boiled eggs, hard boiled eggs, beaten egg, whole egg, eggs (large), large eggs, large egg, beaten eggs, anda, mutta, kodi guddu, eggs whites, hard boiled egg, egg wash, scrambled egg, poached egg, fried egg, eggs beaten, duck egg, quail eggs, egg substitute, egg replacer, egg powder, boiled egg whites
chicken|Chicken|MT|J|220|meat:F59E0B:FEF3C7|chicken, chicken breast, chicken breasts, boneless chicken, chicken thighs, chicken legs, chicken drumsticks, chicken pieces, chicken with bone, whole chicken, chicken mince, chicken keema, chicken wings, chicken thigh, chicken breast boneless, chicken (boneless), chicken curry, chicken cubes, chicken strips, chicken tenders, boneless skinless chicken, cooked chicken, shredded chicken, chicken fillet, chicken legs bless, chicken breasts bless, chicken leg, chicken drumstick, chicken liver, ground chicken, chicken sausage, chicken tikka, chicken gizzard, chicken lollipop, chicken bones, chicken thigh fillet, skinless chicken, chicken pieces with bone, bone in chicken, chicken breast fillet, turkey, ground turkey, turkey breast, duck, duck breast, kombdi, kozhi
mutton|Mutton / Lamb|MT|J|700|meat:B91C1C:FEF3C7|mutton, lamb, goat meat, keema, mince, mutton mince, lamb mince, ground lamb, mutton keema, lamb chops, leg of lamb, lamb shank, mutton pieces, mutton on the, goat, mutton leg, mutton chops, mutton curry cut, boneless mutton, mutton shank, lamb cubes, mutton ribs, lamb leg, minced mutton, minced lamb, lamb shoulder, goat curry meat, mutton liver, mutton paya, bone marrow, paya, lamb ribs, venison, rabbit, kheema, mutton boneless, mutton bones, mutton cubes
fish|Fish|MT|J|400|fish:94A3B8:CBD5E1|fish, fish fillet, fish fillets, salmon, tuna, pomfret, surmai, rohu, basa, cod, tilapia, anchovies, mackerel, sardine, seer fish, kingfish, hilsa, ilish, bhetki, catla, fish steaks, canned tuna, tuna chunks, smoked salmon, bombay duck, bombil, sole fish, white fish, fish pieces, fish curry cut, rawas, mahi mahi, halibut, trout, sea bass, bass, snapper, red snapper, catfish, fish roe, kingfish steaks, bangda, fresh fish, tuna fish, salmon fillet, salmon fillets, mackerel fish, sardines, anchovy, anchovy fillets, bangude, fish paste, fish balls, surimi, crab, crab meat, lobster, squid, calamari, oysters, mussels, clams, scallops, crab sticks, fish fingers
gelatin|Gelatin|MT|J|20|jar:FEF3C7:D6D3D1|gelatin, gelatine
prawns|Prawns / Shrimp|MT|J|450|fish:F97316:FED7AA|prawns, shrimp, shrimps, prawns deveined, shrimps deveined, tiger prawns, king prawns, jumbo shrimp, large shrimp, medium shrimp, prawn, shrimp paste, dried shrimp, small prawns, big prawns, cooked shrimp, raw shrimp, shelled prawns, peeled prawns, prawn shells, jhinga, jhinga prawns, eral, royyalu, chemmeen, sungta
"""

# Multi-ingredient aliases. A single raw phrase that stands for several canonical ingredients.
COMPOUNDS = {
    "ginger garlic paste": ["ginger", "garlic"],
    "ginger-garlic paste": ["ginger", "garlic"],
    "ginger garlic": ["ginger", "garlic"],
    "adrak lehsun": ["ginger", "garlic"],
    "garlic ginger paste": ["ginger", "garlic"],
    "ginger and garlic": ["ginger", "garlic"],
    "ginger garlic chilli paste": ["ginger", "garlic", "green_chili"],
    "ginger chilli paste": ["ginger", "green_chili"],
    "ginger green chilli paste": ["ginger", "green_chili"],
    "green chilli ginger paste": ["ginger", "green_chili"],
    "ginger green chilli": ["ginger", "green_chili"],
    "onion tomato": ["onion", "tomato"],
    "butter oil": ["butter", "oil"],
    "salt and pepper": ["salt", "black_pepper"],
    "salt pepper": ["salt", "black_pepper"],
    "salt and black pepper": ["salt", "black_pepper"],
    "garlic chilli": ["garlic", "green_chili"],
    "ghee butter": ["ghee", "butter"],
    "oil ghee": ["oil", "ghee"],
    "sunflower oil ghee": ["oil", "ghee"],
    "oil or ghee": ["oil", "ghee"],
    "butter or ghee": ["butter", "ghee"],
    "cumin coriander powder": ["cumin", "coriander_powder"],
    "turmeric powder salt": ["turmeric", "salt"],
    "onion garlic paste": ["onion", "garlic"],
    "mixed vegetable curry": ["mixed_veg"],
    "paneer tikka": ["paneer"],
    "tomato onion paste": ["tomato", "onion"],
    "tomato onion": ["tomato", "onion"],
    "lemon salt": ["lemon", "salt"],
    "pepper salt": ["salt", "black_pepper"],
    "salt pepper powder": ["salt", "black_pepper"],
}

# Basic English cooking vocabulary that is NOT an ingredient: stripped before matching, never
# counted as "unmatched" noise.
STOPWORDS = (
    "finely chopped chopped sliced diced minced grated crushed ground whole fresh frozen dried "
    "roasted toasted boiled cooked raw ripe large small medium big little thin thick thinly "
    "thickly cubed cut peeled deseeded seeded slit halved quartered mashed washed soaked drained "
    "rinsed optional as required needed per taste to for of the and or a an with without into "
    "about approx approximately plus more some any extra additional divided packed level heaped "
    "heaping rounded lightly firmly good quality best homemade store bought ready made prepared "
    "freshly squeezed squeezed juiced juice pulp pureed puree paste powder powdered flakes "
    "sprig sprigs bunch handful pinch dash drop drops piece pieces pcs slice slices strip strips "
    "stalk stalks inch inches cm tin can cans packet pack packets jar bottle cup cups glass glasses "
    "teaspoon teaspoons tsp tablespoon tablespoons tbsp tbsp. gram grams gm gms g kg kilogram "
    "kilograms ml milliliter milliliters litre litres liter liters l oz ounce ounces lb lbs pound "
    "pounds clove cloves head heads leaf leaves nos no number numbers serving servings garnish "
    "garnishing garnished topping toppings dust dusting coating coat serve serving brush brushing "
    "grease greasing greased lined deep shallow frying fry fried roast roasting grill grilled "
    "bake baked steam steamed boil boiling simmer finely-chopped long short hot cold warm lukewarm "
    "room temperature temp soft hard firm crisp crispy crunchy smooth coarse coarsely fine "
    "freshly-ground plain regular unsalted salted sweet sour spicy mild bitter low high fat free "
    "full reduced light lite dark white black red green yellow orange brown pink purple golden "
    "new old young baby mini jumbo organic natural pure authentic traditional classic instant "
    "quick easy homestyle store-bought storebought ready-made premade pre-made leftover left "
    "over overnight day second first third half quarter one two three four five six seven eight "
    "nine ten twelve dozen couple few several lot lots many much most all each every other "
    "another same such only just also still even well very too quite rather fairly really "
    "taste tasting season seasoning according preference preferences desired required requirement"
).split()

# Unit normalisation used by the quantity parser.
UNITS = {
    "teaspoon": "tsp", "teaspoons": "tsp", "tsp": "tsp", "tsps": "tsp", "t": "tsp",
    "tablespoon": "tbsp", "tablespoons": "tbsp", "tbsp": "tbsp", "tbsps": "tbsp", "tbs": "tbsp", "tbl": "tbsp",
    "cup": "cup", "cups": "cup", "c": "cup",
    "gram": "g", "grams": "g", "gm": "g", "gms": "g", "g": "g", "gr": "g",
    "kg": "kg", "kgs": "kg", "kilogram": "kg", "kilograms": "kg",
    "ml": "ml", "milliliter": "ml", "milliliters": "ml", "millilitre": "ml", "millilitres": "ml",
    "l": "l", "litre": "l", "litres": "l", "liter": "l", "liters": "l",
    "oz": "oz", "ounce": "oz", "ounces": "oz", "lb": "lb", "lbs": "lb", "pound": "lb", "pounds": "lb",
    "pinch": "pinch", "pinches": "pinch", "dash": "pinch",
    "inch": "inch", "inches": "inch", "cm": "cm",
    "clove": "clove", "cloves": "clove",
    "sprig": "sprig", "sprigs": "sprig", "bunch": "bunch", "bunches": "bunch", "handful": "handful",
    "slice": "slice", "slices": "slice", "stalk": "stalk", "stalks": "stalk",
    "can": "can", "cans": "can", "tin": "can", "packet": "pack", "pack": "pack", "packets": "pack",
    "piece": "piece", "pieces": "piece", "pcs": "piece", "pc": "piece", "nos": "piece",
}


def build() -> dict:
    ingredients = []
    seen: set[str] = set()
    for raw in CATALOG.strip().splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        if len(parts) != 7:
            raise SystemExit(f"bad catalog line (need 7 fields): {line[:80]}")
        key, display, cat, flags, cost, icon, aliases = parts
        if key in seen:
            raise SystemExit(f"duplicate key {key}")
        seen.add(key)
        flagset = {f.strip() for f in flags.split(",") if f.strip() and f.strip() != "-"}
        alias_list = []
        for a in [key.replace("_", " "), display.lower(), *[x.strip().lower() for x in aliases.split(",")]]:
            if a and a not in alias_list:
                alias_list.append(a)
        ingredients.append(
            {
                "key": key,
                "display": display,
                "category": CATS[cat],
                "is_pantry_staple": 1 if "S" in flagset else 0,
                "jain_unsafe": 1 if "J" in flagset else 0,
                "vrat_safe": 1 if "V" in flagset else 0,
                "avg_cost_inr": int(cost),
                "icon": icon if icon != "-" else None,
                "aliases": alias_list,
            }
        )
    owner: dict[str, str] = {}
    for ing in ingredients:
        for a in ing["aliases"]:
            if a in owner and owner[a] != ing["key"]:
                print(f"WARNING duplicate alias {a!r}: {owner[a]} vs {ing['key']}")
            owner[a] = ing["key"]
    return {
        "_comment": "Generated by scripts/catalog_dsl.py - edit that file, not this one.",
        "ingredients": ingredients,
        "compounds": COMPOUNDS,
        "stopwords": sorted(set(STOPWORDS)),
        "units": UNITS,
    }


if __name__ == "__main__":
    out = Path(__file__).with_name("aliases.json")
    data = build()
    out.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding="utf-8")
    vrat = sorted(i["key"] for i in data["ingredients"] if i["vrat_safe"])
    Path(__file__).with_name("vrat_allowlist.json").write_text(
        json.dumps(
            {
                "_comment": "Navratri / Vrat fasting allowlist, generated from the V flag in catalog_dsl.py. "
                "A recipe is_vrat=1 only if EVERY matched ingredient is listed here and it has no untracked extras. "
                "Plain salt is allowed on the understanding that it is swapped for sendha namak; turmeric, red chilli "
                "powder, garam masala, onion, garlic, rice, wheat and pulses are NOT allowed.",
                "ingredient_keys": vrat,
            },
            indent=1,
        ),
        encoding="utf-8",
    )
    total_aliases = sum(len(i["aliases"]) for i in data["ingredients"])
    print(f"wrote {out.name}: {len(data['ingredients'])} ingredients, {total_aliases} aliases")
