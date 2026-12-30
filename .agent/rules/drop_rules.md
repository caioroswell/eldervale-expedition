# Eldervale RPG — Drop Rules & Loot Tables

> Extracted from `src/balance.js`, `src/data.js`, `src/combat.js`, `src/generator.js`, and `src/dungeon.js`.

## 1. Drop Architecture & Modifiers
- **Rarity Ranks (`combat.js:243-249`):** `always` (0), `common` (1), `uncommon` (2), `rare` (3), `very_rare` (4).
- **Rare Drop Bonus (`state.js:635`):** `rareDropBonus = DR(PER, 0.65, 50) + fortuneBlessing.rareDropPct (0.20..0.40) + ring.rareDropBonus (0.06..0.18)`.
- **Tier Roll Rule (`generator.js:36-41`):** `getTierForLevel(level, biasHigh)` picks uniformly from top `2` unlocked tiers on crit-path (`biasHigh=true`), or top `3` on bonus rooms:
  - Mobs/Bosses: `level = enemy.level` (`combat.js:499`).
  - Room loot: `level = dungeonLevel` (`generator.js:480`).
  - Nodes: `level = gatheringLv` (`generator.js:170-171`).

## 2. Zone-Locked & Dungeon-Only Materials
| Zone | Floors | Rare Mat (`rareMat`) | Primary Crafting Uses (`data.js:134-387, 1523-1531`) |
| :--- | :---: | :--- | :--- |
| **Glacial Depths** | `F1–F11` | `frost_shard` | T2–T3 gear/tools, `heal_pot_2`, `heal_pot_t3`, `pot_rejuv` |
| **Sunken Ruins** | `F12–F17` | `dungeon_core` | T4–T5 gear/tools, `heal_pot_3`, `heal_pot_t5`, `pot_mana_3` |
| **Gilded Halls** | `F18–F29` | `dungeon_core` | T4–T5 gear/tools, `heal_pot_3`, `heal_pot_t5`, `pot_mana_3` |
| **Blighted Catacombs** | `F30–F35` | `occult_essence` | T6 gear/tools, `heal_pot_4` |
| **Eldritch Sanctum** | `F36–F47` | `occult_essence` | T6 gear/tools, `heal_pot_4` |
| **Rift Abyss** | `F48–F60` | `warped_crystal` | T7–T8 gear/tools, `heal_pot_t7`, `heal_pot_t8`, `pot_mana_4` |

- **Global Dungeon-Only Drops:** `gem_shard` (Mining nodes, Magic mobs, Bosses, Artisan caches), Seeds (`seed_crop/herb/tree_t1..t8`), `soul_heart` (Boss very-rare drop or Orin tokens).

## 3. Normal Mob vs Boss Drop Tables (`combat.js:251-535`)
- **Roll 1 — Independent Rare Mat:**
  - Regular Mob: `Math.min(1, 0.04 + rareDropBonus * 0.12)` → `1×` zone `rareMat`.
  - Boss: **Guaranteed `100%`** → `2×` zone `rareMat` (`+1` if `rand() < rareDropBonus` → `2–3×`).
- **Roll 2 — Weighted Table (weights sum to `100`):**
  - Regular Mob trigger: `Math.min(0.95, 0.48 + rareDropBonus * 0.20)`.
  - Boss trigger: **Guaranteed `100%`**.
- **Bracket Helpers:** `ringTier = T >= 6 ? 3 : (T >= 3 ? 2 : 1)`; Melee `potId`: `T1 heal_pot_1 | T2 heal_pot_2 | T3 heal_pot_t3 | T4 heal_pot_3 | T5–6 heal_pot_t5 | T7–8 heal_pot_t7`.

| Source | Rarity | Weight | Qty | Item Pool |
| :--- | :--- | :---: | :---: | :--- |
| **Boss** | Common | `32` | `4–6` (`law_rune=4`) | `gem_shard`, `law_rune` |
| **Boss** | Uncommon | `27` | `2` | `seed_tree_tT`, `seed_herb_tT` |
| **Boss** | Rare | `22` | `1` | `{style}_wep_t(T+1)`, `{style}_arm_t(T+1)` (+1 Tier!) |
| **Boss** | Very Rare | `14` | `1` | `ringPool(ringTier)`, `special_ring_tT`, `neck_tT` |
| **Boss** | Very Rare | `5` | `1` | `soul_heart` |
| **Melee Mob** | Common | `32` | `2–3` | `ore_tT` |
| **Melee Mob** | Common | `24` | `1` | `raw_fish_tT` |
| **Melee Mob** | Uncommon | `16` | `1` | `seed_crop_tT`, `seed_tree_tT` |
| **Melee Mob** | Uncommon | `14` | `1` | `potId` |
| **Melee Mob** | Rare | `11` | `1` | `melee_wep/arm`, `head`, `legs`, `shield`, `gloves`, `boots`, `melee_cape/neck/ring` (`tT`) |
| **Melee Mob** | Very Rare | `3` | `1` | `ring_crit_tR`, `ring_wealth_tR`, `melee_wep_t(T+1)` |
| **Ranged Mob** | Common | `34` | `12–20` | `arrows_tT` |
| **Ranged Mob** | Common | `24` | `2–3` | `log_tT` |
| **Ranged Mob** | Uncommon | `18` | `1` | `seed_herb_tT`, `seed_crop_tT` |
| **Ranged Mob** | Uncommon | `10` | `1` | `raw_fish_tT` |
| **Ranged Mob** | Rare | `11` | `1` | `ranged_wep/arm/gloves/boots/cape/neck/ring` (`tT`) |
| **Ranged Mob** | Very Rare | `3` | `1` | `ring_crit_tR`, `ring_gather_tR`, `ranged_wep_t(T+1)` |
| **Magic Mob** | Common | `34` | `12–20` | `runes_tT` |
| **Magic Mob** | Common | `22` | `2–3` | `gem_shard` |
| **Magic Mob** | Uncommon | `18` | `3` | `law_rune` |
| **Magic Mob** | Uncommon | `12` | `1` | `seed_herb_tT` |
| **Magic Mob** | Rare | `11` | `1` | `magic_wep/arm/gloves/boots/neck/ring`, `cape`, `neck` (`tT`) |
| **Magic Mob** | Very Rare | `3` | `1` | `ring_artisan_tR`, `ring_ward_tR`, `magic_wep_t(T+1)` |

