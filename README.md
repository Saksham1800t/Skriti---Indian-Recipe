# Skriti - Indian Recipe Finder

Zero-AI, fully offline pantry-to-recipe app for Android and iOS (Expo / React Native). Every match, Jain / Vrat
filter, alias lookup and "add 1 item" insight is a deterministic SQL query on a bundled SQLite database.
No LLM, no cloud backend, no network calls at runtime.

Design reference: `prototype/skriti.html`.

## Run it

```powershell
npm install
npx expo start              # Expo Go works for everything except voice dictation
npm run web                 # browser preview (SQLite runs in a wasm worker; slower than native)
```

Voice dictation uses `expo-speech-recognition` (a native module), so it needs a **development build**
(`npx eas-cli build --profile development`, or `npx expo run:android`). Without one the mic sheet falls back to typed
entry that uses the same matcher; nothing crashes.

```powershell
npm run typecheck           # tsc --noEmit
npm test                    # 21 engine tests: real queries.ts against the real recipes.db (Node 22+)
```

## Rebuilding the data and assets

```bash
pip install pandas pyarrow pillow resvg-py
python -X utf8 scripts/catalog_dsl.py              # ingredient catalog -> aliases.json + vrat_allowlist.json
python -X utf8 scripts/generate_ingredient_svgs.py # flat 24x24 food SVGs -> assets/ingredients
python -X utf8 scripts/generate_ui_registries.py   # SVG + Material Symbol registries -> src/components/shared
python -X utf8 scripts/generate_brand_assets.py    # icon / adaptive icon / splash / favicon from the logo SVG
python -X utf8 scripts/build_recipes_db.py --data <dir-with-datasets>   # recipes.db (~22 MB)
```

The build expects `<dir>/indian/Cleaned_Indian_Food_Dataset.csv` and `<dir>/foodcom_raw/RAW_recipes.csv`
(or set `SKRITI_DATA`). The raw datasets are not part of this repository.

Edit `scripts/catalog_dsl.py` (never `aliases.json` directly). The build prints the most common unrecognised
ingredient words so the catalog can keep growing.

## What is in the database

| | |
|---|---|
| Recipes | 8,364 (15 curated Skriti Kitchen + 5,849 Indian + 2,500 global) |
| Jain (`is_jain = 1`) | 2,813 |
| Vrat (`is_vrat = 1`) | 294 |
| Ingredients | 189 canonical, ~3,000 bilingual aliases (jeera, aloo, hari mirch, bell pepper, cilantro ...) |

Rules are plain files in `scripts/`: `jain_blocklist.json`, `vrat_allowlist.json`, `jain_substitutions.json`,
`diet_rules.json`, `leftover_rules.json`. Beef, pork and alcohol are excluded from the whole database.

Schema = the plan's schema plus additive extras: `recipes.pairing / source / source_url / extra_ingredients_json /
ingredient_count / staple_mask` and a `jain_substitutions` table. `ingredient_count` + `staple_mask` are what make
the ranking query fast (see `src/db/queries.ts`).

## Behaviour worth knowing

- **Jain / Vrat are enforced in SQL**, not just hidden in the UI. Turning a mode on also purges forbidden items from
  the pantry and exclude list. Recipes are tagged Jain only if no ingredient *and* no raw ingredient line matches the
  blocklist (so "gingerroot" cannot slip through).
- **Vrat** allows plain salt on the understanding that you use sendha namak; turmeric, red chilli powder, garam masala,
  onion, garlic, rice, wheat and pulses are not allowed.
- **No images**: recipe art is a flat vector tile (Material Symbol on a tonal container) because remote photos would
  break the zero-network guarantee. `source_url` is stored only to credit the source.
- Cuisine folding: Chinese becomes Indo-Chinese; Goan / Konkan / Parsi become Maharashtrian; Assamese / Oriya /
  Bihari / North-East become Bengali (shown as "Bengali & East"); generic "Indian" and Fusion become Pan-Indian.

## Before you publish

- **Content licensing.** The Indian recipes come from a cleaned export of Archana's Kitchen pages and the global ones
  from Food.com. Both are third-party content. Check their terms (Food.com data is commonly treated as
  non-commercial) and get permission or replace the data before a public release.
- Bumping `DB_NAME` in `src/db/database.ts` ships a rebuilt database but starts users' local data fresh.
