---
description: Run a read-only T1–T8 combat balance Monte Carlo simulation (balance-sim.js) across Melee (1H/2H), Ranged, and Magic (1H/2H).
---

# Workflow: Test Combat Balance (`"test combat"`)

1. **Constraint:** Read-only simulation only. Do **not** modify any game source files (`src/*.js`, `styles.css`, `index.html`).
2. **Script:** Create (if missing) or run a temporary/standalone Node.js script `balance-sim.js` (e.g. in the scratch directory or project root if requested, keeping `git status` clean of game edits) that loads `src/balance.js`, `src/data.js`, `src/state.js`, `src/generator.js`, `src/dungeon.js`, and `src/combat.js` inside a Node `vm` context with mocked `DH.UI` and advancing `Date.now()`.
3. **Simulation Matrix:**
   - Test all **8 Tiers (`T1–T8`)** at their progression checkpoints (`Lv.1/F1` up to `Lv.95/F58`), setting `state.combat.xp = DH.Data.combatXpForLevel(lv)` before each trial.
   - Test all **5 Weapon Loadouts**: **Melee 1H**, **Melee 2H**, **Ranged** (with matching Arrows), **Magic 1H** (Wand + Shield), and **Magic 2H** (Staff) using tier-matched style armor, rings, necklaces, gloves, boots, and capes.
   - Run **500–1,000 fights per loadout** against varied enemy archetypes (`melee`, `ranged`, `magic` regular mobs + floor Bosses with Meal Buffs, Healing Potions, Boss Countering, and Power Strike).
4. **Output & Outlier Flagging:**
   - Print a **Markdown table** per tier/loadout showing: **Effective DPS**, **TTK (avg / min / max in seconds)**, **Remaining HP %**, and **Win Rate %**.
   - Flag any loadout or tier whose DPS, TTK, or Win Rate deviates by **> ±15%** from the tier median across styles.
