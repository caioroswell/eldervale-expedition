// ============================================================================
// Eldervale Expedition — State v3: Three Level Systems, 5 Unbounded Stats
// (Diminishing Returns), Unified Gathering & Artisan, Camp Stash & Loadout
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  const SAVE_KEY = 'eldervale_expedition_save_v3';
  const LEGACY_SAVE_KEY = ['daemon', 'heim_delve_save_v2'].join('');
  const HISTORY_KEY = 'eldervale_save_history_v1';
  const IDB_HISTORY_KEY = 'eldervale_save_history_v1';
  const MAX_HISTORY_SLOTS = 12;
  const IDB_NAME = 'eldervale_backup_db';
  const IDB_STORE = 'saves';
  let needsIdbRecovery = false;
  let idbRecoveryPending = false;
  let lastSavedTs = 0;
  let lastAutoSnapshotAt = 0;
  let lastSnapshotSig = '';
  let storageBlocked = false;

  function openBackupDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB open failed'));
    });
  }

  function idbMirrorSave(rawJson, savedAt) {
    openBackupDb().then((db) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ raw: rawJson, savedAt }, SAVE_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    }).catch(() => {});
  }

  function idbReadBackup() {
    return openBackupDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(SAVE_KEY);
      req.onsuccess = () => { db.close(); resolve(req.result || null); };
      req.onerror = () => { db.close(); resolve(null); };
    })).catch(() => null);
  }

  function idbMirrorHistory(list) {
    openBackupDb().then((db) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(list, IDB_HISTORY_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    }).catch(() => {});
  }

  function idbReadHistory() {
    return openBackupDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_HISTORY_KEY);
      req.onsuccess = () => { db.close(); resolve(Array.isArray(req.result) ? req.result : []); };
      req.onerror = () => { db.close(); resolve([]); };
    })).catch(() => []);
  }

  function idbClearBackup() {
    openBackupDb().then((db) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(SAVE_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    }).catch(() => {});
  }

  function isFreshUntouched(obj) {
    if (!obj || typeof obj !== 'object') return true;
    const hasHero = !!(obj.hero && obj.hero.created);
    const xp = (obj.combat && obj.combat.xp) || 0;
    const cleared = (obj.records && obj.records.floorsCleared) || 0;
    return !hasHero && xp === 0 && cleared === 0;
  }

  function getProgressScore(obj) {
    if (!obj || typeof obj !== 'object') return 0;
    const xp = (obj.combat && obj.combat.xp) || 0;
    const cleared = (obj.records && obj.records.floorsCleared) || 0;
    const highest = obj.highestFloorUnlocked || 1;
    const heroFlag = (obj.hero && obj.hero.created) ? 10 : 0;
    return xp + cleared * 100000 + highest * 50000 + heroFlag;
  }

  function readLocalHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((e) => e && e.id && e.raw) : [];
    } catch (_) {
      return [];
    }
  }

  let cachedHistory = [];

  function writeHistory(list) {
    const clean = (Array.isArray(list) ? list : [])
      .filter((e) => e && e.id && e.raw)
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
      .slice(0, MAX_HISTORY_SLOTS);
    cachedHistory = clean;
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(clean));
    } catch (err) {
      // Keep IndexedDB history intact even if localStorage hits mobile quota
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(clean.slice(0, 4)));
      } catch (_) {}
      console.warn('History localStorage trimmed:', err);
    }
    idbMirrorHistory(clean);
    return clean;
  }

  function getSnapshotSig(obj) {
    if (!obj || typeof obj !== 'object') return '';
    const xp = (obj.combat && obj.combat.xp) || 0;
    const cleared = (obj.records && obj.records.floorsCleared) || 0;
    const highest = obj.highestFloorUnlocked || 1;
    const gold = obj.gold || 0;
    const tokens = obj.tokens || 0;
    const name = (obj.hero && obj.hero.name) || '';
    const bankCount = obj.bank ? Object.keys(obj.bank).length : 0;
    return `${xp}|${cleared}|${highest}|${gold}|${tokens}|${name}|${bankCount}`;
  }

  function recordSaveSnapshot(reason = 'Auto Checkpoint', force = false) {
    if (!hasLoaded || !state) return null;
    if (!force && isFreshUntouched(state)) return null;
    const sig = getSnapshotSig(state);
    if (!force && sig === lastSnapshotSig) return null;
    const now = Date.now();
    const entry = {
      id: `${now}_${Math.random().toString(36).slice(2, 7)}`,
      savedAt: now,
      reason: String(reason || 'Auto Checkpoint'),
      heroName: (state.hero && state.hero.name) || 'Adventurer',
      combatLvl: DH.Data.combatLevelForXp((state.combat && state.combat.xp) || 0),
      highestFloor: state.highestFloorUnlocked || 1,
      floorsCleared: (state.records && state.records.floorsCleared) || 0,
      gold: Number.isFinite(state.gold) ? state.gold : 0,
      raw: JSON.stringify(state),
    };
    const localList = readLocalHistory();
    const base = localList.length >= cachedHistory.length ? localList : cachedHistory;
    writeHistory([entry, ...base.filter((e) => e.id !== entry.id)]);
    lastAutoSnapshotAt = now;
    lastSnapshotSig = sig;
    return entry;
  }

  function getSaveHistory() {
    const localList = readLocalHistory();
    if (localList.length === 0 && cachedHistory.length > 0) return cachedHistory.slice();
    const map = new Map();
    for (const e of [...localList, ...cachedHistory]) {
      if (e && e.id && e.raw && !map.has(e.id)) map.set(e.id, e);
    }
    return Array.from(map.values())
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
      .slice(0, MAX_HISTORY_SLOTS);
  }

  function exportSnapshotBase64(snapshotId) {
    const entry = getSaveHistory().find((e) => e.id === snapshotId);
    if (!entry || !entry.raw) throw new Error('Snapshot not found.');
    return btoa(unescape(encodeURIComponent(entry.raw)));
  }

  function restoreSnapshot(snapshotId) {
    const entry = getSaveHistory().find((e) => e.id === snapshotId);
    if (!entry || !entry.raw) throw new Error('Snapshot not found.');
    const parsed = JSON.parse(entry.raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.skills || !parsed.combat) {
      throw new Error('Snapshot data is invalid or corrupted.');
    }
    if (!isFreshUntouched(state)) {
      recordSaveSnapshot('Pre-Restore Backup', true);
    }
    if (!applyParsedSave(parsed, false)) {
      throw new Error('Failed to load snapshot.');
    }
    save({ force: true });
    return entry;
  }

  function syncFromStorageEvent(newRaw) {
    if (!newRaw || typeof newRaw !== 'string') return false;
    try {
      const parsed = JSON.parse(newRaw);
      if (!parsed || typeof parsed !== 'object' || !parsed.skills || !parsed.combat) return false;
      const incomingTs = Number(parsed.lastSavedAt) || 0;
      if (incomingTs <= lastSavedTs + 500) return false;
      if (isFreshUntouched(parsed) && !isFreshUntouched(state)) return false;
      if (!applyParsedSave(parsed, false)) return false;
      lastSavedTs = incomingTs;
      return true;
    } catch (_) {
      return false;
    }
  }
  const STAT_POINTS_PER_COMBAT_LEVEL = DH.Balance.economy.statPointsPerCombatLevel;

  const GEAR_SLOTS = ['head', 'cape', 'neck', 'ammo', 'weapon', 'body', 'shield', 'legs', 'gloves', 'boots', 'ring'];
  const STAT_GEAR_SLOTS = ['head', 'cape', 'neck', 'weapon', 'body', 'shield', 'legs', 'gloves', 'boots', 'ring'];
  const TOOL_SLOT_KEYS = ['pickaxe', 'hatchet', 'rod', 'sickle', 'hammer', 'knife', 'pan', 'alembic'];

  function createDefaultToolbelt() {
    return {
      pickaxe: 'pickaxe_t1',
      hatchet: 'hatchet_t1',
      rod: 'rod_t1',
      sickle: 'sickle_t1',
      hammer: 'hammer_t1',
      knife: 'knife_t1',
      pan: 'pan_t1',
      alembic: 'alembic_t1',
    };
  }

  function createEmptyEquipment() {
    return {
      head: null,
      cape: null,
      neck: null,
      ammo: null,
      weapon: null,
      body: null,
      shield: null,
      legs: null,
      gloves: null,
      boots: null,
      ring: null,
    };
  }

  // Safe v2 -> v3 item ID migrator (remaps old 11-tier IDs & legacy ammo IDs cleanly!)
  function migrateItemId(id) {
    if (!id || typeof id !== 'string') return null;
    if (id === 'ring_of_kinship') return null; // Moved to passive Kinship Relic!
    if (id === 'daemon_arrows') return 'arrows_t1';
    if (id === 'elemental_rune') return 'runes_t1';
    const m = id.match(/^(.+_t)(\d+)$/);
    if (m) {
      const prefix = m[1];
      const tierNum = Number(m[2]);
      const maxTier = DH.Data.TIERS.length; // 8
      if (tierNum > maxTier) {
        const mapped = tierNum >= 11 ? 8 : 7;
        const candidate = `${prefix}${mapped}`;
        if (DH.Data.ITEMS[candidate]) return candidate;
      }
    }
    return DH.Data.ITEMS[id] ? id : null;
  }

  function migrateItemMap(mapObj) {
    const out = {};
    if (!mapObj || typeof mapObj !== 'object') return out;
    for (const [rawId, qty] of Object.entries(mapObj)) {
      const id = migrateItemId(rawId);
      if (!id || !qty || qty <= 0) continue;
      out[id] = (out[id] || 0) + qty;
    }
    return out;
  }

  function migrateBoolOrNumMap(mapObj, isNum = false) {
    const out = {};
    if (!mapObj || typeof mapObj !== 'object') return out;
    for (const [rawId, val] of Object.entries(mapObj)) {
      const id = migrateItemId(rawId);
      if (!id || !val) continue;
      out[id] = isNum ? Math.max(out[id] || 0, Number(val) || 0) : true;
    }
    return out;
  }

  function migrateEquipmentObj(eqObj) {
    const res = createEmptyEquipment();
    if (!eqObj || typeof eqObj !== 'object') return res;
    for (const slot of GEAR_SLOTS) {
      res[slot] = migrateItemId(eqObj[slot]);
    }
    return res;
  }

  function createInitialState() {
    const ec = DH.Balance.economy;
    const sv = ec.startingStatValue;
    return {
      version: 3,
      createdAt: Date.now(),
      lastSavedAt: Date.now(),

      // Hero Identity (populated on first launch via Create Your Hero)
      hero: {
        name: '',
        crest: '🛡️',
        classId: 'vanguard',
        created: false,
      },

      // Persistent Currencies
      gold: ec.startingGold,
      tokens: ec.startingTokens,

      // 1. Combat Level System (strictly from killing monsters -> +3 stat points per level)
      combat: {
        xp: 0,
        statPoints: ec.startingStatPoints,
        rs3CurveMigrated: true,
      },

      // 2. The 5 Unbounded Stats (trained ONLY via combat.statPoints)
      stats: {
        atk: sv,
        str: sv,
        con: sv,
        int: sv,
        per: sv,
      },

      // 3. Unified Skill Levels (Gathering 1-99, Artisan 1-99, Dungeoneering 1-120)
      skills: {
        gathering: { xp: 0 },
        artisan: { xp: 0 },
        dungeoneering: { xp: 0 },
      },

      // Persistent Town Bank (store gear, food, potions, materials & dungeon reagents)
      bank: {
        food_t1: 6,
        heal_pot_1: 5,
        pot_mana: 2,
        ore_t1: 6,
        log_t1: 4,
        herb_t1: 5,
        empty_vial: 6,
        law_rune: 12,
      },

      // Supplies pre-loaded from Bank to bring into the next Dungeon run (1 free slot + 3 unlockable at Orin, max 25/50 per slot)
      dungeonPack: {
        heal_pot_1: 5,
      },
      // Strongbox item protection locks & last packed Dungeon Pack template for 1-click Refill
      lockedItems: {},
      itemTags: {},
      itemTagsMigrated: true,
      lastPackTemplate: {},

      // Crafted Masterwork tracking (+15% stats on itemId), STR craft power bonus & Artisan Craft Quality (+2.5%/lvl over req, max +30%)
      masterwork: {},
      mwInstanceMigrated: true,
      craftPowerBonus: {},
      craftQuality: {},
      craftQualityMigrated: true,

      // Active Altar Blessing (from Monolith, tiered T1-T5)
      altarBlessing: null,
      blessingTiers: {
        valor: 0,
        ward: 0,
        fortune: 0,
        craft: 0,
      },

      // Active Timed Town Crafting Action (uses finalTime = baseTime / (1 + speedBonus))
      townAction: null,

      // Expedition Progress & Eldervale Relic
      completedFloors: {},
      highestFloorUnlocked: 1,
      maxComplexityUnlocked: 1,
      prestige: 0,
      ringTiers: {
        berserker: 0,
        sniper: 0,
        blazer: 0,
        tank: 0,
        gatherer: 0,
        artisan: 0,
        medic: 0,
      },
      rewards: {},

      // Active Equipped Gear Loadout (11-slot Paperdoll + dedicated Teleporter slot!)
      equipment: {
        ...createEmptyEquipment(),
        weapon: 'melee_wep_t1',
        body: 'melee_arm_t1',
        ammo: null,
      },
      teleportCharges: 5,

      // Always-Active 7-Slot Toolbelt (4 Gathering + 3 Artisan Tools)
      toolbelt: createDefaultToolbelt(),

      // Camp Farm Plot (Real-time farming: 2 Courtyards × 4 Corner Patches + 2 Central Trees + Well/Compost/Scarecrow)
      garden: {
        unlockedPlots: 1,
        treeUnlocked: false,
        tree2Unlocked: false,
        wellTier: 0,
        scarecrowTier: 0,
        compost: { compost_1: 2, compost_2: 0, compost_3: 0 },
        selectedCompost: 'none',
        plots: [null, null, null, null, null, null, null, null],
        treePlot: null,
        tree2Plot: null,
      },

      // Contracts
      contracts: {
        active: [],
        available: [],
        nextFreeRefreshAt: 0,
        completedCount: 0,
      },

      // Context-Driven Mini-Guides (Floor 1 & Camp)
      tutorialsDone: { floor1: false, camp: false },
      tutorialStep: { floor1: 0, camp: 0 },

      // Auto-Eat Threshold (fraction of Max HP, e.g. 0.35 = auto-eat below 35% HP; 0 = off)
      autoEatThreshold: 0.35,
      combatStance: 'balanced', // 'defence' | 'balanced' | 'strike'

      // Persistent User Settings (Display, Audio & UI Preferences)
      settings: {
        themeMode: 'night', // 'night' | 'day'
        soundVolume: 60,
        musicVolume: 40,
        muted: false,
        showSplats: true,
      },

      // Saved Loadout Presets (6 slots unlocked via Quartermaster Orin)
      loadouts: [null, null, null, null, null, null],
      activeLoadoutIndex: null,

      // Dungeon Launch Configuration (in Base Camp)
      setup: {
        floor: 1,
        size: 'small',
        complexity: 1,
        partySize: 1,
        selectedTheme: 'frozen',
        safeFarmLevel: null, // null = auto-matches Combat Level; number = lower Safe Farm Level
      },

      // UI Navigation State
      ui: {
        townTab: 'townhall', // townhall | altar | crafter | apothecary | bank | market | stats
        craftCategory: 'smithing', // smithing | woodworking | tools | cooking
        stashFilter: 'all',
        stashSort: 'tier',
        stashSearch: '',
        stashGearStyle: 'all',
        swapFilter: 'all',
        sellFilter: 'all',
        runTab: 'room', // room | map | bag | stats | info
        homeSubTab: null, // null | smuggler | craft_anvil | craft_cauldron | craft_obelisk
        revolution: true,
        mapExpanded: true,
        minimapMode: 'local', // 'local' | 'overview'
      },

      // Active Dungeon Run (null when in Town)
      run: null,

      // Lifetime Records
      records: {
        floorsCleared: 0,
        totalKills: 0,
        bossesDefeated: 0,
        puzzlesSolved: 0,
        deaths: 0,
        itemsCrafted: 0,
        masterworksForged: 0,
        totalXpEarned: 0,
        totalTokensEarned: 0,
      },
    };
  }

  let state = createInitialState();

  function getState() {
    return state;
  }

  // --- Diminishing Returns & Action Time Math (Exact Spec Formulas!) ---
  // bonusPct = maxCap * (stat / (stat + K))
  function diminishing(stat, maxCap, k) {
    const s = Math.max(0, Number(stat) || 0);
    return maxCap * (s / (s + k));
  }

  // finalTime = baseTime / (1 + speedBonus)
  function getActionTime(baseTime, speedBonus) {
    return Math.max(0.25, baseTime / (1 + Math.max(0, speedBonus || 0)));
  }

  function getEquippedGearIds() {
    if (state.run && state.run.equipment) {
      return state.run.equipment;
    }
    return state.equipment || createEmptyEquipment();
  }

  function getItemGearBonus(itemId) {
    const it = DH.Data.getItem(itemId);
    if (!it) {
      return { atk: 0, str: 0, con: 0, int: 0, per: 0, gatherMultBonus: 0, isMasterwork: false, quality: 'novice' };
    }
    const quality = DH.Data.getQualityKey(itemId);
    const isMw = quality === 'master';
    const mult = DH.Data.getQualityStatMult(itemId);
    const sb = it.statBonus || {};
    return {
      atk: Math.round((sb.atk || 0) * mult),
      str: Math.round((sb.str || 0) * mult),
      con: Math.round((sb.con || 0) * mult),
      int: Math.round((sb.int || 0) * mult),
      per: Math.round((sb.per || 0) * mult),
      gatherMultBonus: Number(((it.gatherMultBonus || 0) * mult).toFixed(2)),
      isMasterwork: isMw,
      quality,
    };
  }

  function getGearStatsSummary() {
    const eq = getEquippedGearIds();
    const total = { atk: 0, str: 0, con: 0, int: 0, per: 0, gatherMultBonus: 0 };
    const slots = [...STAT_GEAR_SLOTS, 'ammo'];
    for (const slot of slots) {
      const id = eq[slot];
      if (!id) continue;
      const g = getItemGearBonus(id);
      total.atk += g.atk;
      total.str += g.str;
      total.con += g.con;
      total.int += g.int;
      total.per += g.per;
      total.gatherMultBonus = Number((total.gatherMultBonus + g.gatherMultBonus).toFixed(2));
    }
    return total;
  }

  function getEffectiveStats() {
    const g = getGearStatsSummary();
    const fb = state.run && state.run.buffs && state.run.buffs.foodBuff && state.run.buffs.foodBuff.until > Date.now()
      ? state.run.buffs.foodBuff
      : null;
    const fStat = fb ? (fb.stat || 0) : 0;
    const fCon = fb ? (fb.conExtra || 0) : 0;
    return {
      atk: (state.stats.atk || 0) + g.atk + fStat,
      str: (state.stats.str || 0) + g.str + fStat,
      con: (state.stats.con || 0) + g.con + fStat + fCon,
      int: (state.stats.int || 0) + g.int + fStat,
      per: (state.stats.per || 0) + g.per + fStat,
      gear: g,
      foodBuff: fb,
    };
  }

  function getEquippedRingEffects() {
    const eq = getEquippedGearIds();
    const ringId = eq && eq.ring;
    const it = ringId ? DH.Data.getItem(ringId) : null;
    const eff = (it && it.ringEffect) || {};
    const qMult = ringId ? DH.Data.getQualityStatMult(ringId) : 1.0;
    return {
      critBonus: Number(((eff.critBonus || 0) * qMult).toFixed(4)),
      goldFindBonus: Number(((eff.goldFindBonus || 0) * qMult).toFixed(4)),
      rareDropBonus: Number(((eff.rareDropBonus || 0) * qMult).toFixed(4)),
      gatherSpeedBonus: Number(((eff.gatherSpeedBonus || 0) * qMult).toFixed(4)),
      saveMatBonus: Number(((eff.saveMatBonus || 0) * qMult).toFixed(4)),
      masterworkBonus: Number(((eff.masterworkBonus || 0) * qMult).toFixed(4)),
      drBonus: Number(((eff.drBonus || 0) * qMult).toFixed(4)),
    };
  }

  function getStatBonuses() {
    const st = getEffectiveStats();
    const bs = DH.Balance.stats;
    const re = getEquippedRingEffects();
    const artisanRelic = getRingEffect('artisan');

    const blessingCraft = getBlessingBonus('craft').craftPct;
    const blessingFortune = getBlessingBonus('fortune');

    // ATK: Accuracy/Hit & Crit (Combat), Double Gathering-speed crit (Gathering), Masterwork chance (Artisan)
    const hitChance = bs.atk.baseHitChance + diminishing(st.atk, bs.atk.hitCap, bs.atk.hitK);
    const critChance = Math.min(0.80, diminishing(st.atk, bs.atk.critCap, bs.atk.critK) + re.critBonus);
    const gatherCritChance = diminishing(st.atk, bs.atk.gatherCritCap, bs.atk.gatherCritK);
    const masterworkChance = diminishing(st.atk, bs.atk.masterworkCap, bs.atk.masterworkK) + blessingCraft + artisanRelic.masterworkPct / 100 + re.masterworkBonus;

    // STR: Linear Melee Max Hit, Faster Mining/Woodcutting + bonus ore/logs, Faster Smithing/Woodworking + bonus gear power
    const meleeMaxHitBonus = Math.round(st.str * bs.str.meleeDmgPerPoint);
    const mineWoodSpeed = diminishing(st.str, bs.str.mineWoodSpeedCap, bs.str.mineWoodSpeedK) + re.gatherSpeedBonus;
    const bonusOreLogChance = diminishing(st.str, bs.str.bonusOreLogCap, bs.str.bonusOreLogK);
    const smithWoodSpeed = diminishing(st.str, bs.str.smithWoodSpeedCap, bs.str.smithWoodSpeedK);
    const craftGearPowerBonus = Math.floor(st.str * bs.str.craftPowerPerPoint);

    // CON: Max HP = 100 + CON * 10 & Defence, Reduced trap/hazard damage, Better food heal & longer potion duration
    const baseMaxHp = bs.con.baseHp + st.con * bs.con.hpPerPoint;
    const defenceBonus = Math.round(st.con * bs.con.defencePerPoint);
    const trapReduction = diminishing(st.con, bs.con.trapRedCap, bs.con.trapRedK);
    const foodHealBonus = diminishing(st.con, bs.con.foodHealCap, bs.con.foodHealK);
    const potionDurationBonus = diminishing(st.con, bs.con.potionDurCap, bs.con.potionDurK);

    // INT: Linear Magic Damage & Max Mana = 20 + INT * 5, Bonus Gathering XP, Faster Cooking/Alchemy + save materials
    const magicDmgBonus = Math.round(st.int * bs.int.magicDmgPerPoint);
    const maxMana = bs.int.baseMana + st.int * bs.int.manaPerPoint;
    const gatherXpBonus = diminishing(st.int, bs.int.gatherXpCap, bs.int.gatherXpK) + blessingFortune.gatherXpPct;
    const cookAlchSpeed = diminishing(st.int, bs.int.cookAlchSpeedCap, bs.int.cookAlchSpeedK);
    const saveMatChance = Math.min(
      0.75,
      diminishing(st.int, bs.int.saveMatCap, bs.int.saveMatK) + (state.rewards.scroll_cleansing ? 0.15 : 0) + artisanRelic.saveMatPct / 100 + re.saveMatBonus
    );

    // PER: Linear Ranged Damage & Evasion (dodge), Faster Fishing/Foraging + rare drop/key chance, 2x Extra output chance
    const rangedDmgBonus = Math.round(st.per * bs.per.rangedDmgPerPoint);
    const dodgeChance = diminishing(st.per, bs.per.dodgeCap, bs.per.dodgeK);
    const fishForageSpeed = diminishing(st.per, bs.per.fishForageSpeedCap, bs.per.fishForageSpeedK) + re.gatherSpeedBonus;
    const rareDropBonus = diminishing(st.per, bs.per.rareDropCap, bs.per.rareDropK) + blessingFortune.rareDropPct + re.rareDropBonus;
    const extraOutputChance = Math.min(0.75, diminishing(st.per, bs.per.extraOutputCap, bs.per.extraOutputK) + blessingCraft);

    // Gear Gathering Node Yield Multiplier
    const gatherYieldMult = Number((1 + st.gear.gatherMultBonus).toFixed(2));

    return {
      effectiveStats: st,
      ringEffects: re,
      gatherYieldMult,
      hitChance,
      critChance,
      gatherCritChance,
      masterworkChance: Math.min(0.80, masterworkChance),
      meleeMaxHitBonus,
      mineWoodSpeed,
      bonusOreLogChance,
      smithWoodSpeed,
      craftGearPowerBonus,
      baseMaxHp,
      defenceBonus,
      trapReduction,
      foodHealBonus,
      potionDurationBonus,
      magicDmgBonus,
      maxMana,
      gatherXpBonus,
      cookAlchSpeed,
      saveMatChance,
      rangedDmgBonus,
      dodgeChance,
      fishForageSpeed,
      rareDropBonus,
      extraOutputChance,
    };
  }

  // --- The Three Level Systems ---
  function getSkillLevel(skillId) {
    if (skillId === 'combat') return getCombatLevel();
    const def = DH.Data.SKILLS.find((s) => s.id === skillId);
    const maxLvl = def ? def.maxLevel : 99;
    const xp = (state.skills[skillId] && state.skills[skillId].xp) || 0;
    return DH.Data.levelForXp(xp, maxLvl);
  }

  function getPlayerLevel() {
    // Player Level = sum of non-combat skill levels (Gathering + Artisan)
    return getSkillLevel('gathering') + getSkillLevel('artisan');
  }

  function getCombatLevel() {
    return DH.Data.combatLevelForXp(state.combat.xp || 0);
  }

  function getDungeonLevel() {
    const cLvl = getCombatLevel();
    if (state.setup.safeFarmLevel !== null && state.setup.safeFarmLevel >= 1) {
      return Math.min(cLvl, state.setup.safeFarmLevel);
    }
    return cLvl;
  }

  function getEffectiveSkillLevel(skillId) {
    let lvl = getSkillLevel(skillId);
    const run = state.run;
    if (run && run.buffs) {
      const now = Date.now();
      if (skillId === 'gathering' && run.buffs.skillBoostUntil && run.buffs.skillBoostUntil > now) {
        lvl += run.buffs.skillBoostAmt || 8;
      }
      if (skillId === 'artisan' && run.buffs.artisanBoostUntil && run.buffs.artisanBoostUntil > now) {
        lvl += run.buffs.artisanBoostAmt || 8;
      }
    }
    if (state.rewards.eldervale_aura && (skillId === 'gathering' || skillId === 'artisan')) {
      lvl += 3;
    }
    return lvl;
  }

  function addCombatXp(amount) {
    if (!amount || amount <= 0) return { leveledUp: false };
    const mult = 1 + getBlessingBonus('valor').cbtXpPct;
    const gain = Math.round(amount * mult);
    const before = getCombatLevel();
    state.combat.xp += gain;
    const after = getCombatLevel();
    if (after > before) {
      const levelsGained = after - before;
      const pts = levelsGained * STAT_POINTS_PER_COMBAT_LEVEL;
      state.combat.statPoints += pts;
      if (DH.UI && DH.UI.triggerSkillLevelUp) {
        DH.UI.triggerSkillLevelUp('combat');
      }
      if (DH.Audio) DH.Audio.play('levelUp');
      if (DH.UI && DH.UI.toast) {
        DH.UI.toast(`⚔️ Combat Level ${after}! Earned +${pts} Stat Points!`, 'gold');
      }
      return { leveledUp: true, level: after, pointsGained: pts };
    }
    return { leveledUp: false, level: after };
  }

  function addSkillXp(skillId, amount) {
    if (skillId === 'combat') return addCombatXp(amount);
    if (!amount || amount <= 0) return { leveledUp: false };
    if (!state.skills[skillId]) state.skills[skillId] = { xp: 0 };

    let mult = 1.0;
    if (skillId === 'gathering') {
      mult += getStatBonuses().gatherXpBonus + getRingBonus('gatherer') / 100;
    }
    const gain = Math.round(amount * mult);
    const before = getSkillLevel(skillId);
    state.skills[skillId].xp += gain;
    const after = getSkillLevel(skillId);
    if (after > before) {
      const def = DH.Data.SKILLS.find((s) => s.id === skillId);
      if (DH.UI && DH.UI.triggerSkillLevelUp) {
        DH.UI.triggerSkillLevelUp(skillId);
      }
      if (DH.Audio) DH.Audio.play('levelUp');
      if (DH.UI && DH.UI.toast) {
        DH.UI.toast(`🎉 ${def ? def.name : skillId} reached Level ${after}!`, 'gold');
      }
      recomputeUnlockedFloors();
      return { leveledUp: true, level: after };
    }
    return { leveledUp: false, level: after };
  }

  function allocateStat(statId, amount = 1) {
    if (!['atk', 'str', 'con', 'int', 'per'].includes(statId)) return false;
    const spend = Math.min(amount, state.combat.statPoints);
    if (spend <= 0) return false;
    state.combat.statPoints -= spend;
    state.stats[statId] += spend;
    if (state.run && DH.Combat) {
      DH.Combat.getPlayerStats(state.run);
    }
    save();
    return true;
  }

  function getToolEffectiveStats(toolId) {
    if (!toolId) {
      return { speedBonus: 0, yieldBonus: 0, artisanSpeedBonus: 0, masterworkBonus: 0, saveMatBonus: 0, isMasterwork: false, quality: 'novice', tier: 0, kind: 'gathering' };
    }
    const it = DH.Data.getItem(toolId);
    if (!it || !it.toolType) {
      return { speedBonus: 0, yieldBonus: 0, artisanSpeedBonus: 0, masterworkBonus: 0, saveMatBonus: 0, isMasterwork: false, quality: 'novice', tier: 0, kind: 'gathering' };
    }
    const quality = DH.Data.getQualityKey(toolId);
    const isMw = quality === 'master';
    const qMult = DH.Data.getQualityStatMult(toolId);
    return {
      speedBonus: Number(((it.gatherSpeedBonus || 0) * qMult).toFixed(3)),
      yieldBonus: Number(((it.gatherYieldBonus || 0) * qMult).toFixed(3)),
      artisanSpeedBonus: Number(((it.artisanSpeedBonus || 0) * qMult).toFixed(3)),
      masterworkBonus: Number(((it.masterworkBonus || 0) * qMult).toFixed(3)),
      saveMatBonus: Number(((it.saveMatBonus || 0) * qMult).toFixed(3)),
      isMasterwork: isMw,
      quality,
      tier: it.tier || 1,
      kind: it.toolKind || 'gathering',
    };
  }

  function getActiveToolForDiscipline(discipline) {
    const slotDef = DH.Data.TOOL_SLOTS.find((t) => t.discipline === discipline);
    if (!slotDef) return { slotDef: null, item: null, ...getToolEffectiveStats(null) };
    const toolId = state.toolbelt && state.toolbelt[slotDef.key];
    const item = toolId ? DH.Data.ITEMS[toolId] : null;
    const stats = getToolEffectiveStats(toolId);
    return { slotDef, item, ...stats };
  }

  function getActiveArtisanToolForCategory(category) {
    const map = {
      smithing: 'hammer', melee: 'hammer', tools: 'hammer',
      woodworking: 'knife', ranged: 'knife', arrows: 'knife', ammo: 'knife',
      cooking: 'pan',
      alchemy: 'alembic', potions: 'alembic', magic: 'alembic', runes: 'alembic',
    };
    const key = map[category];
    const slotDef = DH.Data.TOOL_SLOTS.find((t) => t.key === key);
    if (!slotDef) return { slotDef: null, item: null, ...getToolEffectiveStats(null) };
    const toolId = state.toolbelt && state.toolbelt[key];
    const item = toolId ? DH.Data.ITEMS[toolId] : null;
    return { slotDef, item, ...getToolEffectiveStats(toolId) };
  }

  // --- Gear Overhaul Step 3: Artisan Toolbelt + Stat Crafting Bonuses (single source of truth) ---
  const STR_CRAFT_CATS = ['smithing', 'woodworking', 'tools', 'melee', 'ranged', 'arrows', 'ammo'];
  function getCraftBonuses(recipe) {
    const b = getStatBonuses();
    const useStr = recipe && recipe.speedStat
      ? recipe.speedStat === 'STR'
      : STR_CRAFT_CATS.includes(recipe && recipe.category);
    const tool = getActiveArtisanToolForCategory(recipe && recipe.category);
    const statSpeed = useStr ? b.smithWoodSpeed : b.cookAlchSpeed;
    const toolSpeed = tool.artisanSpeedBonus || 0;
    return {
      speedStat: useStr ? 'STR' : 'INT',
      statSpeed,
      toolSpeed,
      speed: statSpeed + toolSpeed,
      saveMat: Math.min(0.85, b.saveMatChance + (tool.saveMatBonus || 0)),
      masterwork: Math.min(0.85, b.masterworkChance + (tool.masterworkBonus || 0)),
      tool,
    };
  }

  // --- Gear Overhaul Step 3: 1H/2H rules & Matching-Style Armour Set Synergy ---
  const SET_ARMOUR_SLOTS = ['head', 'body', 'legs', 'shield'];
  function isTwoHanded(itemId) {
    const it = itemId ? DH.Data.ITEMS[itemId] : null;
    return !!(it && it.slot === 'weapon' && it.handed === '2h');
  }
  function getSetSynergy(eqOverride) {
    const eq = eqOverride || getEquippedGearIds();
    const wep = eq.weapon ? DH.Data.ITEMS[eq.weapon] : null;
    const style = wep ? wep.style : 'melee';
    const twoH = isTwoHanded(eq.weapon);
    let count = 0;
    for (const sl of SET_ARMOUR_SLOTS) {
      if (sl === 'shield' && twoH) continue;
      const it = eq[sl] ? DH.Data.ITEMS[eq[sl]] : null;
      if (it && it.style === style) count += 1;
    }
    const per = (DH.Balance.combat && DH.Balance.combat.setSynergyPerPiece) || 0.04;
    const effPieces = (twoH && count === 3) ? 4 : count; // Full 3-piece 2H set reaches full +16% bonus
    return { style, count, max: twoH ? 3 : 4, pct: Number((effPieces * per).toFixed(3)), twoH };
  }
  // Legacy saves: a 2H weapon can't hold an off-hand, stow it (returnFn puts it back in Stash/Bag)
  function enforceHandedRules(eq, returnFn) {
    if (!eq || !isTwoHanded(eq.weapon) || !eq.shield) return null;
    const stowed = eq.shield;
    eq.shield = null;
    if (returnFn) returnFn(stowed);
    return stowed;
  }

  // --- Bank Helpers ---
  function addBankItem(itemId, qty = 1) {
    if (!itemId || qty <= 0) return;
    state.bank[itemId] = (state.bank[itemId] || 0) + qty;
  }

  function removeBankItem(itemId, qty = 1) {
    if ((state.bank[itemId] || 0) < qty) return false;
    state.bank[itemId] -= qty;
    if (state.bank[itemId] <= 0) delete state.bank[itemId];
    return true;
  }

  const TELEPORT_MAX_CHARGES = DH.Balance.economy.teleportMaxCharges;

  function getMaxTeleportCharges() {
    return TELEPORT_MAX_CHARGES;
  }

  function chargeTeleporter(qty = 1) {
    const cur = Math.max(0, Math.min(TELEPORT_MAX_CHARGES, Number(state.teleportCharges) || 0));
    const room = TELEPORT_MAX_CHARGES - cur;
    const avail = state.bank.law_rune || 0;
    const move = Math.min(room, avail, Math.max(1, qty));
    if (move <= 0) return 0;
    removeBankItem('law_rune', move);
    state.teleportCharges = cur + move;
    save();
    return move;
  }

  // --- Floors, Prestige & Ring ---
  const PACK_STACK_LIMIT = DH.Balance.economy.packStackLimit;
  const MAX_LOADOUT_PRESETS = DH.Balance.economy.maxLoadoutPresets;

  function getMaxPackSlots() {
    const r = state.rewards || {};
    return 1 + (r.pack_slot_2 ? 1 : 0) + (r.pack_slot_3 ? 1 : 0) + (r.pack_slot_4 ? 1 : 0);
  }

  function getMaxPackStack() {
    return (state && state.rewards && state.rewards.pack_stack_50) ? 50 : PACK_STACK_LIMIT;
  }

  function getPackStackLimit() {
    return getMaxPackStack();
  }

  function getMaxLoadoutPresets() {
    return MAX_LOADOUT_PRESETS;
  }

  function isTrashItem(itemId) {
    if (!itemId) return false;
    const baseId = DH.Data.baseItemId ? DH.Data.baseItemId(itemId) : itemId;
    const item = DH.Data.getItem ? DH.Data.getItem(baseId) : DH.Data.ITEMS[baseId];
    if (!item) return false;
    return item.category === 'trash' || item.type === 'trash';
  }

  function isManualSellOnly(itemId) {
    if (!itemId) return false;
    if (isTrashItem(itemId)) return false;
    const baseId = DH.Data.baseItemId ? DH.Data.baseItemId(itemId) : itemId;
    const item = DH.Data.getItem ? DH.Data.getItem(baseId) : DH.Data.ITEMS[baseId];
    if (!item) return false;
    if (item.category === 'material' || item.category === 'dungeon_mat' || item.category === 'seed') return true;
    if (DH.Data.hasTag && (DH.Data.hasTag(baseId, 'material') || DH.Data.hasTag(baseId, 'seed'))) return true;
    return false;
  }

  function getItemTag(itemId) {
    if (!itemId || !state || !state.itemTags) return null;
    const tag = state.itemTags[itemId];
    if (tag === 'sell' && isManualSellOnly(itemId)) return null;
    return (tag === 'keep' || tag === 'sell') ? tag : null;
  }

  function setItemTag(itemId, tag) {
    if (!itemId) return null;
    if (!state.itemTags || typeof state.itemTags !== 'object') state.itemTags = {};
    if (!state.lockedItems || typeof state.lockedItems !== 'object') state.lockedItems = {};
    if (tag === 'sell' && isManualSellOnly(itemId)) {
      return getItemTag(itemId);
    }
    const cur = getItemTag(itemId);
    if (!tag || tag === cur) {
      delete state.itemTags[itemId];
      delete state.lockedItems[itemId];
      save();
      return null;
    }
    if (tag !== 'keep' && tag !== 'sell') return cur;
    state.itemTags[itemId] = tag;
    if (tag === 'keep') state.lockedItems[itemId] = true;
    else delete state.lockedItems[itemId];
    save();
    return tag;
  }

  function isItemLocked(itemId) {
    return getItemTag(itemId) === 'keep';
  }

  function toggleItemLock(itemId) {
    return setItemTag(itemId, 'keep') === 'keep';
  }

  function isSellTaggedBankItem(itemId) {
    if (!itemId || itemId === 'soul_heart' || !state || !state.bank) return false;
    const qty = Number(state.bank[itemId]) || 0;
    if (qty <= 0 || !DH.Data.ITEMS[itemId]) return false;
    if (isTrashItem(itemId)) return false;
    if (getItemTag(itemId) !== 'sell') return false;
    if (isManualSellOnly(itemId)) return false;
    return true;
  }

  function getSellTaggedBankIds(itemIds) {
    if (!state || !state.bank) return [];
    const source = Array.isArray(itemIds) ? itemIds : Object.keys(state.bank);
    const seen = new Set();
    const out = [];
    for (const id of source) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (isSellTaggedBankItem(id)) out.push(id);
    }
    return out;
  }

  function savePackTemplate() {
    const tpl = {};
    for (const id of Object.keys(state.dungeonPack || {})) {
      const q = Number(state.dungeonPack[id]) || 0;
      if (q > 0 && DH.Data.ITEMS[id]) tpl[id] = q;
    }
    if (Object.keys(tpl).length > 0) {
      state.lastPackTemplate = tpl;
    }
  }

  function enforcePackLimits() {
    if (!state.dungeonPack || typeof state.dungeonPack !== 'object') {
      state.dungeonPack = {};
      return;
    }
    const maxSlots = getMaxPackSlots();
    const limit = getPackStackLimit();
    const ids = Object.keys(state.dungeonPack).filter((id) => (state.dungeonPack[id] || 0) > 0 && DH.Data.ITEMS[id]);
    ids.forEach((id, idx) => {
      const qty = state.dungeonPack[id] || 0;
      if (idx >= maxSlots) {
        addBankItem(id, qty);
        delete state.dungeonPack[id];
      } else if (qty > limit) {
        addBankItem(id, qty - limit);
        state.dungeonPack[id] = limit;
      }
    });
  }

  function isLoadoutUnlocked(idx) {
    return !!state.rewards[`loadout_slot_${idx + 1}`];
  }

  function isComplexityUnlocked(level) {
    return level <= (state.maxComplexityUnlocked || 1);
  }

  function isFloorUnlocked(floor) {
    if (floor === 1) return true;
    const dgLvl = getSkillLevel('dungeoneering');
    const reqLvl = DH.Data.getFloorUnlockLevel(floor);
    const prevDone = !!state.completedFloors[floor - 1];
    return dgLvl >= reqLvl && prevDone;
  }

  function recomputeUnlockedFloors() {
    let highest = 1;
    for (let f = 1; f <= 60; f++) {
      if (isFloorUnlocked(f)) highest = f;
    }
    state.highestFloorUnlocked = highest;
  }

  function getCompletedFloorCount() {
    return Object.keys(state.completedFloors).filter((k) => state.completedFloors[k]).length;
  }

  function resetPrestige() {
    const completed = getCompletedFloorCount();
    if (completed < 1) return false;
    state.prestige = Math.max(state.prestige, completed);
    state.completedFloors = {};
    state.setup.floor = 1;
    recomputeUnlockedFloors();
    save();
    return true;
  }

  function getHighestUnlockedMaterialTier() {
    const lvl = Math.max(getSkillLevel('gathering'), getSkillLevel('artisan'));
    let highest = 1;
    for (const t of DH.Data.TIERS) {
      if (lvl >= t.req) highest = t.tier;
    }
    return highest;
  }

  function getMerchantMaxMatTier() {
    return Math.max(1, getHighestUnlockedMaterialTier() - 2);
  }

  function getDynamicMerchantStock() {
    return DH.Data.getMerchantStock(getMerchantMaxMatTier());
  }

  function getMaxFarmPlots() {
    return 8;
  }

  function getGardenReadyCount() {
    const g = state.garden;
    if (!g) return 0;
    const now = Date.now();
    let ready = 0;
    for (let i = 0; i < (g.unlockedPlots || 1); i++) {
      if (g.plots && g.plots[i] && now >= g.plots[i].readyAt) ready += 1;
    }
    if (g.treeUnlocked && g.treePlot && now >= g.treePlot.readyAt) ready += 1;
    if (g.tree2Unlocked && g.tree2Plot && now >= g.tree2Plot.readyAt) ready += 1;
    return ready;
  }

  function getBlessingTier(id) {
    return (state.blessingTiers && state.blessingTiers[id]) || 0;
  }

  function getBlessingUpgradeCost(id) {
    const def = DH.Data.ALTAR_BLESSINGS.find((b) => b.id === id);
    if (!def) return 0;
    const tier = getBlessingTier(id);
    if (tier >= (def.maxTier || 5)) return 0;
    return Math.round(def.cost * Math.pow(DH.Balance.economy.blessingUpgradeGrowth, tier));
  }

  function getBlessingBonus(id, ignoreActive = false) {
    const def = DH.Data.ALTAR_BLESSINGS.find((b) => b.id === id);
    const tier = getBlessingTier(id);
    const isActive = state.altarBlessing === id && tier > 0;
    if (!def || tier <= 0 || (!ignoreActive && !isActive)) {
      return {
        active: false,
        tier,
        dmgPct: 0,
        cbtXpPct: 0,
        ammoSavePct: 0,
        rageGainPct: 0,
        hpPct: 0,
        resourceFlowPct: 0,
        manaRegenPct: 0,
        focusFlowPct: 0,
        rageDecayCutPct: 0,
        triangleWard: 0,
        triangleLift: 0,
        rareDropPct: 0,
        gatherXpPct: 0,
        craftPct: 0,
      };
    }
    const steps = Math.max(0, tier - 1);
    const flowPct = def.baseResourceFlow ? Number((def.baseResourceFlow + steps * def.stepResourceFlow).toFixed(4)) : 0;
    return {
      active: isActive,
      tier,
      dmgPct: def.baseDmg ? Number((def.baseDmg + steps * def.stepDmg).toFixed(4)) : 0,
      cbtXpPct: def.baseCbtXp ? Number((def.baseCbtXp + steps * def.stepCbtXp).toFixed(4)) : 0,
      ammoSavePct: def.baseAmmoSave ? Number((def.baseAmmoSave + steps * def.stepAmmoSave).toFixed(4)) : 0,
      rageGainPct: def.baseRageGain ? Number((def.baseRageGain + steps * def.stepRageGain).toFixed(4)) : 0,
      hpPct: def.baseHp ? Number((def.baseHp + steps * def.stepHp).toFixed(4)) : 0,
      resourceFlowPct: flowPct,
      manaRegenPct: flowPct,
      focusFlowPct: Number((flowPct * (def.focusFlowRatio || 0)).toFixed(4)),
      rageDecayCutPct: Number((flowPct * (def.rageDecayCutRatio || 0)).toFixed(4)),
      triangleWard: def.baseTriangleWard ? Number((def.baseTriangleWard + steps * def.stepTriangleWard).toFixed(4)) : 0,
      triangleLift: def.baseTriangleLift ? Number((def.baseTriangleLift + steps * def.stepTriangleLift).toFixed(4)) : 0,
      rareDropPct: def.baseRare ? Number((def.baseRare + steps * def.stepRare).toFixed(4)) : 0,
      gatherXpPct: def.baseGatherXp ? Number((def.baseGatherXp + steps * def.stepGatherXp).toFixed(4)) : 0,
      craftPct: def.baseCraft ? Number((def.baseCraft + steps * def.stepCraft).toFixed(4)) : 0,
    };
  }

  function getRingBonus(classId) {
    const tier = (state.ringTiers && state.ringTiers[classId]) || 0;
    const def = DH.Data.RING_CLASSES.find((c) => c.id === classId);
    if (!def || tier <= 0) return 0;
    return Number((tier * def.bonusPerTier).toFixed(2));
  }

  function getRingEffect(classId) {
    const tier = (state.ringTiers && state.ringTiers[classId]) || 0;
    const cfg = DH.Balance.relics && DH.Balance.relics.classes && DH.Balance.relics.classes[classId];
    if (!cfg || tier <= 0) {
      return {
        tier: 0,
        powerPct: 0,
        startRage: 0,
        rageGainPct: 0,
        critPct: 0,
        focusRegenPct: 0,
        manaCostCut: 0,
        manaRegenPerSec: 0,
        drPct: 0,
        hpBonus: 0,
        xpPct: 0,
        yieldPct: 0,
        saveMatPct: 0,
        masterworkPct: 0,
        healPct: 0,
        autoEatCdCutSec: 0,
        autoEatEffPct: 0,
      };
    }
    return {
      tier,
      powerPct: Number(((cfg.powerPctPerTier || 0) * tier).toFixed(2)),
      startRage: Number(((cfg.startRagePerTier || 0) * tier).toFixed(2)),
      rageGainPct: Number(((cfg.rageGainPctPerTier || 0) * tier).toFixed(2)),
      critPct: Number(((cfg.critPctPerTier || 0) * tier).toFixed(2)),
      focusRegenPct: Number(((cfg.focusRegenPctPerTier || 0) * tier).toFixed(2)),
      manaCostCut: Number((((cfg.manaCostCutPctPerTier || 0) * tier) / 100).toFixed(4)),
      manaRegenPerSec: Number(((cfg.manaRegenPerSecPerTier || 0) * tier).toFixed(3)),
      drPct: Number(((cfg.drPctPerTier || 0) * tier).toFixed(2)),
      hpBonus: Math.round((cfg.hpPerTier || 0) * tier),
      xpPct: Number(((cfg.xpPctPerTier || 0) * tier).toFixed(2)),
      yieldPct: Number(((cfg.yieldPctPerTier || 0) * tier).toFixed(2)),
      saveMatPct: Number(((cfg.saveMatPctPerTier || 0) * tier).toFixed(2)),
      masterworkPct: Number(((cfg.masterworkPctPerTier || 0) * tier).toFixed(2)),
      healPct: Number(((cfg.healPctPerTier || 0) * tier).toFixed(2)),
      autoEatCdCutSec: Number(((cfg.autoEatCdCutSecPerTier || 0) * tier).toFixed(3)),
      autoEatEffPct: Number(((cfg.autoEatEffPctPerTier || 0) * tier).toFixed(2)),
    };
  }

  function getTotalRelicTiers() {
    const classes = DH.Data.RING_CLASSES || [];
    const maxPer = (DH.Balance.relics && DH.Balance.relics.maxTier) || 10;
    let total = 0;
    for (const c of classes) {
      total += (state.ringTiers && state.ringTiers[c.id]) || 0;
    }
    return { total, max: classes.length * maxPer };
  }

  function getCurrentGuildRank() {
    if (DH.Dungeon && typeof DH.Dungeon.getGuildRankInfo === 'function') {
      return DH.Dungeon.getGuildRankInfo().cur.rank || 1;
    }
    const completed = (state && state.contracts && state.contracts.completedCount) || 0;
    const ranks = (DH.Data && DH.Data.GUILD_RANKS) || [];
    let rank = 1;
    for (let i = 0; i < ranks.length; i++) {
      if (completed >= ranks[i].req) rank = ranks[i].rank;
    }
    return rank;
  }

  function getAutoEatTier(guildRankOverride) {
    const rank = typeof guildRankOverride === 'number' ? guildRankOverride : getCurrentGuildRank();
    const tiers = (DH.Balance.combat && DH.Balance.combat.autoEatTiers) || DH.Balance.autoEatTiers || [];
    let step = 0;
    for (let i = 0; i < tiers.length; i++) {
      if (rank >= tiers[i].guildRankReq) step = tiers[i].step;
    }
    return step;
  }

  function getAutoEatConfig(guildRankOverride) {
    const tiers = (DH.Balance.combat && DH.Balance.combat.autoEatTiers) || DH.Balance.autoEatTiers || [
      { step: 0, name: 'Manual', guildRankReq: 1, maxThresholdPct: 0, cooldownMs: 0, healEff: 1.0 },
    ];
    const step = getAutoEatTier(guildRankOverride);
    const tier = tiers.find((t) => t.step === step) || tiers[0];
    const nextTier = tiers.find((t) => t.step === step + 1) || null;
    const medicEff = getRingEffect('medic');
    const cutSec = medicEff.autoEatCdCutSec || 0;
    const effBonus = (medicEff.autoEatEffPct || 0) / 100;
    const effectiveCooldownMs = tier.cooldownMs > 0
      ? Math.max(1000, Math.round(tier.cooldownMs - cutSec * 1000))
      : 0;
    const healEff = tier.step > 0
      ? Math.min(1.0, Number((tier.healEff + effBonus).toFixed(4)))
      : tier.healEff;
    return {
      step: tier.step,
      name: tier.name,
      guildRankReq: tier.guildRankReq,
      maxThresholdPct: tier.maxThresholdPct,
      cooldownMs: tier.cooldownMs,
      effectiveCooldownMs,
      healEff,
      nextUnlockRank: nextTier ? nextTier.guildRankReq : null,
      nextName: nextTier ? nextTier.name : null,
    };
  }

  function getEffectiveAutoEatThreshold(guildRankOverride) {
    const cfg = getAutoEatConfig(guildRankOverride);
    if (cfg.step <= 0 || cfg.maxThresholdPct <= 0) return 0;
    const raw = (state && typeof state.autoEatThreshold === 'number') ? state.autoEatThreshold : 0;
    return Math.max(0, Math.min(cfg.maxThresholdPct / 100, raw));
  }

  function getAutoEatCooldownSec(guildRankOverride) {
    const cfg = getAutoEatConfig(guildRankOverride);
    if (cfg.step > 0 && cfg.effectiveCooldownMs > 0) {
      return Number((cfg.effectiveCooldownMs / 1000).toFixed(2));
    }
    const base = (DH.Balance.combat && DH.Balance.combat.autoEatCooldownSec) || 3.0;
    const cut = getRingEffect('medic').autoEatCdCutSec || 0;
    return Math.max(1.0, Number((base - cut).toFixed(2)));
  }

  function getRingUpgradeCost(classId) {
    const current = (state.ringTiers && state.ringTiers[classId]) || 0;
    const ec = DH.Balance.economy;
    return Math.round(ec.ringUpgradeBaseCost * Math.pow(ec.ringUpgradeGrowth, current));
  }

  function relinkMapDoors(map) {
    if (!map || !map.rooms) return;
    const rooms = map.rooms;
    const opp = { n: 's', s: 'n', e: 'w', w: 'e' };
    const seen = new Set();
    for (const k of Object.keys(rooms)) {
      const r = rooms[k];
      for (const dir of Object.keys(r.doors || {})) {
        const entry = r.doors[dir];
        const pairKey = [k, entry.toKey].sort().join('|');
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        const other = rooms[entry.toKey];
        if (other && other.doors && other.doors[opp[dir]]) {
          const merged = entry.ref.unlocked ? entry.ref : other.doors[opp[dir]].ref;
          entry.ref = merged;
          other.doors[opp[dir]].ref = merged;
        }
      }
    }
  }

  let hasLoaded = false;

  function save(opts = {}) {
    if (!hasLoaded || !state) return;
    if (idbRecoveryPending && !opts.force) return;
    try {
      if (!opts.force) {
        try {
          const existingRaw = localStorage.getItem(SAVE_KEY);
          if (existingRaw) {
            const existing = JSON.parse(existingRaw);
            if (existing && typeof existing === 'object' && existing.skills && !isFreshUntouched(existing)) {
              if (isFreshUntouched(state)) {
                console.warn('Blocked overwrite of existing save by fresh empty state.');
                return;
              }
              const existingTs = Number(existing.lastSavedAt) || 0;
              if (existingTs > lastSavedTs + 1500) {
                if (applyParsedSave(existing, false)) {
                  lastSavedTs = existingTs;
                  if (DH.UI && DH.UI.toast) DH.UI.toast('🔄 Synced newer save from another tab', 'info');
                  if (DH.UI && DH.UI.render) DH.UI.render();
                }
                return;
              }
            }
          }
        } catch (_) {}
      }
      if (!Number.isFinite(state.gold)) state.gold = 0;
      if (!Number.isFinite(state.tokens)) state.tokens = 0;
      const now = Date.now();
      state.lastSavedAt = now;
      lastSavedTs = now;
      const rawJson = JSON.stringify(state);
      localStorage.setItem(SAVE_KEY, rawJson);
      idbMirrorSave(rawJson, now);
      if (!isFreshUntouched(state) && now - lastAutoSnapshotAt >= 300000) {
        recordSaveSnapshot('Auto Checkpoint', false);
      }
    } catch (err) {
      storageBlocked = true;
      console.warn('Save failed:', err);
    }
  }

  function applyParsedSave(parsed, fromLegacy = false) {
    if (!parsed || typeof parsed !== 'object') return false;
      if (parsed.rewards) {
        const legacyAuraKey = ['daemon', 'heim_aura'].join('');
        if (parsed.rewards[legacyAuraKey]) {
          parsed.rewards.eldervale_aura = true;
          delete parsed.rewards[legacyAuraKey];
        }
      }
      const fresh = createInitialState();
      const migratedToolbelt = createDefaultToolbelt();
      if (parsed.toolbelt && typeof parsed.toolbelt === 'object') {
        for (const k of TOOL_SLOT_KEYS) {
          if (k in parsed.toolbelt) {
            migratedToolbelt[k] = parsed.toolbelt[k] ? migrateItemId(parsed.toolbelt[k]) : null;
          }
        }
        if (!('alembic' in parsed.toolbelt)) {
          const panId = migratedToolbelt.pan;
          migratedToolbelt.alembic = (typeof panId === 'string' && panId.startsWith('pan_'))
            ? `alembic_${panId.slice(4)}`
            : 'alembic_t1';
        }
      }

      const migratedLoadouts = Array.isArray(parsed.loadouts)
        ? Array.from({ length: MAX_LOADOUT_PRESETS }, (_, i) => {
            const p = parsed.loadouts[i];
            if (!p) return null;
            return { ...p, equipment: migrateEquipmentObj(p.equipment) };
          })
        : Array.from({ length: MAX_LOADOUT_PRESETS }, () => null);

      const hasExistingProgress = Boolean(
        (parsed.combat && parsed.combat.xp > 0) ||
        (parsed.records && (parsed.records.floorsCleared > 0 || parsed.records.totalKills > 0)) ||
        (parsed.hero && parsed.hero.created)
      );
      const migratedHero = {
        name: (parsed.hero && typeof parsed.hero.name === 'string') ? parsed.hero.name : (hasExistingProgress ? 'Eldervale Hero' : ''),
        crest: (parsed.hero && parsed.hero.crest) || (hasExistingProgress ? '🔥' : '🛡️'),
        classId: (parsed.hero && parsed.hero.classId) || 'vanguard',
        created: hasExistingProgress,
      };

      state = {
        ...fresh,
        ...parsed,
        version: 3,
        hero: migratedHero,
        combat: { ...fresh.combat, ...(parsed.combat || {}) },
        stats: { ...fresh.stats, ...(parsed.stats || {}) },
        skills: { ...fresh.skills, ...(parsed.skills || {}) },
        bank: parsed.bank ? migrateItemMap(parsed.bank) : fresh.bank,
        dungeonPack: parsed.dungeonPack ? migrateItemMap(parsed.dungeonPack) : fresh.dungeonPack,
        masterwork: migrateBoolOrNumMap(parsed.masterwork, false),
        craftPowerBonus: migrateBoolOrNumMap(parsed.craftPowerBonus, true),
        craftQuality: migrateBoolOrNumMap(parsed.craftQuality, true),
        blessingTiers: { ...fresh.blessingTiers, ...(parsed.blessingTiers || {}) },
        ringTiers: { ...fresh.ringTiers, ...(parsed.ringTiers || {}) },
        rewards: { ...fresh.rewards, ...(parsed.rewards || {}) },
        equipment: parsed.equipment ? migrateEquipmentObj(parsed.equipment) : null,
        teleportCharges: typeof parsed.teleportCharges === 'number'
          ? Math.max(0, Math.min(TELEPORT_MAX_CHARGES, parsed.teleportCharges))
          : fresh.teleportCharges,
        toolbelt: migratedToolbelt,
        garden: {
          unlockedPlots: (parsed.garden && parsed.garden.unlockedPlots) || 1,
          treeUnlocked: !!(parsed.garden && parsed.garden.treeUnlocked),
          tree2Unlocked: !!(parsed.garden && parsed.garden.tree2Unlocked),
          wellTier: (parsed.garden && parsed.garden.wellTier) || 0,
          scarecrowTier: (parsed.garden && parsed.garden.scarecrowTier) || 0,
          compost: {
            compost_1: (parsed.garden && parsed.garden.compost && parsed.garden.compost.compost_1) ?? 2,
            compost_2: (parsed.garden && parsed.garden.compost && parsed.garden.compost.compost_2) || 0,
            compost_3: (parsed.garden && parsed.garden.compost && parsed.garden.compost.compost_3) || 0,
          },
          selectedCompost: (parsed.garden && parsed.garden.selectedCompost) || 'none',
          plots: Array.isArray(parsed.garden && parsed.garden.plots)
            ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => parsed.garden.plots[i] || null)
            : [null, null, null, null, null, null, null, null],
          treePlot: (parsed.garden && parsed.garden.treePlot) || null,
          tree2Plot: (parsed.garden && parsed.garden.tree2Plot) || null,
        },
        contracts: {
          active: Array.isArray(parsed.contracts && parsed.contracts.active) ? parsed.contracts.active : [],
          available: Array.isArray(parsed.contracts && parsed.contracts.available) ? parsed.contracts.available : [],
          slots: (parsed.contracts && parsed.contracts.slots) || null,
          nextFreeRefreshAt: (parsed.contracts && parsed.contracts.nextFreeRefreshAt) || 0,
          completedCount: (parsed.contracts && parsed.contracts.completedCount) || 0,
        },
        autoEatThreshold: (() => {
          const raw = typeof parsed.autoEatThreshold === 'number' ? parsed.autoEatThreshold : fresh.autoEatThreshold;
          const completed = (parsed.contracts && parsed.contracts.completedCount) || 0;
          const ranks = (DH.Data && DH.Data.GUILD_RANKS) || [];
          let rank = 1;
          for (let i = 0; i < ranks.length; i++) {
            if (completed >= ranks[i].req) rank = ranks[i].rank;
          }
          const cfg = getAutoEatConfig(rank);
          return cfg.step <= 0 ? 0 : Math.max(0, Math.min(cfg.maxThresholdPct / 100, raw));
        })(),
        settings: { ...fresh.settings, ...(parsed.settings || {}) },
        tutorialsDone: (parsed.tutorialsDone && typeof parsed.tutorialsDone === 'object')
          ? { floor1: !!parsed.tutorialsDone.floor1, camp: !!parsed.tutorialsDone.camp }
          : { floor1: true, camp: true },
        tutorialStep: (parsed.tutorialStep && typeof parsed.tutorialStep === 'object')
          ? { floor1: Number(parsed.tutorialStep.floor1) || 0, camp: Number(parsed.tutorialStep.camp) || 0 }
          : { floor1: 0, camp: 0 },
        loadouts: migratedLoadouts,
        activeLoadoutIndex: typeof parsed.activeLoadoutIndex === 'number' ? parsed.activeLoadoutIndex : null,
        lockedItems: (parsed.lockedItems && typeof parsed.lockedItems === 'object') ? { ...parsed.lockedItems } : {},
        itemTags: (parsed.itemTags && typeof parsed.itemTags === 'object') ? { ...parsed.itemTags } : {},
        itemTagsMigrated: !!parsed.itemTagsMigrated,
        lastPackTemplate: (parsed.lastPackTemplate && typeof parsed.lastPackTemplate === 'object') ? { ...parsed.lastPackTemplate } : {},
        setup: { ...fresh.setup, ...(parsed.setup || {}), partySize: 1 },
        ui: { ...fresh.ui, ...(parsed.ui || {}) },
        records: { ...fresh.records, ...(parsed.records || {}) },
      };
      if (!Number.isFinite(state.gold)) state.gold = fresh.gold;
      if (!Number.isFinite(state.tokens)) state.tokens = fresh.tokens;
      if (!(parsed.combat && parsed.combat.rs3CurveMigrated)) {
        const oldXp = (state.combat && state.combat.xp) || 0;
        if (oldXp > 0 && DH.Data.legacyCombatXpForLevel) {
          let oldLv = 1;
          while (oldLv < 999 && oldXp >= DH.Data.legacyCombatXpForLevel(oldLv + 1)) oldLv++;
          const curBase = DH.Data.legacyCombatXpForLevel(oldLv);
          const nextBase = DH.Data.legacyCombatXpForLevel(oldLv + 1);
          const frac = Math.max(0, Math.min(1, (oldXp - curBase) / Math.max(1, nextBase - curBase)));
          const rsCur = DH.Data.combatXpForLevel(oldLv);
          const rsNext = DH.Data.combatXpForLevel(oldLv + 1);
          state.combat.xp = Math.floor(rsCur + frac * (rsNext - rsCur));
        }
        state.combat.rs3CurveMigrated = true;
      }
      delete state.binds;
      delete state.ringActiveClass;
      if (Array.isArray(state.loadouts)) {
        for (const p of state.loadouts) {
          if (p && 'ringClass' in p) delete p.ringClass;
        }
      }
      if (state.ui.townTab === 'binds') state.ui.townTab = 'loadout';
      if (state.run) {
        if (state.run.bag) state.run.bag = migrateItemMap(state.run.bag);
        if (state.run.equipment) state.run.equipment = migrateEquipmentObj(state.run.equipment);
      }
      if (!state.equipment) {
        state.equipment = createEmptyEquipment();
      }
      if (!parsed.mwInstanceMigrated) {
        const mwSet = new Set(Object.keys(state.masterwork || {}).filter((k) => !!state.masterwork[k]));
        if (mwSet.size > 0 && DH.Data && DH.Data.toMasterworkId) {
          const remapSlots = (obj) => {
            if (!obj || typeof obj !== 'object') return;
            for (const slot of Object.keys(obj)) {
              const id = obj[slot];
              if (id && mwSet.has(id)) obj[slot] = DH.Data.toMasterworkId(id);
            }
          };
          const remapCountMap = (mapObj, isBool = false) => {
            if (!mapObj || typeof mapObj !== 'object') return;
            for (const id of Object.keys(mapObj)) {
              if (!mwSet.has(id)) continue;
              const val = mapObj[id];
              const mwId = DH.Data.toMasterworkId(id);
              delete mapObj[id];
              if (isBool) mapObj[mwId] = !!(mapObj[mwId] || val);
              else mapObj[mwId] = (mapObj[mwId] || 0) + (Number(val) || 0);
            }
          };
          remapSlots(state.equipment);
          remapSlots(state.toolbelt);
          if (Array.isArray(state.loadouts)) {
            for (const p of state.loadouts) {
              if (p && p.equipment) remapSlots(p.equipment);
            }
          }
          remapCountMap(state.bank, false);
          remapCountMap(state.dungeonPack, false);
          remapCountMap(state.lockedItems, true);
          if (state.run) {
            remapSlots(state.run.equipment);
            remapCountMap(state.run.bag, false);
          }
        }
        state.masterwork = {};
      }
      state.mwInstanceMigrated = true;
      if (!parsed.craftQualityMigrated) {
        state.craftQuality = {};
      }
      state.craftQualityMigrated = true;
      if (!parsed.itemTagsMigrated) {
        if (!state.itemTags || typeof state.itemTags !== 'object') state.itemTags = {};
        for (const k of Object.keys(state.lockedItems || {})) {
          if (state.lockedItems[k] && !state.itemTags[k]) {
            state.itemTags[k] = 'keep';
          }
        }
        state.itemTagsMigrated = true;
      }
      if (state.itemTags && typeof state.itemTags === 'object') {
        for (const k of Object.keys(state.itemTags)) {
          const v = state.itemTags[k];
          if ((v !== 'keep' && v !== 'sell') || (v === 'sell' && isManualSellOnly(k))) {
            delete state.itemTags[k];
          }
        }
      }
      if (state.equipment.ammo === 'law_rune') {
        state.equipment.ammo = null;
      }
      if (state.run && state.run.equipment && state.run.equipment.ammo === 'law_rune') {
        state.run.equipment.ammo = null;
      }
      if (state.run && typeof state.run.teleportCharges !== 'number') {
        state.run.teleportCharges = Math.max(0, Math.min(TELEPORT_MAX_CHARGES, state.teleportCharges || 5));
      }
      if (state.run) ensureRunResources(state.run);
      if (state.altarBlessing && (!state.blessingTiers || !state.blessingTiers[state.altarBlessing])) {
        if (!state.blessingTiers) state.blessingTiers = { valor: 0, ward: 0, fortune: 0, craft: 0 };
        state.blessingTiers[state.altarBlessing] = 1;
      }
      enforceHandedRules(state.equipment, (id) => { state.bank[id] = (state.bank[id] || 0) + 1; });
      enforcePackLimits();
      if (state.run && state.run.equipment && state.run.bag) {
        enforceHandedRules(state.run.equipment, (id) => { state.run.bag[id] = (state.run.bag[id] || 0) + 1; });
      }
      if (state.activeLoadoutIndex === null && state.rewards.loadout_slot_1) {
        state.activeLoadoutIndex = 0;
      }
      if (typeof parsed.maxComplexityUnlocked !== 'number') {
        const cleared = (parsed.records && parsed.records.floorsCleared) || 0;
        state.maxComplexityUnlocked = Math.min(6, Math.max(1, 1 + cleared));
      }
      if (state.setup.complexity > state.maxComplexityUnlocked) {
        state.setup.complexity = state.maxComplexityUnlocked;
      }
      if (state.run && state.run.map) relinkMapDoors(state.run.map);
      recomputeUnlockedFloors();
      if (fromLegacy) {
        save();
        localStorage.removeItem(LEGACY_SAVE_KEY);
      }
      return true;
  }

  function load() {
    hasLoaded = true;
    needsIdbRecovery = false;
    idbRecoveryPending = false;
    try {
      let raw = localStorage.getItem(SAVE_KEY);
      let fromLegacy = false;
      if (!raw) {
        raw = localStorage.getItem(LEGACY_SAVE_KEY);
        if (raw) fromLegacy = true;
      }
      if (!raw) {
        needsIdbRecovery = true;
        idbRecoveryPending = true;
        return;
      }
      const parsed = JSON.parse(raw);
      if (!applyParsedSave(parsed, fromLegacy)) {
        needsIdbRecovery = true;
        idbRecoveryPending = true;
        return;
      }
      lastSavedTs = Number(state.lastSavedAt) || Date.now();
      lastSnapshotSig = getSnapshotSig(state);
    } catch (err) {
      storageBlocked = true;
      console.warn('Load failed, checking backup:', err);
      needsIdbRecovery = true;
      idbRecoveryPending = true;
    }
  }

  function restoreFromIndexedDb() {
    return Promise.all([idbReadBackup(), idbReadHistory()]).then(([rec, idbHist]) => {
      // Merge IndexedDB & localStorage histories safely so neither side loses snapshots
      const localHist = readLocalHistory();
      const map = new Map();
      for (const e of [...(Array.isArray(idbHist) ? idbHist : []), ...localHist]) {
        if (e && e.id && e.raw && !map.has(e.id)) map.set(e.id, e);
      }
      const merged = Array.from(map.values())
        .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
        .slice(0, MAX_HISTORY_SLOTS);
      if (merged.length > 0) writeHistory(merged);

      if (!needsIdbRecovery) {
        idbRecoveryPending = false;
        return false;
      }

      const candidates = [];
      if (rec && rec.raw) {
        try {
          const p = JSON.parse(rec.raw);
          if (p && typeof p === 'object' && p.skills) {
            candidates.push({ parsed: p, savedAt: Number(rec.savedAt) || Number(p.lastSavedAt) || 0 });
          }
        } catch (_) {}
      }
      for (const h of merged) {
        try {
          const p = JSON.parse(h.raw);
          if (p && typeof p === 'object' && p.skills) {
            candidates.push({ parsed: p, savedAt: Number(h.savedAt) || Number(p.lastSavedAt) || 0 });
          }
        } catch (_) {}
      }

      if (candidates.length === 0) {
        idbRecoveryPending = false;
        return false;
      }

      candidates.sort((a, b) => {
        const diff = getProgressScore(b.parsed) - getProgressScore(a.parsed);
        return diff !== 0 ? diff : b.savedAt - a.savedAt;
      });
      const best = candidates[0];
      const ok = applyParsedSave(best.parsed, false);
      if (ok) {
        needsIdbRecovery = false;
        idbRecoveryPending = false;
        const now = Number(best.parsed.lastSavedAt) || best.savedAt || Date.now();
        state.lastSavedAt = now;
        lastSavedTs = now;
        localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        return true;
      }
      idbRecoveryPending = false;
      return false;
    }).catch((err) => {
      console.warn('IndexedDB restore failed:', err);
      idbRecoveryPending = false;
      return false;
    });
  }

  function createHero({ name, crest, classId }) {
    const cleanName = String(name || '').trim().slice(0, 18) || 'Adventurer';
    const validCrest = crest || '🛡️';
    const cid = ['vanguard', 'pathfinder', 'arcanist'].includes(classId) ? classId : 'vanguard';
    const isFresh = !state.hero?.created && (state.combat.xp || 0) === 0 && (state.records.floorsCleared || 0) === 0;

    state.hero = { name: cleanName, crest: validCrest, classId: cid, created: true };

    if (isFresh) {
      if (cid === 'vanguard') {
        state.equipment.weapon = 'melee_wep_t1';
        state.equipment.body = 'melee_arm_t1';
        state.equipment.ammo = null;
        state.stats.str += 2;
        state.stats.con += 1;
      } else if (cid === 'pathfinder') {
        state.equipment.weapon = 'ranged_wep_t1';
        state.equipment.body = 'ranged_arm_t1';
        state.equipment.ammo = 'arrows_t1';
        state.bank.arrows_t1 = (state.bank.arrows_t1 || 0) + 60;
        state.stats.per += 2;
        state.stats.atk += 1;
      } else if (cid === 'arcanist') {
        state.equipment.weapon = 'magic_wep_t1';
        state.equipment.body = 'magic_arm_t1';
        state.equipment.ammo = 'runes_t1';
        state.bank.runes_t1 = (state.bank.runes_t1 || 0) + 60;
        state.stats.int += 2;
        state.stats.atk += 1;
      }
    }

    save();
    return state.hero;
  }

  function updateHeroProfile({ name, crest }) {
    if (!state.hero) state.hero = { name: 'Adventurer', crest: '🛡️', classId: 'vanguard', created: true };
    const cleanName = String(name || '').trim().slice(0, 18);
    if (cleanName) state.hero.name = cleanName;
    if (crest) state.hero.crest = crest;
    state.hero.created = true;
    save();
    return state.hero;
  }

  function hardReset() {
    if (hasLoaded && state && !isFreshUntouched(state)) {
      recordSaveSnapshot('Pre-Reset Backup', true);
    }
    try { localStorage.removeItem(SAVE_KEY); } catch (_) { storageBlocked = true; }
    idbClearBackup();
    state = createInitialState();
    hasLoaded = true;
    needsIdbRecovery = false;
    idbRecoveryPending = false;
    lastSavedTs = 0;
    lastSnapshotSig = '';
    save({ force: true });
  }

  function ensureRunResources(run) {
    if (!run || typeof run !== 'object') return run;
    const resCfg = (DH.Balance && DH.Balance.combat && DH.Balance.combat.resources) || {};
    const maxRage = (resCfg.melee && resCfg.melee.max) || 100;
    const maxFocus = (resCfg.ranged && resCfg.ranged.max) || 100;
    if (typeof run.maxRage !== 'number' || run.maxRage <= 0) run.maxRage = maxRage;
    if (typeof run.rage !== 'number' || !Number.isFinite(run.rage)) {
      run.rage = Math.round(run.maxRage * ((resCfg.melee && resCfg.melee.startPct) || 0));
    }
    if (typeof run.maxFocus !== 'number' || run.maxFocus <= 0) run.maxFocus = maxFocus;
    if (typeof run.focus !== 'number' || !Number.isFinite(run.focus)) {
      run.focus = Math.round(run.maxFocus * ((resCfg.ranged && resCfg.ranged.startPct) ?? 1));
    }
    run.rage = Math.max(0, Math.min(run.maxRage, run.rage));
    run.focus = Math.max(0, Math.min(run.maxFocus, run.focus));
    return run;
  }

  function devMaxAllSkillsAndStats() {
    const xp99 = DH.Data.xpForLevel(99);
    if (!state.combat) state.combat = { xp: 0, statPoints: 0, rs3CurveMigrated: true };
    state.combat.xp = xp99;

    if (!state.skills) state.skills = {};
    for (const skId of ['gathering', 'artisan', 'dungeoneering']) {
      if (!state.skills[skId]) state.skills[skId] = { xp: 0 };
      state.skills[skId].xp = xp99;
    }

    state.stats = { atk: 99, str: 99, con: 99, int: 99, per: 99 };

    if (state.run) {
      ensureRunResources(state.run);
      if (DH.Combat && DH.Combat.getPlayerStats) {
        DH.Combat.getPlayerStats(state.run);
      } else {
        const b = getStatBonuses();
        state.run.maxHp = Math.max(state.run.maxHp || 0, b.baseMaxHp || 100);
        state.run.maxMana = Math.max(state.run.maxMana || 0, b.maxMana || 50);
      }
      state.run.hp = state.run.maxHp;
      state.run.mana = state.run.maxMana;
      state.run.rage = 0;
      state.run.focus = state.run.maxFocus;
    }

    save({ force: true });
  }

  function exportSave() {
    return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  }

  function previewImportSave(code) {
    const clean = String(code || '').trim();
    if (!clean) throw new Error('Please paste a Base64 save string.');
    const json = decodeURIComponent(escape(atob(clean)));
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || !parsed.skills || !parsed.combat) {
      throw new Error('Invalid save structure or missing character data.');
    }
    return {
      code: clean,
      heroName: (parsed.hero && parsed.hero.name) || 'Adventurer',
      combatLvl: DH.Data.combatLevelForXp((parsed.combat && parsed.combat.xp) || 0),
      highestFloor: parsed.highestFloorUnlocked || 1,
      prestige: parsed.prestige || 0,
      lastSavedAt: parsed.lastSavedAt || null,
    };
  }

  function importSave(code) {
    const preview = previewImportSave(code);
    const json = decodeURIComponent(escape(atob(preview.code)));
    const parsed = JSON.parse(json);
    if (hasLoaded && state && !isFreshUntouched(state)) {
      recordSaveSnapshot('Pre-Import Backup', true);
    }
    let stored = false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
      stored = true;
    } catch (_) {
      storageBlocked = true;
    }
    idbMirrorSave(JSON.stringify(parsed), parsed.lastSavedAt || Date.now());
    if (stored) {
      load();
    } else {
      applyParsedSave(parsed, false);
    }
    save({ force: true });
    recordSaveSnapshot('Imported Save', true);
    return preview;
  }

  function getReadyContractsCount() {
    if (!state || !state.contracts || !Array.isArray(state.contracts.active)) return 0;
    const bank = state.bank || {};
    let ready = 0;
    for (const c of state.contracts.active) {
      if (!c) continue;
      if (c.kind === 'deliver') {
        if ((bank[c.reqItemId] || 0) >= c.reqQty) ready += 1;
      } else if (c.kind === 'bounty') {
        if ((c.progress || 0) >= c.target) ready += 1;
      }
    }
    return ready;
  }

  function getCraftQualityOdds(tier, artLvl, bonusChance = 0) {
    const q = DH.Balance.quality;
    const t = Math.max(1, Math.min(8, Math.round(tier || 1)));
    const rule = q.tierRules[t] || q.tierRules[1];
    const lv = artLvl != null ? artLvl : getSkillLevel('artisan');
    const bonus = Math.max(0, Number(bonusChance) || 0);

    let master = 0;
    if (lv >= rule.masterUnlockLv) {
      const span = Math.max(1, rule.masterCapLv - rule.masterUnlockLv);
      const frac = Math.max(0, Math.min(1, (lv - rule.masterUnlockLv) / span));
      const baseMaster = q.masterBaseStart + (q.masterBaseCap - q.masterBaseStart) * frac;
      master = Math.min(q.masterMaxCap, baseMaster + bonus);
    }

    let apprentice = 0;
    if (lv >= rule.appUnlockLv) {
      const appSpan = Math.max(1, rule.masterCapLv - rule.appUnlockLv);
      const appFrac = Math.max(0, Math.min(1, (lv - rule.appUnlockLv) / appSpan));
      let rawApp = q.appBaseStart + (q.appBaseCap - q.appBaseStart) * appFrac;
      if (lv < rule.masterUnlockLv) {
        rawApp += bonus * q.appBonusWeight;
      }
      apprentice = Math.max(0, Math.min(rawApp, 1 - master));
    }

    const novice = Math.max(0, 1 - master - apprentice);
    return {
      tier: t,
      rule,
      novice: Number(novice.toFixed(4)),
      apprentice: Number(apprentice.toFixed(4)),
      master: Number(master.toFixed(4)),
      masterLocked: lv < rule.masterUnlockLv,
    };
  }

  function rollCraftQuality(tier, artLvl, bonusChance = 0, rng = Math.random) {
    const odds = getCraftQualityOdds(tier, artLvl, bonusChance);
    const r = rng();
    if (r < odds.master) return 'master';
    if (r < odds.master + odds.apprentice) return 'apprentice';
    return 'novice';
  }

  DH.State = {
    STAT_POINTS_PER_COMBAT_LEVEL,
    GEAR_SLOTS,
    STAT_GEAR_SLOTS,
    TOOL_SLOT_KEYS,
    createEmptyEquipment,
    createDefaultToolbelt,
    migrateItemId,
    getToolEffectiveStats,
    getActiveToolForDiscipline,
    getActiveArtisanToolForCategory,
    getCraftBonuses,
    getCraftQualityOdds,
    rollCraftQuality,
    isTwoHanded,
    getSetSynergy,
    enforceHandedRules,
    getEquippedRingEffects,
    get: getState,
    diminishing,
    getActionTime,
    getEquippedGearIds,
    getItemGearBonus,
    getGearStatsSummary,
    getEffectiveStats,
    getStatBonuses,
    getSkillLevel,
    getPlayerLevel,
    getCombatLevel,
    getDungeonLevel,
    getEffectiveSkillLevel,
    addCombatXp,
    addSkillXp,
    allocateStat,
    addBankItem,
    removeBankItem,
    getMaxPackSlots,
    getMaxPackStack,
    getPackStackLimit,
    getMaxLoadoutPresets,
    isTrashItem,
    isManualSellOnly,
    getItemTag,
    setItemTag,
    isSellTaggedBankItem,
    getSellTaggedBankIds,
    isItemLocked,
    toggleItemLock,
    savePackTemplate,
    enforcePackLimits,
    getMaxTeleportCharges,
    chargeTeleporter,
    isLoadoutUnlocked,
    isComplexityUnlocked,
    isFloorUnlocked,
    recomputeUnlockedFloors,
    getCompletedFloorCount,
    resetPrestige,
    getHighestUnlockedMaterialTier,
    getMerchantMaxMatTier,
    getDynamicMerchantStock,
    getMaxFarmPlots,
    getGardenReadyCount,
    getReadyContractsCount,
    getBlessingTier,
    getBlessingUpgradeCost,
    getBlessingBonus,
    getRingBonus,
    getRingEffect,
    getTotalRelicTiers,
    getAutoEatTier,
    getAutoEatConfig,
    getEffectiveAutoEatThreshold,
    getAutoEatCooldownSec,
    getRingUpgradeCost,
    save,
    load,
    restoreFromIndexedDb,
    recordSaveSnapshot,
    getSaveHistory,
    restoreSnapshot,
    exportSnapshotBase64,
    syncFromStorageEvent,
    createHero,
    updateHeroProfile,
    hardReset,
    ensureRunResources,
    devMaxAllSkillsAndStats,
    exportSave,
    previewImportSave,
    importSave,
    isStorageBlocked: () => storageBlocked,
  };
})(window.Eldervale);
