# Eldervale RPG — Combat Rules & Formulas

> Extracted from `src/balance.js`, `src/data.js`, `src/state.js`, `src/combat.js`, and `src/dungeon.js`.

## 1. Weapon Archetypes, Handedness & Speed
- **Base Tier Scaling (`data.js:539, 551`):**
  - `atkPower = Math.round(12 + 18 * T + 3.10 * T^2)`
  - `lateStatBonus = T >= 5 ? (T - 4) * 2 : 0` (`T5:+2, T6:+4, T7:+6, T8:+8`)
- **Handedness Rule (`state.js:848-874`):** Equipping a `2h` weapon auto-stows any `shield`; equipping a `shield` while holding a `2h` weapon is blocked.
- **Attack Interval (`combat.js:178-179`):** `Math.max(0.9, baseInterval * (wep.speedMult || 1) * stanceSpeedMult)`
  - Player `baseInterval`: `2.2s` (`1.85s` with `chaotic_relic` / Fury Talisman).
  - Enemy interval: regular mob `2.8s + rand(0..0.5)s`; boss `2.6s` (`combat.js:847`).

| Archetype | Item ID | Hand | `speedMult` | Power Formula | Extra Trait / Off-Hand |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **Greatsword** | `melee_wep_tX` | `2h` | `1.04` | `round(atkPower * (1.90 + max(0, T-2)*0.14))` (`1.90×→2.74×`) | `+lateStatBonus` split STR/ATK |
| **Longsword** | `melee_1h_tX` | `1h` | `0.92` | `round(atkPower * (1.32 + max(0, T-2)*0.12))` (`1.32×→2.04×`) | Pairs w/ Tower Shield; `+lateStatBonus` split |
| **Longbow** | `ranged_wep_tX` | `2h` | `1.02` | `round(atkPower * 1.60)` | Consumes Arrows |
| **Crossbow** | `ranged_1h_tX` | `1h` | `0.94` | `round(atkPower * 0.90)` | Consumes Arrows; pairs w/ Buckler |
| **Staff** | `magic_wep_tX` | `2h` | `1.02` | `round(atkPower * 1.60)` | `runeSaveBonus = min(35, 5 + (T-1)*4)%` (`5%→33%`) |
| **Wand** | `magic_1h_tX` | `1h` | `0.93` | `round(atkPower * 0.88)` | `runeSaveBonus = 0.6 × Staff` (`3%→20%`); pairs w/ Spellbook |

## 2. Combat Triangle, Set Synergy & 3×3 Stances
- **Combat Triangle (`combat.js:209-216`, bidirectional):** `Melee > Ranged > Magic > Melee`
  - Advantage: `1.16×` | Mirror: `1.00×` | Disadvantage: `0.92×`
- **Armour Set Synergy (`state.js:847-866`):**
  - Checks `SET_ARMOUR_SLOTS = ['head', 'body', 'legs', 'shield']` only.
  - Each piece matching weapon `style` adds `+4%` (`setSynergyPerPiece = 0.04`) to both `power` and `hitChance`.
  - Full 3-piece `2h` set counts as `4` pieces (`+16%`), matching a 4-piece `1h` set.

| Style | `defence` Stance | `balanced` Stance | `strike` Stance |
| :--- | :--- | :--- | :--- |
| **Melee** | **Defence:** `0.85×` pow, `1.25×` arm, `+8%` DR | Standard | **Strike:** `1.15×` pow, `0.85×` arm, `+5%` crit |
| **Ranged** | **Evade:** `0.88×` pow, `1.15×` arm, `+14%` dodge, `1.55×` Focus regen | Standard (`1.25×` Focus regen) | **Quick Shot:** if `Focus >= 4`, `0.82×` interval, `+6%` crit, `-4 Focus`/shot (`0.85×` Focus regen); `0.90×` arm |
| **Magic** | **Mana Shield:** `0.88×` pow; if `MP >= 2`, `+14%` DR & `-2 MP`/non-dodged hit | Standard | **Overcharge:** if `MP >= 3`, `1.24×` pow, `+8%` crit & `-3 MP`/swing |

