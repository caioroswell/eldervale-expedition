# Eldervale RPG — Balance Test Protocol

> Read-only verification checklist for auditing `src/balance.js`, `src/data.js`, `src/state.js`, `src/combat.js`, `src/generator.js`, and `src/dungeon.js` across `T1–T8` and key Floor checkpoints (`F7`, `F15`, `F30`, `F60`).

## 1. Execution Rules
- **Read-Only Audit First:** Run simulations via standalone Node `vm` scripts (see `.agent/workflows/test-combat.md` and `.agent/workflows/test-economy.md`). Do **not** modify `.js` files during an audit run, and do **not** scan `src/icons.js`.
- **Rule Sync:** Whenever a balance tweak is approved and applied to `src/balance.js`, `src/data.js`, or `src/dungeon.js`, update the matching `.agent/rules/*.md` file in the same commit.

## 2. Thresholds & Benchmarks

### A. Skill Progression Gates (`Combat`, `Gathering`, `Artisan`, `Expedition`)
- **Checkpoint Alignment:** `Combat`, `Gathering`, `Artisan`, and `Expedition` progression should stay smooth across `T1–T8` (`Lv.1 / 10 / 22 / 36 / 50 / 65 / 80 / 95`) and key floor checkpoints (`F7`, `F15`, `F30`, `F60`), with all 4 skills targeting within **±5 levels** of expected checkpoint pacing and no floor stall (e.g., `<= 3.0` Small C6 runs to unlock the next floor at `F7`, `F15`, `F30`, `F60`).
- **Tier-Gate Alignment:** Healing potions and Utility Rings should align closely with `TIERS[].req` (flag any `> 0` level drift as `WARN`).
- **Combat vs. RS3 Curve:** Monitor the `Lv.99` XP ratio between Combat (`combatXpForLevel`) and RS3 skills (`xpForLevel`) for runaway divergence.

### B. Combat Benchmarks (`T1–T8`, Full Tier-Matched Gear)
- **Normal Mob TTK:** **`8–15s`** average across `T1–T8` (balanced stance, neutral/mixed enemy styles).
- **Boss TTK:** **`33–55s`** average across `T1–T8` (active play: Meal Buff + Boss Counter + Power Strike; boss must live long enough to trigger its `7.5s` first mechanic).
- **Survival / Win Rate:** **`>= 95%`** win rate on normal mobs and **`>= 90%`** win rate on bosses across all 6 loadouts (`Melee 1H/2H`, `Ranged 1H/2H`, `Magic 1H/2H`) using tier-matched healing potions and boss countering.
- **2H vs. 1H + Off-hand Lead:** `2H` holds a **`10–15%`** sustained DPS lead over equivalent `1H + Off-hand` across `T1–T8` (tolerance `±1%` at boundary tiers).
- **Style Parity (Melee / Ranged / Magic):** Every style's DPS, TTK, and Win Rate must stay within **`<= ±15%`** of the tier median.

### C. Economy & Drop Sanity Checks (`T1–T8` & `F7 / F15 / F30 / F60`)
- **Seed Sustainability:** Camp Garden seed recovery must stay **`< 100%`** (`20%–35%` net recovery = `65%–80%` net seed sink), while Small C6 dungeon runs yield **`>= 4`** expected seeds/run at `F7`, `F15`, `F30`, and `F60`.
- **No Buy-Craft-Sell Arbitrage:** For every recipe whose inputs are all Merchant-stocked, both **Base** sell-to-input-buy ratio and **Max-Bonus** (Coin Sprite + Wealth Ring + Masterwork) sell-to-input-buy ratio must stay **`< 1.00`**. Direct Merchant buy-back must also stay **`< 1.00`**.
- **Merchant Dynamic Stock & Tier-Gate Integrity:** Merchant material tier cap must never exceed `max(1, highestUnlockedMaterialTier - 2)` (hard cap `T6`), with **0** seeds or zone-locked rare materials stocked.
- **Safe Farm Cap:** When `safeFarmLevel` is active (tested at `DLv = 10` on `F7`, `F15`, `F30`, `F60` with Lv.95 / Prestige 60), `rewardFloor` must clamp to `min(floor, max(1, ceil(DLv / 2)))`, `effectivePrestige` to `min(prestige, rewardFloor)`, and **0** higher-zone rare materials may drop.

## 3. Reporting Format
Always output audit results in a compact Markdown table:

```markdown
| Metric | Target | Actual | Status |
| :--- | :--- | :--- | :---: |
```

Use **`PASS`**, **`WARN`**, or **`FAIL`**, followed by up to **3 prioritized tweak suggestions** for any `WARN` or `FAIL` items.
