# Eldervale RPG — Level, Tier & Scaling Rules

> Extracted from `src/balance.js`, `src/data.js`, `src/state.js`, `src/generator.js`, and `src/dungeon.js`.

## 1. Zones (1–6) & Floors (1–60)
- **Unlock Rule (`data.js:393-396`, `state.js:984-990`):** Floor 1 is always unlocked. Floor `f >= 2` requires `completedFloors[f - 1] === true` AND `Expedition Lv >= Math.max(1, (f - 1) * 2 - 1)` (`F2 → 1`, `F60 → 117`).

| Zone ID | Name | Floors | Req Exp Lv | Rare Mat | Bosses |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `frozen` | Glacial Depths | `F1–F11` | `1–19` | `frost_shard` | Ravenous Yeti, Valkor the Frostwarden |
| `abandoned1` | Sunken Ruins | `F12–F17` | `21–31` | `dungeon_core` | Granite Titan, Prismatic Wisp |
| `furnished` | Gilded Halls | `F18–F29` | `33–55` | `dungeon_core` | Umbral Watcher, Bone Legion |
| `abandoned2` | Blighted Catacombs | `F30–F35` | `57–67` | `occult_essence` | Eclipsed Forgeguard, Plaguewarden |
| `occult` | Eldritch Sanctum | `F36–F47` | `69–91` | `occult_essence` | Dread Lich, Voltaris the Stormlord |
| `warped` | Rift Abyss | `F48–F60` | `93–117` | `warped_crystal` | Vex the Phaseblade, Malakor the Warlord |

## 2. Gear, Node & Recipe Tiers (`T1–T8`)
- **Base Formulas (`balance.js:179-198`, `data.js:537-554, 1331-1333`):**
  - `atkPower = round(12 + 18*T + 3.10*T^2)` | `armPower = round(10 + 14*T + 2.30*T^2)` | `hpBonus = round(32*T)`
  - `mainStat = round(2 + 3.4*T)` | `secStat = round(1 + 2.1*T)` | `allStat = round(1 + 1.5*T)`
  - Gear Gather Mult: Wep `0.08 + 0.08*T`, Arm `0.06 + 0.07*T`, Neck `0.10 + 0.09*T`.
  - Toolbelt Tools: speed `0.08 + 0.08*(T-1)` (`+8%→+64%`), yield `0.06 + 0.08*(T-1)` (`+6%→+62%`), artisan MW/Save `0.03 + 0.025*(T-1)` (`+3%→+20.5%`).

| Tier | Req Lv | Materials (Metal / Wood / Cloth / Fish / Herb / Crop) | `rareReq` | Base `value` | `atkP` / `armP` / `hp` | `M/S/A` | Gather / Artisan XP |
| :---: | :---: | :--- | :--- | :---: | :---: | :---: | :---: |
| **T1** | `1` | Copper / Ashwood / Linen / Cave Perch / Silverleaf / Sunroot | — | `40` | `33 / 26 / 32` | `5/3/3` | `28 / 48` |
| **T2** | `10` | Iron / Frostpine / Woolweave / Glacier Trout / Frostmint / Rimeberry | `frost_shard` | `95` | `60 / 47 / 64` | `9/5/4` | `97 / 166` |
| **T3** | `22` | Steel / Redoak / Duskcloth / Cavern Eel / Emberroot / Ember Squash | `frost_shard` | `185` | `94 / 73 / 96` | `12/7/6` | `333 / 571` |
| **T4** | `36` | Cobalt / Ironbark / Shadowsilk / Deep Flounder / Gloompetal / Mire Truffle | `dungeon_core` | `330` | `134 / 103 / 128` | `16/9/7` | `1,150 / 1,971` |
| **T5** | `50` | Mythril / Crimsonwood / Spellweave / Abyssal Pike / Starbloom / Moonmelon | `dungeon_core` | `580` | `180 / 138 / 160` | `19/12/9` | `3,967 / 6,800` |
| **T6** | `65` | Orichalcum / Gloomwood / Astralweave / Magma Carp / Nightshade / Shadowyam | `occult_essence` | `980` | `232 / 177 / 192` | `22/14/10` | `13,685 / 23,460` |
| **T7** | `80` | Wardensteel / Ancientwood / Celestia / Phantom Ray / Sunspire / Warden Plum | `warped_crystal` | `1,750` | `290 / 221 / 224` | `26/16/12` | `47,214 / 80,939` |
| **T8** | `95` | Grimsteel / Hollowwood / Voidweave / Leviathan Fin / Grimbloom / Hollow Fig | `warped_crystal` | `3,000` | `354 / 269 / 256` | `29/18/13` | `162,889 / 279,238` |