## 3. Core Combat Formulas & 3-Style Resources
- **Item Effective Stats (`combat.js:18-38`, `state.js:1524-1528`):**
  - `mwMult = state.masterwork[id] ? 1.15 : 1.0`
  - `artQual = Math.min(0.20, Math.round(Math.max(0, artLv - req) * 20) / 1000)` (`+2.0%/lv`, cap `+20%`)
  - `power = Math.round((item.power + craftPowerBonus) * mwMult * (1 + artQual))`
  - `armour / hpBonus = Math.round(item.stat * mwMult * (1 + artQual))`
  - Combat gear grants **no `gatherMultBonus`** (including Masterwork copies); Gathering yield/speed comes strictly from Toolbelt Tools, the Gatherer Relic, and the non-combat `ring_gather_t1..t3` utility ring.
- **Player Power Stack (`combat.js:73-176`, multiplicative order):**
  1. Base: `12 + 2.6 * CombatLv + round(primaryStat * 1.90) + sum(gear.power)` (`STR` melee, `PER` ranged, `INT` magic).
  2. 2H Bonus: `1.14×` (`twoHandedDmgMult = 1.14`) when wielding a `2h` weapon (target `~10–15%` auto DPS lead; verified T1/T4/T8 `__worn`/`__app`/`__mw` actuals: **Auto DPS `+8.5%..+14.9%`**, **Sustained + Power Strike `+10.9%..+20.3%`**, **1H+Off-hand EHP `+3.9%..+10.7%`**, `0 FAIL`).
  3. Ammo: `1 + ammoBonusPct / 100` (`+8%` T1 → `+22%` T8) OR `0.50×` weak basic attack fallback if out of ammo (never hard-blocks combat).
  4. Set Synergy: `1 + synergy.pct` (`0%` → `+16%`).
  5. Style Relic (always 100%): `1 + getRingBonus(berserker|sniper|blazer) / 100` (`+2.5%/tier` → `+25%`; Ravager / Ranger / Runecaster).
  6. Blessings / Rewards / Buffs: Valor (`1 + 0.10..0.22`) × Fury Talisman (`1.15`) × Expedition Cloak (`1.12`) × Combat Potion (`1.18`) × Bloodrager (`1.14`) × Stance.
- **Accuracy & Crit (`combat.js:100, 176, 190, 678-691`, `state.js:602-603`):**
  - `hitChance = Math.min(0.98, (0.74 + DR(ATK, 0.25, 32)) * (1 + synergy.pct))`
  - `sniperCritBonus = style === 'ranged' ? getRingEffect('sniper').critPct / 100 : 0` (`+1.2%/tier` → `+12%` Ranger)
  - `pStats.critChance = Math.min(0.85, Math.min(0.80, DR(ATK, 0.45, 48) + ring.critBonus) + stanceCritBonus + sniperCritBonus)`. Crit multiplier = `1.55×`.
- **Player Auto-Attack Damage (`combat.js:684-691`):**
  - `raw = power * 1.0 * tri * vulnMult * (0.85 + rand(0..0.32)) * (isCrit ? 1.55 : 1.0)`
  - `dmg = Math.max(4, Math.round(raw * (100 / (100 + target.defence * 0.7))))`
- **Power Strike (`balance.js`, `combat.js`):** Mapped to active style's resource (`15 MP` Magic, reduced by Runecaster Relic `-1.5%/tier` → `13 MP` at T10; `35 RG` Melee; `35 FC` Ranged), `4.5s` CD (`cooldownMs: 4500`), skips `hitChance` (guaranteed hit), consumes no ammo, `1.85×` power, variance `0.94..1.12`, `+12%` crit, min dmg `8`.
- **Defence, DR, Dodge & Enemy Hit (`combat.js:74, 175-178, 194, 850-865`):**
  - `armour = (6 + round(CON * 1.45) + 1.15 * CombatLv + sum(gear.armour)) * cloak(1.12) * combatPot(1.15) * titan(1.18) * stanceArm`
  - `dmgReduction = Math.min(0.72, (armour / (armour + 360)) * 0.58 + getRingBonus('tank') / 100 + stanceDrBonus + ringEffects.drBonus)`
  - `dodgeChance = Math.min(0.65, DR(PER, 0.42, 52) + stanceDodgeBonus)`
  - Enemy hit: `Math.max(1, Math.round((0.40 + rand(0..0.65)) * foe.maxHit * tri * (1 - dmgReduction)))`; when `tri > 1.0`, Blessing of Flow Triangle Ward reduces `tri` by `0.04..0.12` (clamped `>= 1.0`).
