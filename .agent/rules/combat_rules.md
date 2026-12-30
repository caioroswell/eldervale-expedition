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
| **Wand** | `magic_1h_tX` | `1h` | `0.90` | `round(atkPower * 0.88)` | `runeSaveBonus = 0.6 × Staff` (`3%→20%`); pairs w/ Spellbook |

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
| **Ranged** | **Evade:** `0.88×` pow, `1.15×` arm, `+14%` dodge | Standard | **Quick Shot:** `0.82×` interval, `+6%` crit, `0.90×` arm |
| **Magic** | **Mana Shield:** `0.88×` pow; if `MP >= 2`, `+14%` DR & `-2 MP`/non-dodged hit | Standard | **Overcharge:** if `MP >= 3`, `1.24×` pow, `+8%` crit & `-3 MP`/swing |

## 3. Core Combat Formulas
- **Item Effective Stats (`combat.js:18-38`, `state.js:1524-1528`):**
  - `mwMult = state.masterwork[id] ? 1.15 : 1.0`
  - `artQual = Math.min(0.20, Math.round(Math.max(0, artLv - req) * 20) / 1000)` (`+2.0%/lv`, cap `+20%`)
  - `power = Math.round((item.power + craftPowerBonus) * mwMult * (1 + artQual))`
  - `armour / hpBonus = Math.round(item.stat * mwMult * (1 + artQual))`
- **Player Power Stack (`combat.js:73-175`, multiplicative order):**
  1. Base: `12 + 2.6 * CombatLv + round(primaryStat * 1.90) + sum(gear.power)` (`STR` melee, `PER` ranged, `INT` magic).
  2. Ammo: `1 + ammoBonusPct / 100` (`+8%` T1 → `+22%` T8) OR `0.55×` fallback if out of ammo.
  3. Set Synergy: `1 + synergy.pct` (`0%` → `+16%`).
  4. Style Relic: `1 + getRingBonus(berserker|sniper|blazer) / 100`.
  5. Blessings / Rewards / Buffs: Valor (`1 + 0.08..0.16`) × Fury Talisman (`1.15`) × Expedition Cloak (`1.12`) × Combat Potion (`1.18`) × Bloodrager (`1.14`) × Stance.
- **Accuracy & Crit (`combat.js:100, 193, 678-690`, `state.js:602-603`):**
  - `hitChance = Math.min(0.98, (0.74 + DR(ATK, 0.25, 32)) * (1 + synergy.pct))`
  - `pStats.critChance = Math.min(0.85, Math.min(0.80, DR(ATK, 0.45, 48) + ring.critBonus) + stanceCritBonus)`
  - Auto-attack crit roll adds `+ getRingBonus('sniper') * 0.004`. Crit multiplier = `1.55×`.
- **Player Auto-Attack Damage (`combat.js:684-691`):**
  - `raw = power * 1.0 * tri * vulnMult * (0.85 + rand(0..0.32)) * (isCrit ? 1.55 : 1.0)`
  - `dmg = Math.max(4, Math.round(raw * (100 / (100 + target.defence * 0.7))))`
- **Power Strike (`combat.js:881-923`):** `15 MP`, `2.5s` CD, skips `hitChance` (guaranteed hit), consumes no ammo, `1.85×` power, variance `0.94..1.12`, `+12%` crit, min dmg `8`.
- **Defence, DR, Dodge & Enemy Hit (`combat.js:74, 177, 194, 850-865`):**
  - `armour = (6 + round(CON * 1.45) + 1.15 * CombatLv + sum(gear.armour)) * cloak(1.12) * combatPot(1.15) * titan(1.18) * stanceArm`
  - `dmgReduction = Math.min(0.72, (armour / (armour + 360)) * 0.58 + getRingBonus('tank') / 100 + stanceDrBonus)`
  - `dodgeChance = Math.min(0.65, DR(PER, 0.42, 52) + stanceDodgeBonus)`
  - Enemy hit: `Math.max(1, Math.round((0.40 + rand(0..0.65)) * foe.maxHit * tri * (weakenTimer > 0 ? 0.85 : 1.0) * (1 - dmgReduction)))`
- **HP, Mana & Regen (`combat.js:75-76, 771-787`):**
  - `maxHp = Math.round((100 + CON * 10 + ringTiers.tank * 20 + sum(gear.hpBonus)) * wardHP * cloak(1.12) * titan(1.12))`
  - `maxMana = 20 + INT * 5`; passive regen `0.25 MP/s * (1 + ward.manaRegenPct)`; Home Room `25% HP/s` & `35% MP/s`.

