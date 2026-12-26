# Eldervale Expedition — Spilspecifikation (`SPEC.md`)

> Dette dokument er en menneskelæsbar kontrakt over, hvordan **Eldervale Expedition** fungerer i dag, baseret direkte på kodebasen (`src/balance.js`, `src/data.js`, `src/state.js`, `src/generator.js`, `src/combat.js`, `src/dungeon.js`, `src/puzzles.js`, `src/ui.js`, `styles.css`, `index.html`, `manifest.json`, `sw.js`).

---
---

## Status
- Senest: [1 linje]
- Næste: [1 linje]
- Filer: [f.eks. src/ui.js]

## Regler
- Læs kun nævnte filer. Scan ikke hele mappen.
- Kort og direkte svar.

## Kodeord
- `læs SPEC` = Læs denne fil og start på "Næste".
- `opdater status` = Opdater kun `## Status`.
- `kun diff` = Vis kun ændrede linjer, ikke hele filen.
- `plan først` = Skriv en kort plan (3–5 punkter) før du ændrer filer.
- `kort svar` = Ingen lange forklaringer, kun det vigtigste.

## 1. Overblik

**Eldervale Expedition** er et mobil-først (Portrait-only) dungeon-crawler RPG og idle/semi-aktivt crafting-spil bygget i ren HTML/CSS/JavaScript uden build-trin og med offline PWA-understøttelse (`sw.js` + `manifest.json`).

### Kernesløjfe (Core Loop)
1. **Forberedelse i Basecamp:** Spilleren bygger og opgraderer udstyr ved **Artificer** (fysisk gear, pile, værktøj), brygger eliksirer og magisk gear ved **Apothecary**, tilbereder mad i **Camp Kitchen**, dyrker dungeon-frø i realtid i **Camp Garden**, vælger passiv **Blessing** & **Relic** ved **Monolith**, og pakker forsyninger fra **Stash** over i sin **Dungeon Pack**.
2. **Expedition (Dungeon Run):** Spilleren går ind på en valgt etage (`Floor 1–60`), udforsker et genereret rum-gitter, bekæmper monstre, høster ressourcer (malm, træ, fisk, urter, **Gem Shards** og **Frø**), låser døre op, løser puslespil og besejrer etagens boss.
3. **Belønning & Udtrækning:** Når bossen falder, modtager spilleren **Expedition XP**, **Expedition Tokens** (`20%` af optjent Expedition XP) og alle indsamlede genstande + mønter overføres automatisk til Basecamp **Stash** og **Gold**. Progressionen låser op for højere etager, sværhedsgrader (`C1–C6`) og gear-tiers (`T1–T8`).

---

## 2. Spillere & Progression

Spillet bruger tre adskilte level-systemer og fem ubegrænsede grund-stats.

### Level-systemer
1. **Combat Level (`1–999`):**
   - Stiger udelukkende ved at dræbe monstre og bosser.
   - **XP-formel:** $\text{XP}(L) = \lfloor 65 \cdot (L - 1)^{2.05} + 45 \cdot (L - 1) \rfloor$.
   - Hvert Combat Level giver **+3 Stat Points** (man starter med 3 Stat Points).
   - **Basis Combat-skalering:** Basis Power = `12 + 2.6 × CombatLv`; Basis Armour = `6 + 1.15 × CombatLv`.
2. **Unified Skills (`Gathering 1–99`, `Artisan 1–99`, `Expedition 1–120`):**
   - Bruger en klassisk eksponentiel XP-tabel (`XP_TABLE`, trin 1–120): $\Delta \text{XP}(L) = \lfloor \frac{1}{4}\sum (L + 300 \cdot 2^{L/7}) \rfloor$.
   - **Player Level** = `Gathering Level + Artisan Level`.
   - **Gathering** dækker Mining, Woodcutting, Fishing, Foraging og Farming. Tier-XP følger $28 \cdot 3.45^{\text{tier}-1}$.
   - **Artisan** dækker Smithing, Woodworking/Fletching, Cooking og Alchemy. Tier-XP følger $48 \cdot 3.45^{\text{tier}-1}$ (Cooking har `0.72×` multiplikator).
   - **Expedition** (internt `dungeoneering`) låser op for etager `1–60` (`krav = max(1, (floor - 1) × 2 - 1)` samt at foregående etage er klaret) og Quartermaster-belønninger.

