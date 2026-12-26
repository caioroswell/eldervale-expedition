---
description: Run a read-only T1–T8 economy, crafting, farming, and contract simulation (economy-sim.js).
---

# Workflow: Test Economy Balance (`"test economy"`)

1. **Constraint:** Read-only simulation only. Do **not** modify any game source files (`src/*.js`, `styles.css`, `index.html`).
2. **Script:** Create (if missing) or run a standalone Node.js script `economy-sim.js` that loads `src/balance.js`, `src/data.js`, `src/state.js`, `src/generator.js`, and `src/dungeon.js` inside a Node `vm` context with mocked `DH.UI`.
3. **Simulation Matrix (`T1–T8`):**
   - **Crafting:** Evaluate material cost, Merchant Quick-Buy cost, Artisan XP/sec, Masterwork/Save-Mat effective yield, and sell value vs. craft cost across `T1–T8` gear, tools, potions, and meals.
   - **Farming:** Evaluate Camp Garden grow times (base vs. Well upgrades), expected yield per plot, Compost bonus, and Scarecrow seed recovery rates across `T1–T8` seeds.
   - **Contracts:** Run **500–1,000 contract rolls per tier** across Guild Ranks 1–6 (`generateContract` / `fillAvailableOrders`), measuring average Gold, Tokens, Cache value, and Elite `2×` frequency.
4. **Output & Outlier Flagging:**
   - Output structured **Markdown tables** for Crafting, Farming, and Contracts across `T1–T8`.
   - Flag any recipe, crop, or contract reward curve that deviates by **> ±20%** from expected tier progression (e.g., negative arbitrage, runaway Gold/XP loops, or stalled Token curves).