- **HP & 3-Style Resources (`balance.js`, `combat.js`, `styles.css`):**
  - `maxHp = Math.round((100 + CON * 10 + getRingEffect('tank').hpBonus + sum(gear.hpBonus)) * wardHP * cloak(1.12) * titan(1.12))` (HP bar `#C04848`; Home Room `25% HP/s`).

| Style | Resource | Bar Color | Pool / Start | Regen / Build / Decay | Power Strike | Inline Ammo Badge & Fallback |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **Magic** | **Mana (`MP`)** | `#4A90C2` (Ice Blue) | `20 + INT×5`, starts `100%` | `0.25/s × (1 + flow.resourceFlowPct)`, `pot_mana*`, Home `35%/s` | `15 MP` (Runecaster `-1.5%/T`) | `[ᚱ <qty>]` / red `ᚱ 0 · No Runes!` → `0.50×` weak attack |
| **Melee** | **Rage (`RG`)** | `#D97A2B` (Amber) + `#C89B54` brass pulse at `>= 35` | `100`, starts `0%` | `+10` hit (`+4` crit) & `+8` taken (`× (1 + valor.rageGainPct)`), Ravager `+3.5/T` start (`+35` T10); `-4.0/s × (1 - flow.rageDecayCutPct)` OOC | `35 RG` | Hidden (no ammo) |
| **Ranged** | **Focus (`FC`)** | `#6E8B4F` (Moss Green) | `100`, starts `100%` | `4.5/s × stance × (1 + flow.focusFlowPct + ranger.focusRegenPct)` (`0.85×` Quick Shot, `1.25×` Balanced, `1.55×` Evade), Home `40%/s` | `35 FC` | `[🏹 <qty>]` / red `🏹 0 · No Arrows!` → `0.50×` weak attack |

## 4. Ammo, Consumables, Auto-Heal, Relics & Familiars
- **Ammo & Runes (`data.js:1287-1328`, `combat.js:41-57, 654-670`):**
  - Bonus dmg: `8 + (T - 1) * 2`% (`+8%` T1 → `+22%` T8). T5–T8 also add `+(T-4)*2` `PER`/`INT`.
  - Salvage rate: `Math.min(0.92, 0.84 + (T - 1) * 0.01)` (`84%` T1 → `91%` T8).
  - Consumption roll/swing: `(1 - salvageRate) * (1 - (style === 'magic' ? wep.runeSaveBonus : 0)) * (1 - valor.ammoSavePct)`. At `0` ammo → `0.50×` weak basic attack fallback (never freezes combat).
- **Potions & Meals (`dungeon.js:631-770`, `balance.js:158-160`):**
  - Healing (`effect: 'heal'`): `round(healFlat * (1 + foodHealBonus) * (1 + getRingEffect('medic').healPct / 100))`, shared `getAutoEatCooldownSec()` (`3.0s - 0.05s/tier` Healer) CD.
  - Rejuv (`effect: 'rejuv'`): `round(maxHp * healPct% * (1 + getRingEffect('medic').healPct / 100))` HP (+ `manaPct%` MP for Magic; for Ranged, bounded Focus `round(maxFocus * min(0.75, manaPct% * 0.70 * (1 + (medicMult - 1) * 0.50)))` via `balance.js:rejuvFocus`; HP-only for Melee), shared `getAutoEatCooldownSec()` CD.
  - Mana (`effect: 'mana'`): `round(manaFlat * (1 + foodHealBonus * 0.5))`, `manaPotCooldownMs` (`3000ms`) CD.
  - Buff potions (`combat`, `skill_boost`, `artisan_boost`): duration × `(1 + potionDurationBonus)`.
  - Food/Meals (`category: 'food'`): **Stat buff only** (`+stat` all stats + `conExtra`, duration × `1 + potionDurationBonus`), `mealCooldownMs` (`3000ms`) CD, **zero HP heal**.
