# Eldervale RPG — Game Rules & Architecture

> Extracted from actual source code (`daemonheim/src/*.js`, `index.html`, `sw.js`). App version: `v0.7.3` (`data.js:1748`).

## 1. Architecture & Runtime
- **Stack:** Pure HTML/CSS/JS, zero build step, portrait-only mobile-first PWA (`max-width: 450px`), single global namespace `window.Eldervale` (`DH`).
- **Script Load Order (`index.html:51-61`):** `balance.js` → `data.js` → `icons.js` → `state.js` → `generator.js` → `puzzles.js` → `combat.js` → `dungeon.js` → `audio.js` → `ui.js` → `main.js`.
- **Main Loop (`main.js:9-30`):** `requestAnimationFrame` clamped to `dt <= 0.25s`. Live UI redraws every `50ms` in active dungeon or town crafting, and every `250ms` in Garden/Contracts. Autosave every `12s` + on `visibilitychange` (hidden) and `pagehide`.
- **Keyboard Shortcuts (active run only, `main.js:32-54`):** `WASD`/Arrows move, `F`/`Space` heal (`eatBestFood`), `G` Waystone (`usePersonalGatestone(false)`).
- **Service Worker (`sw.js:6`):** `CACHE_NAME = 'eldervale-cache-v18'`, Network-First with cache fallback on `https:`; automatically unregistered on non-HTTPS dev origins (`index.html:90-95`).

| Module | Ownership |
| :--- | :--- |
| `src/balance.js` | Centralized balance constants, curves, stat caps, drop rates (Single Source of Truth) |
| `src/data.js` | Static tables: XP tables, items, tiers, zones, sizes, complexities, blessings, Orin rewards |
| `src/state.js` | Save state v3, stat/DR/toolbelt/synergy math, persistence, IndexedDB mirror & migrations |
| `src/generator.js` | Procedural grid (`4×4`, `4×8`, `8×8`), doors, reusable color keys, mobs, room loot & nodes |
| `src/puzzles.js` | 6 interactive puzzle mini-games, CON-mitigated trap damage & XP rewards |
| `src/combat.js` | Auto-combat loop, power/mitigation math, drop tables, boss mechanics & death/revive |
| `src/dungeon.js` | Floor lifecycle, movement, crafting, Garden, Contracts, Merchant, Peddler & Orin |
| `src/ui.js` / `src/main.js` | DOM rendering, event delegation, `formatMoney`, compact puzzle deck & game loop |

## 2. Skill Structure & 5 Unbounded Stats
- **4 Skills across 3 Level Systems (`data.js:7-43, 106-131`):**
  - **Combat** (`1–999`): rises from kills only; awards `+3` Stat Points/lv (`startingStatPoints = 3`).
  - **Gathering** (`1–99`): RS3 XP table (Mining, Woodcutting, Fishing, Foraging, Farming).
  - **Artisan** (`1–99`): RS3 XP table (Smithing, Woodworking/Fletching, Cooking, Alchemy).
  - **Expedition** (`dungeoneering`, `1–120`): RS3 XP table; unlocks Floors `1–60` & Orin rewards.
  - **`Player Level`** = `Gathering Level + Artisan Level` (`state.js:681-684`).
- **Hero Creation (`state.js:1408-1445`):** Fresh heroes start with `5` in all 5 stats (`startingStatValue = 5`) plus class bonuses:
  - **Vanguard:** `+2 STR, +1 CON`, `melee_wep_t1`, `melee_arm_t1`, `berserker` relic (also sets `equipment.ammo = 'law_rune'` — see `RISK:` below).
  - **Pathfinder:** `+2 PER, +1 ATK`, `ranged_wep_t1`, `ranged_arm_t1`, `60× arrows_t1`, `sniper` relic.
  - **Arcanist:** `+2 INT, +1 ATK`, `magic_wep_t1`, `magic_arm_t1`, `60× runes_t1`, `blazer` relic.
- **Universal Formulas (`state.js:504-512, 557-573`):**
  - Diminishing Returns: `DR(stat, maxCap, K) = maxCap * (Math.max(0, stat) / (Math.max(0, stat) + K))`
  - Action Time: `getActionTime(baseTime, speedBonus) = Math.max(0.25, baseTime / (1 + Math.max(0, speedBonus)))`
  - Effective Stat: `baseStat + equippedGearStats + activeFoodBuff`

