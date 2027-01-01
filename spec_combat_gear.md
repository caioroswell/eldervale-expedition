> **Single Source of Truth:** `.agent/rules/*.md` og `src/*.js` er den autoritative sandhedskilde og går forud for evt. ældre tal/prosa i `spec_*.md`.
> **Hvornår denne fil skal læses:** Læs ved arbejde med level-kurver, stats, prestige, combat-flow, gear-tiers (`T1–T8`), Stash og Loadout.

# Eldervale Expedition — Progression, Combat & Gear (`spec_combat_gear.md`)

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

---

### Combat-flow & Loot-afsløring
- **Auto-Combat Rytme:** Spilleren angriber automatisk hvert `2.2s` (`1.85s` med Fury Talisman), modificeret af våbenets `speedMult` (`1H`: `0.90–0.94×` hurtigere; `2H`: `1.02–1.04×` langsommere men `1.60–1.62×` stærkere). Monstre slår hvert `2.8s`, bosser hvert `2.6s`.
- **Combat Triangle:** Melee > Ranged > Magic > Melee (`1.16×` fordel, `0.92×` ulempe).
- **1H vs. 2H & Set Synergy:** 2H-våben tømmer automatisk off-hand (`shield`). Hver rustningsdel (`head`, `body`, `legs`, `shield`) der matcher våbnets stil giver `+4%` træfsikkerhed og skade (fuldt 3-dels 2H-sæt får fuld `+16%` bonus ligesom 4-dels 1H-sæt).
- **Ammo & Runer:** Pile og Combat Runes har `84–92%` salvage-chance pr. slag (plus ekstra Staff/Wand rune-besparelse på `5–35%`). Ved `0` ammo/runer skifter spilleren til et svagere fallback-angreb (`0.55×` power), så man aldrig sidder fast midt i et rum.
- **Auto-Eat:** Spiser automatisk bedste mad/healing potion, når HP falder under spillerens valgte tærskel i Settings (standard `35%`, cooldown `1.5s`).
- **Boss-mekanikker:** Første mekanik efter `7.5s`, derefter hvert `10.5s` med et `6.0s` modreaktionsvindue. Succesfuldt counter giver `3.5s` stun + `6.0s` sårbarhed (`1.40×` skade) + `15%` Mana; fejl healer bossen `16%` og/eller udløser et `1.75×` slag.
- **Post-Combat Loot Beam:** Under aktiv kamp er **Room Loot**-sektionen helt skjult. Når sidste monster i rummet dør, udløses en gylden **Loot Beam**-animation, og alt rum-loot afsløres til opsamling.

---

### Gear-tiers (`T1–T8`) & Materialer
Alle materialer og udstyr skalerer over **8 Tiers (`T1–T8`, krav Lv. `1, 12, 25, 40, 55, 70, 85, 99`)**:
- **Metaller:** Copper, Iron, Steel, Cobalt, Mythril, Orichalcum, Starsteel, Grimsteel.
- **Træsorter:** Ashwood, Frostpine, Redoak, Ironbark, Crimsonwood, Gloomwood, Ancientwood, Worldtree.
- **Stof:** Linen, Woolweave, Duskcloth, Shadowsilk, Spellweave, Astralweave, Celestia, Voidweave.

### Stash & Loadout
- **Loadout-kort:** Venstre kolonne viser stats lodret (`Power, Armour, Max HP, Max MP, Relic, Set, Grip`), højre kolonne viser de 11 equipment-slots (uden forbindelseskæder). Under kortet ligger 3 **Loadout Presets** (låses op hos Orin) og en permanent **7-slot Toolbelt**.
- **Stash & Pack:** Kvadratisk ikon-gitter med tag-filtre (`All, Gear, Tools, Consumables, Ammo/Runes, Materials, Rare`) og inspektionspanel til at pakke forsyninger til næste run.