- **Auto-Eat (`balance.js:185-191`, `state.js:1208-1269`, `combat.js:816-839`, `dungeon.js:662-676, 737-799`):** 3-step Guild Rank progression (manual clicks always heal **100%**):
  - **Step 0 (Manual, Rank 1):** Disabled (manual only).
  - **Step 1 (Auto-Eat I, Rank 2):** Max **20% HP**, **4.0s** CD, **75%** heal efficiency.
  - **Step 2 (Auto-Eat II, Rank 4):** Max **40% HP**, **2.8s** CD, **85%** heal efficiency.
  - **Step 3 (Auto-Eat III, Rank 6):** Max **60% HP**, **1.8s** CD, **100%** heal efficiency.
  - Healer Relic (`medic`) `-0.05s/tier` CD (floor `1.0s`) and `+0.5%/tier` Auto-Eat efficiency (`+5%` at T10, cap `100%`) apply on top of the active tier; picks best `heal`/`rejuv` potion by `healFlat || healPct * 8`.
- **Eldervale Relics (`balance.js:37-48`, `state.js:1085-1140`):** All 7 Relics are **permanently active at 100%** (internal IDs preserved): **Ravager** (`berserker`: `+2.5%` Melee dmg, `+3.5` start Rage, `+2%` Rage gain), **Ranger** (`sniper`: `+2.5%` Ranged dmg, `+1.2%` Ranged crit, `+3%` Focus regen), **Runecaster** (`blazer`: `+2.5%` Magic dmg, `-1.5%` Mana cost, `+0.07 MP/s` regen), **Warden** (`tank`: `+1.5%` DR, `+15` Max HP), **Harvester** (`gatherer`: `+4%` Gathering XP & extra yield on all 4 skills), **Forgemaster** (`artisan`: `+3%` Save Mats & Masterwork), **Healer** (`medic`: `+4%` Healing/Rejuv pots, `-0.05s` Auto-Eat CD, `+0.5%` Auto-Eat eff).
- **Monolith Blessings (`balance.js:49-55`):** **Valor** (`+10%→22%` Dmg, `+12%→24%` Cbt XP, `+20%→44%` Ammo Saver, `+15%→35%` Rage Surge), **Flow** (`ward`: `+15%→35%` Max HP, `+30%→70%` Resource Flow [`1.0×` Mana, `0.5×` Focus, `-15%→35%` Rage decay], Triangle Ward `-0.04×→-0.12×` incoming / `+0.02×→+0.08×` outgoing), **Fortune**, **Forge**.
- **Summoning Familiars (`C6`, `150c` run coins, `balance.js:161-165`, `combat.js:123-128`):**
  - `bloodrager` (Ember Wolf): `1.14×` power.
  - `titan` (Stone Golem): `1.18×` armour, `1.12×` maxHp.

## 5. Boss Counter Mechanics
- **Timing (`balance.js:166-173`, `combat.js:727-745, 808-841`):** First trigger `7.5s`, repeat `10.5s` (`+0..2.5s` jitter after counter), reaction window `6.0s`.
- **Counter Success:** `3.5s` Stun + `6.0s` Vulnerable (`1.40×` dmg taken) + active resource boost (`+15%` Mana, `+20%` Rage, or `+20%` Focus).
- **Counter Fail:** `heal` (`+16% maxHp`), `damage` (`round(maxHit * 1.75 * (1 - dmgReduction))`), or `both`.

| Zone | Boss | Style | Mechanic | `failEffect` |
| :--- | :--- | :---: | :--- | :---: |
| Glacial Depths | Ravenous Yeti | Melee | Ravenous Feast | `heal` |
| Glacial Depths | Valkor the Frostwarden | Magic | Deep Freeze | `damage` |
| Sunken Ruins | Granite Titan | Melee | Runic Crystals | `both` |
| Sunken Ruins | Prismatic Wisp | Magic | Icicle Barrage | `damage` |
| Gilded Halls | Umbral Watcher | Magic | Snuffed Braziers | `damage` |
| Gilded Halls | Bone Legion | Ranged | Crypt Tunnels | `heal` |
| Blighted Catacombs | Eclipsed Forgeguard | Magic | Blinding Nova | `damage` |
| Blighted Catacombs | Plaguewarden | Melee | Wither Hex | `both` |
| Eldritch Sanctum | Dread Lich | Magic | Bone Ritual | `both` |
| Eldritch Sanctum | Voltaris the Stormlord | Magic | Tempest Slam | `damage` |
| Rift Abyss | Vex the Phaseblade | Ranged | Rift Dash | `damage` |
| Rift Abyss | Malakor the Warlord | Melee | Warlord's Arsenal | `both` |

## 6. Risks & TODOs
- *(All Batch C combat constant and dead-hook items resolved in `src/balance.js` and `src/combat.js`.)*
