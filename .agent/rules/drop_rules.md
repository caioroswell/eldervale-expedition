# Eldervale RPG — Drop Rules & Loot Tables

> Extracted from `src/balance.js`, `src/data.js`, `src/combat.js`, `src/generator.js`, and `src/dungeon.js`.

## 1. Drop Architecture & Modifiers
- **Rarity Ranks (`combat.js:243-249`):** `always` (0), `common` (1), `uncommon` (2), `rare` (3), `very_rare` (4).
- **Rare Drop Bonus (`state.js:635`):** `rareDropBonus = DR(PER, 0.65, 50) + fortuneBlessing.rareDropPct (0.20..0.40) + ring.rareDropBonus (0.06..0.18)`.
- **Tier Roll Rule (`balance.js:445-465`, `generator.js:36-50`, `combat.js:337-360`):**
  - **Floor-Locked Resource Cap (STRICT):** **ALL** dungeon resources (`ore_tT`, `log_tT`, `raw_fish_tT`, `herb_tT`, `crop_tT`, `seed_*_tT`, and material loot) across gathering nodes, `room.loot`, mob/boss drops, and Smuggler stock are strictly capped to `<= getTierForFloor(effectiveFloor)` (`F1–F5: T1 | F6–F11: T2 | F12–F17: T3 | F18–F29: T4 | F30–F35: T5 | F36–F47: T6 | F48–F53: T7 | F54–F60: T8`, respecting `safeFarmLevel` when active) — never by `Gathering`, `Artisan`, or `Combat` level.
  - **Gear / Combat Rolls (`getTierForLevel`):** picks uniformly from top `2` unlocked tiers on crit-path (`biasHigh=true`), or top `3` on bonus rooms:
    - Mobs/Bosses: gear/ammo/potions use `level = enemy.level`; tiered resources & seeds are clamped via `Math.min(tier, getTierForFloor(effectiveFloor))` (`combat.js:347-352, 591-593`).
    - Room loot: gear/ammo/potions use `level = dungeonLevel`; `raw_fish_tT` is clamped to `<= getTierForFloor(effectiveFloor)` (`generator.js:103-125`).
    - Gathering Nodes: strictly `rollTierCapped(getTierForFloor(effectiveFloor), isCritPath)` (`generator.js:177-180`); never reads `Gathering` or `Artisan` level.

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

## 3. Normal Mob vs Boss Drop Tables (`combat.js`, `balance.js`)
- **Roll 1 — Independent Rare Mat:**
  - Regular Mob: `Math.min(1, (0.04 + rareDropBonus * 0.12) * bodyType.rareMatMult)` → `1×` zone `rareMat`.
  - Boss: **Guaranteed `100%`** → `2×` zone `rareMat` (`+1` if `rand() < rareDropBonus` → `2–3×`).
- **Roll 2 — Weighted Table (always normalized to `100`):**
  - Base style table (`monsterTables`) → multiplied by `bodyTypeModifiers[bodyType].weights` + `extraEntries` + `monsterOverrides[templateId]` → filtered by `isBeastBlockedItem` (for `bodyType === 'beast'` only) → normalized to exact integer sum `100`.
  - Regular Mob trigger: `Math.min(0.95, 0.48 + rareDropBonus * 0.20)`.
  - Boss trigger: **Guaranteed `100%`**.
- **Roll 3 — Independent Trash / Vendor Loot (`balance.js:drops.trash`, `combat.js:handleEnemyDeath`):**
  - Never displaces `monsterTables[style]`; strictly floor-clamped to `getTierForFloor(effectiveFloor)` (`T1–T8`), mapped by `enemy.bodyType` → `trash_t{T}_{hum|bst|und|con}` (`category: 'trash'`, no `slot`, never `__worn`, `craftTag`: `scrap_metal` / `hide_trim` / `rune_dust` / `mech_part`).
  - Rates & Qty: Normal `40%` (`1×`), Elite `70%` (`1–2×`), Boss `100%` (`2–4×`).
- **Bracket Helpers:** `ringTier = T >= 7 ? 3 : (T >= 4 ? 2 : 1)` (matches Utility Ring reqs Lv.1/36/80); Melee `potId`: `T1 heal_pot_1 | T2 heal_pot_2 | T3 heal_pot_t3 | T4 heal_pot_3 | T5 heal_pot_t5 | T6 heal_pot_4 | T7 heal_pot_t7 | T8 heal_pot_t8`.
- **Coin Drop (`generator.js:buildMonster`, `combat.js:handleEnemyDeath`):** `enemy.coins = Math.max(1, Math.round(rawCoins * bodyType.coinMult))` (applied **once** in `buildMonster`), then `Math.max(1, Math.round(enemy.coins * (1 + ring.goldFindBonus)))` on kill.
- **`bodyType` Modifiers (`data.js:THEMES`, `balance.js:bodyTypeModifiers`, default `'humanoid'`):**

