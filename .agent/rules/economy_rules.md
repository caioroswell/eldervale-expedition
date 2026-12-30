# Eldervale RPG — Economy Rules & Formulas

> Extracted from `src/balance.js`, `src/data.js`, `src/state.js`, `src/dungeon.js`, and `src/ui.js`.

## 1. Currencies, Merchant & Dungeon Peddler
- **Coins (`gold`, `ui.js:141-166`):** `100c = 1s`, `10s = 1g` (`1g = 1,000c`). Start: `300c` (`3s`).
- **Tokens (`tokens`, `balance.js:14, 56`):** Start: `250`. Earned from floor clears (`max(10, round(finalXp * 0.20))`) + Bounty contracts.
- **Merchant Dynamic Stock (`state.js:1015-1030`, `data.js:1647-1676`):**
  - Always stocks: `heal_pot_1` (×1/×5), `heal_pot_2`, `pot_mana` (×2), `empty_vial` (×5), `food_t1` (×5), `rune_essence` (×10), `law_rune` (×10), `runes_t1` (×30), `arrows_t1` (×30), and all 5 T1 Utility Rings.
  - Dynamic materials (`ore, log, herb, raw_fish`): tiers `1..max(1, min(6, highestUnlockedMatTier - 2))` (`bundle: T1=5, T2–3=3, T4–6=2`). Never sells `gem_shard`, zone rare mats, or Seeds.
- **Quick-Buy / Buy & Craft (`dungeon.js:2012-2034`):** `Math.ceil(item.price * qty * 1.20)` (`+20%` convenience markup; Merchant-stocked items only).
- **Merchant Sell (`dungeon.js:1230-1239`, `balance.js:18-20`):**
  - `effectiveRatio = Math.min(0.42, 0.32 * (isMasterwork ? 1.25 : 1.0) * (1 + (charming_imp ? 0.15 : 0) + ring.goldFindBonus))`
  - `Math.max(1, Math.round(item.price * effectiveRatio))` (hard-capped at `merchantSellMaxRatio = 0.42` so no Merchant-input recipe can exceed `1.00×` sell-to-input-buy even with stacked bonuses).
  - `sellAllUnlockedInFilter()` skips `soul_heart` and locked items (`dungeon.js:1263-1264`).
  - T1 pricing guard: `arrows_t1` / `runes_t1` = `3c`, `law_rune` = `16c`, T1 2H weapons = `62c` (`1.55×`), T1 1H weapons = `56c` (`1.40×`), `ring_wealth_t1` = `125c` so no T1 recipe or Merchant buy-back profits.
- **Dungeon Peddler (`dungeon.js:2996-3009`, `balance.js:22-23`):** Trades using `run.coins`; buys at `Math.max(1, Math.round(item.price * Math.min(0.45, 0.35 * (1 + sellBonus))))` (no Masterwork multiplier). Floor clear extracts `100%` of `run.coins`; abandon/death retains `60%` (`abandonGoldRetention`).

## 2. Camp Crafting & Home Room Crafting
| Station | Categories | Speed Stat | Toolbelt Slot | Special Notes (`dungeon.js:1328-1998`) |
| :--- | :--- | :---: | :---: | :--- |
| **Artificer** | `melee`, `tools` | `STR` | `hammer` | Includes Utility Rings (`smith_ring_*`) & special jewelry |
| **Artificer** | `ranged`, `arrows` | `STR` | `knife` | Arrows yield `15×` per craft |
| **Apothecary** | `magic`, `runes`, `alchemy` | `INT` | `pan` (Alembic) | Magic gear uses `log_tX` (no cloth item); Runes yield `15×`, Law Runes `5×` |
| **Camp Kitchen** | `cooking` | `INT` | `pan` (Alembic) | `1 raw_fish_tX → food_tX` or `1 crop_tX → meal_tX` |

- **Recipe Input Summary (`dungeon.js:1332-1998`):**
  - Weapons (`2h`/`1h`): `2` ore/log (`+1 rareReq` on T2+). Body armour: `3` ore/log (`+1 rareReq` on T2+). Head/Legs/Shield/Cape: `2` ore/log. Gloves/Boots: `1` ore/log.
  - Neutral `neck_tX` / `special_ring_tX`: `2` ore + `rareReq || gem_shard`. Style necks: `2` ore/log (or `1 log + 2 rune_essence` for Magic) + `1 gem_shard`. Style rings: `1` ore/log + `1 gem_shard`.
  - Utility Rings: `2 ore_tT` + `rareReq || 2 rune_essence` (`T=1/4/7`).
  - Tools: `1–2` ore/log + `rareReq` (T2+).
  - Arrows: `1 ore_tX + 1 log_tX → 15×`. Combat Runes: `2 rune_essence + ceil(T/2) gem_shard → 15×`. Law Runes: `1 rune_essence + 1 gem_shard → 5×`.
  - Potions (`getApothecaryRecipes`): `1 empty_vial + 1 herb_tX` (+ `1 rareMat` if defined).