- **Non-Standard Level Reqs:**
  - **Potions (`artisanReq`, `data.js:1541-1558`):** `heal_pot_1` (`1`), `pot_mana` (`5`), `heal_pot_2` (`10`), `pot_combat` (`12`), `pot_gatherer`/`pot_artisan` (`14`), `heal_pot_t3`/`pot_rejuv` (`25`), `pot_mana_2` (`28`), `heal_pot_3` (`36`), `pot_mana_3` (`52`), `heal_pot_t5` (`55`), `heal_pot_4` (`65`), `pot_mana_4` (`80`), `heal_pot_t7` (`82`), `heal_pot_t8` (`95`).
  - **Utility Rings (`data.js:1493-1509`):** `t1 → Lv.1` (T1), `t2 → Lv.36` (T4), `t3 → Lv.80` (T7).
  - **Skill Doors (`generator.js:458-462`):** Crit-path `clamp(1..99, playerLvl + randInt(-2, 1))`; Bonus `clamp(1..99, playerLvl + randInt(0, 5))`; `combat` doors (`Barred Iron Gate`) are capped at `<= playerLvl` (`+0` above Combat Lv).
- **Floor-Locked Resource Tier Cap (`balance.js:445-465`, `generator.js:43-50, 103-190`, `combat.js:337-360`):**
  - **ALL** dungeon resources (`ore`, `log`, `raw_fish`, `herb`, `crop`, seeds, and material loot) from gathering nodes, `room.loot`, mob/boss drops, and Smuggler stock are strictly capped to `<= getTierForFloor(effectiveFloor)` (`F1–F5: T1 | F6–F11: T2 | F12–F17: T3 | F18–F29: T4 | F30–F35: T5 | F36–F47: T6 | F48–F53: T7 | F54–F60: T8`) — **never** elevated by `Gathering`, `Artisan`, or `Combat` level.
  - `Gathering` and `Artisan` levels govern harvesting/crafting eligibility, speed, yield, and XP only — never spawning higher-tier dungeon resources.
- **Skill Gate Matrix:** Equip Gear (`Combat Lv`) | Equip Tool in Stash (`Gathering`/`Artisan` raw Lv) | Equip Tool in Run (`Gathering`/`Artisan` eff Lv) | Camp Craft (`Artisan` raw Lv) | Home Craft (`Artisan` eff Lv >= `req`) | Gather Node (`Gathering` eff Lv) | Plant Seed (`Gathering` raw Lv) | Skill Doors (`effectiveSkillLevel`) | Orin Rewards (`Expedition` raw Lv).

## 3. XP Curves for All 4 Skills
- **Unified RS3 Curve (`data.js:8-44`):** All 4 skills (`Combat 1–999`, `Gathering 1–99`, `Artisan 1–99`, `Expedition 1–120`) share the RS3 XP table — `acc += Math.floor(L + 300 * Math.pow(2, L / 7))`; `XP[L + 1] = Math.floor(acc / 4)` (Combat extends above Lv.120 using the same step formula; legacy saves auto-migrate `oldLv + frac` once via `state.combat.rs3CurveMigrated`).

| Lv | `1` | `5` | `10` | `15` | `22` | `30` | `36` | `45` | `50` | `60` | `65` | `75` | `80` | `90` | `95` | `99` | `120` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **All Skills / Combat XP** | `0` | `388` | `1,154` | `2,411` | `5,624` | `13,363` | `24,815` | `61,512` | `101,333` | `273,742` | `449,428` | `1.21M` | `1.99M` | `5.35M` | `8.77M` | `13,034,431` | `104,273,167` |