| Stat | Combat Effect (`balance.js:62-118`) | Gathering Effect | Artisan Effect |
| :--- | :--- | :--- | :--- |
| **ATK** | Hit: `0.74 + DR(0.25, K=32)` (capped `0.98` w/ synergy)<br>Crit: `DR(0.45, K=48)` (`1.55×`; base cap `0.80`, w/ stance `0.85`) | Double-speed gather crit: `DR(0.45, K=55)` | Masterwork (`+15%` stats): `DR(0.40, K=60)` (base cap `0.80`, w/ tool `0.85`) |
| **STR** | Melee dmg: `round(STR * 1.90)` | Mine/Wood speed: `DR(1.50, K=45)`<br>Bonus ore/log: `DR(0.50, K=50)` | Smith/Wood speed: `DR(1.50, K=45)`<br>Crafted gear power: `floor(STR * 0.45)` |
| **CON** | Max HP: `100 + CON * 10`<br>Defence: `round(CON * 1.45)` | Trap dmg reduction: `DR(0.65, K=45)` | Healing pot bonus: `DR(0.75, K=55)`<br>Meal/Potion duration: `DR(1.00, K=50)` |
| **INT** | Magic dmg: `round(INT * 1.90)`<br>Max Mana: `20 + INT * 5` | Gather XP bonus: `DR(0.85, K=55)` | Cook/Alch speed: `DR(1.50, K=45)`<br>Save mats: `DR(0.45, K=55)` (base cap `0.75`, w/ tool `0.85`) |
| **PER** | Ranged dmg: `round(PER * 1.90)`<br>Dodge: `DR(0.42, K=52)` (w/ stance cap `0.65`) | Fish/Forage speed: `DR(1.50, K=45)`<br>Rare drop: `DR(0.65, K=50)` | 2× consumable output: `DR(0.50, K=55)` (cap `0.75`) |

## 3. Equipment, Toolbelt, Pack, Teleporter & Dungeon Loop
- **11 Equipment Slots (`state.js:217`):** `head, cape, neck, ammo, weapon, body, shield, legs, gloves, boots, ring`.
- **7 Permanent Toolbelt Slots (`state.js:219`, default T1):** `pickaxe, hatchet, rod, sickle, hammer, knife, pan` (labeled Alembic in UI).
- **Loadout Presets (`state.js:909, 976`):** `6` slots unlocked via Quartermaster Orin (`loadout_slot_1..6`).
- **Dungeon Pack (`state.js:908-922`):** `1` free slot, up to `4` via `pack_slot_2..4`; stack limit `25` (`50` with `pack_stack_50`). Pack contents withdraw on floor start; `lastPackTemplate` enables 1-click Refill. Equipped ammo stack auto-carries from Stash.
- **Teleporter Slot (`state.js:889-905`, `dungeon.js:408-472`):** Max `10` charges (starts at `5`), charged `1 law_rune = 1 charge`. Home Teleport is free. First Waystone drop is free, subsequent moves cost `1` charge; teleporting to a Waystone costs `1` charge. `gatestone_pouch` auto-refills to `10/10` on floor start and makes Waystone drops free.
- **Sizes (`data.js:399-403`):** Small (`4×4`, `10–16` rooms), Medium (`4×8`, `23–32` rooms), Large (`8×8`, `50–64` rooms, requires `C6`).
- **Complexities (`C1–C6`, `data.js:406-413`):** Unlocked sequentially on clearing a floor at `maxComplexityUnlocked` (`dungeon.js:3208-3216`):
  - `C1` Guardian doors only | `C2` +Keys | `C3` +Nodes, Peddler & Home crafting | `C4` +Skill doors | `C5` +6 Puzzles | `C6` +Summoning Obelisk & Large `8×8`.
- **Auto-Map & Flee (`dungeon.js:209-286`):** Switches to `map` tab `900ms` after a room meets `isRoomCompleted` (explored, 0 alive mobs, solved puzzle, empty loot, 0 node charges). Flee retreats to `lastSafeKey` or Home Room.
- **Death & Revive (`combat.js:576-648`):**
  - If `run.bag.soul_heart > 0` and `run.soulHeartRevives < 2`: consumes `1 soul_heart`, revives in Home Room at full HP/MP, adds `+1` death (`-6%` Floor XP each, cap `-24%`).
  - Otherwise (0 Soul Hearts or 2 revives already used): kicked to Campfire via `exitToTown(true)` (abandon — bag & dungeon gear extracted to Stash, `60%` of `run.coins` kept).