## 4. Ammo, Consumables, Auto-Heal, Relics & Familiars
- **Ammo & Runes (`data.js:1287-1328`, `combat.js:41-57, 654-670`):**
  - Bonus dmg: `8 + (T - 1) * 2`% (`+8%` T1 → `+22%` T8). T5–T8 also add `+(T-4)*2` `PER`/`INT`.
  - Salvage rate: `Math.min(0.92, 0.84 + (T - 1) * 0.01)` (`84%` T1 → `91%` T8).
  - Consumption roll/swing: `(1 - salvageRate) * (1 - (style === 'magic' ? wep.runeSaveBonus : 0))`. At `0` ammo → `0.55×` power fallback.
- **Potions & Meals (`dungeon.js:631-770`):**
  - Healing (`effect: 'heal'`): `round(healFlat * (1 + foodHealBonus) * (1 + getRingBonus('medic') / 100))`, `3.0s` CD.
  - Rejuv (`effect: 'rejuv'`): `healPct%` HP & `manaPct%` MP (flat %, no CON/Medic mult), `3.0s` CD.
  - Mana (`effect: 'mana'`): `round(manaFlat * (1 + foodHealBonus * 0.5))`, `3.0s` CD.
  - Buff potions (`combat`, `skill_boost`, `artisan_boost`): duration × `(1 + potionDurationBonus)`.
  - Food/Meals (`category: 'food'`): **Stat buff only** (`+stat` all stats + `conExtra`, duration × `1 + potionDurationBonus`), `3.0s` CD, **zero HP heal**.
- **Auto-Heal (`combat.js:703-725`):** Triggers when `hp / maxHp < autoEatThreshold` (default `0.35`, `0` = off); throttle `1.5s` (`autoEatCooldownSec`); picks best `heal`/`rejuv` potion by `healFlat || healPct * 8`.
- **Eldervale Relic Passive (`state.js:1082-1088`):** Active class `100%`, inactive classes `35%` (`Math.round(tier * bonusPerTier * mult)`).
- **Summoning Familiars (`C6`, `150c` run coins, `dungeon.js:3103-3117`, `combat.js:122-126`):**
  - `bloodrager` (Ember Wolf): `1.14×` power.
  - `titan` (Stone Golem): `1.18×` armour, `1.12×` maxHp.

## 5. Boss Counter Mechanics
- **Timing (`balance.js:166-173`, `combat.js:727-745, 808-841`):** First trigger `7.5s`, repeat `10.5s` (`+0..2.5s` jitter after counter), reaction window `6.0s`.
- **Counter Success:** `3.5s` Stun + `6.0s` Vulnerable (`1.40×` dmg taken) + `+15% maxMana`.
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
- `RISK:` **Ward Rings DR Unapplied:** `ring_ward_t1..t3` (`drBonus: 4%/8%/12%`) is computed (`state.js:588`) and displayed (`ui.js:1870`), but omitted from `dmgReduction` (`combat.js:177`).
- `RISK:` **Gloves/Boots/Capes Set-Synergy Tooltip Mismatch:** Guides (`data.js:1121-1285`) claim `+4% Set Synergy`, but `SET_ARMOUR_SLOTS` (`state.js:847`) only checks `head, body, legs, shield`.
- `RISK:` **1H Dominates 2H:** Sustained Raw DPS of 1H matches or beats 2H at equal matched stats/gear (Node audit: T8 Melee 1H `1363` vs 2H `1340`; Magic 1H `1486` vs 2H `1418`; Ranged 1H `1394` vs 2H `1408`) while also adding an off-hand's Armour, HP, and Stats.
- `RISK:` **Auto-Heal vs Potion CD Clash:** `autoEatCooldownSec` is `1.5s` (`balance.js:143`), while `drinkPotion()` enforces `healCdTotal = 3000ms` (`dungeon.js:724`), causing false cooldown rejections between `1.5s` and `3.0s`.
- `RISK:` **Relic Effect Drift:** Sniper Relic adds `+0.004 * getRingBonus('sniper')` crit to **all** styles and bypasses the `0.85` cap (`combat.js:688`); Tank Relic grants `tier * 20` HP even while inactive (`combat.js:75`); Berserker accuracy & Blazer burn (`data.js:1680-1682`) are unimplemented.
- `RISK:` **Hardcoded Outside `balance.js`:** Power Strike (`15 MP`, `2.5s CD`, `1.85×`, `+12% crit` at `combat.js:890-912`), death penalty (`6%/24%` at `combat.js:603`), `3000ms` meal/potion CDs (`dungeon.js:658, 724`), and `bloodrager`/`titan` multipliers (`combat.js:122-126`).
- `TODO:` Remove or wire dead `foe.weakenTimer` (`combat.js:856` uses `0.85`, while `ui.js:4247` displays `0.75`) and unreachable `forager` familiar (`dungeon.js:569`).