### De 5 ubegrænsede Stats (`ATK`, `STR`, `CON`, `INT`, `PER`)
Spilleren starter med `5` i alle 5 stats og tildeler point fra Combat Levels. Effektiv stat = `Base Stat + Equipped Gear`.

Procent-bonusser bruger **Diminishing Returns (DR)**: $\text{bonus} = \text{maxCap} \cdot \frac{\text{stat}}{\text{stat} + K}$.
Tidsreduktion ved gathering/crafting følger: $\text{finalTime} = \max(0.25\text{s},\ \frac{\text{baseTime}}{1 + \text{speedBonus}})$.

| Stat | Combat-effekt | Gathering-effekt | Artisan-effekt |
| :--- | :--- | :--- | :--- |
| **ATK** | Træfsikkerhed: `74%` + DR (`cap 25%`, `K=32`). Crit: DR (`cap 45%`, `K=48`, `1.55×` skade, samlet cap `80%`). | Dobbelt-hastigheds crit: DR (`cap 45%`, `K=55`). | Masterwork-chance (`+15%` gear-stats): DR (`cap 40%`, `K=60`, samlet cap `80%`). |
| **STR** | Lineær Melee skade: `+1.90` pr. point. | Hurtigere Mining/Woodcutting (`cap 150%`, `K=45`) + ekstra malm/træ (`cap 50%`, `K=50`). | Hurtigere Smithing/Woodworking (`cap 150%`, `K=45`) + bonus gear-power (`floor(STR × 0.45)`). |
| **CON** | Max HP: `100 + CON × 10`. Defence: `+1.45` pr. point. | Reducerede fælde-/puslespilsskader (`cap 65%`, `K=45`). | Stærkere mad-healing (`cap +75%`, `K=55`) + længere potion-varighed (`cap +100%`, `K=50`). |
| **INT** | Lineær Magic skade: `+1.90` pr. point. Max Mana: `20 + INT × 5`. | Bonus Gathering XP (`cap +85%`, `K=55`). | Hurtigere Cooking/Alchemy (`cap 150%`, `K=45`) + spar materialer (`cap 45%`, `K=55`, samlet cap `75%`). |
| **PER** | Lineær Ranged skade: `+1.90` pr. point. Evasion/Dodge (`cap 42%`, `K=52`). | Hurtigere Fishing/Foraging (`cap 150%`, `K=45`) + sjældne drops (`cap +65%`, `K=50`). | `2×` ekstra output på mad/potions (`cap 50%`, `K=55`, samlet cap `75%`). |

### Prestige
- Når mindst 1 etage er klaret, kan spilleren nulstille sine gennemførte etager (`Reset Prestige` i **Settings**).
- `prestige` opdateres til $\max(\text{nuværende prestige},\ \text{antal klarede etager})$, `completedFloors` tømmes, og spilleren starter ved Floor 1 igen.
- Prestige multiplicerer Expedition XP på efterfølgende runs: $\text{prestigeMult} = 0.85 + 0.008 \times \text{prestige}$ (bruges sammen med etagens base-XP).

### Valutaer
- **Mønter / Gold (`gold`):** Vises som `c` (kobber), `s` (sølv = `100c`) og `g` (guld = `10s` = `1000c`). Startbeløb: `300` (`3s`). Tjenes ved at dræbe monstre, gennemføre etager (`100%` beholdes ved clear; `60%` ved abandon) og sælge items hos Merchant (`55%` værdi, `1.35×` for Masterwork) eller Dungeon Peddler (`45%`). Bruges på Merchant-varer, Quick-Buy (`+20%` tillæg), Monolith Blessings og Farm Plot-opgraderinger.
- **Expedition Tokens (`tokens`):** Startbeløb: `250`. Tjenes som `20%` af optjent Expedition XP ved floor clear. Bruges hos **Quartermaster Orin** (permanente konto-opgraderinger) og til at opgradere **Eldervale Relic**-klasser ved Monolith.

---

## 3. Dungeons / Expeditions

### Zoner & 60 Etager
| Zone | Etager | Sjældent Materiale | Bosser |
| :--- | :--- | :--- | :--- |
| **Glacial Depths** | F1–F11 | Frost Shard | Ravenous Yeti, Valkor the Frostwarden |
| **Sunken Ruins** | F12–F17 | Abyssal Core | Granite Titan, Prismatic Wisp |
| **Gilded Halls** | F18–F29 | Abyssal Core | Umbral Watcher, Bone Legion |
| **Blighted Catacombs** | F30–F35 | Occult Essence | Eclipsed Forgeguard, Plaguewarden |
| **Eldritch Sanctum** | F36–F47 | Occult Essence | Dread Lich, Voltaris the Stormlord |
| **Rift Abyss** | F48–F60 | Rift Crystal | Vex the Phaseblade, Malakor the Warlord |