*(Note: `T+1` is clamped to `8`; `ringPool` = `ring_crit, ring_wealth, ring_gather, ring_artisan, ring_ward` at `ringTier`.)*

## 4. Room Floor Loot, Puzzle Rooms & Keys (`generator.js:99-166, 360-426, 491-530`)
- **Room Spawn Chance:** `100%` bonus rooms & puzzle rooms, `58%` crit-path normal rooms, `0%` home/boss rooms.
- **Rare Mat Bonus Roll:** `(isBonus ? 0.55 : 0.28) + rareDropBonus * 0.35` → `1–2×` (bonus) or `1×` (crit).
- **Main Loot Roll:** `42%` `1–2× raw_fish_tT` | `30%` `{melee|ranged|magic}_{wep|arm}_tT` | `18%` `{head|legs|shield|gloves|boots|cape|neck}_tT` | `10%` potion (`herbTier <= T`; heals/mana require `herbTier >= max(1, T-2)`).
- **C3+ (`hasSkilling`) Extra Roll (`35%`):** `3–6× law_rune`, `15–30× runes_tT`, or `15–30× arrows_tT`.
- **Keys (`C2+`):** Reusable Color Keys (`1` key opens all doors of that color on the floor): Small `2–3` doors (`max 2` colors), Medium `4–6` (`max 4`), Large `7–10` (`max 6`). Placed via BFS reachability (`getReachable`), preferring non-crit rooms.

## 5. Gathering Node Bonus Drops (`dungeon.js:572-605`)
- **Zone Rare Mat (every swing):** `0.18 + rareDropBonus * 0.35` → `1×` zone `rareMat`.
- **Discipline Bonus (rolled per swing, guaranteed `100%` on final charge):**
  - **Mining:** `65%`/swing → `1 + Math.floor(nodeTier / 2)` `gem_shard` (`1` at T1 → `5` at T8).
  - **Foraging:** `55%`/swing → `1×` seed (`55%` `seed_herb_tT`, `45%` `seed_crop_tT`).
  - **Woodcutting:** `40%`/swing → `1×` `seed_tree_tT`.
  - **Fishing:** None beyond zone `rareMat`.

## 6. Contract Caches & Craft-Only Items
- **Contract Caches (`dungeon.js:2623-2820`):**
  - **Harvest:** `[1 or 2× matching seed (2 at T4+)]` + `[3× herb_tT or 4× empty_vial]`.
  - **Artisan:** `[4–6× ore_tT or log_tT]` + `[45% rareMat (caps at occult_essence) or 3× gem_shard]`.
  - **Bounty:** `[1 or 2× random T seed (2 at T4+)]` + `[3 + min(5, T)× ore_tT or log_tT]`.
  - **Guild Scaling:** `extraCache` (`+1` at R4–5, `+2` at R6) added to `cache[0].qty`; Elite (`15%` R5, `30%` R6) doubles all rewards/cache.
- **Craft-Only (Zero-Drop) Items:** All `1h` weapons (`melee_1h`, `ranged_1h`, `magic_1h`), all 7 Toolbelt tools, and Ranged/Magic `head`, `legs`, and off-hand (`ranged_off`, `magic_off`).

## 7. Risks & TODOs
- `RISK:` **Heavy Melee Loot Bias:** Room loot (`generator.js:132`) drops 5 Melee slots (`head/legs/shield/gloves/boots`), 1 Magic (`cape`), 1 Neutral (`neck`), and **0 Ranged** armor slots. Ranged and Magic mobs omit `head`, `legs`, and off-hand from their rare pools while Melee mobs drop their full set.
- `RISK:` **Missing High-Tier Healing Potions in Drops:** Melee mob table (`combat.js:265`) never drops `heal_pot_4` (T6) or `heal_pot_t8` (T8).
- `RISK:` **Utility Ring Drop/Equip Level Mismatch:** `ringTier` flips to T2 (`req: 35`) at `tier >= 3` (`Lv.22`) and T3 (`req: 75`) at `tier >= 6` (`Lv.65`), dropping unusable rings 10–13 levels early.
- `RISK:` **Rare Material Skew (Rooms/Nodes >> Mobs):** Bonus rooms (`55%` for `1–2×`) and nodes (`18%`/swing × `2–3` swings) vastly out-drop regular mobs (`4%` base).
- `RISK:` **Artisan Caches Cap at `occult_essence` (`dungeon.js:2758`):** `warped_crystal` is excluded from Artisan Contract rewards.
- `RISK:` **Dead Coin Drop Config:** `mobCoins*` / `bossCoinsMult` (`balance.js:156-165`) and `enemy.coins` (`generator.js:66`) are computed but never added to loot.
- `TODO:` Confirm whether `1h` weapons and Ranged/Magic `head`/`legs`/off-hand slots are intentionally craft-only.