- **Crafting Procs & Quality (`dungeon.js:2168-2217`, `state.js:827-844, 1524-1528`):**
  - **Time:** `getActionTime(baseTime, statSpeed + tool.artisanSpeedBonus)` (`min 0.25s`).
  - **Save Mats:** `Math.min(0.85, Math.min(0.75, DR(INT, 0.45, 55) + (scroll_cleansing ? 0.15 : 0) + getRingBonus('artisan')/200 + ring.saveMatBonus) + tool.saveMatBonus)`.
  - **2× Output (non-gear only):** `Math.min(0.75, DR(PER, 0.50, 55) + forgeBlessing.craftPct)`.
  - **Masterwork (gear/tools):** `Math.min(0.85, Math.min(0.80, DR(ATK, 0.40, 60) + forgeBlessing.craftPct + getRingBonus('artisan')/200 + ring.masterworkBonus) + tool.masterworkBonus)`. Grants `+15%` stats, `+0.15` `gatherMult`, `1.35×` sell value.
  - **STR Craft Power (non-tool gear):** `floor(STR * 0.45)`, stored as high-water mark per `itemId`.
  - **Artisan Craft Quality (non-tool gear):** `Math.min(0.20, Math.round(Math.max(0, artisanLv - req) * 20) / 1000)` (`+2.0%/lv`, cap `+20%`), stored as high-water mark per `itemId`.
- **Dungeon Home Room Crafting (`craftAtHome`, C3+, `dungeon.js:3008-3150`):** Enforces exact Artisan level (`tierDef.req` / `potDef.artisanReq`), stat-scaled craft-time cooldown (`run.homeCraftCdUntil`), full ore/log counts (`2` wep / `3` body) + `tierDef.rareReq` on T2+ gear, and `1 empty_vial + 1 herb_t{herbTier}` (+ `potDef.rareMat`) for Field Alchemy.

## 3. Camp Garden (Farming) & Seed Sustainability
- **Layout:** `2` Courtyards = `8` standard patches (`unlockedPlots 1..8`) + `2` central Tree patches (`treeUnlocked`, `tree2Unlocked`).
- **Base Growth & Yield (`data.js:1472-1490`):**
  - Herbs / Crops: `60 + (T - 1) * 18`s (`60s` T1 → `186s` T8), `baseYield = 4`, XP = `round(getTierGatherXp(T) * 1.4)`.
  - Trees: `90 + (T - 1) * 25`s (`90s` T1 → `265s` T8), `baseYield = 5`, XP = `round(getTierGatherXp(T) * 1.8)`.
  - Effective grow time (`dungeon.js:2259-2264`): `Math.max(15, Math.round(base * (1 - well.speedCut)))`.
  - Harvest qty (`dungeon.js:2549-2550`): `Math.max(seed.baseYield || 3, Math.round(baseYield * (gatherYieldMult + tool.yieldBonus + compostBonus + scarecrowBonus)))`.
- **Compost Bin (`data.js:1608-1612`):** Consumes lowest-tier herbs/crops first: `compost_1` (`2 → +25%`), `compost_2` (`4 → +50%`), `compost_3` (`6 → +100%`).
- **Seed Sustainability (`dungeon.js:2555`):** `20%` base seed recovery + Scarecrow (`0 / +5% / +10% / +15%`) = **`20%–35%` recovery** (`65%–80%` net seed sink per harvest — must replenish via dungeon Foraging/Woodcutting nodes, mob/boss drops, or Contract caches).

| Upgrade | Gather Lv Req | Gold Cost (`c`) | Material Cost | Effect |
| :--- | :---: | :---: | :--- | :--- |
| Plots 1–4 | `1 / 5 / 25 / 45` | `0 / 8k / 40k / 120k` | None; `10 log_t1+5 herb_t1`; `20 log_t3+2 frost`; `25 log_t4+3 core` | Allotment/Herb patches |
| Plots 5–8 | `65 / 80 / 90 / 95` | `260k / 500k / 750k / 1,100k` | `25 log_t6+3 occ`; `30 log_t7+3 warp`; `35 log_t7+4 occ`; `40 log_t8+5 warp` | Courtyard II patches (Plot 8 unlocked at Lv.95) |
| Tree 1 / Tree 2 | `15 / 70` | `20k / 350k` | `15 log_t2+10 ore_t2` / `30 log_t6+20 ore_t6+2 occ` | Central Tree patches |
| Well T1–T3 | `12 / 30 / 55` | `12k / 60k / 180k` | T1 `15 ore_t1+10 log_t1`; T2 `20 ore_t3+2 frost`; T3 `25 ore_t5+3 occ` | `-10% / -20% / -30%` grow time |
| Scarecrow T1–T3 | `10 / 28 / 50` | `10k / 45k / 130k` | T1 `12 log_t1+8 herb_t1`; T2 `20 log_t3+15 ore_t3`; T3 `20 log_t5+3 core` | `+8/+16/+25%` yield, `+5/+10/+15%` seed save |
| **Max Garden Total** | — | **`3,585,000c` (`3,585g`)** | Plots `2,778g` + Trees `370g` + Well `252g` + Scarecrow `185g` | — |

