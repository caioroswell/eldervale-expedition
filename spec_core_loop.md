> **Hvornår denne fil skal læses:** Læs ved arbejde med status/regler, kernesløjfe, dungeon-zoner/etager, kompleksitet, state/persistens, TODO'er eller test-kommandoer.

# Eldervale Expedition — Core Loop, Dungeons & Arkitektur (`spec_core_loop.md`)

> Dette dokument er en menneskelæsbar kontrakt over, hvordan **Eldervale Expedition** fungerer i dag, baseret direkte på kodebasen (`src/balance.js`, `src/data.js`, `src/state.js`, `src/generator.js`, `src/combat.js`, `src/dungeon.js`, `src/puzzles.js`, `src/ui.js`, `styles.css`, `index.html`, `manifest.json`, `sw.js`).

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