### Start, Afvikling & Afslutning
- **Start:** Spillerens aktive 11-slot Loadout, 7-slot Toolbelt og **Dungeon Pack** tages med ind (udstyret ammo-stak tages automatisk med fra Stash). Eventuel aktiv camp-crafting annulleres.
- **Dungeon Level (`DLv`):** Matcher som standard spillerens Combat Level, men kan sænkes med **Safe Farm**-indstillingen (`Dungeon Scaling` på Dungeon-fanen). Almindelige monstre spawner på `DLv - 2` til `DLv + 1`; bosser på `DLv + 2` til `DLv + 4`.
- **Navigation & Faner:**
  - **Map-fanen** har et ikke-klikbart dynamisk-zoomet minimap + **Navigation Compass (N/S/Ø/V)** + **Waystones** (1. placering gratis, derefter `3` Teleport Runes; TP til Waystone hopper til Map-fanen).
  - **Room-fanen** fokuserer rent på det aktuelle rum (fjender, gathering-noder, puslespil, loot, HP/MP-barer, Combat Status Bar og 2×2 Quick Actions: `Heal`, `Flee`, `Waystone`, `Home`).
  - **Smart fane-skift:** Indgang i uudforsket rum eller rum med levende fjender skifter til **Room**; gennemgang af ryddede rum bliver på **Map**; når et rum er fuldt gennemført (ingen fjender, uløste puslespil, loot eller ubrugte noder), hopper UI automatisk tilbage til **Map** efter `900ms`.
  - **Flee:** Trækker spilleren tilbage til seneste gennemførte sikre rum (eller Home Room) og skifter til **Map**.
- **Safe Death:** Ved `0 HP` respawner spilleren i Home Room med fuld HP/MP og alt udstyr i behold, men får `-6%` Expedition XP pr. død (maks `-24%`).
- **Afslutning:** Når bossen besejres, ankommer Dungeon Peddler, og spilleren kan afslutte etagen (`Finish Floor`). Alle ubrugte forsyninger, loot, mønter (`100%`) og gear-opgraderinger sendes hjem til Stash. Hvis en etage gennemføres på spillerens højeste oplåste Complexity (`C1–C5`), låses næste Complexity automatisk op.

### Størrelser & Kompleksitet
- **Størrelser:**
  - `Small (4×4)`: `10–16` rum, `+0%` XP.
  - `Medium (4×8)`: `23–32` rum, `+250%` XP.
  - `Large (8×8)`: `50–64` rum, `+500%` XP (**kræver C6**).
- **Kompleksitet (`C1–C6`, låses op sekventielt ved floor clears):**
  - `C1 • Pure Combat` (`-75%` XP): Kun kamp og Guardian-døre.
  - `C2 • Key Vaults` (`-50%` XP): Tilføjer 48 formede nøgler (`8 former × 6 farver`) og låste døre.
  - `C3 • Expedition` (`-35%` XP): Tilføjer Gathering-noder, Dungeon Peddler og Home-crafting.
  - `C4 • Delver` (`-20%` XP): Tilføjer 7 typer Skill Doors (Gathering/Artisan/Combat).
  - `C5 • Masterwork` (`-10%` XP): Tilføjer alle 6 interaktive puslespil (*Sliding Tiles, Sliding Statues, Sleeping Brutes, Seeker Sentinel, Unhappy Ghost, Vines/Flower*).
  - `C6 • Full Eldervale` (`0%` straf): Tilføjer Summoning Obelisk og åbner for `Large (8×8)`.

