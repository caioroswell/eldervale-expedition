> **Single Source of Truth:** `.agent/rules/*.md` og `src/*.js` er den autoritative sandhedskilde og går forud for evt. ældre tal/prosa i `spec_*.md`.
> **Hvornår denne fil skal læses:** Læs ved arbejde med valutaer, Basecamp-stationer, Merchant/Orin, Farm Plot, UI/design-regler eller seneste systemopdateringer.

# Eldervale Expedition — Basecamp, Økonomi & UI (`spec_camp_economy.md`)

### Valutaer
- **Mønter / Gold (`gold`):** Vises som `c` (kobber), `s` (sølv = `100c`) og `g` (guld = `10s` = `1000c`). Startbeløb: `300` (`3s`). Tjenes ved at dræbe monstre/bosser (`enemy.coins`), gennemføre etager (`100%` beholdes ved clear; `60%` ved abandon), kontrakter samt ved salg hos Merchant (`32%` basisværdi, `1.25×` for Masterwork, hard cap `42%` efter Coin Sprite + Wealth Ring) eller Dungeon Peddler (`35%` basis, cap `45%`). Bruges på Merchant-varer, Quick-Buy (`+20%` tillæg), Monolith Blessings og Farm Plot-opgraderinger.
- **Expedition Tokens (`tokens`):** Startbeløb: `250`. Tjenes som `20%` af optjent Expedition XP ved floor clear. Bruges hos **Quartermaster Orin** (permanente konto-opgraderinger) og til at opgradere **Eldervale Relic**-klasser ved Monolith.

---

## 4. Basecamp & Features

### Campfire (Hub)
Fuldskærms-hub (uden scroll) med hurtig adgang til de 5 camp-stationer:
1. **🗿 Monolith:**
   - **Blessings (4 stk., Tier `1–5`):** Købes og opgraderes med Gold ($\text{pris} = \text{base} \cdot 3.0^{\text{tier}}$). Når en Blessing er låst op, er skift mellem dem gratis.
     - *Blessing of Valor* (base `2,500c`): `+8%→+16%` skade & `+10%→+20%` Combat XP.
     - *Blessing of Vitality* (base `2,500c`): `+15%→+35%` Max HP & `+30%→+70%` Mana Regen.
     - *Blessing of Fortune* (base `3,500c`): `+20%→+40%` sjældne drops & `+15%→+35%` Gathering XP.
     - *Blessing of the Forge* (base `3,500c`): `+10%→+20%` Masterwork & `2×` output-chance.
   - **Eldervale Relic (7 klasser, Tier `0–10`):** Opgraderes med Tokens ($\text{pris} = 400 \cdot 1.95^{\text{tier}}$): *Berserker, Sniper, Blazer* (`+4%/T`), *Tank* (`-3% dmg & +20 HP/T`), *Gatherer* (`+6% yield & XP/T`), *Artisan* (`+5% save/MW/T`), *Medic* (`+5% heal/T`).
2. **🔨 Artificer (STR-drevet):**
   - Smeder og snitter fysisk udstyr: **Melee** (Greatsword, Longsword, Greathelm, Cuirass, Legplates, Tower Shield, Vanguard Amulet, Utility Rings), **Ranged** (Longbow, Crossbow, Hood, Tunic, Leggings, Buckler), **Arrows** og **Toolbelt Tools** (7 typer: Pickaxe, Hatchet, Fishing Rod, Sickle, Hammer, Carving Knife, Alembic).
   - Bruger 2-kolonne layout (venstre Recipe Inspector med sammenligning mod udstyret gear + højre kategori-bar & gitter). Låste opskrifter skjules.
   - **Quick-Buy Missing Materials:** Mangler spilleren materialer, som Merchant sælger, tilbydes `Buy N` eller `Buy & Craft` med **`+20%` bekvemmelighedstillæg**.
