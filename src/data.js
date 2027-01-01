// ============================================================================
// Eldervale Expedition — Static Game Data (Base Camp + Dungeon + 5 Stats)
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  // --- Authentic RS3 1–120 XP Table ---
  const XP_TABLE = [0, 0];
  let acc = 0;
  for (let lvl = 1; lvl < 120; lvl++) {
    acc += Math.floor(lvl + 300 * Math.pow(2, lvl / 7));
    XP_TABLE.push(Math.floor(acc / 4));
  }

  function levelForXp(xp, maxLevel = 99) {
    let lo = 1;
    let hi = Math.min(maxLevel, 120);
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (xp >= XP_TABLE[mid]) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function xpForLevel(lvl) {
    return XP_TABLE[Math.max(1, Math.min(120, lvl))] || 0;
  }

  // Legacy Combat Level XP curve (used only for one-time save migration to RS3 curve)
  function legacyCombatXpForLevel(lvl) {
    if (lvl <= 1) return 0;
    const bx = DH.Balance.xp;
    return Math.floor(bx.combatCurveBase * Math.pow(lvl - 1, bx.combatCurveExp) + bx.combatCurveLinear * (lvl - 1));
  }

  // Combat Level XP curve (unified with RS3 XP_TABLE; extends formula cleanly above Lv.120)
  function combatXpForLevel(lvl) {
    if (lvl <= 1) return 0;
    if (lvl <= 120) return XP_TABLE[lvl];
    let xp = XP_TABLE[120];
    for (let l = 120; l < lvl; l++) {
      xp += Math.floor((l + 300 * Math.pow(2, l / 7)) / 4);
    }
    return xp;
  }

  function combatLevelForXp(xp) {
    let lvl = 1;
    while (lvl < 999 && xp >= combatXpForLevel(lvl + 1)) {
      lvl++;
    }
    return lvl;
  }

  // --- The 5 Unbounded Stats & Diminishing Return Constants ---
  const STAT_DEFS = [
    {
      id: 'atk',
      name: 'ATK',
      fullName: 'Attack',
      icon: '🎯',
      combatDesc: 'Accuracy & Crit chance (DR)',
      gatherDesc: 'Double gathering-speed crit chance (DR)',
      artisanDesc: 'Masterwork (+15% stats) craft chance (DR)',
    },
    {
      id: 'str',
      name: 'STR',
      fullName: 'Strength',
      icon: '💪',
      combatDesc: 'Linear Melee Max Hit',
      gatherDesc: 'Faster Mining/Woodcutting + bonus ore/logs',
      artisanDesc: 'Faster Smithing/Woodworking + bonus gear power',
    },
    {
      id: 'con',
      name: 'CON',
      fullName: 'Constitution',
      icon: '❤️',
      combatDesc: 'Max HP (100 + CON×10) & Defence',
      gatherDesc: 'Reduced dungeon trap & hazard damage',
      artisanDesc: 'Stronger food healing & longer potion duration',
    },
    {
      id: 'int',
      name: 'INT',
      fullName: 'Intelligence',
      icon: '🧠',
      combatDesc: 'Linear Magic damage & Max Mana (20 + INT×5)',
      gatherDesc: 'Bonus Gathering XP gain',
      artisanDesc: 'Faster Cooking/Alchemy + save materials chance',
    },
    {
      id: 'per',
      name: 'PER',
      fullName: 'Perception',
      icon: '👁️',
      combatDesc: 'Linear Ranged damage & Evasion (dodge)',
      gatherDesc: 'Faster Fishing/Foraging + rare drop/key chance',
      artisanDesc: '2× Extra output chance on consumables (food & potions)',
    },
  ];

  // --- Always-Active 8-Slot Toolbelt (4 Gathering + 4 Artisan Tools) ---
  const TOOL_SLOTS = [
    { key: 'pickaxe', kind: 'gathering', discipline: 'mining',      name: 'Pickaxe',     icon: '⛏️', activity: 'Mining' },
    { key: 'hatchet', kind: 'gathering', discipline: 'woodcutting', name: 'Hatchet',     icon: '🪓', activity: 'Woodcutting' },
    { key: 'rod',     kind: 'gathering', discipline: 'fishing',     name: 'Fishing Rod', icon: '🎣', activity: 'Fishing' },
    { key: 'sickle',  kind: 'gathering', discipline: 'foraging',    name: 'Sickle',      icon: '🌿', activity: 'Foraging' },
    { key: 'hammer',  kind: 'artisan',   discipline: 'smithing',    name: 'Hammer',      icon: '🔨', activity: 'Smithing' },
    { key: 'knife',   kind: 'artisan',   discipline: 'woodworking', name: 'Knife',       icon: '🔪', activity: 'Wood/Fletch' },
    { key: 'pan',     kind: 'artisan',   discipline: 'cooking',     name: 'Pan',         icon: '🍳', activity: 'Cooking' },
    { key: 'alembic', kind: 'artisan',   discipline: 'alchemy',     name: 'Alembic',     icon: '⚗️', activity: 'Alch/Magic' },
  ];

  // --- Unified Skills (Gathering 1-99, Artisan 1-99, Dungeoneering 1-120) ---
  const SKILLS = [
    {
      id: 'gathering',
      name: 'Gathering',
      icon: '⛏️',
      maxLevel: 99,
      countsInPlayerLevel: true,
      desc: 'Covers Mining, Woodcutting, Fishing & Foraging. Unlocks higher dungeon resource tiers.',
    },
    {
      id: 'artisan',
      name: 'Artisan',
      icon: '🔨',
      maxLevel: 99,
      countsInPlayerLevel: true,
      desc: 'Covers Smithing, Fletching/Woodworking, Cooking & Alchemy. Unlocks higher-tier recipes.',
    },
    {
      id: 'dungeoneering',
      name: 'Expedition',
      icon: '🧭',
      maxLevel: 120,
      countsInPlayerLevel: false,
      desc: 'Unlocks Eldervale floors (1–60), Prestige & Quartermaster rewards.',
    },
  ];

  // --- 6 Original Eldervale Zones across 60 Floors ---
  const THEMES = [
    {
      id: 'frozen',
      name: 'Glacial Depths',
      icon: '❄️',
      minFloor: 1,
      maxFloor: 11,
      rareMat: 'frost_shard',
      desc: 'Frozen caverns of frost knights, rime weavers, and ice wisps.',
      monsters: [
        { id: 'ice_warrior', name: 'Frost Knight', icon: '🧊', style: 'melee', bodyType: 'humanoid' },
        { id: 'frost_spider', name: 'Rime Weaver', icon: '🕷️', style: 'ranged', bodyType: 'beast' },
        { id: 'icefiend', name: 'Ice Wisp', icon: '❄️', style: 'magic', bodyType: 'undead_eldritch' },
        { id: 'thrower_troll', name: 'Crag Troll', icon: '🧌', style: 'ranged', bodyType: 'humanoid' },
        { id: 'forgotten_warrior', name: 'Lost Footman', icon: '⚔️', style: 'melee', bodyType: 'humanoid' },
      ],
      bosses: [
        {
          id: 'gluttonous_behemoth',
          name: 'Ravenous Yeti',
          icon: '🐗',
          style: 'melee',
          bodyType: 'beast',
          mechanicName: 'Ravenous Feast',
          mechanicPrompt: 'The Yeti lunges toward a frozen meat pile to restore its health!',
          mechanicAction: '🛡️ Block Feast!',
          mechanicSuccess: 'You cut off the Yeti from the meat pile — heal interrupted!',
          mechanicFail: 'The Yeti devoured its rations and healed 16% HP!',
          failEffect: 'heal',
        },
        {
          id: 'tokash',
          name: 'Valkor the Frostwarden',
          icon: '🥶',
          style: 'magic',
          bodyType: 'humanoid',
          mechanicName: 'Deep Freeze',
          mechanicPrompt: 'Valkor is encasing the chamber in lethal glacial spires!',
          mechanicAction: '🔥 Shatter Ice Spires!',
          mechanicSuccess: 'You shattered the ice spires before the blast!',
          mechanicFail: 'Glacial spires erupted for heavy frost damage!',
          failEffect: 'damage',
        },
      ],
    },
    {
      id: 'abandoned1',
      name: 'Sunken Ruins',
      icon: '🏚️',
      minFloor: 12,
      maxFloor: 17,
      rareMat: 'dungeon_core',
      desc: 'Crumbling stone vaults haunted by lost soldiers and stone colossi.',
      monsters: [
        { id: 'zombie', name: 'Crypt Walker', icon: '🧟', style: 'melee', bodyType: 'undead_eldritch' },
        { id: 'forgotten_ranger', name: 'Ruin Marksman', icon: '🏹', style: 'ranged', bodyType: 'humanoid' },
        { id: 'forgotten_mage', name: 'Ruin Arcanist', icon: '🧙', style: 'magic', bodyType: 'humanoid' },
        { id: 'giant_skeleton', name: 'Bone Goliath', icon: '💀', style: 'melee', bodyType: 'undead_eldritch' },
        { id: 'shade', name: 'Hollow Shade', icon: '👻', style: 'magic', bodyType: 'undead_eldritch' },
      ],
      bosses: [
        {
          id: 'stomp',
          name: 'Granite Titan',
          icon: '🗿',
          style: 'melee',
          bodyType: 'construct',
          mechanicName: 'Runic Crystals',
          mechanicPrompt: 'The Titan hurled glowing runestones across the floor before its quake!',
          mechanicAction: '💎 Seat Crystals!',
          mechanicSuccess: 'Crystals seated! The Granite Titan is vulnerable and stunned!',
          mechanicFail: 'The Titan absorbed the loose crystals, healing & smashing the floor!',
          failEffect: 'both',
        },
        {
          id: 'luminescent_icefiend',
          name: 'Prismatic Wisp',
          icon: '💠',
          style: 'magic',
          bodyType: 'undead_eldritch',
          mechanicName: 'Icicle Barrage',
          mechanicPrompt: 'Razor crystal shards lock onto your position!',
          mechanicAction: '💨 Sprint & Evade!',
          mechanicSuccess: 'You dashed clean past the crystal barrage!',
          mechanicFail: 'Razor crystals struck you for heavy damage!',
          failEffect: 'damage',
        },
      ],
    },
    {
      id: 'furnished',
      name: 'Gilded Halls',
      icon: '🕯️',
      minFloor: 18,
      maxFloor: 29,
      rareMat: 'dungeon_core',
      desc: 'Once-grand halls lined with tapestries, braziers, and dark sentinels.',
      monsters: [
        { id: 'anim_book', name: 'Grimoire Mimic', icon: '📕', style: 'magic', bodyType: 'construct' },
        { id: 'merc_adventurer', name: 'Sellsword Revenant', icon: '🗡️', style: 'melee', bodyType: 'humanoid' },
        { id: 'pyrefiend', name: 'Cinder Wisp', icon: '🔥', style: 'magic', bodyType: 'undead_eldritch' },
        { id: 'hobgoblin', name: 'Goblin Geomancer', icon: '👹', style: 'ranged', bodyType: 'humanoid' },
        { id: 'hellhound', name: 'Ashen Hound', icon: '🐺', style: 'melee', bodyType: 'beast' },
      ],
      bosses: [
        {
          id: 'night_gazer',
          name: 'Umbral Watcher',
          icon: '👁️',
          style: 'magic',
          bodyType: 'undead_eldritch',
          mechanicName: 'Snuffed Braziers',
          mechanicPrompt: 'The Watcher snuffed the four light braziers — its gaze grows lethal!',
          mechanicAction: '🔥 Relight Braziers!',
          mechanicSuccess: 'Braziers ablaze! The Umbral Watcher takes bonus damage!',
          mechanicFail: 'Engulfed in darkness — blinding blast dealt heavy damage!',
          failEffect: 'damage',
        },
        {
          id: 'skeletal_horde',
          name: 'Bone Legion',
          icon: '☠️',
          style: 'ranged',
          bodyType: 'undead_eldritch',
          mechanicName: 'Crypt Tunnels',
          mechanicPrompt: 'Reinforcements pour out of the fractured wall tunnels!',
          mechanicAction: '🧱 Collapse Tunnels!',
          mechanicSuccess: 'Tunnels sealed — the legion weakens!',
          mechanicFail: 'Fresh skeletons rallied and restored legion HP!',
          failEffect: 'heal',
        },
      ],
    },
    {
      id: 'abandoned2',
      name: 'Blighted Catacombs',
      icon: '🕸️',
      minFloor: 30,
      maxFloor: 35,
      rareMat: 'occult_essence',
      desc: 'Overgrown lower catacombs corrupted by shadow-forged magic.',
      monsters: [
        { id: 'shadow_spider', name: 'Gloom Stalker', icon: '🕷️', style: 'ranged', bodyType: 'beast' },
        { id: 'brute', name: 'Crypt Brute', icon: '🦍', style: 'melee', bodyType: 'beast' },
        { id: 'necromancer', name: 'Dread Necromancer', icon: '🧛', style: 'magic', bodyType: 'humanoid' },
        { id: 'flesh_spoiler', name: 'Blight Crawler', icon: '🪲', style: 'melee', bodyType: 'beast' },
        { id: 'mystic_guard', name: 'Phantom Archer', icon: '🎯', style: 'ranged', bodyType: 'undead_eldritch' },
      ],
      bosses: [
        {
          id: 'shadow_forger',
          name: 'Eclipsed Forgeguard',
          icon: '🌑',
          style: 'magic',
          bodyType: 'construct',
          mechanicName: 'Blinding Nova',
          mechanicPrompt: 'The Forgeguard charges a blinding nova across the open arena!',
          mechanicAction: '🏛️ Hide Behind Pillar!',
          mechanicSuccess: 'Safe behind the pillar! You counter-attack cleanly!',
          mechanicFail: 'Caught in the blinding nova — massive damage!',
          failEffect: 'damage',
        },
        {
          id: 'cursebearer',
          name: 'Plaguewarden',
          icon: '🩸',
          style: 'melee',
          bodyType: 'undead_eldritch',
          mechanicName: 'Wither Hex',
          mechanicPrompt: 'Dark hex stacks are draining your vitality!',
          mechanicAction: '⛲ Cleanse at Font!',
          mechanicSuccess: 'Hex purged at the cleansing font!',
          mechanicFail: 'The hex detonated and healed the Plaguewarden!',
          failEffect: 'both',
        },
      ],
    },
    {
      id: 'occult',
      name: 'Eldritch Sanctum',
      icon: '🔮',
      minFloor: 36,
      maxFloor: 47,
      rareMat: 'occult_essence',
      desc: 'Eldritch sanctuaries of abyssal fiends, liches, and crackling ritual circles.',
      monsters: [
        { id: 'lesser_demon', name: 'Abyssal Fiend', icon: '😈', style: 'melee', bodyType: 'undead_eldritch' },
        { id: 'bloodveld', name: 'Flesh Horror', icon: '👾', style: 'melee', bodyType: 'beast' },
        { id: 'infernal_mage', name: 'Infernal Warlock', icon: '🔮', style: 'magic', bodyType: 'humanoid' },
        { id: 'soulgazer', name: 'Void Gaze', icon: '👁️‍🗨️', style: 'ranged', bodyType: 'undead_eldritch' },
        { id: 'reborn_mage', name: 'Arcane Revenant', icon: '⚡', style: 'magic', bodyType: 'undead_eldritch' },
      ],
      bosses: [
        {
          id: 'necrolord',
          name: 'Dread Lich',
          icon: '💀',
          style: 'magic',
          bodyType: 'undead_eldritch',
          mechanicName: 'Bone Ritual',
          mechanicPrompt: 'The Dread Lich channels dark runes to raise skeletal mages!',
          mechanicAction: '⚡ Disrupt Ritual!',
          mechanicSuccess: 'Ritual broken! The Dread Lich is stunned!',
          mechanicFail: 'Summoned mages barraged you and mended the Dread Lich!',
          failEffect: 'both',
        },
        {
          id: 'yklagor',
          name: 'Voltaris the Stormlord',
          icon: '⛈️',
          style: 'magic',
          bodyType: 'undead_eldritch',
          mechanicName: 'Tempest Slam',
          mechanicPrompt: 'Lightning arcs violently across the entire sanctuary!',
          mechanicAction: '🛡️ Take Pillar Cover!',
          mechanicSuccess: 'You sheltered behind the pillar as lightning roared past!',
          mechanicFail: 'Tempest shockwave dealt heavy AoE damage!',
          failEffect: 'damage',
        },
      ],
    },
    {
      id: 'warped',
      name: 'Rift Abyss',
      icon: '🌀',
      minFloor: 48,
      maxFloor: 60,
      rareMat: 'warped_crystal',
      desc: 'The deepest rift beneath Eldervale where space, time, and power fracture.',
      monsters: [
        { id: 'edimmu', name: 'Soul Wraith', icon: '👻', style: 'magic', bodyType: 'undead_eldritch' },
        { id: 'kalgerion', name: 'Rift Demon', icon: '👹', style: 'melee', bodyType: 'undead_eldritch' },
        { id: 'warped_gulega', name: 'Phase Stalker', icon: '🦎', style: 'ranged', bodyType: 'beast' },
        { id: 'frost_dragon', name: 'Abyssal Drake', icon: '🐉', style: 'magic', bodyType: 'beast' },
        { id: 'primal_guard', name: 'Grimsteel Sentinel', icon: '🛡️', style: 'melee', bodyType: 'construct' },
      ],
      bosses: [
        {
          id: 'blink',
          name: 'Vex the Phaseblade',
          icon: '💨',
          style: 'ranged',
          bodyType: 'humanoid',
          mechanicName: 'Rift Dash',
          mechanicPrompt: 'Vex vanishes into a rift and sprints straight down the lane!',
          mechanicAction: '🪨 Raise Pillar!',
          mechanicSuccess: 'SMACK! Vex crashed into the pillar and is stunned!',
          mechanicFail: 'Vex dashed straight through you for heavy damage!',
          failEffect: 'damage',
        },
        {
          id: 'kalger',
          name: 'Malakor the Warlord',
          icon: '🔥',
          style: 'melee',
          bodyType: 'humanoid',
          mechanicName: "Warlord's Arsenal",
          mechanicPrompt: 'Malakor roars and draws a devastating Grimsteel greatsword!',
          mechanicAction: '⚔️ Counter Stance!',
          mechanicSuccess: "You parried Malakor's assault and broke his guard!",
          mechanicFail: 'Malakor unleashed a brutal warcry combo!',
          failEffect: 'both',
        },
      ],
    },
  ];

  function getThemeForFloor(floor) {
    return THEMES.find((t) => floor >= t.minFloor && floor <= t.maxFloor) || THEMES[0];
  }

  function getFloorUnlockLevel(floor) {
    if (floor <= 1) return 1;
    return Math.max(1, (floor - 1) * 2 - 1);
  }

  // --- Dungeon Sizes (4x4, 4x8, 8x8) ---
  const SIZES = {
    small: { id: 'small', name: 'Small', cols: 4, rows: 4, minRooms: 10, maxRooms: 16, xpBonusPct: 0, desc: '4×4 grid • 10–16 rooms • +0% XP' },
    medium: { id: 'medium', name: 'Medium', cols: 4, rows: 8, minRooms: 23, maxRooms: 32, xpBonusPct: 250, desc: '4×8 grid • 23–32 rooms • +250% XP' },
    large: { id: 'large', name: 'Large', cols: 8, rows: 8, minRooms: 50, maxRooms: 64, xpBonusPct: 500, desc: '8×8 grid • 50–64 rooms • +500% XP (Requires C6)' },
  };

  // --- Complexity Tiers (C1–C6, progressively unlocked by clearing floors!) ---
  const COMPLEXITIES = [
    { level: 1, tierLabel: 'Combat', name: 'C1 • Pure Combat', xpModPct: -75, hasGuardian: true, hasKeys: false, hasSkilling: false, hasSkillDoors: false, hasPuzzles: false, hasSmuggler: false, hasCrafting: false, hasSummoning: false, desc: 'Combat & Guardian doors only. -75% XP penalty.' },
    { level: 2, tierLabel: 'Keys', name: 'C2 • Key Vaults', xpModPct: -50, hasGuardian: true, hasKeys: true, hasSkilling: false, hasSkillDoors: false, hasPuzzles: false, hasSmuggler: false, hasCrafting: false, hasSummoning: false, desc: 'Adds 48 shaped Key Doors & Key Pouch. -50% XP.' },
    { level: 3, tierLabel: 'Gather', name: 'C3 • Expedition', xpModPct: -35, hasGuardian: true, hasKeys: true, hasSkilling: true, hasSkillDoors: false, hasPuzzles: false, hasSmuggler: true, hasCrafting: true, hasSummoning: false, desc: 'Adds Gathering Nodes, Dungeon Peddler & Home crafting. -35% XP.' },
    { level: 4, tierLabel: 'Skills', name: 'C4 • Delver', xpModPct: -20, hasGuardian: true, hasKeys: true, hasSkilling: true, hasSkillDoors: true, hasPuzzles: false, hasSmuggler: true, hasCrafting: true, hasSummoning: false, desc: 'Adds Skill Doors (Gathering/Artisan/Combat). -20% XP.' },
    { level: 5, tierLabel: 'Puzzles', name: 'C5 • Masterwork', xpModPct: -10, hasGuardian: true, hasKeys: true, hasSkilling: true, hasSkillDoors: true, hasPuzzles: true, hasSmuggler: true, hasCrafting: true, hasSummoning: false, desc: 'Adds all 6 interactive Puzzle Rooms. -10% XP.' },
    { level: 6, tierLabel: 'Full', name: 'C6 • Full Eldervale', xpModPct: 0, hasGuardian: true, hasKeys: true, hasSkilling: true, hasSkillDoors: true, hasPuzzles: true, hasSmuggler: true, hasCrafting: true, hasSummoning: true, desc: 'Full dungeon! Adds Summoning Obelisk, Large 8×8 & 0% XP penalty.' },
  ];

  // --- 48 Shaped Dungeon Keys (8 Shapes × 6 Colors) ---
  const KEY_SHAPES = [
    { id: 'corner', name: 'Corner', glyph: '⌜' },
    { id: 'crescent', name: 'Crescent', glyph: '☾' },
    { id: 'diamond', name: 'Diamond', glyph: '◆' },
    { id: 'pentagon', name: 'Pentagon', glyph: '⬟' },
    { id: 'rectangle', name: 'Rectangle', glyph: '▬' },
    { id: 'shield', name: 'Shield', glyph: '🛡' },
    { id: 'triangle', name: 'Triangle', glyph: '▲' },
    { id: 'wedge', name: 'Wedge', glyph: '◣' },
  ];
  const KEY_COLORS = [
    { id: 'crimson', name: 'Crimson', hex: '#ef4444' },
    { id: 'blue', name: 'Blue', hex: '#3b82f6' },
    { id: 'gold', name: 'Gold', hex: '#f59e0b' },
    { id: 'green', name: 'Green', hex: '#10b981' },
    { id: 'purple', name: 'Purple', hex: '#a855f7' },
    { id: 'silver', name: 'Silver', hex: '#cbd5e1' },
  ];
  const KEYS_48 = [];
  for (const color of KEY_COLORS) {
    for (const shape of KEY_SHAPES) {
      KEYS_48.push({
        id: `${color.id}_${shape.id}`,
        name: `${color.name} ${shape.name} Key`,
        shortName: `${color.name} ${shape.name}`,
        color: color.hex,
        glyph: shape.glyph,
      });
    }
  }
  // --- 6 Reusable Color Keys (1 key opens every door of that color on the floor!) ---
  const COLOR_KEYS = [
    { id: 'key_crimson', name: 'Crimson Key', shortName: 'Crimson', color: '#ef4444', glyph: '🔑' },
    { id: 'key_blue',    name: 'Blue Key',    shortName: 'Blue',    color: '#3b82f6', glyph: '🔑' },
    { id: 'key_gold',    name: 'Gold Key',    shortName: 'Gold',    color: '#f59e0b', glyph: '🔑' },
    { id: 'key_green',   name: 'Emerald Key', shortName: 'Emerald', color: '#10b981', glyph: '🔑' },
    { id: 'key_purple',  name: 'Purple Key',  shortName: 'Purple',  color: '#a855f7', glyph: '🔑' },
    { id: 'key_silver',  name: 'Silver Key',  shortName: 'Silver',  color: '#cbd5e1', glyph: '🔑' },
  ];
  const KEY_BY_ID = Object.fromEntries([...KEYS_48, ...COLOR_KEYS].map((k) => [k.id, k]));

  // --- 8 Impactful Original Tiers of Eldervale Progression (Lv.1 -> Lv.95) ---
  const TIERS = [
    { tier: 1, req: 1,  metal: 'Copper',     wood: 'Ashwood',   cloth: 'Linen',       fish: 'Cave Perch',    herb: 'Silverleaf',  heal: 40,  value: 40,   rareReq: null },
    { tier: 2, req: 10, metal: 'Iron',       wood: 'Frostpine', cloth: 'Woolweave',   fish: 'Glacier Trout', herb: 'Frostmint',   heal: 68,  value: 95,   rareReq: 'frost_shard' },
    { tier: 3, req: 22, metal: 'Steel',      wood: 'Redoak',    cloth: 'Duskcloth',   fish: 'Cavern Eel',    herb: 'Emberroot',   heal: 108, value: 185,  rareReq: 'frost_shard' },
    { tier: 4, req: 36, metal: 'Cobalt',     wood: 'Ironbark',  cloth: 'Shadowsilk',  fish: 'Deep Flounder', herb: 'Gloompetal',  heal: 165, value: 330,  rareReq: 'dungeon_core' },
    { tier: 5, req: 50, metal: 'Mythril',    wood: 'Crimsonwood', cloth: 'Spellweave',  fish: 'Abyssal Pike',  herb: 'Starbloom',   heal: 240, value: 580,  rareReq: 'dungeon_core' },
    { tier: 6, req: 65, metal: 'Orichalcum', wood: 'Gloomwood',   cloth: 'Astralweave', fish: 'Magma Carp',    herb: 'Nightshade',  heal: 345, value: 980,  rareReq: 'occult_essence' },
    { tier: 7, req: 80, metal: 'Wardensteel', wood: 'Ancientwood', cloth: 'Celestia',    fish: 'Phantom Ray',   herb: 'Sunspire',    heal: 490, value: 1750, rareReq: 'warped_crystal' },
    { tier: 8, req: 95, metal: 'Grimsteel',   wood: 'Hollowwood',  cloth: 'Voidweave',   fish: 'Leviathan Fin', herb: 'Grimbloom',   heal: 680, value: 3000, rareReq: 'warped_crystal' },
  ];

  // --- Standardized Item Tag Registry & Helpers ---
  const ITEM_FILTER_GROUPS = [
    { id: 'all',        label: 'All',         icon: '📦' },
    { id: 'equipment',  label: 'Gear',        icon: '⚔️' },
    { id: 'tool',       label: 'Tools',       icon: '🧰' },
    { id: 'consumable', label: 'Consumables', icon: '🧪' },
    { id: 'ammo',       label: 'Ammo/Runes',  icon: '➶' },
    { id: 'material',   label: 'Materials',   icon: '🪨' },
    { id: 'rare',       label: 'Rare',        icon: '✨' },
  ];

  const ITEMS = {};
  function deriveBaseTags(item) {
    const set = new Set(Array.isArray(item.tags) ? item.tags : []);
    if (item.category === 'weapon') {
      set.add('equipment');
      set.add('weapon');
    } else if (item.category === 'armour') {
      set.add('equipment');
      set.add(item.slot === 'neck' || item.slot === 'ring' ? 'jewelry' : (item.slot === 'shield' ? 'offhand' : 'armour'));
    } else if (item.category === 'jewelry') {
      set.add('equipment');
      set.add('jewelry');
    } else if (item.category === 'tool') {
      set.add('tool');
      set.add(item.toolKind === 'artisan' ? 'artisan_tool' : 'gathering_tool');
    } else if (item.category === 'food') {
      set.add('consumable');
      set.add('food');
      set.add('buff');
    } else if (item.category === 'potion') {
      set.add('consumable');
      set.add('potion');
      if (item.effect === 'heal' || item.effect === 'mana' || item.effect === 'rejuv') set.add('healing');
      else set.add('buff');
    } else if (item.category === 'ammo') {
      set.add('ammo');
      if (item.ammoStyle) set.add(item.ammoStyle);
    } else if (item.category === 'material') {
      set.add('material');
    } else if (item.category === 'seed') {
      set.add('material');
      set.add('seed');
      set.add('dungeon_only');
    } else if (item.category === 'dungeon_mat') {
      set.add('material');
      set.add('dungeon_only');
      set.add('rare');
    }
    if (item.slot === 'ring') set.add('ring');
    if (item.slot === 'neck') set.add('amulet');
    if (item.style === 'melee' || item.style === 'ranged' || item.style === 'magic') set.add(item.style);
    if (item.style === 'all') set.add('neutral');
    if (item.handed === '2h') set.add('2h');
    if (item.handed === '1h') set.add('1h');
    return Array.from(set);
  }

  function regItem(item) {
    item.tags = deriveBaseTags(item);
    ITEMS[item.id] = item;
  }

  function hasTag(itemOrId, tag) {
    const it = typeof itemOrId === 'string' ? ITEMS[itemOrId] : itemOrId;
    return Boolean(it && Array.isArray(it.tags) && it.tags.includes(tag));
  }

  for (const t of TIERS) {
    const bg = DH.Balance.gear;
    const atkPower = Math.round(bg.wepPowerBase + t.tier * bg.wepPowerLinear + t.tier * t.tier * bg.wepPowerQuad);
    const armPower = Math.round(bg.armDefBase + t.tier * bg.armDefLinear + t.tier * t.tier * bg.armDefQuad);
    const hpBonus = Math.round(t.tier * bg.hpBonusPerTier);
    const mainStat = Math.round(bg.mainStatBase + t.tier * bg.mainStatPerTier);
    const secStat = Math.round(bg.secStatBase + t.tier * bg.secStatPerTier);
    const allStat = Math.round(bg.allStatBase + t.tier * bg.allStatPerTier);
    const subStat = Math.max(1, Math.round(secStat * 0.78));
    const runeSavePct = Math.min(35, 5 + (t.tier - 1) * 4);
    const lateStatBonus = t.tier >= 5 ? (t.tier - 4) * 2 : 0; // T5:+2, T6:+4, T7:+6, T8:+8
    const meleeLateStr = Math.ceil(lateStatBonus / 2);
    const meleeLateAtk = Math.floor(lateStatBonus / 2);

    const melee2hMult = 1.90 + Math.max(0, t.tier - 2) * 0.14;
    const melee1hMult = 1.44 + Math.max(0, t.tier - 2) * 0.12;

    // 1. WEAPONS (2H Burst & 1H Fast/Offhand-Compatible across Melee, Ranged & Magic)
    regItem({
      id: `melee_wep_t${t.tier}`,
      name: `${t.metal} Greatsword`,
      icon: '⚔️',
      category: 'weapon',
      slot: 'weapon',
      style: 'melee',
      handed: '2h',
      speedMult: 1.04,
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * melee2hMult),
      armour: 0,
      statBonus: { atk: secStat + meleeLateAtk, str: mainStat + meleeLateStr },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: t.tier === 1 ? Math.round(t.value * 1.55) : t.value * 2,
      guide: `T${t.tier} 2H Melee (+${mainStat + meleeLateStr} STR, +${secStat + meleeLateAtk} ATK, high burst power).`,
    });
    regItem({
      id: `melee_1h_t${t.tier}`,
      name: `${t.metal} Longsword`,
      icon: '🗡️',
      category: 'weapon',
      slot: 'weapon',
      style: 'melee',
      handed: '1h',
      speedMult: 0.92,
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * melee1hMult),
      armour: 0,
      statBonus: { atk: mainStat + meleeLateAtk, str: secStat + meleeLateStr },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * (t.tier === 1 ? 1.40 : 1.75)),
      guide: `T${t.tier} 1H Melee (fast swing, pairs with Off-hand Shield).`,
    });
    regItem({
      id: `ranged_wep_t${t.tier}`,
      name: `${t.wood} Longbow`,
      icon: '🏹',
      category: 'weapon',
      slot: 'weapon',
      style: 'ranged',
      handed: '2h',
      speedMult: 1.02,
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 1.60),
      armour: 0,
      statBonus: { atk: secStat, per: mainStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood'],
      price: t.tier === 1 ? Math.round(t.value * 1.55) : t.value * 2,
      guide: `T${t.tier} 2H Ranged (fires Arrows; weak basic shot at 0 ammo).`,
    });
    regItem({
      id: `ranged_1h_t${t.tier}`,
      name: `${t.wood} Crossbow`,
      icon: '🎯',
      category: 'weapon',
      slot: 'weapon',
      style: 'ranged',
      handed: '1h',
      speedMult: 0.94,
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 1.08),
      armour: 0,
      statBonus: { atk: mainStat, per: secStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood'],
      price: Math.round(t.value * (t.tier === 1 ? 1.40 : 1.75)),
      guide: `T${t.tier} 1H Ranged (fast bolts, pairs with Off-hand Buckler/Shield).`,
    });
    regItem({
      id: `magic_wep_t${t.tier}`,
      name: `${t.cloth} Staff`,
      icon: '🪄',
      category: 'weapon',
      slot: 'weapon',
      style: 'magic',
      handed: '2h',
      speedMult: 1.02,
      runeSaveBonus: runeSavePct / 100,
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 1.60),
      armour: 0,
      statBonus: { atk: secStat, int: mainStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'cloth'],
      price: t.tier === 1 ? Math.round(t.value * 1.55) : t.value * 2,
      guide: `T${t.tier} 2H Magic (+${runeSavePct}% extra Rune conservation; weak cantrip at 0 runes).`,
    });
    regItem({
      id: `magic_1h_t${t.tier}`,
      name: `${t.cloth} Wand`,
      icon: '✨',
      category: 'weapon',
      slot: 'weapon',
      style: 'magic',
      handed: '1h',
      speedMult: 0.93,
      runeSaveBonus: Number(((runeSavePct * 0.6) / 100).toFixed(2)),
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 1.00),
      armour: 0,
      statBonus: { atk: mainStat, int: secStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'cloth'],
      price: Math.round(t.value * (t.tier === 1 ? 1.40 : 1.75)),
      guide: `T${t.tier} 1H Magic (fast cast, pairs with Off-hand Spellbook).`,
    });

    // 2. STYLE-MATCHED ARMOUR (Head, Body, Legs, Off-Hand -> +4% Set Synergy per matching piece!)
    // -- Melee Plate --
    regItem({
      id: `head_t${t.tier}`,
      name: `${t.metal} Greathelm`,
      icon: '🪖',
      category: 'armour',
      slot: 'head',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.10),
      armour: Math.round(armPower * 0.62),
      hpBonus: Math.round(hpBonus * 0.55),
      statBonus: { con: subStat, str: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Melee Greathelm (High Def, +4% Melee Set Synergy).`,
    });
    regItem({
      id: `melee_arm_t${t.tier}`,
      name: `${t.metal} Cuirass`,
      icon: '🛡️',
      category: 'armour',
      slot: 'body',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.16),
      armour: Math.round(armPower * 1.05),
      hpBonus,
      statBonus: { con: mainStat, str: secStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * 1.9),
      guide: `T${t.tier} Melee Cuirass (High Def & HP, +4% Melee Set Synergy).`,
    });
    regItem({
      id: `legs_t${t.tier}`,
      name: `${t.metal} Legplates`,
      icon: '🩳',
      category: 'armour',
      slot: 'legs',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.12),
      armour: Math.round(armPower * 0.76),
      hpBonus: Math.round(hpBonus * 0.65),
      statBonus: { con: subStat, str: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * 1.6),
      guide: `T${t.tier} Melee Legplates (+4% Melee Set Synergy).`,
    });
    regItem({
      id: `shield_t${t.tier}`,
      name: `${t.metal} Tower Shield`,
      icon: '🛡️',
      category: 'armour',
      slot: 'shield',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.10),
      armour: Math.round(armPower * 0.88),
      hpBonus: Math.round(hpBonus * 0.55),
      statBonus: { con: secStat, atk: Math.max(1, Math.round(allStat * 0.7)) },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * 1.55),
      guide: `T${t.tier} Melee Shield (1H Off-hand, high Defence, +4% Melee Synergy).`,
    });

    // -- Ranged Leather --
    regItem({
      id: `ranged_head_t${t.tier}`,
      name: `${t.wood} Hood`,
      icon: '🎩',
      category: 'armour',
      slot: 'head',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.12),
      armour: Math.round(armPower * 0.52),
      hpBonus: Math.round(hpBonus * 0.45),
      statBonus: { per: subStat, con: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Ranged Hood (Evasion & PER, +4% Ranged Set Synergy).`,
    });
    regItem({
      id: `ranged_arm_t${t.tier}`,
      name: `${t.wood} Tunic`,
      icon: '🦺',
      category: 'armour',
      slot: 'body',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.20),
      armour: Math.round(armPower * 0.88),
      hpBonus: Math.round(hpBonus * 0.90),
      statBonus: { per: mainStat, con: secStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood'],
      price: Math.round(t.value * 1.9),
      guide: `T${t.tier} Ranged Tunic (Balanced Def & PER, +4% Ranged Set Synergy).`,
    });
    regItem({
      id: `ranged_legs_t${t.tier}`,
      name: `${t.wood} Leggings`,
      icon: '👖',
      category: 'armour',
      slot: 'legs',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.14),
      armour: Math.round(armPower * 0.64),
      hpBonus: Math.round(hpBonus * 0.55),
      statBonus: { per: subStat, atk: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood'],
      price: Math.round(t.value * 1.6),
      guide: `T${t.tier} Ranged Leggings (+4% Ranged Set Synergy).`,
    });
    regItem({
      id: `ranged_off_t${t.tier}`,
      name: `${t.wood} Buckler`,
      icon: '🥏',
      category: 'armour',
      slot: 'shield',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.18),
      armour: Math.round(armPower * 0.68),
      hpBonus: Math.round(hpBonus * 0.40),
      statBonus: { per: secStat, con: Math.max(1, Math.round(allStat * 0.7)) },
      bindable: true,
      bindType: 'gear',
      tags: ['wood'],
      price: Math.round(t.value * 1.55),
      guide: `T${t.tier} Ranged Off-hand (1H Crossbow pair, Evasion +4% Ranged Synergy).`,
    });

    // -- Magic Robes & Spellbook Focus --
    regItem({
      id: `magic_head_t${t.tier}`,
      name: `${t.cloth} Wizard Hat`,
      icon: '🧙',
      category: 'armour',
      slot: 'head',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.15),
      armour: Math.round(armPower * 0.44),
      hpBonus: Math.round(hpBonus * 0.38),
      statBonus: { int: subStat, atk: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Magic Hat (+INT & Max Mana, +4% Magic Set Synergy).`,
    });
    regItem({
      id: `magic_arm_t${t.tier}`,
      name: `${t.cloth} Vestments`,
      icon: '👘',
      category: 'armour',
      slot: 'body',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.24),
      armour: Math.round(armPower * 0.76),
      hpBonus: Math.round(hpBonus * 0.78),
      statBonus: { int: mainStat, con: secStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth'],
      price: Math.round(t.value * 1.9),
      guide: `T${t.tier} Magic Vestments (+INT, Max Mana & +4% Magic Set Synergy).`,
    });
    regItem({
      id: `magic_legs_t${t.tier}`,
      name: `${t.cloth} Trousers`,
      icon: '👗',
      category: 'armour',
      slot: 'legs',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.16),
      armour: Math.round(armPower * 0.56),
      hpBonus: Math.round(hpBonus * 0.45),
      statBonus: { int: subStat, con: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth'],
      price: Math.round(t.value * 1.6),
      guide: `T${t.tier} Magic Trousers (+4% Magic Set Synergy).`,
    });
    regItem({
      id: `magic_off_t${t.tier}`,
      name: `${t.cloth} Spellbook`,
      icon: '📖',
      category: 'armour',
      slot: 'shield',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.24),
      armour: Math.round(armPower * 0.45),
      hpBonus: Math.round(hpBonus * 0.30),
      statBonus: { int: secStat, atk: Math.max(1, Math.round(allStat * 0.7)) },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth'],
      price: Math.round(t.value * 1.55),
      guide: `T${t.tier} Magic Focus (1H Wand pair, +Spell Power & +4% Magic Synergy).`,
    });

    // 3. SHARED NEUTRAL SLOTS (Gloves, Boots, Cape & 4-Archetype Jewelry: Melee, Ranged, Magic, Special All-Stat)
    const minorStat = Math.max(1, Math.round(allStat * 0.6));
    const ringMinor = Math.max(1, Math.round(allStat * 0.5));
    const meleeNeckNames = ['Warlord Torc', 'Bloodforged Torc', 'Shieldwall Torc', 'Ironheart Torc', 'Skaldic Torc', 'Grimward Torc', 'Valkyrie Torc', 'Sovereign Torc'];
    const rangedNeckNames = ['Stalker Charm', 'Tracker Charm', 'Huntsman Charm', 'Warden Charm', 'Marksman Charm', 'Crow Charm', 'Wyrmeye Charm', 'Windrunner Charm'];
    const magicNeckNames = ['Runestone Pendant', 'Frostveil Pendant', 'Seer Pendant', 'Hexward Pendant', 'Runecaster Pendant', 'Eclipse Pendant', 'Starweaver Pendant', 'Eldritch Pendant'];
    const meleeRingNames = ['Vanguard Band', 'Ravager Band', 'Bastion Band', 'Breaker Band', 'Berserker Band', 'Warband', 'Thane Band', 'Doom Band'];
    const rangedRingNames = ['Fletcher Loop', 'Hawk Loop', 'Ranger Loop', 'Deadeye Loop', 'Gale Loop', 'Shadow Loop', 'Farshot Loop', 'Windrunner Loop'];
    const magicRingNames = ['Ember Seal', 'Frost Seal', 'Dusk Seal', 'Hex Seal', 'Arcane Seal', 'Astral Seal', 'Rift Seal', 'Abyssal Seal'];
    const specRingNames = ['Eldritch Signet', 'Frostbound Signet', 'Ashen Signet', 'Abyssal Signet', 'Runeforged Signet', 'Occult Signet', 'Riftborn Signet', 'Sovereign Signet'];
    const idx = t.tier - 1;

    regItem({
      id: `neck_t${t.tier}`,
      name: `${t.metal} Vanguard Amulet`,
      icon: '📿',
      category: 'jewelry',
      slot: 'neck',
      style: 'all',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.22),
      armour: Math.round(armPower * 0.28),
      hpBonus: Math.round(hpBonus * 0.40),
      statBonus: { atk: allStat, str: allStat, con: allStat, int: allStat, per: allStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * 2.2),
      guide: `T${t.tier} Special Amulet (+${allStat} ALL Stats).`,
    });
    regItem({
      id: `melee_neck_t${t.tier}`,
      name: `${t.metal} ${meleeNeckNames[idx]}`,
      icon: '📿',
      category: 'jewelry',
      slot: 'neck',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.26),
      armour: Math.round(armPower * 0.24),
      hpBonus: Math.round(hpBonus * 0.36),
      statBonus: { atk: mainStat, str: mainStat, con: minorStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal', 'melee'],
      price: Math.round(t.value * 1.9),
      guide: `T${t.tier} Melee Necklace (+${mainStat} ATK/STR, +${minorStat} CON).`,
    });
    regItem({
      id: `ranged_neck_t${t.tier}`,
      name: `${t.wood} ${rangedNeckNames[idx]}`,
      icon: '📿',
      category: 'jewelry',
      slot: 'neck',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.24),
      armour: Math.round(armPower * 0.22),
      hpBonus: Math.round(hpBonus * 0.32),
      statBonus: { per: mainStat, atk: secStat, str: minorStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'ranged'],
      price: Math.round(t.value * 1.9),
      guide: `T${t.tier} Ranged Necklace (+${mainStat} PER, +${secStat} ATK, +${minorStat} STR).`,
    });
    regItem({
      id: `magic_neck_t${t.tier}`,
      name: `${t.cloth} ${magicNeckNames[idx]}`,
      icon: '📿',
      category: 'jewelry',
      slot: 'neck',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.24),
      armour: Math.round(armPower * 0.20),
      hpBonus: Math.round(hpBonus * 0.34),
      statBonus: { int: mainStat, per: secStat, con: minorStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth', 'magic'],
      price: Math.round(t.value * 1.9),
      guide: `T${t.tier} Magic Necklace (+${mainStat} INT, +${secStat} PER, +${minorStat} CON).`,
    });

    regItem({
      id: `melee_ring_t${t.tier}`,
      name: `${t.metal} ${meleeRingNames[idx]}`,
      icon: '💍',
      category: 'jewelry',
      slot: 'ring',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.14),
      armour: Math.round(armPower * 0.12),
      hpBonus: Math.round(hpBonus * 0.22),
      statBonus: { atk: secStat, str: secStat, con: ringMinor },
      bindable: true,
      bindType: 'gear',
      tags: ['metal', 'melee'],
      price: Math.round(t.value * 1.5),
      guide: `T${t.tier} Melee Ring (+${secStat} ATK/STR, +${ringMinor} CON).`,
    });
    regItem({
      id: `ranged_ring_t${t.tier}`,
      name: `${t.wood} ${rangedRingNames[idx]}`,
      icon: '💍',
      category: 'jewelry',
      slot: 'ring',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.13),
      armour: Math.round(armPower * 0.11),
      hpBonus: Math.round(hpBonus * 0.20),
      statBonus: { per: secStat, atk: Math.max(1, Math.round(secStat * 0.85)), str: ringMinor },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'ranged'],
      price: Math.round(t.value * 1.5),
      guide: `T${t.tier} Ranged Ring (+${secStat} PER, +${Math.max(1, Math.round(secStat * 0.85))} ATK, +${ringMinor} STR).`,
    });
    regItem({
      id: `magic_ring_t${t.tier}`,
      name: `${t.cloth} ${magicRingNames[idx]}`,
      icon: '💍',
      category: 'jewelry',
      slot: 'ring',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.13),
      armour: Math.round(armPower * 0.10),
      hpBonus: Math.round(hpBonus * 0.21),
      statBonus: { int: secStat, per: Math.max(1, Math.round(secStat * 0.85)), con: ringMinor },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth', 'magic'],
      price: Math.round(t.value * 1.5),
      guide: `T${t.tier} Magic Ring (+${secStat} INT, +${Math.max(1, Math.round(secStat * 0.85))} PER, +${ringMinor} CON).`,
    });
    const specRingStat = Math.max(1, Math.round(allStat * 0.75));
    regItem({
      id: `special_ring_t${t.tier}`,
      name: `${t.metal} ${specRingNames[idx]}`,
      icon: '💍',
      category: 'jewelry',
      slot: 'ring',
      style: 'all',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.12),
      armour: Math.round(armPower * 0.14),
      hpBonus: Math.round(hpBonus * 0.26),
      statBonus: { atk: specRingStat, str: specRingStat, con: specRingStat, int: specRingStat, per: specRingStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
      price: Math.round(t.value * 1.85),
      guide: `T${t.tier} Special Ring (+${specRingStat} ALL Stats).`,
    });
    // 3. ARCHETYPE GLOVES, BOOTS & CAPES (Melee Plate, Ranged Leather, Magic Cloth — T1..T8)
    regItem({
      id: `gloves_t${t.tier}`,
      name: `${t.metal} Gauntlets`,
      icon: '🧤',
      category: 'armour',
      slot: 'gloves',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.15),
      armour: Math.round(armPower * 0.42),
      hpBonus: Math.round(hpBonus * 0.28),
      statBonus: { atk: subStat, str: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal', 'melee'],
      price: Math.round(t.value * 0.65),
      guide: `T${t.tier} Melee Plate Gauntlets (+${subStat} ATK/STR).`,
    });
    regItem({
      id: `ranged_gloves_t${t.tier}`,
      name: `${t.wood} Bracers`,
      icon: '🧤',
      category: 'armour',
      slot: 'gloves',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.16),
      armour: Math.round(armPower * 0.34),
      hpBonus: Math.round(hpBonus * 0.24),
      statBonus: { per: subStat, atk: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'ranged'],
      price: Math.round(t.value * 0.65),
      guide: `T${t.tier} Ranged Leather Bracers (+${subStat} PER/ATK).`,
    });
    regItem({
      id: `magic_gloves_t${t.tier}`,
      name: `${t.cloth} Spellwraps`,
      icon: '🧤',
      category: 'armour',
      slot: 'gloves',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.16),
      armour: Math.round(armPower * 0.28),
      hpBonus: Math.round(hpBonus * 0.24),
      statBonus: { int: subStat, atk: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth', 'magic'],
      price: Math.round(t.value * 0.65),
      guide: `T${t.tier} Magic Cloth Wraps (+${subStat} INT/ATK).`,
    });
    regItem({
      id: `boots_t${t.tier}`,
      name: `${t.metal} Sabatons`,
      icon: '🥾',
      category: 'armour',
      slot: 'boots',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.11),
      armour: Math.round(armPower * 0.44),
      hpBonus: Math.round(hpBonus * 0.34),
      statBonus: { str: subStat, con: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal', 'melee'],
      price: Math.round(t.value * 0.65),
      guide: `T${t.tier} Melee Plate Sabatons (+${subStat} STR/CON).`,
    });
    regItem({
      id: `ranged_boots_t${t.tier}`,
      name: `${t.wood} Stalker Boots`,
      icon: '🥾',
      category: 'armour',
      slot: 'boots',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.12),
      armour: Math.round(armPower * 0.36),
      hpBonus: Math.round(hpBonus * 0.28),
      statBonus: { per: subStat, con: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'ranged'],
      price: Math.round(t.value * 0.65),
      guide: `T${t.tier} Ranged Leather Boots (+${subStat} PER/CON).`,
    });
    regItem({
      id: `magic_boots_t${t.tier}`,
      name: `${t.cloth} Threadwalkers`,
      icon: '🥾',
      category: 'armour',
      slot: 'boots',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.12),
      armour: Math.round(armPower * 0.30),
      hpBonus: Math.round(hpBonus * 0.28),
      statBonus: { int: subStat, per: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth', 'magic'],
      price: Math.round(t.value * 0.65),
      guide: `T${t.tier} Magic Cloth Boots (+${subStat} INT/PER).`,
    });
    const meleeCapeNames = ['Ashwood Fur Mantle', 'Rimeiron War Mantle', 'Emberplate Greatcloak', 'Mire-Iron Warcloak', 'Dusksteel War Mantle', 'Blightforged Greatcloak', 'Wardensteel Vanguard Cloak', 'Grimsteel Vanguard Greatcloak'];
    const rangedCapeNames = ['Ashleaf Scout Cloak', 'Rimepelt Hunter Cape', 'Emberwind Scout Shroud', 'Mire-Stalker Shroud', 'Duskfeather Tracker Cape', 'Blightwood Ranger Shroud', 'Wardenplum Scout Cape', 'Hollowwood Pathfinder Cape'];
    const magicCapeNames = ['Ashweaver Shawl', 'Rimeweave Veil', 'Emberrune Mantle', 'Mirepetal Runecowl Mantle', 'Duskveil Occult Mantle', 'Blightbloom Ritual Veil', 'Wardenrune High Mantle', "Grimbloom Sorcerer's Shroud"];
    regItem({
      id: `melee_cape_t${t.tier}`,
      name: meleeCapeNames[idx],
      icon: '🧥',
      category: 'armour',
      slot: 'cape',
      style: 'melee',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.13),
      armour: Math.round(armPower * 0.42),
      hpBonus: Math.round(hpBonus * 0.34),
      statBonus: { str: subStat, con: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['metal', 'melee'],
      price: Math.round(t.value * 1.25),
      guide: `T${t.tier} Melee Heavy Cloak (+${subStat} STR/CON).`,
    });
    regItem({
      id: `ranged_cape_t${t.tier}`,
      name: rangedCapeNames[idx],
      icon: '🧥',
      category: 'armour',
      slot: 'cape',
      style: 'ranged',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.14),
      armour: Math.round(armPower * 0.34),
      hpBonus: Math.round(hpBonus * 0.28),
      statBonus: { per: subStat, str: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['wood', 'ranged'],
      price: Math.round(t.value * 1.25),
      guide: `T${t.tier} Ranged Scout Shroud (+${subStat} PER/STR).`,
    });
    regItem({
      id: `cape_t${t.tier}`,
      name: magicCapeNames[idx],
      icon: '🧥',
      category: 'armour',
      slot: 'cape',
      style: 'magic',
      tier: t.tier,
      req: t.req,
      power: Math.round(atkPower * 0.14),
      armour: Math.round(armPower * 0.30),
      hpBonus: Math.round(hpBonus * 0.30),
      statBonus: { int: subStat, per: subStat },
      bindable: true,
      bindType: 'gear',
      tags: ['cloth', 'magic'],
      price: Math.round(t.value * 1.25),
      guide: `T${t.tier} Magic Runic Mantle (+${subStat} INT/PER).`,
    });

    // 4. TIERED AMMO & COMBAT RUNES (~85% salvage rate; weak fallback at 0 ammo!)
    const ammoBonusPct = 8 + (t.tier - 1) * 2; // T1 +8% .. T8 +22%
    const salvageRate = Number(Math.min(0.92, 0.84 + (t.tier - 1) * 0.01).toFixed(2));
    const runeNames = ['Ash Runes', 'Rime Runes', 'Ember Runes', 'Mire Runes', 'Dusk Runes', 'Blight Runes', 'Warden Runes', 'Grim Runes'];
    regItem({
      id: `arrows_t${t.tier}`,
      name: `${t.metal} Arrows`,
      icon: '➶',
      category: 'ammo',
      slot: 'ammo',
      ammoStyle: 'ranged',
      ammoBonusPct,
      salvageRate,
      ...(lateStatBonus > 0 ? { statBonus: { per: lateStatBonus } } : {}),
      stackable: true,
      tier: t.tier,
      req: t.req,
      bindable: true,
      bindType: 'ammo',
      tags: ['metal'],
      price: Math.max(3, Math.round(t.value * 0.06)),
      guide: `T${t.tier} Ranged Ammo (+${ammoBonusPct}% Ranged dmg${lateStatBonus > 0 ? `, +${lateStatBonus} PER` : ''} • ${Math.round(salvageRate * 100)}% salvage rate).`,
    });
    regItem({
      id: `runes_t${t.tier}`,
      name: runeNames[t.tier - 1] || `${t.cloth} Runes`,
      icon: '✨',
      category: 'ammo',
      slot: 'ammo',
      ammoStyle: 'magic',
      ammoBonusPct,
      salvageRate,
      ...(lateStatBonus > 0 ? { statBonus: { int: lateStatBonus } } : {}),
      stackable: true,
      tier: t.tier,
      req: t.req,
      bindable: true,
      bindType: 'ammo',
      tags: ['cloth'],
      price: Math.max(3, Math.round(t.value * 0.06)),
      guide: `T${t.tier} Combat Runes (+${ammoBonusPct}% Magic dmg${lateStatBonus > 0 ? `, +${lateStatBonus} INT` : ''} • ${Math.round(salvageRate * 100)}% salvage rate).`,
    });

    // 5. TOOLBELT TOOLS (4 Gathering Tools + 3 Artisan Tools, T1..T8!)
    const toolSpeed = Number((0.08 + (t.tier - 1) * 0.08).toFixed(2)); // T1 +8% .. T8 +64%
    const toolYield = Number((0.06 + (t.tier - 1) * 0.08).toFixed(2)); // T1 +6% .. T8 +62%
    const artToolBonus = Number((0.03 + (t.tier - 1) * 0.025).toFixed(3)); // T1 +3% .. T8 +20.5% MW/Save
    const spdPct = Math.round(toolSpeed * 100);
    const yldPct = Math.round(toolYield * 100);
    const artPct = Math.round(artToolBonus * 100);

    regItem({
      id: `pickaxe_t${t.tier}`,
      name: `${t.metal} Pickaxe`,
      icon: '⛏️',
      category: 'tool',
      toolKind: 'gathering',
      toolType: 'pickaxe',
      tier: t.tier,
      req: t.req,
      gatherSpeedBonus: toolSpeed,
      gatherYieldBonus: toolYield,
      tags: ['metal'],
      price: Math.round(t.value * 1.45),
      guide: `T${t.tier} Mining Tool (+${spdPct}% Mining speed, +${yldPct}% ore yield). Equips to Toolbelt.`,
    });
    regItem({
      id: `hatchet_t${t.tier}`,
      name: `${t.metal} Hatchet`,
      icon: '🪓',
      category: 'tool',
      toolKind: 'gathering',
      toolType: 'hatchet',
      tier: t.tier,
      req: t.req,
      gatherSpeedBonus: toolSpeed,
      gatherYieldBonus: toolYield,
      tags: ['metal'],
      price: Math.round(t.value * 1.45),
      guide: `T${t.tier} Woodcutting Tool (+${spdPct}% Woodcutting speed, +${yldPct}% log yield). Equips to Toolbelt.`,
    });
    regItem({
      id: `rod_t${t.tier}`,
      name: `${t.wood} Fishing Rod`,
      icon: '🎣',
      category: 'tool',
      toolKind: 'gathering',
      toolType: 'rod',
      tier: t.tier,
      req: t.req,
      gatherSpeedBonus: toolSpeed,
      gatherYieldBonus: toolYield,
      tags: ['wood'],
      price: Math.round(t.value * 1.35),
      guide: `T${t.tier} Fishing Tool (+${spdPct}% Fishing speed, +${yldPct}% fish yield). Equips to Toolbelt.`,
    });
    regItem({
      id: `sickle_t${t.tier}`,
      name: `${t.metal} Sickle`,
      icon: '🌿',
      category: 'tool',
      toolKind: 'gathering',
      toolType: 'sickle',
      tier: t.tier,
      req: t.req,
      gatherSpeedBonus: toolSpeed,
      gatherYieldBonus: toolYield,
      tags: ['metal'],
      price: Math.round(t.value * 1.35),
      guide: `T${t.tier} Foraging Tool (+${spdPct}% Foraging speed, +${yldPct}% herb yield). Equips to Toolbelt.`,
    });
    regItem({
      id: `hammer_t${t.tier}`,
      name: `${t.metal} Hammer`,
      icon: '🔨',
      category: 'tool',
      toolKind: 'artisan',
      toolType: 'hammer',
      tier: t.tier,
      req: t.req,
      artisanSpeedBonus: toolSpeed,
      masterworkBonus: artToolBonus,
      tags: ['metal'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Smithing Tool (+${spdPct}% Smith/Tool speed, +${artPct}% Masterwork chance).`,
    });
    regItem({
      id: `knife_t${t.tier}`,
      name: `${t.metal} Carving Knife`,
      icon: '🔪',
      category: 'tool',
      toolKind: 'artisan',
      toolType: 'knife',
      tier: t.tier,
      req: t.req,
      artisanSpeedBonus: toolSpeed,
      masterworkBonus: artToolBonus,
      tags: ['metal'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Wood/Fletch Tool (+${spdPct}% Wood/Magic speed, +${artPct}% Masterwork chance).`,
    });
    regItem({
      id: `pan_t${t.tier}`,
      name: `${t.metal} Pan`,
      icon: '🍳',
      category: 'tool',
      toolKind: 'artisan',
      toolType: 'pan',
      tier: t.tier,
      req: t.req,
      artisanSpeedBonus: toolSpeed,
      saveMatBonus: artToolBonus,
      tags: ['metal'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Cooking Tool (+${spdPct}% Cooking speed, +${artPct}% Save Ingredients chance).`,
    });
    const alchSpeed = Number((toolSpeed * 0.85).toFixed(3));
    const alchSave = Number((artToolBonus * 1.25).toFixed(3));
    const alchSpdPct = Math.round(alchSpeed * 100);
    const alchSavePct = Math.round(alchSave * 100);
    regItem({
      id: `alembic_t${t.tier}`,
      name: `${t.metal} Alembic`,
      icon: '⚗️',
      category: 'tool',
      toolKind: 'artisan',
      toolType: 'alembic',
      tier: t.tier,
      req: t.req,
      artisanSpeedBonus: alchSpeed,
      saveMatBonus: alchSave,
      tags: ['metal'],
      price: Math.round(t.value * 1.4),
      guide: `T${t.tier} Alchemy & Magic Tool (+${alchSpdPct}% Brew/Rune speed, +${alchSavePct}% Save Herbs/Mats chance).`,
    });

    const fishStat = 3 + (t.tier - 1) * 3;
    const fishDur = 180 + (t.tier - 1) * 20;
    regItem({ id: `raw_fish_t${t.tier}`, name: `Raw ${t.fish}`, icon: '🐟', category: 'material', tier: t.tier, req: t.req, price: Math.round(t.value * 0.25), guide: `Cook at Camp Kitchen for a +${fishStat} All Stats meal buff.` });
    regItem({
      id: `food_t${t.tier}`, name: t.fish, icon: '🍖', category: 'food', tier: t.tier, req: 1,
      foodBuff: { stat: fishStat, conExtra: 0, duration: fishDur },
      price: Math.round(t.value * 0.45),
      guide: `Meal Buff: +${fishStat} to ALL Stats for ${fishDur}s (scales with CON). Does not heal HP.`,
    });
    regItem({ id: `ore_t${t.tier}`, name: `${t.metal} Ore`, icon: '🪨', category: 'material', tier: t.tier, req: t.req, tags: ['metal'], price: Math.round(t.value * 0.35), guide: `Smelt & smith into Tier ${t.tier} melee gear & tools.` });
    regItem({ id: `log_t${t.tier}`, name: `${t.wood} Logs`, icon: '🪵', category: 'material', tier: t.tier, req: t.req, tags: ['wood'], price: Math.round(t.value * 0.35), guide: `Craft into Tier ${t.tier} bows, leather, staves & rods.` });
    regItem({ id: `herb_t${t.tier}`, name: t.herb, icon: '🌿', category: 'material', tier: t.tier, req: t.req, price: Math.round(t.value * 0.4), guide: `Brew at Camp Apothecary into potions.` });

    const cropNames = ['Sunroot', 'Rimeberry', 'Ember Squash', 'Mire Truffle', 'Moonmelon', 'Shadowyam', 'Warden Plum', 'Hollow Fig'];
    const mealNames = ['Sunroot Stew', 'Rimeberry Tart', 'Roasted Squash', 'Truffle Broth', 'Spiced Moonmelon', 'Braised Shadowyam', 'Warden Plum Feast', 'Hollow Fig Feast'];
    const cName = cropNames[t.tier - 1] || `T${t.tier} Crop`;
    const mName = mealNames[t.tier - 1] || `T${t.tier} Meal`;
    const mealStat = 4 + (t.tier - 1) * 3;
    const mealCon = 2 + (t.tier - 1) * 2;
    const mealDur = 210 + (t.tier - 1) * 25;
    regItem({ id: `crop_t${t.tier}`, name: cName, icon: '🥕', category: 'material', tier: t.tier, req: t.req, price: Math.round(t.value * 0.30), guide: `Farmed at Camp Garden. Cook at Camp Kitchen into ${mName} (+${mealStat} All Stats).` });
    regItem({
      id: `meal_t${t.tier}`, name: mName, icon: '🍲', category: 'food', tier: t.tier, req: 1,
      foodBuff: { stat: mealStat, conExtra: mealCon, duration: mealDur },
      price: Math.round(t.value * 0.50),
      guide: `Hearty Meal Buff: +${mealStat} All Stats & +${mealCon} extra CON for ${mealDur}s (+CON duration).`,
    });

    const herbGrowSec = 60 + (t.tier - 1) * 18;
    const treeGrowSec = 90 + (t.tier - 1) * 25;
    const seedXp = DH.Balance.getTierGatherXp(t.tier);
    regItem({
      id: `seed_herb_t${t.tier}`, name: `${t.herb} Seed`, icon: '🌱', category: 'seed', seedType: 'herb',
      tier: t.tier, req: t.req, yieldId: `herb_t${t.tier}`, baseYield: 4, growSec: herbGrowSec, xp: Math.round(seedXp * 1.4),
      price: Math.round(t.value * 0.45), guide: `Dungeon-only seed. Plant in Camp Garden (${herbGrowSec}s) to harvest ${t.herb}.`,
    });
    regItem({
      id: `seed_crop_t${t.tier}`, name: `${cName} Seed`, icon: '🌾', category: 'seed', seedType: 'crop',
      tier: t.tier, req: t.req, yieldId: `crop_t${t.tier}`, baseYield: 4, growSec: herbGrowSec, xp: Math.round(seedXp * 1.4),
      price: Math.round(t.value * 0.40), guide: `Dungeon-only seed. Plant in Camp Garden (${herbGrowSec}s) to harvest ${cName} for Camp Kitchen.`,
    });
    regItem({
      id: `seed_tree_t${t.tier}`, name: `${t.wood} Acorn`, icon: '🌰', category: 'seed', seedType: 'tree',
      tier: t.tier, req: t.req, yieldId: `log_t${t.tier}`, baseYield: 5, growSec: treeGrowSec, xp: Math.round(seedXp * 1.8),
      price: Math.round(t.value * 0.50), guide: `Dungeon-only tree seed. Plant in Camp Garden Tree Patch (${treeGrowSec}s) to harvest ${t.wood} Logs.`,
    });
  }

  // 6. SWAPPABLE UTILITY RINGS (Paperdoll Ring Slot — Ring of Kinship is now a Passive Relic!)
  const UTILITY_RINGS = [
    { id: 'ring_crit_t1',    name: "Berserker's Signet",  icon: '💍', tier: 1, req: 1,  power: 4,  armour: 2,  hpBonus: 10, statBonus: { atk: 2, str: 2 }, ringEffect: { critBonus: 0.04 },                         price: 120,  guide: 'Utility Ring: +4% Crit Chance & +2 ATK/STR.' },
    { id: 'ring_crit_t2',    name: "Ravager's Signet",    icon: '💍', tier: 4, req: 36, power: 14, armour: 6,  hpBonus: 35, statBonus: { atk: 6, str: 6 }, ringEffect: { critBonus: 0.08 },                         price: 680,  guide: 'Utility Ring: +8% Crit Chance & +6 ATK/STR.' },
    { id: 'ring_crit_t3',    name: 'Apex Signet',         icon: '💍', tier: 7, req: 80, power: 28, armour: 12, hpBonus: 70, statBonus: { atk: 12, str: 12 }, ringEffect: { critBonus: 0.12 },                       price: 2600, guide: 'Utility Ring: +12% Crit Chance & +12 ATK/STR.' },
    { id: 'ring_wealth_t1',  name: 'Ring of Fortune',     icon: '💍', tier: 1, req: 1,  power: 2,  armour: 2,  hpBonus: 10, statBonus: { per: 3 },         ringEffect: { goldFindBonus: 0.15, rareDropBonus: 0.06 }, price: 125,  guide: 'Utility Ring: +15% Coin Find & +6% Rare Drop Chance.' },
    { id: 'ring_wealth_t2',  name: 'Ring of Prosperity',  icon: '💍', tier: 4, req: 36, power: 8,  armour: 6,  hpBonus: 30, statBonus: { per: 8 },         ringEffect: { goldFindBonus: 0.30, rareDropBonus: 0.12 }, price: 760,  guide: 'Utility Ring: +30% Coin Find & +12% Rare Drop Chance.' },
    { id: 'ring_wealth_t3',  name: 'Sovereign Band',      icon: '💍', tier: 7, req: 80, power: 16, armour: 12, hpBonus: 60, statBonus: { per: 15 },        ringEffect: { goldFindBonus: 0.45, rareDropBonus: 0.18 }, price: 2900, guide: 'Utility Ring: +45% Coin Find & +18% Rare Drop Chance.' },
    { id: 'ring_gather_t1',  name: "Forager's Band",      icon: '💍', tier: 1, req: 1,  power: 1,  armour: 2,  hpBonus: 10, statBonus: { per: 2, str: 2 }, gatherMultBonus: 0.12, ringEffect: { gatherSpeedBonus: 0.10 }, price: 130,  guide: 'Utility Ring: +10% Gather Speed & +12% Gather Yield.' },
    { id: 'ring_gather_t2',  name: "Harvester's Band",    icon: '💍', tier: 4, req: 36, power: 6,  armour: 6,  hpBonus: 30, statBonus: { per: 6, str: 6 }, gatherMultBonus: 0.24, ringEffect: { gatherSpeedBonus: 0.20 }, price: 720,  guide: 'Utility Ring: +20% Gather Speed & +24% Gather Yield.' },
    { id: 'ring_gather_t3',  name: "Nature's Band",       icon: '💍', tier: 7, req: 80, power: 14, armour: 12, hpBonus: 60, statBonus: { per: 12, str: 12 }, gatherMultBonus: 0.38, ringEffect: { gatherSpeedBonus: 0.32 }, price: 2700, guide: 'Utility Ring: +32% Gather Speed & +38% Gather Yield.' },
    { id: 'ring_artisan_t1', name: "Tinker's Ring",       icon: '💍', tier: 1, req: 1,  power: 2,  armour: 2,  hpBonus: 10, statBonus: { int: 3 },         ringEffect: { saveMatBonus: 0.05, masterworkBonus: 0.04 }, price: 130,  guide: 'Utility Ring: +5% Save Materials & +4% Masterwork Chance.' },
    { id: 'ring_artisan_t2', name: "Master's Ring",       icon: '💍', tier: 4, req: 36, power: 8,  armour: 6,  hpBonus: 30, statBonus: { int: 8 },         ringEffect: { saveMatBonus: 0.10, masterworkBonus: 0.08 }, price: 720,  guide: 'Utility Ring: +10% Save Materials & +8% Masterwork Chance.' },
    { id: 'ring_artisan_t3', name: "Grandmaster's Ring",  icon: '💍', tier: 7, req: 80, power: 16, armour: 12, hpBonus: 60, statBonus: { int: 15 },        ringEffect: { saveMatBonus: 0.16, masterworkBonus: 0.12 }, price: 2700, guide: 'Utility Ring: +16% Save Materials & +12% Masterwork Chance.' },
    { id: 'ring_ward_t1',    name: 'Ironclad Ring',       icon: '💍', tier: 1, req: 1,  power: 1,  armour: 8,  hpBonus: 25, statBonus: { con: 3 },         ringEffect: { drBonus: 0.04 },                           price: 130,  guide: 'Utility Ring: +4% Damage Reduction, +25 HP & +3 CON.' },
    { id: 'ring_ward_t2',    name: 'Bulwark Ring',        icon: '💍', tier: 4, req: 36, power: 5,  armour: 26, hpBonus: 80, statBonus: { con: 8 },         ringEffect: { drBonus: 0.08 },                           price: 720,  guide: 'Utility Ring: +8% Damage Reduction, +80 HP & +8 CON.' },
    { id: 'ring_ward_t3',    name: 'Aegis Ring',          icon: '💍', tier: 7, req: 80, power: 12, armour: 55, hpBonus: 160, statBonus: { con: 15 },       ringEffect: { drBonus: 0.12 },                           price: 2800, guide: 'Utility Ring: +12% Damage Reduction, +160 HP & +15 CON.' },
  ];
  for (const r of UTILITY_RINGS) {
    regItem({
      ...r,
      category: 'jewelry',
      slot: 'ring',
      style: 'all',
      bindable: true,
      bindType: 'gear',
      tags: ['metal'],
    });
  }

  // Dungeon-Exclusive Rare Crafting Materials (dropped in Dungeons!)
  const RARE_MATERIALS = [
    { id: 'frost_shard',    name: 'Frost Shard',    icon: '❄️', category: 'dungeon_mat', tier: 2, price: 95,   guide: 'Found in Glacial Depths. Forges T2–T3 gear & Greater Healing Pots.' },
    { id: 'dungeon_core',   name: 'Abyssal Core',   icon: '🔶', category: 'dungeon_mat', tier: 4, price: 240,  guide: 'Found in Sunken Ruins & Gilded Halls. Forges T4–T5 gear & Super Healing Pots.' },
    { id: 'occult_essence', name: 'Occult Essence', icon: '🔮', category: 'dungeon_mat', tier: 6, price: 520,  guide: 'Found in Blighted Catacombs & Eldritch Sanctum. Forges T6 gear & Elixirs.' },
    { id: 'warped_crystal', name: 'Rift Crystal',   icon: '💠', category: 'dungeon_mat', tier: 7, price: 1100, guide: 'Found in Rift Abyss. Required to forge T7–T8 Wardensteel and Grimsteel gear!' },
    { id: 'gem_shard',      name: 'Gem Shard',      icon: '💎', category: 'dungeon_mat', tier: 1, price: 24,   guide: 'Mined from Dungeon Ore Veins. Imbue at Apothecary to craft Combat & Teleport Runes!' },
    { id: 'empty_vial',     name: 'Crystal Vial',   icon: '🫙', category: 'material',    tier: 1, price: 18,   guide: 'Bought from Merchant. Base container for brewing healing & buff potions.' },
    { id: 'rune_essence',   name: 'Arcane Dust',    icon: '💎', category: 'material',    tier: 1, price: 14,   guide: 'Craft into Teleport Runes & Tiered Combat Runes.' },
  ];
  for (const m of RARE_MATERIALS) regItem(m);

  // T1–T8 Vendor / Salvage Trash Loot (independent bonus drops; no slot, never quality-tiered)
  const TRASH_LOOT = [
    // T1 — Glacial Depths (F1–F5)
    { id: 'trash_t1_hum', name: 'Rusted Buckle',      icon: '🔩', category: 'trash', stackable: true, tier: 1, bodyType: 'humanoid',        zone: 'Glacial Depths',     price: 12,   craftTag: 'scrap_metal', guide: 'Salvaged from Glacial Depths humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t1_bst', name: 'Frostbitten Pelt',   icon: '🧶', category: 'trash', stackable: true, tier: 1, bodyType: 'beast',           zone: 'Glacial Depths',     price: 13,   craftTag: 'hide_trim',   guide: 'Salvaged from Glacial Depths beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t1_und', name: 'Rime-Crusted Bone',  icon: '🦴', category: 'trash', stackable: true, tier: 1, bodyType: 'undead_eldritch', zone: 'Glacial Depths',     price: 14,   craftTag: 'rune_dust',   guide: 'Salvaged from Glacial Depths spirits. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t1_con', name: 'Cracked Ice Gear',   icon: '⚙️', category: 'trash', stackable: true, tier: 1, bodyType: 'construct',       zone: 'Glacial Depths',     price: 15,   craftTag: 'mech_part',   guide: 'Salvaged from Glacial Depths constructs. Sell to Merchant or save for future dismantling.' },
    // T2 — Glacial Depths (F6–F11)
    { id: 'trash_t2_hum', name: 'Bent Iron Clasp',    icon: '🔩', category: 'trash', stackable: true, tier: 2, bodyType: 'humanoid',        zone: 'Glacial Depths',     price: 28,   craftTag: 'scrap_metal', guide: 'Salvaged from deep Glacial Depths humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t2_bst', name: 'Torn Weaver Silk',   icon: '🧶', category: 'trash', stackable: true, tier: 2, bodyType: 'beast',           zone: 'Glacial Depths',     price: 30,   craftTag: 'hide_trim',   guide: 'Salvaged from deep Glacial Depths beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t2_und', name: 'Dim Wisp Ash',       icon: '🦴', category: 'trash', stackable: true, tier: 2, bodyType: 'undead_eldritch', zone: 'Glacial Depths',     price: 32,   craftTag: 'rune_dust',   guide: 'Salvaged from deep Glacial Depths spirits. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t2_con', name: 'Seized Frost Coil',  icon: '⚙️', category: 'trash', stackable: true, tier: 2, bodyType: 'construct',       zone: 'Glacial Depths',     price: 35,   craftTag: 'mech_part',   guide: 'Salvaged from deep Glacial Depths constructs. Sell to Merchant or save for future dismantling.' },
    // T3 — Sunken Ruins (F12–F17)
    { id: 'trash_t3_hum', name: 'Corroded Rivet',     icon: '🔩', category: 'trash', stackable: true, tier: 3, bodyType: 'humanoid',        zone: 'Sunken Ruins',       price: 54,   craftTag: 'scrap_metal', guide: 'Salvaged from Sunken Ruins humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t3_bst', name: 'Waterlogged Hide',   icon: '🧶', category: 'trash', stackable: true, tier: 3, bodyType: 'beast',           zone: 'Sunken Ruins',       price: 58,   craftTag: 'hide_trim',   guide: 'Salvaged from Sunken Ruins beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t3_und', name: 'Silt-Caked Talisman',icon: '🦴', category: 'trash', stackable: true, tier: 3, bodyType: 'undead_eldritch', zone: 'Sunken Ruins',       price: 62,   craftTag: 'rune_dust',   guide: 'Salvaged from Sunken Ruins undead. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t3_con', name: 'Barnacled Piston',   icon: '⚙️', category: 'trash', stackable: true, tier: 3, bodyType: 'construct',       zone: 'Sunken Ruins',       price: 66,   craftTag: 'mech_part',   guide: 'Salvaged from Sunken Ruins constructs. Sell to Merchant or save for future dismantling.' },
    // T4 — Gilded Halls (F18–F29)
    { id: 'trash_t4_hum', name: 'Tarnished Filigree', icon: '🔩', category: 'trash', stackable: true, tier: 4, bodyType: 'humanoid',        zone: 'Gilded Halls',       price: 96,   craftTag: 'scrap_metal', guide: 'Salvaged from Gilded Halls humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t4_bst', name: 'Singed Hound Fur',   icon: '🧶', category: 'trash', stackable: true, tier: 4, bodyType: 'beast',           zone: 'Gilded Halls',       price: 102,  craftTag: 'hide_trim',   guide: 'Salvaged from Gilded Halls beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t4_und', name: 'Cinder-Etched Seal', icon: '🦴', category: 'trash', stackable: true, tier: 4, bodyType: 'undead_eldritch', zone: 'Gilded Halls',       price: 110,  craftTag: 'rune_dust',   guide: 'Salvaged from Gilded Halls spirits. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t4_con', name: 'Gilded Hinge Pin',   icon: '⚙️', category: 'trash', stackable: true, tier: 4, bodyType: 'construct',       zone: 'Gilded Halls',       price: 118,  craftTag: 'mech_part',   guide: 'Salvaged from Gilded Halls constructs. Sell to Merchant or save for future dismantling.' },
    // T5 — Blighted Catacombs (F30–F35)
    { id: 'trash_t5_hum', name: 'Pitted Mail Link',   icon: '🔩', category: 'trash', stackable: true, tier: 5, bodyType: 'humanoid',        zone: 'Blighted Catacombs', price: 168,  craftTag: 'scrap_metal', guide: 'Salvaged from Blighted Catacombs humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t5_bst', name: 'Blighted Carapace',  icon: '🧶', category: 'trash', stackable: true, tier: 5, bodyType: 'beast',           zone: 'Blighted Catacombs', price: 180,  craftTag: 'hide_trim',   guide: 'Salvaged from Blighted Catacombs beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t5_und', name: 'Mildewed Rune Slip', icon: '🦴', category: 'trash', stackable: true, tier: 5, bodyType: 'undead_eldritch', zone: 'Blighted Catacombs', price: 192,  craftTag: 'rune_dust',   guide: 'Salvaged from Blighted Catacombs undead. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t5_con', name: 'Rotted Automaton Cog',icon: '⚙️', category: 'trash', stackable: true, tier: 5, bodyType: 'construct',      zone: 'Blighted Catacombs', price: 205,  craftTag: 'mech_part',   guide: 'Salvaged from Blighted Catacombs constructs. Sell to Merchant or save for future dismantling.' },
    // T6 — Eldritch Sanctum (F36–F47)
    { id: 'trash_t6_hum', name: 'Scorched Pauldron',  icon: '🔩', category: 'trash', stackable: true, tier: 6, bodyType: 'humanoid',        zone: 'Eldritch Sanctum',   price: 285,  craftTag: 'scrap_metal', guide: 'Salvaged from Eldritch Sanctum humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t6_bst', name: 'Mutated Sinew',      icon: '🧶', category: 'trash', stackable: true, tier: 6, bodyType: 'beast',           zone: 'Eldritch Sanctum',   price: 305,  craftTag: 'hide_trim',   guide: 'Salvaged from Eldritch Sanctum beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t6_und', name: 'Fractured Sigil',    icon: '🦴', category: 'trash', stackable: true, tier: 6, bodyType: 'undead_eldritch', zone: 'Eldritch Sanctum',   price: 325,  craftTag: 'rune_dust',   guide: 'Salvaged from Eldritch Sanctum entities. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t6_con', name: 'Warped Conduit',     icon: '⚙️', category: 'trash', stackable: true, tier: 6, bodyType: 'construct',       zone: 'Eldritch Sanctum',   price: 345,  craftTag: 'mech_part',   guide: 'Salvaged from Eldritch Sanctum constructs. Sell to Merchant or save for future dismantling.' },
    // T7 — Rift Abyss (F48–F53)
    { id: 'trash_t7_hum', name: 'Bent Warden Plate',  icon: '🔩', category: 'trash', stackable: true, tier: 7, bodyType: 'humanoid',        zone: 'Rift Abyss',         price: 500,  craftTag: 'scrap_metal', guide: 'Salvaged from Rift Abyss humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t7_bst', name: 'Phase-Torn Scale',   icon: '🧶', category: 'trash', stackable: true, tier: 7, bodyType: 'beast',           zone: 'Rift Abyss',         price: 535,  craftTag: 'hide_trim',   guide: 'Salvaged from Rift Abyss beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t7_und', name: 'Faded Void Ash',     icon: '🦴', category: 'trash', stackable: true, tier: 7, bodyType: 'undead_eldritch', zone: 'Rift Abyss',         price: 575,  craftTag: 'rune_dust',   guide: 'Salvaged from Rift Abyss wraiths. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t7_con', name: 'Shattered Gyro',     icon: '⚙️', category: 'trash', stackable: true, tier: 7, bodyType: 'construct',       zone: 'Rift Abyss',         price: 610,  craftTag: 'mech_part',   guide: 'Salvaged from Rift Abyss constructs. Sell to Merchant or save for future dismantling.' },
    // T8 — Rift Abyss (F54–F60)
    { id: 'trash_t8_hum', name: 'Grimsteel Shrapnel', icon: '🔩', category: 'trash', stackable: true, tier: 8, bodyType: 'humanoid',        zone: 'Rift Abyss',         price: 860,  craftTag: 'scrap_metal', guide: 'Salvaged from deep Rift Abyss humanoids. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t8_bst', name: 'Abyssal Drake Scale',icon: '🧶', category: 'trash', stackable: true, tier: 8, bodyType: 'beast',           zone: 'Rift Abyss',         price: 920,  craftTag: 'hide_trim',   guide: 'Salvaged from deep Rift Abyss beasts. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t8_und', name: 'Null-Rune Residue',  icon: '🦴', category: 'trash', stackable: true, tier: 8, bodyType: 'undead_eldritch', zone: 'Rift Abyss',         price: 985,  craftTag: 'rune_dust',   guide: 'Salvaged from deep Rift Abyss entities. Sell to Merchant or save for future dismantling.' },
    { id: 'trash_t8_con', name: 'Sentinel Core Husk', icon: '⚙️', category: 'trash', stackable: true, tier: 8, bodyType: 'construct',       zone: 'Rift Abyss',         price: 1050, craftTag: 'mech_part',   guide: 'Salvaged from deep Rift Abyss constructs. Sell to Merchant or save for future dismantling.' },
  ];
  for (const tr of TRASH_LOOT) regItem(tr);

  // Teleport Rune (charges your Teleporter equipment slot up to 10 Teleport Charges before entering a dungeon)
  regItem({ id: 'law_rune', name: 'Teleport Rune', icon: '🌀', category: 'material', stackable: true, price: 16, guide: 'Charge your Teleporter slot in Loadout (1 Rune = 1 Teleport Charge, max 10).' });

  // Respawn Token (pack in Dungeon Pack as a safety net when pushing new floor thresholds)
  regItem({ id: 'soul_heart', name: 'Soul Heart', icon: '💜', category: 'consumable', stackable: true, price: 2500, guide: 'Pack in your Dungeon Pack as a safety net! Revives you in the Home Room on death (max 2 per floor); without one, death kicks you out to Campfire.' });

  // Apothecary Healing Potions + Mana + Buff Potions (Full 8-tier herb alignment!)
  const POTIONS = [
    { id: 'heal_pot_1',   name: 'Minor Healing Potion',   icon: '🧪', category: 'potion', effect: 'heal',          healFlat: 65,  price: 55,   artisanReq: 1,  herbTier: 1, rareMat: null,             baseTime: 2.0, guide: 'Instantly restores 65 HP (+CON bonus). Brewed at Camp Apothecary.' },
    { id: 'heal_pot_2',   name: 'Greater Healing Potion', icon: '❤️‍🩹', category: 'potion', effect: 'heal',          healFlat: 165, price: 145,  artisanReq: 10, herbTier: 2, rareMat: 'frost_shard',    baseTime: 2.6, guide: 'Instantly restores 165 HP (+CON bonus). Requires Frost Shard.' },
    { id: 'heal_pot_t3',  name: 'Hearty Healing Potion',  icon: '🧪', category: 'potion', effect: 'heal',          healFlat: 245, price: 225,  artisanReq: 25, herbTier: 3, rareMat: 'frost_shard',    baseTime: 2.9, guide: 'Instantly restores 245 HP (+CON bonus). Requires Frost Shard.' },
    { id: 'heal_pot_3',   name: 'Super Healing Potion',   icon: '🍷', category: 'potion', effect: 'heal',          healFlat: 340, price: 330,  artisanReq: 36, herbTier: 4, rareMat: 'dungeon_core',   baseTime: 3.2, guide: 'Instantly restores 340 HP (+CON bonus). Requires Abyssal Core.' },
    { id: 'heal_pot_t5',  name: 'Vitality Elixir',        icon: '🍷', category: 'potion', effect: 'heal',          healFlat: 470, price: 480,  artisanReq: 55, herbTier: 5, rareMat: 'dungeon_core',   baseTime: 3.6, guide: 'Instantly restores 470 HP (+CON bonus). Requires Abyssal Core.' },
    { id: 'heal_pot_4',   name: 'Eldervale Elixir',       icon: '⚗️', category: 'potion', effect: 'rejuv',         healPct: 75,   manaPct: 75, price: 680, artisanReq: 65, herbTier: 6, rareMat: 'occult_essence', baseTime: 4.0, guide: 'Restores 75% HP & 75% MP / Focus instantly!' },
    { id: 'heal_pot_t7',  name: "Warden's Elixir",        icon: '⚗️', category: 'potion', effect: 'heal',          healFlat: 680, price: 920,  artisanReq: 82, herbTier: 7, rareMat: 'warped_crystal', baseTime: 4.3, guide: 'Instantly restores 680 HP (+CON bonus). Requires Rift Crystal.' },
    { id: 'heal_pot_t8',  name: 'Grimbloom Draught',      icon: '⚗️', category: 'potion', effect: 'rejuv',         healPct: 90,   manaPct: 90, price: 1250, artisanReq: 95, herbTier: 8, rareMat: 'warped_crystal', baseTime: 4.6, guide: 'Restores 90% HP & 90% MP / Focus instantly!' },
    { id: 'pot_mana',     name: 'Mana Draught',           icon: '🔵', category: 'potion', effect: 'mana',          manaFlat: 45,  price: 70,   artisanReq: 5,  herbTier: 1, rareMat: null,             baseTime: 2.2, guide: 'Instantly restores 45 Mana in dungeons.' },
    { id: 'pot_mana_2',   name: 'Greater Mana Draught',   icon: '🔵', category: 'potion', effect: 'mana',          manaFlat: 105, price: 165,  artisanReq: 28, herbTier: 3, rareMat: null,             baseTime: 2.6, guide: 'Instantly restores 105 Mana in dungeons.' },
    { id: 'pot_mana_3',   name: 'Super Mana Draught',     icon: '🔵', category: 'potion', effect: 'mana',          manaFlat: 190, price: 360,  artisanReq: 52, herbTier: 5, rareMat: 'dungeon_core',   baseTime: 3.1, guide: 'Instantly restores 190 Mana in dungeons.' },
    { id: 'pot_mana_4',   name: 'Runic Mana Elixir',      icon: '🔵', category: 'potion', effect: 'mana',          manaFlat: 320, price: 780,  artisanReq: 80, herbTier: 7, rareMat: 'warped_crystal', baseTime: 3.8, guide: 'Instantly restores 320 Mana in dungeons.' },
    { id: 'pot_gatherer', name: "Gatherer's Potion",      icon: '🟢', category: 'potion', effect: 'skill_boost',   boostAmount: 8, duration: 120, price: 85,  artisanReq: 10, herbTier: 2, cropTier: 2, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 2.8, guide: '+8 Gathering & Skill Door boost (Dungeon Cauldron only).' },
    { id: 'pot_artisan',  name: "Artisan's Potion",       icon: '🟣', category: 'potion', effect: 'artisan_boost', boostAmount: 8, duration: 120, price: 85,  artisanReq: 22, herbTier: 3, cropTier: 3, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 2.8, guide: '+8 Artisan crafting & Skill Door boost (Dungeon Cauldron only).' },
    { id: 'pot_combat',        name: 'Strong Combat Potion',     icon: '🔥', category: 'potion', effect: 'combat',        duration: 90,  powerPct: 18,    price: 85,  artisanReq: 36, herbTier: 4, cropTier: 4, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 2.8, guide: '+18% combat damage & defence (Dungeon Cauldron only).' },
    { id: 'pot_gatherer_high', name: "Master Gatherer's Potion", icon: '🟢', category: 'potion', effect: 'skill_boost',   boostAmount: 14, duration: 150, price: 220, artisanReq: 50, herbTier: 5, cropTier: 5, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 3.2, guide: '+14 Gathering & Skill Door boost (Dungeon Cauldron only).' },
    { id: 'pot_artisan_high',  name: "Master Artisan's Potion",  icon: '🟣', category: 'potion', effect: 'artisan_boost', boostAmount: 14, duration: 150, price: 280, artisanReq: 65, herbTier: 6, cropTier: 6, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 3.4, guide: '+14 Artisan crafting & Skill Door boost (Dungeon Cauldron only).' },
    { id: 'pot_combat_high',   name: 'Grand Combat Potion',      icon: '🔥', category: 'potion', effect: 'combat',        duration: 150, powerPct: 18,    price: 360, artisanReq: 80, herbTier: 7, cropTier: 7, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 3.6, guide: '+18% combat damage & defence for 150s (Dungeon Cauldron only).' },
    { id: 'pot_rejuv',    name: 'Rejuvenation Potion',    icon: '💖', category: 'potion', effect: 'rejuv',         healPct: 55,   manaPct: 50,    price: 220, artisanReq: 50, herbTier: 5, cropTier: 5, rareMat: null, dungeonOnly: true, station: 'cauldron', baseTime: 3.0, guide: 'Restores 55% HP & 50% MP / Focus (Dungeon Cauldron only).' },
  ];
  for (const p of POTIONS) regItem(p);

  // --- Town Monolith Blessings (sourced from DH.Balance.blessings) ---
  const BB = DH.Balance.blessings;
  const ALTAR_BLESSINGS = [
    { id: 'valor',   name: 'Blessing of Valor',     icon: '⚔️', cost: BB.valor.baseCost,   maxTier: BB.maxTier, ...BB.valor,   desc: '+10% → +22% Damage, +12% → +24% Combat XP, +20% → +44% Ammo Saver & +15% → +35% Rage Surge.' },
    { id: 'ward',    name: 'Blessing of Flow',      icon: '❤️', cost: BB.ward.baseCost,    maxTier: BB.maxTier, ...BB.ward,    desc: '+15% → +35% Max HP, +30% → +70% Resource Flow (Mana/Focus/Rage) & Triangle Ward (-0.04×→-0.12× incoming / +0.02×→+0.08× outgoing).' },
    { id: 'fortune', name: 'Blessing of Fortune',   icon: '💎', cost: BB.fortune.baseCost, maxTier: BB.maxTier, ...BB.fortune, desc: '+20% → +40% Rare Material drops & +15% → +35% Gathering XP.' },
    { id: 'craft',   name: 'Blessing of the Forge', icon: '🔨', cost: BB.craft.baseCost,   maxTier: BB.maxTier, ...BB.craft,   desc: '+12% → +28% Masterwork gear & 2× Consumables at Camp stations.' },
  ];

  // --- Camp Farm Plot Upgrades (8 Patches across 2 Courtyards + 2 Center Trees + Perimeter Stations) ---
  const GARDEN_PLOT_COSTS = [0, 8000, 40000, 120000, 260000, 500000, 750000, 1100000];
  const GARDEN_PLOT_REQS = [1, 5, 25, 45, 65, 80, 90, 95];
  const GARDEN_PLOT_MATS = [
    [],
    [{ id: 'log_t1', qty: 10 }, { id: 'herb_t1', qty: 5 }],
    [{ id: 'log_t3', qty: 20 }, { id: 'frost_shard', qty: 2 }],
    [{ id: 'log_t4', qty: 25 }, { id: 'dungeon_core', qty: 3 }],
    [{ id: 'log_t6', qty: 25 }, { id: 'occult_essence', qty: 3 }],
    [{ id: 'log_t7', qty: 30 }, { id: 'warped_crystal', qty: 3 }],
    [{ id: 'log_t7', qty: 35 }, { id: 'occult_essence', qty: 4 }],
    [{ id: 'log_t8', qty: 40 }, { id: 'warped_crystal', qty: 5 }],
  ];
  const GARDEN_TREE_COST = 20000;
  const GARDEN_TREE_REQ = 15;
  const GARDEN_TREE_MATS = [
    { id: 'log_t2', qty: 15 },
    { id: 'ore_t2', qty: 10 },
  ];
  const GARDEN_TREE2_COST = 350000;
  const GARDEN_TREE2_REQ = 70;
  const GARDEN_TREE2_MATS = [
    { id: 'log_t6', qty: 30 },
    { id: 'ore_t6', qty: 20 },
    { id: 'occult_essence', qty: 2 },
  ];
  const GARDEN_WELL_TIERS = [
    { tier: 0, name: 'Dry Well',         speedCut: 0,    cost: 0,      req: 1,  mats: [], desc: 'Base growth time.' },
    { tier: 1, name: 'Stone Well',       speedCut: 0.10, cost: 12000,  req: 12, mats: [{ id: 'ore_t1', qty: 15 }, { id: 'log_t1', qty: 10 }], desc: '-10% growth time across all patches.' },
    { tier: 2, name: 'Copper Pump Well', speedCut: 0.20, cost: 60000,  req: 30, mats: [{ id: 'ore_t3', qty: 20 }, { id: 'frost_shard', qty: 2 }], desc: '-20% growth time across all patches.' },
    { tier: 3, name: 'Arcane Aqueduct',  speedCut: 0.30, cost: 180000, req: 55, mats: [{ id: 'ore_t5', qty: 25 }, { id: 'occult_essence', qty: 3 }], desc: '-30% growth time across all patches.' },
  ];
  const GARDEN_SCARECROW_TIERS = [
    { tier: 0, name: 'No Scarecrow',      yieldBonus: 0,    seedReturnBonus: 0,    cost: 0,      req: 1,  mats: [], desc: 'Unprotected crops (20% base seed save).' },
    { tier: 1, name: 'Straw Scarecrow',   yieldBonus: 0.08, seedReturnBonus: 0.05, cost: 10000,  req: 10, mats: [{ id: 'log_t1', qty: 12 }, { id: 'herb_t1', qty: 8 }], desc: 'Protects crops, +8% yield & 25% seed save.' },
    { tier: 2, name: 'Ironwood Guardian', yieldBonus: 0.16, seedReturnBonus: 0.10, cost: 45000,  req: 28, mats: [{ id: 'log_t3', qty: 20 }, { id: 'ore_t3', qty: 15 }], desc: 'Full guard, +16% yield & 30% seed save.' },
    { tier: 3, name: 'Rune Ward Totem',   yieldBonus: 0.25, seedReturnBonus: 0.15, cost: 130000, req: 50, mats: [{ id: 'log_t5', qty: 20 }, { id: 'dungeon_core', qty: 3 }], desc: 'Arcane ward, +25% yield & 35% seed save.' },
  ];
  const COMPOST_DEFS = [
    { id: 'compost_1', name: 'Compost',      icon: '🪣', yieldBonus: 0.25, matQty: 2, desc: '+25% harvest yield on planted patch.' },
    { id: 'compost_2', name: 'Rich Compost', icon: '🌿', yieldBonus: 0.50, matQty: 4, desc: '+50% harvest yield on planted patch.' },
    { id: 'compost_3', name: 'Arcane Mulch', icon: '✨', yieldBonus: 1.00, matQty: 6, desc: '+100% harvest yield (2×) on planted patch!' },
  ];

  // --- Campfire Contract Guild Ranks (Rank 1–6, leveled by completing contracts) ---
  const GUILD_RANKS = [
    { rank: 1, name: 'Initiate',      req: 0,  maxActive: 1, coinBonus: 0,    refreshMin: 5, extraCache: 0, eliteChance: 0,    perk: '1 Active Slot • Base rewards' },
    { rank: 2, name: 'Scout',         req: 5,  maxActive: 1, coinBonus: 0.10, refreshMin: 5, extraCache: 0, eliteChance: 0,    perk: '+10% Contract Coins' },
    { rank: 3, name: 'Runner',        req: 12, maxActive: 2, coinBonus: 0.15, refreshMin: 3, extraCache: 0, eliteChance: 0,    perk: '2 Active Slots • +15% Coins • 3m Refresh' },
    { rank: 4, name: 'Quartermaster', req: 25, maxActive: 2, coinBonus: 0.25, refreshMin: 3, extraCache: 1, eliteChance: 0,    perk: '+25% Coins • +1 Cache Item' },
    { rank: 5, name: 'Warden',        req: 45, maxActive: 3, coinBonus: 0.35, refreshMin: 3, extraCache: 1, eliteChance: 0.15, perk: '3 Active Slots • +35% Coins • 15% ★ Elite' },
    { rank: 6, name: 'Guildmaster',   req: 75, maxActive: 3, coinBonus: 0.50, refreshMin: 3, extraCache: 2, eliteChance: 0.30, perk: '+50% Coins • +2 Cache • 30% ★ Elite (2×)' },
  ];

  // --- Town Market Catalog (Dynamic: stocks low-tier T1 + materials up to 2 tiers below highest unlocked!) ---
  const MARKET_STOCK = [
    { id: 'heal_pot_1', qty: 1 },
    { id: 'heal_pot_1', qty: 5 },
    { id: 'heal_pot_2', qty: 1 },
    { id: 'pot_mana', qty: 2 },
    { id: 'empty_vial', qty: 5 },
    { id: 'ore_t1', qty: 5 },
    { id: 'log_t1', qty: 5 },
    { id: 'herb_t1', qty: 5 },
    { id: 'raw_fish_t1', qty: 5 },
    { id: 'food_t1', qty: 5 },
    { id: 'rune_essence', qty: 10 },
    { id: 'law_rune', qty: 10 },
    { id: 'runes_t1', qty: 30 },
    { id: 'arrows_t1', qty: 30 },
    { id: 'ring_crit_t1', qty: 1 },
    { id: 'ring_wealth_t1', qty: 1 },
    { id: 'ring_gather_t1', qty: 1 },
    { id: 'ring_artisan_t1', qty: 1 },
    { id: 'ring_ward_t1', qty: 1 },
  ];

  function getMerchantStock(maxMatTier = 1) {
    const cap = Math.max(1, Math.min(6, Number(maxMatTier) || 1));
    const stock = [
      { id: 'heal_pot_1', qty: 1 },
      { id: 'heal_pot_1', qty: 5 },
      { id: 'heal_pot_2', qty: 1 },
      { id: 'pot_mana', qty: 2 },
      { id: 'empty_vial', qty: 5 },
      { id: 'food_t1', qty: 5 },
    ];
    for (let t = 1; t <= cap; t++) {
      const bundle = t === 1 ? 5 : (t <= 3 ? 3 : 2);
      stock.push({ id: `ore_t${t}`, qty: bundle });
      stock.push({ id: `log_t${t}`, qty: bundle });
      stock.push({ id: `herb_t${t}`, qty: bundle });
      stock.push({ id: `raw_fish_t${t}`, qty: bundle });
    }
    stock.push(
      { id: 'rune_essence', qty: 10 },
      { id: 'law_rune', qty: 10 },
      { id: 'runes_t1', qty: 30 },
      { id: 'arrows_t1', qty: 30 },
      { id: 'ring_crit_t1', qty: 1 },
      { id: 'ring_wealth_t1', qty: 1 },
      { id: 'ring_gather_t1', qty: 1 },
      { id: 'ring_artisan_t1', qty: 1 },
      { id: 'ring_ward_t1', qty: 1 }
    );
    return stock;
  }

  // --- Eldervale Relics (All 7 Permanently Active at 100%, sourced from DH.Balance.relics) ---
  const BR = DH.Balance.relics;
  const RING_CLASSES = [
    { id: 'berserker', name: 'Ravager',     icon: '⚔️', desc: '+2.5% Melee dmg, +3.5 starting Rage & +2% Rage gain per tier.', bonusPerTier: BR.classes.berserker.powerPctPerTier, maxTier: BR.maxTier },
    { id: 'sniper',    name: 'Ranger',      icon: '🏹', desc: '+2.5% Ranged dmg, +1.2% Ranged crit & +3% Focus regen per tier.', bonusPerTier: BR.classes.sniper.powerPctPerTier, maxTier: BR.maxTier },
    { id: 'blazer',    name: 'Runecaster',  icon: '🔥', desc: '+2.5% Magic dmg, -1.5% Mana cost & +0.07 MP/s regen per tier.', bonusPerTier: BR.classes.blazer.powerPctPerTier, maxTier: BR.maxTier },
    { id: 'tank',      name: 'Warden',      icon: '🛡️', desc: '+1.5% Damage Reduction & +15 Max HP per tier.', bonusPerTier: BR.classes.tank.drPctPerTier, maxTier: BR.maxTier },
    { id: 'gatherer',  name: 'Harvester',   icon: '⛏️', desc: '+4% Gathering XP & +4% extra yield (all 4 skills) per tier.', bonusPerTier: BR.classes.gatherer.xpPctPerTier, maxTier: BR.maxTier },
    { id: 'artisan',   name: 'Forgemaster', icon: '🔨', desc: '+3% Save Mats & +3% Masterwork chance per tier.', bonusPerTier: BR.classes.artisan.saveMatPctPerTier, maxTier: BR.maxTier },
    { id: 'medic',     name: 'Healer',      icon: '❤️', desc: '+4% Healing/Rejuv pot power, -0.05s Auto-Eat CD & +0.5% Auto-Eat eff per tier.', bonusPerTier: BR.classes.medic.healPctPerTier, maxTier: BR.maxTier },
  ];

  // --- Quartermaster Orin Rewards (Token costs scaled to match 20% floor XP curve!) ---
  const MARMAROS_REWARDS = [
    { id: 'pack_slot_2',     name: 'Dungeon Pack Slot II',  icon: '🎒', cost: 150,    reqDg: 1,  desc: 'Unlocks a 2nd Dungeon Pack slot in Strongbox (max 25 items per slot).' },
    { id: 'loadout_slot_1',  name: 'Loadout Preset I',      icon: '📋', cost: 200,    reqDg: 1,  desc: 'Unlocks Loadout Preset Slot 1 in Strongbox to save & 1-tap swap a full 11-slot gear set.' },
    { id: 'charming_imp',    name: 'Coin Sprite',           icon: '🧚', cost: 400,    reqDg: 1,  desc: '+15% extra Gold when selling items to the Merchant & Peddler.' },
    { id: 'pack_slot_3',     name: 'Dungeon Pack Slot III', icon: '🎒', cost: 600,    reqDg: 5,  desc: 'Unlocks a 3rd Dungeon Pack slot in Strongbox (max 25 items per slot).' },
    { id: 'gatestone_pouch', name: 'Waystone Satchel',      icon: '🌀', cost: 900,    reqDg: 10, desc: 'Auto-refills your Teleporter to 10/10 Charges on floor start & free Waystone drops.' },
    { id: 'loadout_slot_2',  name: 'Loadout Preset II',     icon: '📋', cost: 1200,   reqDg: 10, desc: 'Unlocks Loadout Preset Slot 2 (great for a 2nd style like Ranged or Magic!).' },
    { id: 'pack_slot_4',     name: 'Dungeon Pack Slot IV',  icon: '🎒', cost: 1800,   reqDg: 12, desc: 'Unlocks a 4th Dungeon Pack slot in Strongbox (max 25 items per slot).' },
    { id: 'scroll_cleansing', name: "Artisan's Codex",      icon: '📜', cost: 2200,   reqDg: 20, desc: '+15% extra chance to preserve materials when crafting.' },
    { id: 'loadout_slot_3',  name: 'Loadout Preset III',    icon: '📋', cost: 3500,   reqDg: 20, desc: 'Unlocks Loadout Preset Slot 3 so you can swap freely across Melee, Ranged & Magic!' },
    { id: 'pack_stack_50',   name: 'Deep Pack Pouches',     icon: '🎒', cost: 4500,   reqDg: 25, desc: 'Doubles Dungeon Pack stack capacity from 25 to 50 items per slot.' },
    { id: 'loadout_slot_4',  name: 'Loadout Preset IV',     icon: '📋', cost: 7000,   reqDg: 30, desc: 'Unlocks Loadout Preset Slot 4 in Strongbox.' },
    { id: 'loadout_slot_5',  name: 'Loadout Preset V',      icon: '📋', cost: 12000,  reqDg: 45, desc: 'Unlocks Loadout Preset Slot 5 in Strongbox.' },
    { id: 'loadout_slot_6',  name: 'Loadout Preset VI',     icon: '📋', cost: 20000,  reqDg: 60, desc: 'Unlocks Loadout Preset Slot 6 in Strongbox.' },
    { id: 'chaotic_relic',   name: 'Fury Talisman',         icon: '⚡', cost: 16000,  reqDg: 45, desc: '+15% global combat damage & +15% faster auto-attack speed.' },
    { id: 'eldervale_aura',  name: 'Eldervale Aura',        icon: '🌟', cost: 65000,  reqDg: 65, desc: '+10% Floor XP & +3 Skill Door mastery.' },
    { id: 'dg_cape',         name: 'Grand Expedition Cloak', icon: '🧣', cost: 450000, reqDg: 99, desc: '+12% all combat power, +15% Floor XP & permanent carry.' },
  ];

  // --- Skill Doors (Aligned with Unified Gathering, Artisan & Combat!) ---
  const SKILL_DOORS = [
    { skill: 'gathering', name: 'Collapsed Ore Vein', icon: '⛏️', verb: 'Mine rubble' },
    { skill: 'gathering', name: 'Tangled Demon Roots', icon: '🪓', verb: 'Chop roots' },
    { skill: 'gathering', name: 'Flooded Chasm', icon: '🎣', verb: 'Navigate rapids' },
    { skill: 'artisan', name: 'Rusted Gear Lock', icon: '🔨', verb: 'Repair mechanism' },
    { skill: 'artisan', name: 'Alchemical Seal', icon: '🧪', verb: 'Dissolve barrier' },
    { skill: 'artisan', name: 'Runic Ward', icon: '🔮', verb: 'Imbue seal' },
    { skill: 'combat', name: 'Barred Iron Gate', icon: '💪', verb: 'Force gate' },
  ];

  const SMUGGLER_GUIDE = [
    { title: 'Base Camp vs. Dungeon', body: 'Prepare at Camp (Campfire, Monolith, Artificer, Apothecary, Strongbox & Merchant), load supplies from your Strongbox into your Dungeon Pack, then delve Eldervale for XP, Tokens, and Dungeon-only materials!' },
    { title: 'Three Level Systems', body: 'Gathering (1–99) & Artisan (1–99) sum to your Player Level. Combat Level rises strictly from slaying monsters and awards +3 Stat Points every level-up!' },
    { title: 'Gear, 5 Stats & Toolbelt', body: 'Equipped Weapons, Armour, Rings & Amulets boost your 5 Stats (ATK, STR, CON, INT, PER) and Gathering Yield. Your 7-slot Toolbelt stays active permanently for Mining, Woodcutting, Fishing, Foraging & Artisan!' },
    { title: 'Combat-Scaled Dungeons', body: 'Regular mobs spawn at Dungeon Level -2 to +1; Bosses spawn at +2 to +4. Gathering nodes scale to your Gathering Level so you are never locked out!' },
    { title: 'Doors, Keys & Waystones', body: 'Collect up to 48 shaped keys in your Key Pouch, unlock Guardian/Skill doors, solve 6 puzzle rooms, and drop Waystones to teleport cleanly!' },
  ];

  // --- 3 Tactical Combat Stances per Weapon Style (auto-switches with equipped weapon!) ---
  const STYLE_STANCES = {
    melee: {
      defence:  { id: 'defence',  icon: '🛡️', name: 'Defence',     desc: '+25% Armour & +8% DR, -15% Power' },
      balanced: { id: 'balanced', icon: '⚖️', name: 'Balanced',    desc: 'Standard Melee Power & Defence' },
      strike:   { id: 'strike',   icon: '⚔️', name: 'Strike',      desc: '+15% Power & +5% Crit, -15% Armour' },
    },
    ranged: {
      defence:  { id: 'defence',  icon: '💨', name: 'Evade',       desc: '+14% Dodge, +15% Armour & +55% Focus Regen, -12% Power' },
      balanced: { id: 'balanced', icon: '⚖️', name: 'Balanced',    desc: 'Standard Ranged Power & +25% Focus Regen' },
      strike:   { id: 'strike',   icon: '🏹', name: 'Quick Shot',  desc: '+18% Faster Shots & +6% Crit (costs 4 Focus/shot), -10% Armour' },
    },
    magic: {
      defence:  { id: 'defence',  icon: '🔮', name: 'Mana Shield', desc: '+14% DR (costs 2 MP/hit), -12% Power' },
      balanced: { id: 'balanced', icon: '⚖️', name: 'Balanced',    desc: 'Standard Spell Power & Defence' },
      strike:   { id: 'strike',   icon: '⚡', name: 'Overcharge',  desc: '+24% Power & +8% Crit (costs 3 MP/cast)' },
    },
  };

  // --- Declarative Town Crafting Recipe Templates (moved 1:1 from dungeon.js) ---
  const TOWN_CRAFT_STATIC_RECIPES = {
    runes: [
      {
        id: 'ammo_law',
        category: 'runes',
        speedStat: 'INT',
        outId: 'law_rune',
        outQty: 5,
        req: 1,
        baseTime: 1.6,
        xp: 26,
        isGear: false,
        inputs: [
          { id: 'rune_essence', qty: 1 },
          { id: 'gem_shard', qty: 1 },
        ],
      },
    ],
  };

  const TOWN_CRAFT_TIER_TEMPLATES = {
    melee: [
      { idPrefix: 'smith_wep',          outPrefix: 'melee_wep',    speedStat: 'STR', baseTimeBase: 2.2, baseTimePerTier: 0.3,  xpBase: 'gear',               isGear: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'smith_1h',           outPrefix: 'melee_1h',     speedStat: 'STR', baseTimeBase: 2.0, baseTimePerTier: 0.26, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'smith_arm',          outPrefix: 'melee_arm',    speedStat: 'STR', baseTimeBase: 2.5, baseTimePerTier: 0.32, xpBase: 'arm',                isGear: true, inputs: [{ mat: 'ore', qty: 3 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'smith_head',         outPrefix: 'head',         speedStat: 'STR', baseTimeBase: 2.0, baseTimePerTier: 0.25, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'ore', qty: 2 }] },
      { idPrefix: 'smith_legs',         outPrefix: 'legs',         speedStat: 'STR', baseTimeBase: 2.3, baseTimePerTier: 0.28, xpBase: 'gear', xpMult: 0.95, isGear: true, inputs: [{ mat: 'ore', qty: 2 }] },
      { idPrefix: 'smith_shield',       outPrefix: 'shield',       speedStat: 'STR', baseTimeBase: 2.2, baseTimePerTier: 0.28, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'ore', qty: 2 }] },
      { idPrefix: 'smith_gloves',       outPrefix: 'gloves',       speedStat: 'STR', baseTimeBase: 1.8, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.78, isGear: true, inputs: [{ mat: 'ore', qty: 1 }] },
      { idPrefix: 'smith_boots',        outPrefix: 'boots',        speedStat: 'STR', baseTimeBase: 1.8, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.78, isGear: true, inputs: [{ mat: 'ore', qty: 1 }] },
      { idPrefix: 'smith_melee_cape',   outPrefix: 'melee_cape',   speedStat: 'STR', baseTimeBase: 1.9, baseTimePerTier: 0.23, xpBase: 'gear', xpMult: 0.82, isGear: true, inputs: [{ mat: 'ore', qty: 2 }] },
      { idPrefix: 'smith_neck',         outPrefix: 'neck',         speedStat: 'STR', baseTimeBase: 2.2, baseTimePerTier: 0.26, xpBase: 'gear', xpMult: 0.96, isGear: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_or_gem', qty: 1 }] },
      { idPrefix: 'smith_melee_neck',   outPrefix: 'melee_neck',   speedStat: 'STR', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.90, isGear: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'gem_shard', qty: 1 }] },
      { idPrefix: 'smith_melee_ring',   outPrefix: 'melee_ring',   speedStat: 'STR', baseTimeBase: 1.9, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'ore', qty: 1 }, { mat: 'gem_shard', qty: 1 }] },
      { idPrefix: 'smith_special_ring', outPrefix: 'special_ring', speedStat: 'STR', baseTimeBase: 2.1, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_or_gem', qty: 1 }] },
    ],
    ranged: [
      { idPrefix: 'wood_bow',           outPrefix: 'ranged_wep',    speedStat: 'STR', baseTimeBase: 2.2, baseTimePerTier: 0.3,  xpBase: 'gear',               isGear: true, inputs: [{ mat: 'log', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'wood_xbow',          outPrefix: 'ranged_1h',     speedStat: 'STR', baseTimeBase: 2.0, baseTimePerTier: 0.26, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'log', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'wood_rhead',         outPrefix: 'ranged_head',   speedStat: 'STR', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_arm',           outPrefix: 'ranged_arm',    speedStat: 'STR', baseTimeBase: 2.4, baseTimePerTier: 0.3,  xpBase: 'arm',                isGear: true, inputs: [{ mat: 'log', qty: 3 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'wood_rlegs',         outPrefix: 'ranged_legs',   speedStat: 'STR', baseTimeBase: 2.2, baseTimePerTier: 0.26, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_roff',          outPrefix: 'ranged_off',    speedStat: 'STR', baseTimeBase: 2.1, baseTimePerTier: 0.25, xpBase: 'gear', xpMult: 0.90, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_ranged_neck',   outPrefix: 'ranged_neck',   speedStat: 'STR', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.90, isGear: true, inputs: [{ mat: 'log', qty: 2 }, { mat: 'gem_shard', qty: 1 }] },
      { idPrefix: 'wood_ranged_gloves', outPrefix: 'ranged_gloves', speedStat: 'STR', baseTimeBase: 1.8, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.78, isGear: true, inputs: [{ mat: 'log', qty: 1 }] },
      { idPrefix: 'wood_ranged_boots',  outPrefix: 'ranged_boots',  speedStat: 'STR', baseTimeBase: 1.8, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.78, isGear: true, inputs: [{ mat: 'log', qty: 1 }] },
      { idPrefix: 'wood_ranged_cape',   outPrefix: 'ranged_cape',   speedStat: 'STR', baseTimeBase: 1.9, baseTimePerTier: 0.23, xpBase: 'gear', xpMult: 0.82, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_ranged_ring',   outPrefix: 'ranged_ring',   speedStat: 'STR', baseTimeBase: 1.9, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'log', qty: 1 }, { mat: 'gem_shard', qty: 1 }] },
    ],
    arrows: [
      { idPrefix: 'ammo_arrows', outPrefix: 'arrows', speedStat: 'STR', outQty: 15, baseTimeBase: 1.7, baseTimePerTier: 0.16, xpBase: 'ammo', isGear: false, inputs: [{ mat: 'ore', qty: 1 }, { mat: 'log', qty: 1 }] },
    ],
    magic: [
      { idPrefix: 'wood_staff',         outPrefix: 'magic_wep',    speedStat: 'INT', baseTimeBase: 2.2, baseTimePerTier: 0.3,  xpBase: 'gear',               isGear: true, inputs: [{ mat: 'log', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'wood_wand',          outPrefix: 'magic_1h',     speedStat: 'INT', baseTimeBase: 2.0, baseTimePerTier: 0.26, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'log', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'wood_mhead',         outPrefix: 'magic_head',   speedStat: 'INT', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_marm',          outPrefix: 'magic_arm',    speedStat: 'INT', baseTimeBase: 2.4, baseTimePerTier: 0.3,  xpBase: 'arm',                isGear: true, inputs: [{ mat: 'log', qty: 3 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'wood_mlegs',         outPrefix: 'magic_legs',   speedStat: 'INT', baseTimeBase: 2.2, baseTimePerTier: 0.26, xpBase: 'gear', xpMult: 0.92, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_moff',          outPrefix: 'magic_off',    speedStat: 'INT', baseTimeBase: 2.1, baseTimePerTier: 0.25, xpBase: 'gear', xpMult: 0.90, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'wood_cape',          outPrefix: 'cape',         speedStat: 'INT', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'log', qty: 2 }] },
      { idPrefix: 'weave_magic_gloves', outPrefix: 'magic_gloves', speedStat: 'INT', baseTimeBase: 1.8, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.78, isGear: true, inputs: [{ mat: 'log', qty: 1 }] },
      { idPrefix: 'weave_magic_boots',  outPrefix: 'magic_boots',  speedStat: 'INT', baseTimeBase: 1.8, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.78, isGear: true, inputs: [{ mat: 'log', qty: 1 }] },
      { idPrefix: 'weave_magic_neck',   outPrefix: 'magic_neck',   speedStat: 'INT', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.90, isGear: true, inputs: [{ mat: 'log', qty: 1 }, { mat: 'rune_essence', qty: 2 }, { mat: 'gem_shard', qty: 1 }] },
      { idPrefix: 'weave_magic_ring',   outPrefix: 'magic_ring',   speedStat: 'INT', baseTimeBase: 1.9, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.85, isGear: true, inputs: [{ mat: 'log', qty: 1 }, { mat: 'gem_shard', qty: 1 }] },
    ],
    runes: [
      { idPrefix: 'ammo_runes', outPrefix: 'runes', speedStat: 'INT', outQty: 15, baseTimeBase: 1.7, baseTimePerTier: 0.16, xpBase: 'ammo', isGear: false, inputs: [{ mat: 'rune_essence', qty: 2 }, { mat: 'gem_half_tier', qty: 1 }] },
    ],
    tools: [
      { idPrefix: 'tool_pickaxe', outPrefix: 'pickaxe', baseTimeBase: 2.0, baseTimePerTier: 0.25, xpBase: 'gear', xpMult: 0.92, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'log', qty: 1 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_hatchet', outPrefix: 'hatchet', baseTimeBase: 2.0, baseTimePerTier: 0.25, xpBase: 'gear', xpMult: 0.92, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'log', qty: 1 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_rod',     outPrefix: 'rod',     baseTimeBase: 1.9, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.85, isGear: true, isTool: true, inputs: [{ mat: 'log', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_sickle',  outPrefix: 'sickle',  baseTimeBase: 1.9, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.85, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_hammer',  outPrefix: 'hammer',  baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.90, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'log', qty: 1 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_knife',   outPrefix: 'knife',   baseTimeBase: 1.9, baseTimePerTier: 0.22, xpBase: 'gear', xpMult: 0.88, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 1 }, { mat: 'log', qty: 1 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_pan',     outPrefix: 'pan',     baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.90, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
      { idPrefix: 'tool_alembic', outPrefix: 'alembic', baseTimeBase: 2.0, baseTimePerTier: 0.24, xpBase: 'gear', xpMult: 0.90, isGear: true, isTool: true, inputs: [{ mat: 'ore', qty: 2 }, { mat: 'rare_opt', qty: 1 }] },
    ],
    cooking: [
      { idPrefix: 'cook_fish', outPrefix: 'food', speedStat: 'INT', baseTimeBase: 1.8, baseTimePerTier: 0.18, xpBase: 'cook',                 isGear: false, inputs: [{ mat: 'raw_fish', qty: 1 }] },
      { idPrefix: 'cook_meal', outPrefix: 'meal', speedStat: 'INT', baseTimeBase: 1.9, baseTimePerTier: 0.18, xpBase: 'cook', xpMultKey: 'mealCookXpMult', isGear: false, inputs: [{ mat: 'crop', qty: 1 }] },
    ],
  };

  const UTILITY_RING_RECIPE_SPEC = {
    baseTimeBase: 2.2,
    baseTimePerTier: 0.25,
    oreQty: 2,
    fallbackEssenceQty: 2,
  };

  const APOTHECARY_RECIPE_SPEC = {
    defaultBaseTime: 2.4,
    vialQty: 1,
    herbQty: 1,
    rareQty: 1,
  };

  // --- Per-Instance 4-Tier Quality Key Helpers (__worn / plain / __app / __mw) ---
  const QUALITY_TIERS = DH.Balance.quality.tiers;
  const QUALITY_SUFFIX_LIST = [
    QUALITY_TIERS.worn,
    QUALITY_TIERS.apprentice,
    QUALITY_TIERS.master,
  ];
  function getQualityKey(id) {
    if (typeof id !== 'string') return 'novice';
    for (const q of QUALITY_SUFFIX_LIST) {
      if (q.suffix && id.endsWith(q.suffix)) return q.key;
    }
    return 'novice';
  }
  function getQualityMeta(id) {
    return QUALITY_TIERS[getQualityKey(id)] || QUALITY_TIERS.novice;
  }
  function getQualityStatMult(id) {
    return getQualityMeta(id).statMult;
  }
  function getQualitySellMult(id) {
    return getQualityMeta(id).sellMult;
  }
  function isMasterworkId(id) {
    return getQualityKey(id) === 'master';
  }
  function baseItemId(id) {
    if (typeof id !== 'string') return id;
    for (const q of QUALITY_SUFFIX_LIST) {
      if (q.suffix && id.endsWith(q.suffix)) return id.slice(0, -q.suffix.length);
    }
    return id;
  }
  function toQualityId(id, qualityKey) {
    const base = baseItemId(id);
    const meta = QUALITY_TIERS[qualityKey] || QUALITY_TIERS.novice;
    return meta.suffix ? `${base}${meta.suffix}` : base;
  }
  function toMasterworkId(id) {
    return toQualityId(id, 'master');
  }
  function getItem(id) {
    if (!id) return null;
    return ITEMS[baseItemId(id)] || null;
  }
  function isQualityEligible(id) {
    const it = getItem(id);
    if (!it) return false;
    return Boolean((it.slot && it.slot !== 'ammo') || it.toolType);
  }
  const ITEMS_PROXY = new Proxy(ITEMS, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && !(prop in target)) {
        const base = baseItemId(prop);
        if (base !== prop && base in target) return target[base];
      }
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      if (typeof prop === 'string' && !(prop in target)) {
        const base = baseItemId(prop);
        if (base !== prop) return base in target;
      }
      return Reflect.has(target, prop);
    },
  });

  DH.Data = {
    APP_VERSION: 'v0.7.64',
    XP_TABLE,
    levelForXp,
    xpForLevel,
    legacyCombatXpForLevel,
    combatXpForLevel,
    combatLevelForXp,
    STAT_DEFS,
    STYLE_STANCES,
    TOOL_SLOTS,
    SKILLS,
    THEMES,
    getThemeForFloor,
    getFloorUnlockLevel,
    SIZES,
    COMPLEXITIES,
    KEYS_48,
    COLOR_KEYS,
    KEY_BY_ID,
    TIERS,
    ITEM_FILTER_GROUPS,
    ITEMS: ITEMS_PROXY,
    QUALITY_TIERS,
    getQualityKey,
    getQualityMeta,
    getQualityStatMult,
    getQualitySellMult,
    isMasterworkId,
    baseItemId,
    toQualityId,
    toMasterworkId,
    isQualityEligible,
    getItem,
    hasTag,
    UTILITY_RINGS,
    RARE_MATERIALS,
    TRASH_LOOT,
    POTIONS,
    ALTAR_BLESSINGS,
    GARDEN_PLOT_COSTS,
    GARDEN_PLOT_REQS,
    GARDEN_PLOT_MATS,
    GARDEN_TREE_COST,
    GARDEN_TREE_REQ,
    GARDEN_TREE_MATS,
    GARDEN_TREE2_COST,
    GARDEN_TREE2_REQ,
    GARDEN_TREE2_MATS,
    GARDEN_WELL_TIERS,
    GARDEN_SCARECROW_TIERS,
    COMPOST_DEFS,
    GUILD_RANKS,
    MARKET_STOCK,
    getMerchantStock,
    RING_CLASSES,
    MARMAROS_REWARDS,
    SKILL_DOORS,
    SMUGGLER_GUIDE,
    TOWN_CRAFT_STATIC_RECIPES,
    TOWN_CRAFT_TIER_TEMPLATES,
    UTILITY_RING_RECIPE_SPEC,
    APOTHECARY_RECIPE_SPEC,
  };
})(window.Eldervale);