### Combat-flow & Loot-afsløring
- **Auto-Combat Rytme:** Spilleren angriber automatisk hvert `2.2s` (`1.85s` med Fury Talisman), modificeret af våbenets `speedMult` (`1H`: `0.90–0.94×` hurtigere; `2H`: `1.02–1.04×` langsommere men `1.60–1.62×` stærkere). Monstre slår hvert `2.8s`, bosser hvert `2.6s`.
- **Combat Triangle:** Melee > Ranged > Magic > Melee (`1.16×` fordel, `0.92×` ulempe).
- **1H vs. 2H & Set Synergy:** 2H-våben tømmer automatisk off-hand (`shield`). Hver rustningsdel (`head`, `body`, `legs`, `shield`) der matcher våbnets stil giver `+4%` træfsikkerhed og skade (fuldt 3-dels 2H-sæt får fuld `+16%` bonus ligesom 4-dels 1H-sæt).
- **Ammo & Runer:** Pile og Combat Runes har `84–92%` salvage-chance pr. slag (plus ekstra Staff/Wand rune-besparelse på `5–35%`). Ved `0` ammo/runer skifter spilleren til et svagere fallback-angreb (`0.55×` power), så man aldrig sidder fast midt i et rum.
- **Auto-Eat:** Spiser automatisk bedste mad/healing potion, når HP falder under spillerens valgte tærskel i Settings (standard `35%`, cooldown `1.5s`).
- **Boss-mekanikker:** Første mekanik efter `7.5s`, derefter hvert `10.5s` med et `6.0s` modreaktionsvindue. Succesfuldt counter giver `3.5s` stun + `6.0s` sårbarhed (`1.40×` skade) + `15%` Mana; fejl healer bossen `16%` og/eller udløser et `1.75×` slag.
- **Post-Combat Loot Beam:** Under aktiv kamp er **Room Loot**-sektionen helt skjult. Når sidste monster i rummet dør, udløses en gylden **Loot Beam**-animation, og alt rum-loot afsløres til opsamling.

---

## 4. Basecamp & Features

Alle materialer og udstyr skalerer over **8 Tiers (`T1–T8`, krav Lv. `1, 12, 25, 40, 55, 70, 85, 99`)**:
- **Metaller:** Copper, Iron, Steel, Cobalt, Mythril, Orichalcum, Starsteel, Aetherium.
- **Træsorter:** Ashwood, Frostpine, Redoak, Ironbark, Crimsonwood, Gloomwood, Ancientwood, Worldtree.
- **Stof:** Linen, Woolweave, Duskcloth, Shadowsilk, Spellweave, Astralweave, Celestia, Voidweave.

### Campfire (Hub)
Fuldskærms-hub (uden scroll) med hurtig adgang til de 5 camp-stationer:
1. **🗿 Monolith:**
   - **Blessings (4 stk., Tier `1–5`):** Købes og opgraderes med Gold ($\text{pris} = \text{base} \cdot 2.4^{\text{tier}}$). Når en Blessing er låst op, er skift mellem dem gratis.
     - *Blessing of Valor* (base `60c`): `+8%→+16%` skade & `+10%→+20%` Combat XP.
     - *Blessing of Vitality* (base `60c`): `+15%→+35%` Max HP & `+30%→+70%` Mana Regen.
     - *Blessing of Fortune* (base `80c`): `+20%→+40%` sjældne drops & `+15%→+35%` Gathering XP.
     - *Blessing of the Forge* (base `80c`): `+10%→+20%` Masterwork & `2×` output-chance.
   - **Eldervale Relic (7 klasser, Tier `0–10`):** Opgraderes med Tokens ($\text{pris} = 150 \cdot 1.85^{\text{tier}}$): *Berserker, Sniper, Blazer* (`+4%/T`), *Tank* (`-3% dmg & +20 HP/T`), *Gatherer* (`+6% yield & XP/T`), *Artisan* (`+5% save/MW/T`), *Medic* (`+5% heal/T`).
2. **🔨 Artificer (STR-drevet):**
   - Smeder og snitter fysisk udstyr: **Melee** (Greatsword, Longsword, Greathelm, Cuirass, Legplates, Tower Shield, Vanguard Amulet, Utility Rings), **Ranged** (Longbow, Crossbow, Hood, Tunic, Leggings, Buckler), **Arrows** og **Toolbelt Tools** (7 typer: Pickaxe, Hatchet, Fishing Rod, Sickle, Hammer, Carving Knife, Alembic).
   - Bruger 2-kolonne layout (venstre Recipe Inspector med sammenligning mod udstyret gear + højre kategori-bar & gitter). Låste opskrifter skjules.
   - **Quick-Buy Missing Materials:** Mangler spilleren materialer, som Merchant sælger, tilbydes `Buy N` eller `Buy & Craft` med **`+20%` bekvemmelighedstillæg**.
3. **🧪 Apothecary (INT-drevet):**
   - Brygger **9 Potions** (Minor/Greater/Super Healing, Eldervale Elixir, Mana Draught, Strong Combat, Gatherer's, Artisan's, Rejuvenation), **Magic-gear** (Staff, Wand, Wizard Hat, Vestments, Trousers, Spellbook) og **Combat/Teleport Runes** (kræver mineable **Gem Shards** + Arcane Dust).