3. **🧪 Apothecary (INT-drevet):**
   - Brygger **Potions** (Minor/Greater/Hearty/Super Healing, Vitality/Warden's/Eldervale Elixir, Grimbloom Draught, Mana Draughts, Combat/Gatherer/Artisan Buffs), **Magic-gear** (Staff, Wand, Wizard Hat, Vestments, Trousers, Spellbook) og **Combat/Teleport Runes** (kræver mineable **Gem Shards** + Arcane Dust).
4. **🍳 Camp Kitchen (INT-drevet):**
   - Tilbereder både fangede fisk (`Cave Perch` → `Leviathan Fin`) og dyrkede afgrøder (`Sunroot Stew` → `Hollow Fig Feast`).
5. **🌱 Camp Garden (Basecamp Farm Plot):**
   - Realtids-farming (`Date.now()`) med frø fundet udelukkende i Dungeons (detaljerede priser/krav i `.agent/rules/economy_rules.md`).
   - **8 Standard-felter** (2 Courtyards) + **2 Centrale Tree Patches** (med cirkulær SVG-fremdriftsring).
   - **4 Support-stationer:**
     - *Compost Bin:* Omdanner organiske råvarer til **Compost** (`+25%` udbytte, 2 stk.), **Rich Compost** (`+50%`, 4 stk.) eller **Arcane Mulch** (`+100%` / `2×`, 6 stk.).
     - *Water Well (`T0–T3`):* Reducerer gro-tid med `-10% / -20% / -30%` på tværs af alle felter.
     - *Scarecrow (`T0–T3`):* Beskytter afgrøder og giver `+8% / +16% / +25%` ekstra udbytte samt `+5% / +10% / +15%` seed recovery.
     - *Farm Steward:* Viser aktive farm-værktøjer (Sickle/Hatchet) og har en **Harvest All**-knap.

### Merchant & Quartermaster Orin
- **Merchant (Buy & Sell):** Dynamisk sortiment — sælger altid T1-basismaterialer og basale forsyninger samt råvarer op til **2 tiers under** spillerens højeste oplåste Gathering/Artisan-tier (maks `T6`, så højere tiers, Gem Shards og Frø altid skal findes i Dungeons). Alle købsknapper har ensartet størrelse (`94×36px`).
- **Quartermaster Orin:** Sælger permanente konto-opgraderinger for Tokens (`150` til `450.000` Tokens) samt `Soul Heart` (`2.500` ×1 / `6.800` ×3).

### Stats & Settings
- **Stats-fanen:** 4 cirkulære SVG-progress-ringe (`Combat, Gathering, Artisan, Expedition`) med level-up glød og guld-ring ved Lv.99, plus en kompakt **Attributes**-liste hvor `+`-knapper fordeler Stat Points og rækker kan udvides ved tap.
- **Settings (`⚙` i topbaren):** Skift mellem **Night / Day Mode**, lydstyrke/mute, combat splats, **Auto-Eat HP-tærskel** (`0–75%`), **Prestige Reset** samt **Export / Import / Hard Reset Save**.

---

## 5. UI & Design-regler

Spillet kører et **Portrait-only mobil-layout** (`manifest.json` låst til `"portrait"`, maks `450px` bredde centreret på desktop og fuld skærm på telefoner som Galaxy S24 Ultra).

### Dark Medieval Autumn-tema
- **Overflader:** Stone Slate baggrund (`#1A1918`), Dark Oak kort (`#26211D`), forsænkede rækker (`#1D1916`), jern/bronze rammer (`#4A3F35` inaktiv, `#8C6239` aktiv).
- **Accenter:** Afdæmpet røget rødbrun CTA (`#8F4724 → #5E2B14`), varm bronze/guld (`#D49B4B` / knapper `#9E6E2E → #6E4919`), mosgrøn til klarede etager & høst (`#4A6B3B`), dyb karminrød (`#8F2D2A`).
- **Typografi:** `Cinzel` (serif fallback) til overskrifter i pergamenthvid (`#F0E6D2`), `Inter` med `font-variant-numeric: tabular-nums` til tal, timere og XP. Sekundær tekst i dæmpet sand (`#A89F91`).
- **Detaljer & Komponentregler:**
  - Skarpere hjørner (`4px–6px`), indvendige bevel-skygger og 4 små bronze-hjørnenitter på hovedkort (`.card::before`).
  - Jern-trug (`#161311`) på alle progress-barer med varm orange→guld fyld.
  - Bund-navigation med 5 faner (**Campfire, Stash, Dungeon, Merchant, Stats**) som en mørk egebjælke med bronze-topkant og varm guld-markering på aktiv fane.
  - **Day Mode (`body[data-mode="day"]`):** Varmt pergament-tema (`#EFE7D8` / `#FAF5EA`) med bevaret `>= 4.5:1` kontrast.

---

## 7. Seneste større systemer & opdateringer

- **UI-tema — Nordic Frost & Forged Steel:** Opdateret design med mørk skifer, forvitret eg, smedet stål/bronze-rammer, frost-CTA og `100dvh` låst Combat-skærm uden layout shift (`0px` shift).
- **3×3 Auto-Skiftende Kamp-Stances:** Skifter automatisk efter våbentype (Melee: *Defence / Balanced / Strike*; Ranged: *Evade / Balanced / Quick Shot*; Magic: *Mana Shield / Balanced / Overcharge*).
- **Dedikeret Teleporter-slot (🌀):** Eget paperdoll-slot med max `10/10` Teleport Charges (oplades med Law Runes i Basecamp Loadout); Home Teleport er gratis, og Waystone/Home TP ligger i Map-fanen.
- **Mad vs. Potions & Økonomi:** Mad giver midlertidige stat-buffs, mens Healing Potions står for øjeblikkelig healing/Auto-Heal. Monstre og bosser dropper mønter (`enemy.coins`, skaleret med `goldFindBonus`) til Dungeon Peddler & Summoning Obelisk.
- **Artisan Craft Quality & 8-Tier Unlocks:** Gear-tiers låses op ved Lv. `1, 10, 22, 36, 50, 65, 80, 95`. Crafting giver `+2,0%` stats pr. Artisan-level over tier-kravet (op til `+20%`), som stabler med Masterwork (`★ +15%`) og STR Bonus Power.
- **Basecamp Farm Plot (Mønter + Materialer & Seed Recovery):** Opgraderinger kræver mønter og Stash-materialer (se `.agent/rules/economy_rules.md`). Compost kan påføres både før plantning, midt i væksten og fra Compost Bin. Høst har `20%` base-chance (`+5%` pr. Scarecrow-tier, op til `35%`) for at redde `1×` frø.
- **Campfire Contract Board & Guild Ranks (Rank 1–6):** Op til 3 aktive kontrakter (*Harvest Delivery*, *Artisan Order*, *Expedition Bounty*) med mønter, tier-skaleret XP, Material/Seed Caches, Tokens, auto-restock og Guild Rank-perks (op til `+50%` mønter, `+2` Cache-items, 3m gratis refresh og `30%` chance for `★ ELITE 2×` kontrakter).
- **Hero Creation, Audio & Feedback:** First-launch *Create Your Hero* (klasse, navn, våbenskjold), offline Web Audio SFX/ambience (`src/audio.js`) og 1-klik **Send Feedback / Report Bug** i Settings.
