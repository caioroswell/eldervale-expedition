// ============================================================================
// Eldervale Expedition — Centralized Balance Configuration (Single Source of Truth)
// Tweak any curve, drop rate, XP pace, stat cap, or enemy scaling right here!
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  DH.Balance = {
    // ------------------------------------------------------------------------
    // 1. STARTING ACCOUNT & ECONOMY
    // ------------------------------------------------------------------------
    economy: {
      startingGold: 300,
      startingTokens: 250,
      startingStatPoints: 3,
      startingStatValue: 5,
      statPointsPerCombatLevel: 3,
      merchantSellRatio: 0.32,
      merchantSellMaxRatio: 0.42, // Hard cap after Masterwork + Coin Sprite + Wealth Ring (prevents buy-craft-sell arbitrage)
      masterworkSellMult: 1.25,
      quickBuyMarkup: 1.20, // +20% convenience fee for Quick-Buy / Buy & Craft at crafting stations
      smugglerSellRatio: 0.35,
      smugglerSellMaxRatio: 0.45,
      smugglerRestockBase: 35,
      smugglerRestockPerTier: 20,
      smugglerRestockStepMult: 0.5,
      abandonGoldRetention: 0.60,
      ringUpgradeBaseCost: 400,
      ringUpgradeGrowth: 1.95,
      blessingUpgradeGrowth: 3.0,
      teleportMaxCharges: 10,
      packStackLimit: 25,
      maxLoadoutPresets: 6,
      baseSeedRecoveryChance: 0.20,
    },

    // ------------------------------------------------------------------------
    // 1b. ELDERVALE RELICS (ALWAYS 100% ACTIVE, T1-T10) & MONOLITH BLESSINGS (T1-T5)
    // ------------------------------------------------------------------------
    relics: {
      maxTier: 10,
      classes: {
        berserker: { powerPctPerTier: 2.5, startRagePerTier: 3.5, rageGainPctPerTier: 2.0 },
        sniper:    { powerPctPerTier: 2.5, critPctPerTier: 1.2, focusRegenPctPerTier: 3.0 },
        blazer:    { powerPctPerTier: 2.5, manaCostCutPctPerTier: 1.5, manaRegenPerSecPerTier: 0.07 },
        tank:      { drPctPerTier: 1.5,    hpPerTier: 15 },
        gatherer:  { xpPctPerTier: 4.0,    yieldPctPerTier: 4.0 },
        artisan:   { saveMatPctPerTier: 3.0, masterworkPctPerTier: 3.0 },
        medic:     { healPctPerTier: 4.0,  autoEatCdCutSecPerTier: 0.05, autoEatEffPctPerTier: 0.5 },
      },
    },
    blessings: {
      maxTier: 5,
      valor:   { baseCost: 2500, baseDmg: 0.10, stepDmg: 0.03, baseCbtXp: 0.12, stepCbtXp: 0.03, baseAmmoSave: 0.20, stepAmmoSave: 0.06, baseRageGain: 0.15, stepRageGain: 0.05 },
      ward:    { baseCost: 2500, baseHp: 0.15,  stepHp: 0.05,  baseResourceFlow: 0.30, stepResourceFlow: 0.10, focusFlowRatio: 0.5, rageDecayCutRatio: 0.5, baseTriangleWard: 0.04, stepTriangleWard: 0.02, baseTriangleLift: 0.02, stepTriangleLift: 0.015 },
      fortune: { baseCost: 3500, baseRare: 0.20, stepRare: 0.05, baseGatherXp: 0.15, stepGatherXp: 0.05 },
      craft:   { baseCost: 3500, baseCraft: 0.12, stepCraft: 0.04 },
    },

    // ------------------------------------------------------------------------
    // 2. XP & LEVELING CURVES (Audited smooth from Lv.1 -> Lv.99 / F1 -> F60)
    // ------------------------------------------------------------------------
    xp: {
      // Combat Level XP curve: floor(base * (lv-1)^exp + linear * (lv-1))
      combatCurveBase: 65,
      combatCurveExp: 2.05,
      combatCurveLinear: 45,

      // Gathering & Artisan Tier XP (8 impactful tiers across Lv.1-99, anchored to RS3 lvlXp)
      tierGatherXp:  [24, 24, 48, 190, 758, 3345, 14768, 65216],
      tierArtisanXp: [40, 40, 83, 332, 1327, 5853, 25844, 114127],
      gearXpMult: 1.0,
      armourXpMult: 1.12,
      ammoXpMult: 0.65,
      utilityRingXpMult: 1.05,
      cookXpMult: 0.72,
      mealCookXpMult: 1.15,
      alchemyXpMult: 0.85,

      // Expedition Floor XP: smooth progression across F1..F60 without F7 stall
      floorBaseMinXp: 240,
      floorBasePerFloor: 32,
      floorStepFactor: 0.78,
      prestigeBaseFactor: 0.85,
      prestigePerFloor: 0.008,

      // End-of-floor bonuses & penalties
      maxBonusRoomsPct: 15,
      maxMonstersClearedPct: 15,
      deathPenaltyPerDeathPct: 6,
      deathPenaltyMaxPct: 24,
      tokenRatioOfXp: 0.20, // 20% of earned Expedition XP
      skillDoorBaseXp: 38,
      skillDoorXpPerReq: 9,
      fishingNodeXpMult: 0.95,
    },

    // ------------------------------------------------------------------------
    // 3. FIVE UNBOUNDED STATS (Linear Flats + Diminishing Returns: maxCap * s/(s+K))
    // ------------------------------------------------------------------------
    stats: {
      atk: {
        baseHitChance: 0.74,
        hitCap: 0.25,
        hitK: 32,
        critCap: 0.45,
        critK: 48,
        critDmgMult: 1.55,
        gatherCritCap: 0.45,
        gatherCritK: 55,
        masterworkCap: 0.40,
        masterworkK: 60,
      },
      str: {
        meleeDmgPerPoint: 1.90,
        mineWoodSpeedCap: 1.50,
        mineWoodSpeedK: 45,
        bonusOreLogCap: 0.50,
        bonusOreLogK: 50,
        smithWoodSpeedCap: 1.50,
        smithWoodSpeedK: 45,
        craftPowerPerPoint: 0.45,
      },
      con: {
        baseHp: 100,
        hpPerPoint: 10,
        defencePerPoint: 1.45,
        trapRedCap: 0.65,
        trapRedK: 45,
        foodHealCap: 0.75,
        foodHealK: 55,
        potionDurCap: 1.00,
        potionDurK: 50,
      },
      int: {
        magicDmgPerPoint: 1.90,
        baseMana: 20,
        manaPerPoint: 5,
        gatherXpCap: 0.85,
        gatherXpK: 55,
        cookAlchSpeedCap: 1.50,
        cookAlchSpeedK: 45,
        saveMatCap: 0.45,
        saveMatK: 55,
      },
      per: {
        rangedDmgPerPoint: 1.90,
        dodgeCap: 0.42,
        dodgeK: 52,
        fishForageSpeedCap: 1.50,
        fishForageSpeedK: 45,
        rareDropCap: 0.65,
        rareDropK: 50,
        extraOutputCap: 0.50,
        extraOutputK: 55,
      },
    },

    // ------------------------------------------------------------------------
    // 4. COMBAT, MONSTERS & BOSSES (Deliberate RS-style 2.2s rhythm: Mob ~8-15s, Boss ~33-55s)
    // ------------------------------------------------------------------------
    combat: {
      basePlayerPower: 12,
      playerPowerPerCombatLv: 2.6,
      basePlayerArmour: 6,
      playerArmourPerCombatLv: 1.15,
      autoAttackMult: 1.0,
      attackIntervalSec: 2.2,
      chaoticAttackIntervalSec: 1.85,
      mobAttackIntervalSec: 2.8,
      bossAttackIntervalSec: 2.6,
      triangleAdvMult: 1.16,
      triangleDisadvMult: 0.92,
      armourSoftCapDivisor: 360,
      rejuvFocus: { ratio: 0.70, medicScale: 0.50, maxRestorePct: 0.75 },
      armourDrFactor: 0.58,
      maxDmgReduction: 0.72,
      manaPassiveRegenPerSec: 0.25,

      // Gear Overhaul Step 3
      setSynergyPerPiece: 0.04,   // +4% accuracy & damage per matching-style armour piece (Head/Body/Legs/Off-hand)
      twoHandedDmgMult: 1.14,     // +14% power multiplier for 2H weapons so 2H holds ~10–15% sustained DPS lead over 1H + Off-hand
      noAmmoFallbackMult: 0.50,   // Weak 50% basic shot / cantrip when out of Arrows or Runes
      autoEatCooldownSec: 3.0,    // Shared cooldown (seconds) for manual Healing Potions (Step 0 fallback)
      mealCooldownMs: 3000,       // Cooldown (ms) for Camp Kitchen meals / food buffs
      manaPotCooldownMs: 3000,    // Cooldown (ms) for Mana Potions

      // 3-Step Guild Rank-Gated Auto-Eat Progression (v0.7.30)
      autoEatTiers: [
        { step: 0, name: 'Manual',       guildRankReq: 1, maxThresholdPct: 0,  cooldownMs: 0,    healEff: 1.00 },
        { step: 1, name: 'Auto-Eat I',   guildRankReq: 2, maxThresholdPct: 20, cooldownMs: 4000, healEff: 0.75 },
        { step: 2, name: 'Auto-Eat II',  guildRankReq: 4, maxThresholdPct: 40, cooldownMs: 2800, healEff: 0.85 },
        { step: 3, name: 'Auto-Eat III', guildRankReq: 6, maxThresholdPct: 60, cooldownMs: 1800, healEff: 1.00 },
      ],

      // 3-Style Combat Resources (Single Source of Truth)
      resources: {
        magic: {
          key: 'mana',
          label: 'Mana',
          shortLabel: 'MP',
          icon: '✨',
          color: '#4A90C2',
          startPct: 1.0,
          passiveRegenPerSec: 0.25,
          homeRegenPctPerSec: 0.35,
          bossCounterGainPct: 0.15,
          usesAmmo: true,
          ammoSymbol: 'ᚱ',
          emptyAmmoLabel: 'No Runes!',
        },
        melee: {
          key: 'rage',
          label: 'Rage',
          shortLabel: 'RG',
          icon: '🔥',
          color: '#D97A2B',
          pulseColor: '#C89B54',
          max: 100,
          startPct: 0.0,
          gainOnHit: 10,
          gainOnCritBonus: 4,
          gainOnTakeHit: 8,
          decayOutOfCombatPerSec: 4.0,
          bossCounterGainPct: 0.20,
          usesAmmo: false,
        },
        ranged: {
          key: 'focus',
          label: 'Focus',
          shortLabel: 'FC',
          icon: '🎯',
          color: '#6E8B4F',
          max: 100,
          startPct: 1.0,
          regenPerSec: 4.5,
          stanceRegenMult: { strike: 0.85, balanced: 1.25, defence: 1.55 },
          quickShotCost: 4,
          homeRegenPctPerSec: 0.40,
          bossCounterGainPct: 0.20,
          usesAmmo: true,
          ammoSymbol: '🏹',
          emptyAmmoLabel: 'No Arrows!',
        },
      },
      familiars: {
        bloodragerPowerMult: 1.14,
        titanArmourMult: 1.18,
        titanHpMult: 1.12,
      },
      zoneMinAutoDlv: {
        frozen: 1,
        abandoned1: 22,
        furnished: 36,
        abandoned2: 50,
        occult: 65,
        warped: 80,
      },

      // Monster scaling (Regular: DLv - 2 .. DLv + 1 | Boss: DLv + 2 .. DLv + 4)
      mobHpBase: 840,
      mobHpLinear: 86,
      mobHpQuad: 0.05,
      mobDefBase: 7,
      mobDefLinear: 1.45,
      mobMaxHitBase: 20,
      mobMaxHitLinear: 3.45,
      mobXpMin: 20,
      mobXpStepRatio: 0.135, // ~7.4 mob kills per Combat level on RS3 curve (matches prior 6.9–8.2)
      mobCoinsMinBase: 18,
      mobCoinsMinLinear: 6,
      mobCoinsMaxBase: 40,
      mobCoinsMaxLinear: 13,

      bossHpMult: 7.6,
      bossDefMult: 1.2,
      bossDmgMult: 2.05,
      bossXpMult: 3.4,
      bossCoinsMult: 3.0,
      bossFirstMechSec: 7.5,
      bossMechIntervalSec: 10.5,
      bossMechWindowSec: 6.0,
      bossCounterStunSec: 3.5,
      bossCounterVulnSec: 6.0,
      bossCounterVulnMult: 1.40,
      bossFailHealPct: 0.16,
      bossFailNukeMult: 1.75,

      // Power Strike active ability (combat.js)
      powerStrike: {
        manaCost: 15,
        costs: { magic: 15, melee: 35, ranged: 35 },
        cooldownMs: 4500,
        dmgMult: 1.85,
        critBonus: 0.12,
        varianceMin: 0.94,
        varianceRange: 0.18,
        defFactor: 0.7,
        minDmg: 8,
      },
    },

    // ------------------------------------------------------------------------
    // 5. GEAR SCALING & GATHERING MULTIPLIER (8 Impactful Tiers: T1..T8)
    // ------------------------------------------------------------------------
    gear: {
      wepPowerBase: 12,
      wepPowerLinear: 18,
      wepPowerQuad: 3.10,
      armDefBase: 10,
      armDefLinear: 14,
      armDefQuad: 2.30,
      hpBonusPerTier: 32,
      mainStatBase: 2,
      mainStatPerTier: 3.4,
      secStatBase: 1,
      secStatPerTier: 2.1,
      allStatBase: 1,
      allStatPerTier: 1.5,
      masterworkStatMult: 1.15,
      setSynergyPerPiecePct: 4, // +4% accuracy & damage per matching-style armour piece
      defaultAmmoSalvageRate: 0.85, // 85% salvage chance per shot/cast
    },

    // ------------------------------------------------------------------------
    // 5b. 4-TIER ITEM QUALITY SCALE & PER-TIER CRAFTING Q-TABLE (T1..T8)
    // ------------------------------------------------------------------------
    quality: {
      tiers: {
        worn:       { key: 'worn',       suffix: '__worn', label: 'Worn',       statMult: 0.90, sellMult: 0.85 },
        novice:     { key: 'novice',     suffix: '',       label: 'Novice',     statMult: 1.00, sellMult: 1.00 },
        apprentice: { key: 'apprentice', suffix: '__app',  label: 'Apprentice', statMult: 1.07, sellMult: 1.12 },
        master:     { key: 'master',     suffix: '__mw',   label: 'Master',     statMult: 1.15, sellMult: 1.25 },
      },
      appBaseStart: 0.20,
      appBaseCap: 0.60,
      appBonusWeight: 0.50,
      masterBaseStart: 0.05,
      masterBaseCap: 0.25,
      masterMaxCap: 0.65,
      tierRules: {
        1: { req: 1,  appUnlockLv: 5,  masterUnlockLv: 15, masterCapLv: 30 },
        2: { req: 10, appUnlockLv: 14, masterUnlockLv: 24, masterCapLv: 40 },
        3: { req: 22, appUnlockLv: 26, masterUnlockLv: 36, masterCapLv: 52 },
        4: { req: 36, appUnlockLv: 40, masterUnlockLv: 50, masterCapLv: 66 },
        5: { req: 50, appUnlockLv: 54, masterUnlockLv: 64, masterCapLv: 78 },
        6: { req: 65, appUnlockLv: 68, masterUnlockLv: 76, masterCapLv: 88 },
        7: { req: 80, appUnlockLv: 82, masterUnlockLv: 88, masterCapLv: 96 },
        8: { req: 95, appUnlockLv: 95, masterUnlockLv: 97, masterCapLv: 99 },
      },
    },

    // ------------------------------------------------------------------------
    // 6. LOOT & RARE DUNGEON MATERIAL DROP CHANCES
    // ------------------------------------------------------------------------
    drops: {
      mobRareMatBaseChance: 0.04,
      mobRareMatPerScale: 0.12,
      mobLootBaseChance: 0.48,
      mobLootMaxChance: 0.95,
      mobLootPerScale: 0.2,
      roomRareMatBonusChance: 0.25,
      roomRareMatCritChance: 0.12,
      roomRareMatPerScale: 0.35,
      nodeRareMatBaseChance: 0.07,
      nodeRareMatPerScale: 0.20,

      // Independent bonus vendor/salvage trash roll (never displaces monsterTables)
      trash: {
        normalChance: 0.40,
        normalQty: [1, 1],
        eliteChance: 0.70,
        eliteQty: [1, 2],
        bossChance: 1.00,
        bossQty: [2, 4],
      },

      // Monster & Boss Drop Table weights and quantities (combat.js)
      monsterTables: {
        boss: {
          shardsOrRunes: { weight: 32, qtyMin: 4, qtyMax: 6 },
          seeds:         { weight: 27, qtyMin: 2, qtyMax: 2 },
          styleGear:     { weight: 22, qtyMin: 1, qtyMax: 1 },
          ringsOrNeck:   { weight: 14, qtyMin: 1, qtyMax: 1 },
          soulHeart:     { weight: 5,  qtyMin: 1, qtyMax: 1 },
        },
        ranged: {
          arrows:     { weight: 34, qtyMin: 12, qtyMax: 20 },
          logs:       { weight: 24, qtyMin: 2,  qtyMax: 3 },
          seeds:      { weight: 18, qtyMin: 1,  qtyMax: 1 },
          fish:       { weight: 10, qtyMin: 1,  qtyMax: 1 },
          styleGear:  { weight: 11, qtyMin: 1,  qtyMax: 1 },
          ringOrNext: { weight: 3,  qtyMin: 1,  qtyMax: 1 },
        },
        magic: {
          runes:      { weight: 34, qtyMin: 12, qtyMax: 20 },
          gemShards:  { weight: 22, qtyMin: 2,  qtyMax: 3 },
          lawRunes:   { weight: 18, qtyMin: 3,  qtyMax: 3 },
          seeds:      { weight: 12, qtyMin: 1,  qtyMax: 1 },
          styleGear:  { weight: 11, qtyMin: 1,  qtyMax: 1 },
          ringOrNext: { weight: 3,  qtyMin: 1,  qtyMax: 1 },
        },
        melee: {
          ore:        { weight: 32, qtyMin: 2, qtyMax: 3 },
          fish:       { weight: 24, qtyMin: 1, qtyMax: 1 },
          seeds:      { weight: 16, qtyMin: 1, qtyMax: 1 },
          potion:     { weight: 14, qtyMin: 1, qtyMax: 1 },
          styleGear:  { weight: 11, qtyMin: 1, qtyMax: 1 },
          ringOrNext: { weight: 3,  qtyMin: 1, qtyMax: 1 },
        },
      },

      // Body-type modifiers applied on top of style tables (re-normalized to 100 in combat.js)
      // coinMult is applied once in generator.js buildMonster().
      bodyTypeModifiers: {
        humanoid: {
          coinMult: 1.00,
          rareMatMult: 1.00,
          weights: { styleGear: 1.15, ringOrNext: 1.10, ringsOrNeck: 1.10, potion: 1.15, fish: 1.00 },
        },
        beast: {
          coinMult: 0.35,
          rareMatMult: 1.45,
          weights: { styleGear: 0, ringOrNext: 0, ringsOrNeck: 0, gemShards: 1.80, seeds: 1.35, fish: 1.25 },
          extraEntries: [
            { key: 'beastEssence', rarity: 'common', weight: 24, qtyMin: 2, qtyMax: 4, icon: '💎', label: '2–4× Gem Shards or Arcane Dust', pool: ['gem_shard', 'rune_essence'] },
          ],
        },
        undead_eldritch: {
          coinMult: 0.65,
          rareMatMult: 1.20,
          weights: { runes: 1.35, lawRunes: 1.45, gemShards: 1.30, fish: 0.40, styleGear: 0.80 },
          extraEntries: [
            { key: 'eldritchDust', rarity: 'uncommon', weight: 16, qtyMin: 2, qtyMax: 4, icon: '🌀', label: '2–4× Arcane Dust or Law Runes', pool: ['rune_essence', 'law_rune'] },
          ],
        },
        construct: {
          coinMult: 0.60,
          rareMatMult: 1.25,
          weights: { fish: 0, potion: 0, ore: 1.40, gemShards: 1.60, styleGear: 1.00 },
          extraEntries: [
            { key: 'constructCore', rarity: 'uncommon', weight: 18, qtyMin: 2, qtyMax: 3, icon: '🪨', label: '2–3× Gem Shards or Floor Ore', pool: ['gem_shard', 'ore_t{resT}'] },
          ],
        },
      },

      // Compact per-monster signature overrides (1–2 thematic entries merged & normalized to 100)
      monsterOverrides: {
        frost_spider:        [{ key: 'sig', rarity: 'uncommon', weight: 22, qtyMin: 1, qtyMax: 2, icon: '🌿', label: 'T{resT} Herb Seed or Gem Shard', pool: ['seed_herb_t{resT}', 'gem_shard'] }],
        gluttonous_behemoth: [{ key: 'sig', rarity: 'common',   weight: 28, qtyMin: 2, qtyMax: 3, icon: '🐟', label: '2–3× Raw Fish or Gem Shards', pool: ['raw_fish_t{resT}', 'gem_shard'] }],
        stomp:               [{ key: 'sig', rarity: 'common',   weight: 26, qtyMin: 3, qtyMax: 5, icon: '🪨', label: '3–5× Floor Ore or Gem Shards', pool: ['ore_t{resT}', 'gem_shard'] }],
        anim_book:           [{ key: 'sig', rarity: 'common',   weight: 25, qtyMin: 3, qtyMax: 5, icon: '✨', label: '3–5× Arcane Dust or Law Runes', pool: ['rune_essence', 'law_rune'] }],
        hellhound:           [{ key: 'sig', rarity: 'uncommon', weight: 22, qtyMin: 2, qtyMax: 3, icon: '💎', label: '2–3× Gem Shards or Arcane Dust', pool: ['gem_shard', 'rune_essence'] }],
        necromancer:         [{ key: 'sig', rarity: 'uncommon', weight: 20, qtyMin: 2, qtyMax: 4, icon: '🌀', label: '2–4× Arcane Dust or Law Runes', pool: ['rune_essence', 'law_rune'] }],
        frost_dragon:        [{ key: 'sig', rarity: 'rare',     weight: 24, qtyMin: 3, qtyMax: 5, icon: '💎', label: '3–5× Gem Shards or Zone Rare Mat', pool: ['gem_shard', '{rareMat}'] }],
        primal_guard:        [{ key: 'sig', rarity: 'rare',     weight: 18, qtyMin: 1, qtyMax: 1, icon: '🛡️', label: 'T{t} Heavy Shield or Plate', pool: ['shield_t{t}', 'melee_arm_t{t}'] }],
      },

      // Secondary Gathering Drops (dungeon.js)
      miningGemShardChance: 0.65,
      foragingSeedChance: 0.55,
      foragingHerbSeedRatio: 0.55,
      woodcuttingSeedChance: 0.40,

      // Procedural Room Loot & Spawn Chances (generator.js)
      roomLootFishThreshold: 0.42,
      roomLootCoreGearThreshold: 0.72,
      roomLootAuxGearThreshold: 0.90,
      roomLootNeckChance: 0.10,
      roomLootAmmoChance: 0.35,
      puzzleRoomNodeChance: 0.65,
      roomMonsterChance: 0.78,
      guardianDoorChance: 0.55,
      roomNodeChance: 0.68,
      critPathLootChance: 0.58,
    },

    // ------------------------------------------------------------------------
    // 7. PUZZLES (puzzles.js)
    // ------------------------------------------------------------------------
    puzzles: {
      baseXp: 70,
      xpPerDungeonLv: 22,
      dungeonXpRatio: 0.4,
      trapMinDmg: 2,
      getPuzzleDifficulty(tier = 1) {
        const t = Math.max(1, Math.min(8, Math.round(tier || 1)));
        const d = t - 1;
        const gridSize = t >= 6 ? 4 : 3;
        return {
          tier: t,
          gridSize,
          sequenceLen: Math.min(8, 4 + Math.floor(d / 2)),
          pairCount: Math.min(8, 3 + Math.floor((d + 1) / 2)),
          shuffleSteps: 14 + d * 5,
          moveLimit: gridSize === 4 ? Math.max(30, 44 - d * 2) : Math.max(10, 22 - d),
          timerSec: Math.max(18, 45 - d * 3),
          windowSec: +(Math.max(0.65, 1.45 - d * 0.11)).toFixed(2),
          mistakeLimit: Math.max(2, 5 - Math.floor(d / 2)),
          trapDmgPct: +(0.10 + d * 0.02).toFixed(2),
        };
      },
    },

    // ------------------------------------------------------------------------
    // 8. CONTRACTS & BOUNTIES (dungeon.js)
    // ------------------------------------------------------------------------
    contracts: {
      rerollFeePerTier: 150,
      harvest: {
        minGold: 120,
        fallbackItemPrice: 15,
        goldPriceMult: 1.5,
        goldTierStipend: 90,
        xpGatherMult: 2.5,
        cacheHerbChance: 0.5,
        cacheQtyLowChance: 0.5,
      },
      artisan: {
        minGold: 180,
        fallbackItemPrice: 40,
        goldPriceMult: 1.35,
        goldTierStipend: 140,
        xpArtisanMult: 1.25,
        cacheOreChance: 0.5,
        cacheRareMatChance: 0.45,
      },
      bounty: {
        goldBasePerTier: 320,
        goldTierScaleStep: 0.35,
        tokenBase: 15,
        tokenPerTier: 12,
        xpGatherMult: 2.5,
        bossRollThreshold: 0.45,
        clearRollThreshold: 0.75,
        cacheOreChance: 0.5,
      },
    },

    // Floor-to-Max-Tier mapping for all dungeon resources (aligned with zones & zoneMinAutoDlv)
    // F1-F5: T1 | F6-F11: T2 | F12-F17: T3 | F18-F29: T4 | F30-F35: T5 | F36-F47: T6 | F48-F53: T7 | F54-F60: T8
    floorTierCaps: [
      { maxFloor: 5,  tier: 1 },
      { maxFloor: 11, tier: 2 },
      { maxFloor: 17, tier: 3 },
      { maxFloor: 29, tier: 4 },
      { maxFloor: 35, tier: 5 },
      { maxFloor: 47, tier: 6 },
      { maxFloor: 53, tier: 7 },
      { maxFloor: 60, tier: 8 },
    ],

    // Helper functions used across modules
    getTierForFloor(floor) {
      const f = Math.max(1, Math.floor(Number(floor) || 1));
      for (const band of this.floorTierCaps) {
        if (f <= band.maxFloor) return band.tier;
      }
      return 8;
    },
    getTierGatherXp(tier) {
      const tbl = this.xp.tierGatherXp;
      const idx = Math.max(0, Math.min(tbl.length - 1, Math.floor(Number(tier) || 1) - 1));
      return tbl[idx];
    },
    getTierArtisanXp(tier, mult = 1.0) {
      const tbl = this.xp.tierArtisanXp;
      const idx = Math.max(0, Math.min(tbl.length - 1, Math.floor(Number(tier) || 1) - 1));
      return Math.round(tbl[idx] * mult);
    },
  };
})(window.Eldervale);
