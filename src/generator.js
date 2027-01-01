// ============================================================================
// Eldervale Expedition — Procedural Grid Dungeon Generator (4x4, 4x8, 8x8)
// Combat-Level Monster/Boss Scaling + Gathering-Level Node Scaling
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  const DIRS = [
    { key: 'n', dx: 0, dy: -1, opp: 's', label: 'North' },
    { key: 'e', dx: 1, dy: 0, opp: 'w', label: 'East' },
    { key: 's', dx: 0, dy: 1, opp: 'n', label: 'South' },
    { key: 'w', dx: -1, dy: 0, opp: 'e', label: 'West' },
  ];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function coordKey(x, y) {
    return `${x},${y}`;
  }

  function getTierForLevel(level, biasHigh = false) {
    const unlocked = DH.Data.TIERS.filter((t) => t.req <= Math.max(1, level));
    if (unlocked.length === 0) return 1;
    const top = unlocked.slice(Math.max(0, unlocked.length - (biasHigh ? 2 : 3)));
    return pick(top).tier;
  }

  function getTierForFloor(floor) {
    return DH.Balance.getTierForFloor(floor);
  }

  function rollTierCapped(maxTier, biasHigh = false) {
    const cap = Math.max(1, Math.min(DH.Data.TIERS.length, Math.floor(Number(maxTier) || 1)));
    const minTier = Math.max(1, cap - (biasHigh ? 1 : 2));
    return randInt(minTier, cap);
  }

  // --- Combat-Level Driven Monster & Boss Scaling (Reads from DH.Balance) ---
  // Regular monsters: Dungeon Level - 2 to Dungeon Level + 1
  // Bosses / Elites:  Dungeon Level + 2 to Dungeon Level + 4
  function buildMonster(template, dungeonLevel, partySize, isBoss, theme) {
    const bc = DH.Balance.combat;
    const lv = isBoss
      ? randInt(dungeonLevel + 2, dungeonLevel + 4)
      : randInt(Math.max(1, dungeonLevel - 2), dungeonLevel + 1);

    const partyHpMult = 1 + (partySize - 1) * 0.36;
    const bossHpMult = isBoss ? bc.bossHpMult : 1.0;
    const bossDmgMult = isBoss ? bc.bossDmgMult : 1.0;

    const maxHp = Math.round((bc.mobHpBase + lv * bc.mobHpLinear + lv * lv * bc.mobHpQuad) * partyHpMult * bossHpMult);
    const maxHit = Math.round((bc.mobMaxHitBase + lv * bc.mobMaxHitLinear) * bossDmgMult);
    const defence = Math.round((bc.mobDefBase + lv * bc.mobDefLinear) * (isBoss ? bc.bossDefMult : 1.0));
    const stepXp = Math.max(1, DH.Data.combatXpForLevel(lv + 1) - DH.Data.combatXpForLevel(lv));
    const combatXp = Math.round(Math.max(bc.mobXpMin, stepXp * bc.mobXpStepRatio) * (isBoss ? bc.bossXpMult : 1.0));
    const bodyType = template.bodyType || 'humanoid';
    const btm = (DH.Balance.drops.bodyTypeModifiers && DH.Balance.drops.bodyTypeModifiers[bodyType]) || null;
    const coinMult = btm && typeof btm.coinMult === 'number' ? btm.coinMult : 1.0;
    const rawCoins = randInt(bc.mobCoinsMinBase + lv * bc.mobCoinsMinLinear, bc.mobCoinsMaxBase + lv * bc.mobCoinsMaxLinear) * (isBoss ? bc.bossCoinsMult : 1);
    const coins = Math.max(1, Math.round(rawCoins * coinMult));

    return {
      uid: `mob_${Math.random().toString(36).slice(2, 9)}`,
      templateId: template.id,
      name: template.name,
      icon: template.icon,
      style: template.style,
      bodyType,
      isBoss: !!isBoss,
      level: lv,
      maxHp,
      hp: maxHp,
      maxHit,
      defence,
      combatXp,
      coins,
      rareMat: theme ? theme.rareMat : 'frost_shard',
      attackCd: isBoss ? bc.bossAttackIntervalSec : bc.mobAttackIntervalSec + Math.random() * 0.5,
      stunTimer: 0,
      mechanicName: template.mechanicName || null,
      mechanicPrompt: template.mechanicPrompt || null,
      mechanicAction: template.mechanicAction || null,
      mechanicSuccess: template.mechanicSuccess || null,
      mechanicFail: template.mechanicFail || null,
      failEffect: template.failEffect || null,
      mechanicTimer: isBoss ? bc.bossFirstMechSec : 0,
      mechanicActive: false,
      mechanicWindow: 0,
      vulnerableTimer: 0,
    };
  }

  function generateRoomLoot(tier, dungeonLevel, isBonus, hasSkilling, theme, resourceTierCap) {
    const loot = [];
    const perBonus = DH.State.getStatBonuses().rareDropBonus;
    const resTier = typeof resourceTierCap === 'number'
      ? Math.max(1, Math.min(tier, Math.floor(resourceTierCap)))
      : tier;

    // Rare Dungeon Crafting Material (needed at Artificer & Apothecary!)
    const bd = DH.Balance.drops;
    if (theme && theme.rareMat && Math.random() < (isBonus ? bd.roomRareMatBonusChance : bd.roomRareMatCritChance) + perBonus * bd.roomRareMatPerScale) {
      loot.push({
        uid: `loot_${Math.random().toString(36).slice(2, 9)}`,
        type: 'item',
        itemId: theme.rareMat,
        qty: 1,
      });
    }

    const roll = Math.random();
    if (roll < bd.roomLootFishThreshold) {
      loot.push({
        uid: `loot_${Math.random().toString(36).slice(2, 9)}`,
        type: 'item',
        itemId: `raw_fish_t${resTier}`,
        qty: randInt(1, 2),
      });
    } else if (roll < bd.roomLootCoreGearThreshold) {
      const style = pick(['melee', 'ranged', 'magic']);
      const kind = pick(['wep', 'arm']);
      loot.push({
        uid: `loot_${Math.random().toString(36).slice(2, 9)}`,
        type: 'item',
        itemId: `${style}_${kind}_t${tier}`,
        qty: 1,
      });
    } else if (roll < bd.roomLootAuxGearThreshold) {
      const stylePools = {
        melee:  ['head', 'legs', 'shield', 'gloves', 'boots', 'melee_cape', 'melee_neck', 'melee_ring'],
        ranged: ['ranged_head', 'ranged_legs', 'ranged_off', 'ranged_gloves', 'ranged_boots', 'ranged_cape', 'ranged_neck', 'ranged_ring'],
        magic:  ['magic_head', 'magic_legs', 'magic_off', 'magic_gloves', 'magic_boots', 'cape', 'magic_neck', 'magic_ring'],
      };
      const style = pick(['melee', 'ranged', 'magic']);
      const slotPrefix = Math.random() < bd.roomLootNeckChance ? 'neck' : pick(stylePools[style]);
      loot.push({
        uid: `loot_${Math.random().toString(36).slice(2, 9)}`,
        type: 'item',
        itemId: `${slotPrefix}_t${tier}`,
        qty: 1,
      });
    } else {
      const potPool = DH.Data.POTIONS.filter((p) => {
        const pt = p.herbTier || 1;
        if (pt > tier) return false;
        if (p.effect === 'combat' || p.effect === 'skill_boost' || p.effect === 'artisan_boost') return true;
        return pt >= Math.max(1, tier - 2);
      });
      const pot = pick(potPool.length > 0 ? potPool : DH.Data.POTIONS);
      loot.push({
        uid: `loot_${Math.random().toString(36).slice(2, 9)}`,
        type: 'item',
        itemId: pot.id,
        qty: 1,
      });
    }

    if (hasSkilling && Math.random() < bd.roomLootAmmoChance) {
      const ammoId = pick(['law_rune', `runes_t${tier}`, `arrows_t${tier}`]);
      loot.push({
        uid: `loot_${Math.random().toString(36).slice(2, 9)}`,
        type: 'item',
        itemId: ammoId,
        qty: ammoId === 'law_rune' ? randInt(3, 6) : randInt(15, 30),
      });
    }

    return loot;
  }

  // --- Gathering Nodes in Dungeons are strictly floor-locked via getTierForFloor(effectiveFloor) ---
  function generateSkillingNodes(isCritPath, theme, maxFloorTier) {
    const tier = rollTierCapped(maxFloorTier || 1, isCritPath);
    const tierDef = DH.Data.TIERS[tier - 1];

    const nodes = [];
    const count = isCritPath ? 1 : randInt(1, 2);
    const disciplines = shuffle(['mining', 'woodcutting', 'fishing', 'foraging']).slice(0, count);

    const gatherXp = DH.Balance.getTierGatherXp(tier);

    for (const disc of disciplines) {
      if (disc === 'mining') {
        nodes.push({
          uid: `node_${Math.random().toString(36).slice(2, 8)}`,
          discipline: 'mining',
          skill: 'gathering',
          name: `${tierDef.metal} Vein`,
          icon: '⛏️',
          itemId: `ore_t${tier}`,
          rareMat: theme ? theme.rareMat : 'frost_shard',
          req: tierDef.req,
          charges: randInt(2, 3),
          baseTime: 2.2 + tier * 0.25,
          xp: gatherXp,
        });
      } else if (disc === 'woodcutting') {
        nodes.push({
          uid: `node_${Math.random().toString(36).slice(2, 8)}`,
          discipline: 'woodcutting',
          skill: 'gathering',
          name: `${tierDef.wood} Tree`,
          icon: '🌲',
          itemId: `log_t${tier}`,
          rareMat: theme ? theme.rareMat : 'frost_shard',
          req: tierDef.req,
          charges: randInt(2, 3),
          baseTime: 2.2 + tier * 0.25,
          xp: gatherXp,
        });
      } else if (disc === 'fishing') {
        nodes.push({
          uid: `node_${Math.random().toString(36).slice(2, 8)}`,
          discipline: 'fishing',
          skill: 'gathering',
          name: `${tierDef.fish} Shoal`,
          icon: '🎣',
          itemId: `raw_fish_t${tier}`,
          rareMat: theme ? theme.rareMat : 'frost_shard',
          req: tierDef.req,
          charges: randInt(2, 3),
          baseTime: 2.0 + tier * 0.22,
          xp: Math.round(gatherXp * DH.Balance.xp.fishingNodeXpMult),
        });
      } else {
        nodes.push({
          uid: `node_${Math.random().toString(36).slice(2, 8)}`,
          discipline: 'foraging',
          skill: 'gathering',
          name: `${tierDef.herb} Patch`,
          icon: '🌿',
          itemId: `herb_t${tier}`,
          rareMat: theme ? theme.rareMat : 'frost_shard',
          req: tierDef.req,
          charges: randInt(2, 3),
          baseTime: 1.9 + tier * 0.2,
          xp: gatherXp,
        });
      }
    }
    return nodes;
  }

  function generateFloor(config) {
    const state = DH.State.get();
    const floor = config.floor || 1;
    const isSafeFarm = !!(state.setup && state.setup.safeFarmLevel !== null && state.setup.safeFarmLevel >= 1);
    const theme = DH.Data.getThemeForFloor(floor);
    const rawDlv = DH.State.getDungeonLevel();
    const zoneMinDlv = (DH.Balance.combat.zoneMinAutoDlv && DH.Balance.combat.zoneMinAutoDlv[theme.id]) || 1;
    const dungeonLevel = isSafeFarm ? rawDlv : Math.max(rawDlv, zoneMinDlv);
    const effectiveFloor = isSafeFarm ? Math.min(floor, Math.max(1, Math.ceil(dungeonLevel / 2))) : floor;
    const sizeDef = DH.Data.SIZES[config.size] || DH.Data.SIZES.small;
    const compDef = DH.Data.COMPLEXITIES.find((c) => c.level === config.complexity) || DH.Data.COMPLEXITIES[5];
    const safeTier = isSafeFarm ? getTierForFloor(effectiveFloor, false) : null;
    const safeTierDef = safeTier ? DH.Data.TIERS[safeTier - 1] : null;
    const dropTheme = isSafeFarm
      ? {
          ...DH.Data.getThemeForFloor(effectiveFloor),
          rareMat: (safeTierDef && safeTierDef.rareReq) || DH.Data.getThemeForFloor(effectiveFloor).rareMat,
        }
      : theme;
    const partySize = config.partySize || 1;

    const { cols, rows } = sizeDef;
    const targetRooms = randInt(sizeDef.minRooms, sizeDef.maxRooms);

    const homeX = Math.floor(cols / 2) - (Math.random() < 0.5 && cols > 2 ? 1 : 0);
    const homeY = rows - 1;
    const homeKey = coordKey(homeX, homeY);

    const rooms = {};
    const edges = [];

    function createRoom(x, y, parentKey, depth) {
      const k = coordKey(x, y);
      rooms[k] = {
        key: k,
        x,
        y,
        parentKey,
        depth,
        kind: 'normal',
        isCritPath: false,
        explored: false,
        cleared: false,
        doors: {},
        monsters: [],
        nodes: [],
        loot: [],
        puzzle: null,
      };
      return rooms[k];
    }

    createRoom(homeX, homeY, null, 0);
    const roomKeys = [homeKey];
    const frontier = [homeKey];

    while (roomKeys.length < targetRooms && frontier.length > 0) {
      const pickIdx = Math.random() < 0.65
        ? frontier.length - 1
        : Math.floor(Math.random() * frontier.length);
      const curKey = frontier[pickIdx];
      const cur = rooms[curKey];

      const availDirs = shuffle(DIRS).filter((d) => {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !rooms[coordKey(nx, ny)];
      });

      if (availDirs.length === 0) {
        frontier.splice(pickIdx, 1);
        continue;
      }

      const d = availDirs[0];
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const nKey = coordKey(nx, ny);
      createRoom(nx, ny, curKey, cur.depth + 1);

      const sharedDoor = { type: 'open', unlocked: true };
      cur.doors[d.key] = { toKey: nKey, ref: sharedDoor };
      rooms[nKey].doors[d.opp] = { toKey: curKey, ref: sharedDoor };
      edges.push({ fromKey: curKey, toKey: nKey, dir: d.key, opp: d.opp, door: sharedDoor });

      roomKeys.push(nKey);
      frontier.push(nKey);
    }

    rooms[homeKey].kind = 'home';
    rooms[homeKey].explored = true;
    rooms[homeKey].cleared = true;
    rooms[homeKey].isCritPath = true;

    let bossKey = homeKey;
    let maxDepth = -1;
    for (const k of roomKeys) {
      if (rooms[k].depth > maxDepth) {
        maxDepth = rooms[k].depth;
        bossKey = k;
      }
    }
    rooms[bossKey].kind = 'boss';

    const critPathSet = new Set();
    let trace = bossKey;
    while (trace) {
      critPathSet.add(trace);
      rooms[trace].isCritPath = true;
      trace = rooms[trace].parentKey;
    }

    function getReachable(blockedEdgeSet) {
      const visited = new Set([homeKey]);
      const queue = [homeKey];
      while (queue.length > 0) {
        const k = queue.shift();
        const r = rooms[k];
        for (const dirKey of Object.keys(r.doors)) {
          const dObj = r.doors[dirKey];
          if (blockedEdgeSet.has(dObj.ref)) continue;
          if (!visited.has(dObj.toKey)) {
            visited.add(dObj.toKey);
            queue.push(dObj.toKey);
          }
        }
      }
      return Array.from(visited);
    }

    // Topological Solvable Key Door Placement
    const usedKeys = [];
    if (compDef.hasKeys) {
      const desiredKeyCount = sizeDef.id === 'small'
        ? randInt(2, 3)
        : sizeDef.id === 'medium'
          ? randInt(4, 6)
          : randInt(7, 10);

      const candidateEdges = shuffle(edges.filter((e) => e.fromKey !== homeKey && e.toKey !== bossKey));
      const bossEdge = edges.find((e) => e.toKey === bossKey);
      const chosenEdges = candidateEdges.slice(0, Math.min(desiredKeyCount - 1, candidateEdges.length));
      if (bossEdge && Math.random() < 0.7) chosenEdges.push(bossEdge);

      chosenEdges.sort((a, b) => rooms[a.fromKey].depth - rooms[b.fromKey].depth);

      // Use reusable Color Keys (1 key opens all doors of that color on the floor!)
      const colorPool = shuffle(DH.Data.COLOR_KEYS || DH.Data.KEYS_48);
      const maxColors = sizeDef.id === 'small' ? 2 : sizeDef.id === 'medium' ? 4 : 6;
      const activeColors = colorPool.slice(0, Math.min(maxColors, colorPool.length));
      const remainingLocks = new Set(chosenEdges.map((e) => e.door));
      const placedKeyColors = new Set();

      // Pre-assign a color key to each chosen edge so multiple doors share the same color
      const edgeColors = chosenEdges.map((edge, idx) => activeColors[idx % activeColors.length]);

      for (let i = 0; i < chosenEdges.length; i++) {
        const edge = chosenEdges[i];
        const keyDef = edgeColors[i];

        if (!placedKeyColors.has(keyDef.id)) {
          const reachableNow = getReachable(remainingLocks).filter(
            (k) => k !== bossKey && (k !== homeKey || roomKeys.length <= 3)
          );
          if (reachableNow.length === 0) {
            // Cannot safely place this color's key; leave all doors of this color open
            for (let j = i; j < chosenEdges.length; j++) {
              if (edgeColors[j].id === keyDef.id) remainingLocks.delete(chosenEdges[j].door);
            }
            continue;
          }

          const preferred = reachableNow.filter((k) => k !== homeKey && !rooms[k].loot.some((l) => l.type === 'key'));
          const bonusPreferred = preferred.filter((k) => !rooms[k].isCritPath);
          const dropRoomKey = bonusPreferred.length > 0
            ? pick(bonusPreferred)
            : preferred.length > 0
              ? pick(preferred)
              : pick(reachableNow);

          placedKeyColors.add(keyDef.id);
          usedKeys.push(keyDef.id);
          rooms[dropRoomKey].loot.push({
            uid: `key_${keyDef.id}`,
            type: 'key',
            keyId: keyDef.id,
            name: keyDef.name,
            color: keyDef.color,
            glyph: keyDef.glyph,
          });
        }

        edge.door.type = 'key';
        edge.door.unlocked = false;
        edge.door.keyId = keyDef.id;
        remainingLocks.delete(edge.door);
      }
    }

    // Skill Doors (aligned to Gathering / Artisan / Combat levels)
    if (compDef.hasSkillDoors) {
      const openEdges = shuffle(edges.filter((e) => e.door.type === 'open' && e.fromKey !== homeKey));
      const skillDoorTarget = sizeDef.id === 'small' ? 2 : sizeDef.id === 'medium' ? 4 : 7;
      let placed = 0;

      for (const edge of openEdges) {
        if (placed >= skillDoorTarget) break;
        const targetRoom = rooms[edge.toKey];
        if (targetRoom.kind === 'boss') continue;
        const sDef = pick(DH.Data.SKILL_DOORS);
        const playerLvl = DH.State.getSkillLevel(sDef.skill);
        const rawReq = targetRoom.isCritPath
          ? playerLvl + randInt(-2, 1)
          : playerLvl + randInt(0, 5);
        const req = Math.max(1, Math.min(99, sDef.skill === 'combat' ? Math.min(playerLvl, rawReq) : rawReq));

        edge.door.type = 'skill';
        edge.door.unlocked = false;
        edge.door.skill = sDef.skill;
        edge.door.req = req;
        edge.door.doorName = sDef.name;
        edge.door.icon = sDef.icon;
        edge.door.verb = sDef.verb;
        placed++;
      }
    }

    // Puzzle Rooms
    if (compDef.hasPuzzles && DH.Puzzles) {
      const puzzleCandidates = shuffle(roomKeys.filter((k) => k !== homeKey && k !== bossKey));
      const puzzleTarget = sizeDef.id === 'small'
        ? randInt(1, 2)
        : sizeDef.id === 'medium'
          ? randInt(2, 4)
          : randInt(4, 6);

      const puzzleTier = getTierForFloor(effectiveFloor, false);
      const puzzleTypes = shuffle(DH.Puzzles.TYPES);
      for (let i = 0; i < Math.min(puzzleTarget, puzzleCandidates.length); i++) {
        const rk = puzzleCandidates[i];
        rooms[rk].kind = 'puzzle';
        rooms[rk].puzzle = DH.Puzzles.create(puzzleTypes[i % puzzleTypes.length], dungeonLevel, puzzleTier);
      }
    }

    // Populate Monsters, Guardian Doors, Floor-Locked Nodes & Loot
    const floorTierCap = getTierForFloor(effectiveFloor);
    let totalMonsters = 0;
    let bonusRoomCount = 0;

    for (const k of roomKeys) {
      const room = rooms[k];
      if (!room.isCritPath) bonusRoomCount++;

      const lootTier = getTierForLevel(dungeonLevel, room.isCritPath);

      if (room.kind === 'home') continue;

      if (room.kind === 'boss') {
        const bossTemplate = pick(theme.bosses);
        room.monsters = [buildMonster(bossTemplate, dungeonLevel, partySize, true, dropTheme)];
        totalMonsters += 1;
        continue;
      }

      const bd = DH.Balance.drops;
      if (room.kind === 'puzzle') {
        if (compDef.hasSkilling && Math.random() < bd.puzzleRoomNodeChance) {
          room.nodes = generateSkillingNodes(room.isCritPath, dropTheme, floorTierCap);
        }
        room.loot.push(...generateRoomLoot(lootTier, dungeonLevel, !room.isCritPath, compDef.hasSkilling, dropTheme, floorTierCap));
        continue;
      }

      const hasMonsters = Math.random() < bd.roomMonsterChance || room.isCritPath;
      if (hasMonsters) {
        const mobCount = sizeDef.id === 'small'
          ? randInt(1, 2)
          : randInt(1, Math.min(3, 1 + Math.ceil(partySize / 2)));
        for (let m = 0; m < mobCount; m++) {
          room.monsters.push(buildMonster(pick(theme.monsters), dungeonLevel, partySize, false, dropTheme));
        }
        totalMonsters += mobCount;

        if (compDef.hasGuardian && Math.random() < bd.guardianDoorChance) {
          for (const dirKey of Object.keys(room.doors)) {
            const dObj = room.doors[dirKey];
            if (dObj.toKey !== room.parentKey && dObj.ref.type === 'open') {
              dObj.ref.type = 'guardian';
              dObj.ref.unlocked = false;
              dObj.ref.guardianRoomKey = k;
            }
          }
        }
      } else {
        room.cleared = true;
      }

      if (compDef.hasSkilling && Math.random() < bd.roomNodeChance) {
        room.nodes = generateSkillingNodes(room.isCritPath, dropTheme, floorTierCap);
      }

      if (!room.isCritPath || Math.random() < bd.critPathLootChance) {
        room.loot.push(...generateRoomLoot(lootTier, dungeonLevel, !room.isCritPath, compDef.hasSkilling, dropTheme, floorTierCap));
      }
    }

    return {
      cols,
      rows,
      dungeonLevel,
      effectiveFloor,
      safeFarmActive: isSafeFarm,
      homeKey,
      bossKey,
      rooms,
      roomCount: roomKeys.length,
      critPathCount: critPathSet.size,
      bonusRoomCount,
      totalMonsters,
      totalKeys: usedKeys.length,
    };
  }

  DH.Generator = {
    DIRS,
    generateFloor,
    getTierForFloor,
    getTierForLevel,
  };
})(window.Eldervale);