4. **🍳 Camp Kitchen (INT-drevet):**
   - Tilbereder både fangede fisk (`Cave Perch` → `Leviathan Fin`) og dyrkede afgrøder (`Sunroot Stew` → `Aether Ambrosia`).
5. **🌱 Camp Garden (Basecamp Farm Plot):**
   - Realtids-farming (`Date.now()`) med frø fundet udelukkende i Dungeons.
   - **4 Hjørne-felter** (Allotment 1, Herb Patch, Allotment 2, Allotment 3 — låses op for `0, 150, 500, 1500` kobber) + **1 Centralt Tree Patch** (`250` kobber, med cirkulær SVG-fremdriftsring).
   - **4 Support-stationer:**
     - *Compost Bin:* Omdanner organiske råvarer til **Compost** (`+25%` udbytte, 2 stk.), **Rich Compost** (`+50%`, 4 stk.) eller **Arcane Mulch** (`+100%` / `2×`, 6 stk.).
     - *Water Well (`T0–T3`, priser `200 / 750 / 2200`):* Reducerer gro-tid med `-10% / -20% / -30%` på tværs af alle felter.
     - *Scarecrow (`T0–T3`, priser `180 / 650 / 1900`):* Beskytter afgrøder og giver `+8% / +16% / +25%` ekstra udbytte.
     - *Farm Steward:* Viser aktive farm-værktøjer (Sickle/Hatchet) og har en **Harvest All**-knap.

### Stash & Loadout
- **Loadout-kort:** Venstre kolonne viser stats lodret (`Power, Armour, Max HP, Max MP, Relic, Set, Grip`), højre kolonne viser de 11 equipment-slots (uden forbindelseskæder). Under kortet ligger 3 **Loadout Presets** (låses op hos Orin) og en permanent **7-slot Toolbelt**.
- **Stash & Pack:** Kvadratisk ikon-gitter med tag-filtre (`All, Gear, Tools, Consumables, Ammo/Runes, Materials, Rare`) og inspektionspanel til at pakke forsyninger til næste run.

### Merchant & Quartermaster Orin
- **Merchant (Buy & Sell):** Dynamisk sortiment — sælger altid T1-basismaterialer og basale forsyninger samt råvarer op til **2 tiers under** spillerens højeste oplåste Gathering/Artisan-tier (så højere tiers, Gem Shards og Frø altid skal findes i Dungeons). Alle købsknapper har ensartet størrelse (`94×36px`).
- **Quartermaster Orin:** Sælger 9 permanente konto-opgraderinger for Tokens (`200` til `450.000` Tokens): *Loadout Presets I–III, Coin Sprite, Waystone Satchel, Artisan's Codex, Fury Talisman, Eldervale Aura, Grand Expedition Cloak*.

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

## 6. Data & Tilstand (State)

- **Lagring:** Al spillerdata gemmes lokalt i browserens `localStorage` under nøglen `eldervale_expedition_save_v3` (internt schema `version: 3`, med automatisk engangs-migrering af ældre gemte spil).
- **Export / Import:** Save-objektet serialiseres som Base64-kodet JSON i Settings (`DH.State.exportSave()` / `importSave()`).
- **Save-migrering:** `src/state.js` indeholder automatisk migrering af ældre v2-saves (remapper gamle 11-tier IDs til 8-tier IDs, håndhæver 2H off-hand regler og sikrer bagudkompatibilitet ved omdøbning af visningsnavne, da alle interne item-IDs holdes uændrede).
- **Modul-arkitektur (global `window.Eldervale`):**
  - `src/balance.js` — Alle balance-tal, kurver og drop-rater (Single Source of Truth).
  - `src/data.js` — Statiske data (items, tiers, zoner, opskrifter, opgraderinger).
  - `src/state.js` — Tilstand, formler, stat-beregninger og persistens.
  - `src/generator.js` — Procedurel rum-, dør-, nøgle- og monster-generator.
  - `src/combat.js` — Kamp-tick, Auto-Eat, boss-mekanikker og loot-drops.
  - `src/dungeon.js` — Floor lifecycle, navigation, crafting, handel og farming.
  - `src/puzzles.js` — De 6 interaktive puslespil.
  - `src/audio.js` — Offline Web Audio SFX-motor og procedurel baggrundsambience.
  - `src/ui.js` & `src/main.js` — Rendering, event-delegation og main game loop.

---

## 7. Seneste større systemer & opdateringer