## 4. Contracts & Guild Ranks
| Rank | Name | Completed | Active Slots | Coin Bonus | Free Refresh | Extra Cache | Elite `2×` |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | Initiate | `0` | `1` | `0%` | `5m` | `0` | `0%` |
| 2 | Scout | `5` | `1` | `+10%` | `5m` | `0` | `0%` |
| 3 | Runner | `12` | `2` | `+15%` | `3m` | `0` | `0%` |
| 4 | Quartermaster | `25` | `2` | `+25%` | `3m` | `+1` | `0%` |
| 5 | Warden | `45` | `3` | `+35%` | `3m` | `+1` | `15%` |
| 6 | Guildmaster | `75` | `3` | `+50%` | `3m` | `+2` | `30%` |

- **Paid Reroll (`dungeon.js:2936`):** `Math.max(1, highestUnlockedMatTier) * 150c`. Cancel active contract: `-1 completedCount` (can demote rank, `dungeon.js:2867-2873`).
- **Base Rewards (before Guild `coinBonus` & Elite `2×`, `dungeon.js:2703-2822`):**
  - **Harvest Delivery (`gathTier`, 6–10 crops / 5–8 herbs / 8–12 logs):** Gold `max(120, round(qty * price * 1.5 + t * 90))`; XP `round(45 * t * (1 + (t-1)*0.25))` Gathering.
  - **Artisan Order (`artTier`, 3–5 meals / 4–6 fish / 2–3 pots / 1 gear):** Gold `max(180, round(qty * price * 1.35 + t * 140))`; XP `round(60 * t * (1 + (t-1)*0.25))` Artisan.
  - **Expedition Bounty (`matTier`, slay `6+2t` mobs / 1 boss / 1 floor):** Gold `round(320 * t * (1 + (t-1)*0.35))`; Tokens `15 + 12 * t`; XP `round(70 * t * (1 + (t-1)*0.25))` Expedition.

## 5. Progression Gold & Token Sinks
- **Monolith Blessings (Gold, `state.js:1053-1059`, `data.js:1563-1568`):** `cost = Math.round(base * 3.0^tier)` (`T1–T5`, free swap once unlocked).
  - Valor / Vitality (`base = 2,500c`): `2.5k / 7.5k / 22.5k / 67.5k / 202.5k` (`302.5g` each).
  - Fortune / Forge (`base = 3,500c`): `3.5k / 10.5k / 31.5k / 94.5k / 283.5k` (`423.5g` each). All 4 maxed = **`1,452g`**.
- **Eldervale Relic (Tokens, `state.js:1090-1094`):** 7 classes, `T0–T10`, `cost = Math.round(400 * 1.95^tier)` (`400 → 163,069`; `334,300` per class).
- **Quartermaster Orin (Tokens, `data.js:1690-1707`, `dungeon.js:3363-3377`):** 16 permanent upgrades (`150` to `450,000` Tokens, total `585,450`, Exp Lv.1–99) + `soul_heart` (`2,500` ×1 / `6,800` ×3).

## 6. Gathering & Artisan XP Rates (`balance.js:36-42, 219-224`)
- `getTierGatherXp(T) = Math.round(28 * 3.45^(T-1))` (Fishing `0.95×`; Farming `1.4×` herb/crop, `1.8×` tree). Multiplied by `1 + INT.gatherXpBonus + getRingBonus('gatherer') / 100`.
- `getTierArtisanXp(T, mult) = Math.round(48 * 3.45^(T-1) * mult)` (Body `1.12×`, Alchemy `0.85×`, Fish `0.72×`, Meal `0.828×`, Ammo `0.65×`). No passive Artisan XP multiplier.

| Tier | T1 | T2 | T3 | T4 | T5 | T6 | T7 | T8 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Gather Base XP** | `28` | `97` | `333` | `1,150` | `3,967` | `13,685` | `47,214` | `162,889` |
| **Artisan Base XP** | `48` | `166` | `571` | `1,971` | `6,800` | `23,460` | `80,939` | `279,238` |

## 7. Risks & TODOs
- `RISK:` **Peddler & Summoning Obelisk Coin Starvation:** Raw monster coin drops were removed (`run.coins` starts at `0`), so the Peddler and `150c` Obelisk can only be funded by selling bag loot to the Peddler.
- `RISK:` **Contract XP Collapse at High Tiers:** T8 contract XP (`990–1,540`) is `<1%` of a single T8 gathering swing (`162,889` XP).
- `RISK:` **Dead/Hardcoded Constants:** `balance.js` `alchemyBaseXp` (`36`) & `alchemyReqMult` (`1.0`) are unused (`dungeon.js:1990` uses `getTierArtisanXp(herbTier, 0.85)`); Blessing growth (`3.0^tier`), Contract formulas, and `0.20` seed recovery live outside `balance.js`.
- `RISK:` **Global Per-`itemId` Masterwork/Quality Flags:** Forging one Masterwork flags every copy of that `itemId` globally (including bought/dropped units and `1.35×` sell prices).
- `TODO:` `equipToolFromRun()` (`dungeon.js:1104`) checks `gathering` for all tools including artisan tools; verify if artisan tools should check `artisan`.