- **6 Puzzle Mini-Games (`puzzles.js:8-274`):** XP = `Math.round(70 + dungeonLevel * 22)` to puzzle skill + `Math.round(xpReward * 0.4)` Expedition XP. Trap dmg = `Math.max(2, Math.round(Math.max(8, run.maxHp * basePct) * (1 - trapReduction)))`, non-lethal (`min 1 HP`).
  - `sliding_tiles` (Artisan), `sliding_statues` (Artisan), `unhappy_ghost` (Artisan)
  - `sleeping_brutes` (Gathering, `13%` HP trap), `seeker_sentinel` (Gathering, `1.55s` eye cycle, `15%` HP trap), `vines_flower` (Gathering)

## 4. Save/Load Compatibility & Persistence Guardrails
- **Primary Save (`state.js:8-14`):** `localStorage['eldervale_expedition_save_v3']` (`version: 3`), mirrored to IndexedDB (`eldervale_backup_db` / store `saves`), plus 12-slot rolling snapshot history (`eldervale_save_history_v1`, auto-checkpoint every `5 min`, Floor Start/Clear, Pre-Reset, Pre-Import, Pre-Restore).
- **Export / Import (`state.js:1472-1507`):** Base64-encoded UTF-8 JSON (`btoa(unescape(encodeURIComponent(json)))`).
- **v2 → v3 Migration (`state.js:249-298, 1163-1310`):**
  - Reads `daemonheim_delve_save_v2` if v3 absent and deletes it after migrating.
  - `migrateItemId()`: remaps `T9–T10 → T7`, `T11+ → T8`, `daemon_arrows → arrows_t1`, `elemental_rune → runes_t1`, removes `ring_of_kinship`; migrates `daemonheim_aura → eldervale_aura`.
  - Clears `equipment.ammo === 'law_rune'`, enforces 2H off-hand stowing (`enforceHandedRules`), enforces pack slot/stack caps (`enforcePackLimits`), and relinks shared door references (`relinkMapDoors`).
  - **Rule:** Never rename existing item IDs without adding a mapping in `migrateItemId()`.
- **Multi-Tab & Anti-Overwrite Guard (`state.js:200-214, 1124-1146`):** Refuses to overwrite progressed saves with untouched fresh state; syncs newer tabs when incoming `lastSavedAt` exceeds `lastSavedTs` by `>500ms` (`storage` event) or `>1500ms` (pre-save check).

## 5. UI & Engineering Guardrails
- **Puzzle Room Compact Deck (`ui.js:650-652`):** `.action-dock-card` applies `.combat-deck--compact` whenever `curRoom.kind === 'puzzle' && !curRoom.puzzle.solved` to keep the puzzle playable inside portrait `100dvh`.
- **Post-Combat Loot Beam (`combat.js:547-550`):** Room loot stays hidden during combat and reveals when the last monster dies (`room.lootRevealAt = Date.now()`).
- **Debug Test Kit Gate (`ui.js:5248, 6518`, `dungeon.js:3252`):** Settings hides `🧪 Test Kit` and `grantTestStash()` is a no-op unless `window.Eldervale.DEBUG === true` or `?debug=1` is present in the URL.
- **Simulation Workflows:** Read-only `"test combat"` (`.agent/workflows/test-combat.md`) and `"test economy"` (`.agent/workflows/test-economy.md`). Keep balance numbers in `src/balance.js` and static definitions in `src/data.js`.

## 6. Risks & TODOs
- `RISK:` **`STAT_GEAR_SLOTS` Includes `'ammo'` (`state.js:218`):** `switchLoadoutPreset()` (`dungeon.js:915, 944`), `applyLoadoutPreset()` (`dungeon.js:1006, 1029`), and `extractRunToBank()` (`dungeon.js:190-196`) add/remove `1` unit of ammo even though `equipment.ammo` is intended as a pointer to Stash/Bag stacks (potential duping/loss edge cases).
- `RISK:` **Vanguard Starter Ammo Conflict (`state.js:1420`):** `createHero()` sets `equipment.ammo = 'law_rune'`, which conflicts with the dedicated Teleporter slot and is stripped on load (`state.js:1275-1280`).
- `RISK:` **Stale `SPEC.md` Drift:** `SPEC.md` still describes Safe Death without Soul Heart, `55%` Merchant sell ratio, `60c/80c` blessings (`2.4^tier`), `+2.5%/max +30%` Artisan quality, 5 Guild Ranks, `PRAYERS`/`PARTY_ROSTER` (absent from `src/`), and `eldervale-cache-v5` (actually `v18`). Always trust `src/*.js` over `SPEC.md`.
- `TODO:` `partySize` is forced to `1` in `startFloor()` (`dungeon.js:34`) and `applyParsedSave()` (`state.js:1260`), leaving `partyHpMult` (`generator.js:58`) and `useGroupGatestone()` (`dungeon.js:441`) unused.