- **UI-tema — Nordic Frost & Forged Steel:** Opdateret design med mørk skifer, forvitret eg, smedet stål/bronze-rammer, frost-CTA og `100dvh` låst Combat-skærm uden layout shift (`0px` shift).
- **3×3 Auto-Skiftende Kamp-Stances:** Skifter automatisk efter våbentype (Melee: *Defence / Balanced / Strike*; Ranged: *Evade / Balanced / Quick Shot*; Magic: *Mana Shield / Balanced / Overcharge*).
- **Dedikeret Teleporter-slot (🌀):** Eget paperdoll-slot med max `10/10` Teleport Charges (oplades med Law Runes i Basecamp Loadout); Home Teleport er gratis, og Waystone/Home TP ligger i Map-fanen.
- **Mad vs. Potions & Økonomi:** Mad giver midlertidige stat-buffs, mens Healing Potions står for øjeblikkelig healing/Auto-Heal. Rå gulddrops i dungeons er fjernet; mønter tjenes ved salg af loot og kontrakter.
- **Artisan Craft Quality & 8-Tier Unlocks:** Gear-tiers låses nu op ved Lv. `1, 10, 22, 36, 50, 65, 80, 95`. Crafting giver `+2,5%` stats pr. Artisan-level over tier-kravet (op til `+30%`), som stabler med Masterwork (`★ +15%`) og STR Bonus Power.
- **Basecamp Farm Plot (Mønter + Materialer & Seed Recovery):** Opgraderinger kræver nu både mønter (`625g` total til max) og Stash-materialer (Herb Patch fra Gathering Lv. 5). Compost kan påføres både før plantning, midt i væksten og fra Compost Bin. Høst har `20%` base-chance (`+5%` pr. Scarecrow-tier, op til `35%`) for at redde `1×` frø.
- **Campfire Contract Board & Guild Ranks (Rank 1–5):** 3 aktive kontrakter (*Harvest Delivery*, *Artisan Order*, *Expedition Bounty*) med mønter, Material/Seed Caches, Tokens, auto-restock og Guild Rank-perks (op til `+45%` mønter, `+1` Cache-item, 3m gratis refresh og `25%` chance for `★ ELITE 2×` kontrakter).
- **Hero Creation, Audio & Feedback:** First-launch *Create Your Hero* (klasse, navn, våbenskjold), offline Web Audio SFX/ambience (`src/audio.js`) og 1-klik **Send Feedback / Report Bug** i Settings.

---

## 8. Kendte begrænsninger / TODO

Følgende elementer findes delvist i koden eller mangler endnu:

- **Monolith Prayers fjernet fra UI, men stadig i motoren:** `PRAYERS` (`Ward of Iron`, `Monolith Fury`, `Soul Leech`) og deres mana-dræn/effekter findes stadig i `src/data.js` og `src/combat.js`, selvom UI-knapperne er fjernet fra Monolith og Dungeon-fanen. *TODO: Beslut om Prayers skal genindføres senere eller ryddes helt ud af `combat.js`.*
- **Companion / Party-system (`PARTY_ROSTER`) er låst til Solo:** `data.js` definerer 4 companions (*Bram, Kira, Lyra, Vance*), og `state.js` tjekker stadig `run.partySize >= 5`, men `startFloor()` og `load()` tvinger p.t. `partySize = 1` (solo). *TODO: Implementer Companion-rekruttering eller fjern død party-kode.*
- **Summoning Obelisk / Familiars (`C6`):** `combat.js` understøtter `run.familiar` (`bloodrager` / `titan`) og `C6` nævner *Summoning Obelisk*, men tjek om familiar-summoning i Home/Obelisk-UI er fuldt koblet op i alle flows.
- **Test-funktion i `dungeon.js`:** `grantTestStash()` ligger stadig i `src/dungeon.js` som udvikler-hjælper (`🧪 Test Kit` i Settings).
- **Live Hosting:** Publiceret som offentlig PWA på GitHub Pages (`https://caioroswell.github.io/eldervale-expedition/`, repo `caioroswell/eldervale-expedition`) med offline Service Worker (`sw.js`, `eldervale-cache-v5`).

---

## 9. Testing & Simulation Commands

- When the user says **`"test combat"`**, follow `.agent/workflows/test-combat.md` to create or run `balance-sim.js` (read-only, no game file edits).
- When the user says **`"test economy"`**, follow `.agent/workflows/test-economy.md` to create or run `economy-sim.js` (read-only, no game file edits).