## 4. Expedition Floor XP & Prestige Scaling (`dungeon.js:3124-3195`, `state.js:1004-1013`)
- **Safe Farm Cap (`generator.js:248-266`, `dungeon.js:3124-3136`):** When `safeFarmLevel` is active, `rewardFloor = Math.min(floor, Math.max(1, Math.ceil(dungeonLevel / 2)))`, `effectivePrestige = Math.min(prestigeBase, rewardFloor)`, and rare material drops are capped to the `getTierForFloor(effectiveFloor, false)` / `effectiveFloor` zone material.
- `targetLv = Math.min(119, Math.max(2, rewardFloor * 2))`
- `stepXp = xpForLevel(targetLv) - xpForLevel(targetLv - 1)`
- `minFloorXp = 240 + (rewardFloor - 1) * 32`
- `prestigeBase = Math.max(1, state.prestige || completedFloorCount + 1)`
- `baseXp = Math.round(Math.max(minFloorXp, stepXp * 0.78) * (0.85 + Math.min(effectivePrestige, 60) * 0.008))`
- `finalXp = Math.max(50, Math.round(baseXp * (1 + sizePct/100) * (1 + compPct/100) * Math.max(0.25, 1 + (bonusRooms[0..15] + kills[0..15] + death[-24..0] + aura[0|10] + cape[0|15]) / 100)))`
- `tokens = Math.max(10, Math.round(finalXp * 0.20))`
- **Sizes:** Small `+0%`, Medium `+250%`, Large `+500%`. **Complexity:** `C1 -75%`, `C2 -50%`, `C3 -35%`, `C4 -20%`, `C5 -10%`, `C6 0%`.
- **Prestige Reset:** Requires `>= 1` cleared floor; sets `prestige = Math.max(prestige, completedFloorCount)`, clears `completedFloors`, resets setup to Floor 1.

| Floor | `F1` | `F5` | `F7` | `F11` | `F12` | `F15` | `F17` | `F18` | `F29` | `F30` | `F35` | `F36` | `F47` | `F48` | `F60` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Req Exp Lv** | `1` | `7` | `11` | `19` | `21` | `27` | `31` | `33` | `55` | `57` | `67` | `69` | `91` | `93` | `117` |
| **`baseXp` (`P=F`)** | `206` | `328` | `391` | `525` | `560` | `1,008` | `1,520` | `1,868` | `17,902` | `21,983` | `61,324` | `75,283` | `716,239` | `878,799` | `9,236,652` |
| **Tokens (S/C6)** | `41` | `66` | `78` | `105` | `112` | `202` | `304` | `374` | `3,580` | `4,397` | `12,265` | `15,057` | `143,248` | `175,760` | `1,847,330` |

## 5. Monster & Boss Scaling vs `DLv` (`generator.js:49-97, 249-266`, `balance.js:166-173`, `state.js:690-696`)
- **Safe Farm Mode (`safeFarmLevel >= 1`):** `DLv = Math.min(CombatLv, safeFarmLevel)` (bypasses zone floor clamp).
- **Auto Mode (`safeFarmLevel === null`):** `DLv = Math.max(CombatLv, zoneMinAutoDlv[theme.id])`, where `zoneMinAutoDlv = { frozen: 1, abandoned1: 22, furnished: 36, abandoned2: 50, occult: 65, warped: 80 }`.
- **Spawn Level:** Regular `randInt(max(1, DLv - 2), DLv + 1)` | Boss `randInt(DLv + 2, DLv + 4)`
- **Formulas (`partyHpMult = 1 + (partySize - 1) * 0.36`, solo `1.0`):**
  - `maxHp = round((840 + 86*lv + 0.05*lv^2) * partyHpMult * (isBoss ? 8.2 : 1.0))`
  - `maxHit = round((20 + 3.45*lv) * (isBoss ? 2.05 : 1.0))`
  - `defence = round((7 + 1.45*lv) * (isBoss ? 1.2 : 1.0))`
  - `combatXp = round(max(20, (combatXpForLevel(lv + 1) - combatXpForLevel(lv)) * 0.135) * (isBoss ? 3.4 : 1.0))` (~`7.4` mob kills/level across Lv.1–99+)

| `lv` | Mob HP | Mob Max Hit | Mob Def | Mob XP | Boss HP | Boss Max Hit | Boss Def | Boss XP |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `1` | `926` | `23` | `8` | `20` | `7,594` | `47` | `10` | `68` |
| `10` | `1,705` | `55` | `22` | `27` | `13,981` | `113` | `26` | `92` |
| `36` | `4,001` | `144` | `59` | `358` | `32,807` | `295` | `71` | `1,218` |
| `65` | `6,641` | `244` | `101` | `6,342` | `54,458` | `500` | `121` | `21,563` |
| `95` | `9,461` | `348` | `145` | `123,815` | `77,582` | `713` | `174` | `420,971` |
| `99` | `9,844` | `362` | `151` | `183,991` | `80,721` | `742` | `181` | `625,570` |

## 6. Risks & TODOs
- *(All major scaling/curve risks resolved: Auto mode enforces `zoneMinAutoDlv`, and Combat shares the unified RS3 XP curve with one-time save migration.)*