| `bodyType` | `coinMult` | `rareMatMult` | Key Rules |
| :--- | :---: | :---: | :--- |
| **`humanoid`** | `1.00×` | `1.00×` | Higher gear (`1.15×`), rings (`1.10×`), potions (`1.15×`). |
| **`beast`** | `0.35×` | `1.45×` | **Hard Zero-Drop Lock** (`isBeastBlockedItem`: blocks all `it.slot && it.slot !== 'ammo'` — weapons, armor, shields, off-hands, rings, necklaces). Boosts `gem_shard`/`rune_essence`, seeds, fish, and `rareMat`. |
| **`undead_eldritch`** | `0.65×` | `1.20×` | Boosts runes (`1.35×`), `law_rune` (`1.45×`), `gem_shard` (`1.30×`), `rune_essence`; reduces fish (`0.40×`) & gear (`0.80×`). |
| **`construct`** | `0.60×` | `1.25×` | No food/potions (`fish: 0`, `potion: 0`); boosts `ore`/`gem_shard`; keeps gear/shield overrides (e.g. `primal_guard`). |

- **Per-Monster Overrides (`balance.js:monsterOverrides`):** Compact 1–2 signature entries per `templateId` (`{resT}` floor-clamped, `{rareMat}` zone/safe-farm clamped), merged before normalization.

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
| **Ranged Mob** | Rare | `11` | `1` | `ranged_wep/arm/head/legs/off/gloves/boots/cape/neck/ring` (`tT`) |
| **Ranged Mob** | Very Rare | `3` | `1` | `ring_crit_tR`, `ring_gather_tR`, `ranged_wep_t(T+1)` |
| **Magic Mob** | Common | `34` | `12–20` | `runes_tT` |
| **Magic Mob** | Common | `22` | `2–3` | `gem_shard` |
| **Magic Mob** | Uncommon | `18` | `3` | `law_rune` |
| **Magic Mob** | Uncommon | `12` | `1` | `seed_herb_tT` |
| **Magic Mob** | Rare | `11` | `1` | `magic_wep/arm/head/legs/off/gloves/boots/neck/ring`, `cape`, `neck` (`tT`) |
| **Magic Mob** | Very Rare | `3` | `1` | `ring_artisan_tR`, `ring_ward_tR`, `magic_wep_t(T+1)` |

*(Note: `T+1` is clamped to `8`; `ringPool` = `ring_crit, ring_wealth, ring_gather, ring_artisan, ring_ward` at `ringTier`.)*

## 4. Room Floor Loot, Puzzle Rooms & Keys (`generator.js:99-172, 360-426, 491-530`)
- **Room Spawn Chance:** `100%` bonus rooms & puzzle rooms, `58%` crit-path normal rooms, `0%` home/boss rooms.
- **Rare Mat Bonus Roll:** `(isBonus ? 0.25 : 0.12) + rareDropBonus * 0.35` → `1×` zone `rareMat`. Under Safe Farm, capped to `dropTheme.rareMat`.
- **Main Loot Roll:** `42%` `1–2× raw_fish_tT` | `30%` `{melee|ranged|magic}_{wep|arm}_tT` | `18%` style-balanced armour/off-hand/accessory pool (`melee`/`ranged`/`magic` equal chance, including `head`, `legs`, off-hand, `gloves`, `boots`, `cape`, `neck`, `ring`, plus `10%` neutral `neck_tT`) | `10%` potion (`herbTier <= T`; heals/mana require `herbTier >= max(1, T-2)`).
- **C3+ (`hasSkilling`) Extra Roll (`35%`):** `3–6× law_rune`, `15–30× runes_tT`, or `15–30× arrows_tT`.
- **Keys (`C2+`):** Reusable Color Keys (`1` key opens all doors of that color on the floor): Small `2–3` doors (`max 2` colors), Medium `4–6` (`max 4`), Large `7–10` (`max 6`). Placed via BFS reachability (`getReachable`), preferring non-crit rooms.

## 5. Gathering Node Bonus Drops (`dungeon.js:572-605`)
- **Zone Rare Mat (every swing):** `0.07 + rareDropBonus * 0.20` → `1×` zone `rareMat` (capped to `dropTheme.rareMat` under Safe Farm).
- **Discipline Bonus (rolled per swing, guaranteed `100%` on final charge):**
  - **Mining:** `65%`/swing → `1 + Math.floor(nodeTier / 2)` `gem_shard` (`1` at T1 → `5` at T8).
  - **Foraging:** `55%`/swing → `1×` seed (`55%` `seed_herb_tT`, `45%` `seed_crop_tT`).
  - **Woodcutting:** `40%`/swing → `1×` `seed_tree_tT`.
  - **Fishing:** None beyond zone `rareMat`.

## 6. Contract Caches & Craft-Only Items
- **Contract Caches (`dungeon.js:2155-2255`):**
  - **Harvest:** `[1 or 2× matching seed (2 at T4+)]` + `[3× herb_tT or 4× empty_vial]`.
  - **Artisan:** `[4–6× ore_tT or log_tT]` + `[45% rareMat (T2–3 frost_shard, T4–5 dungeon_core, T6 occult_essence, T7–8 warped_crystal) or 3× gem_shard]`.
  - **Bounty:** `[1 or 2× random T seed (2 at T4+)]` + `[3 + min(5, T)× ore_tT or log_tT]`.
  - **Guild Scaling:** `extraCache` (`+1` at R4–5, `+2` at R6) added to `cache[0].qty`; Elite (`15%` R5, `30%` R6) doubles all rewards/cache.
- **Craft-Only (Zero-Drop) Items:** All `1h` weapons (`melee_1h`, `ranged_1h`, `magic_1h`) and all 7 Toolbelt tools.

## 7. Risks & TODOs
- **Confirmed:** `1h` weapons (`melee_1h`, `ranged_1h`, `magic_1h`) are intentionally craft-only (zero-drop).
