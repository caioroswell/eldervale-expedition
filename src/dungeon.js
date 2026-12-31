// ============================================================================
// Eldervale Expedition — Floor Lifecycle, Doors, Waystones, Peddler,
// Timed Gathering, Artificer, Apothecary, Camp Kitchen, Strongbox & Merchant
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  function canStartLarge(setup) {
    return setup.complexity >= 6;
  }

  // ==========================================================================
  // DUNGEON FLOOR LIFECYCLE
  // ==========================================================================
  function startFloor() {
    const state = DH.State.get();
    const setup = state.setup;

    if (!DH.State.isFloorUnlocked(setup.floor)) {
      const req = DH.Data.getFloorUnlockLevel(setup.floor);
      DH.UI.toast(`Floor ${setup.floor} requires Expedition Lv.${req} and Floor ${setup.floor - 1} cleared.`, 'danger');
      return false;
    }

    if (!DH.State.isComplexityUnlocked(setup.complexity)) {
      DH.UI.toast(`Complexity C${setup.complexity} is locked! Clear a floor on C${state.maxComplexityUnlocked} first.`, 'danger');
      return false;
    }

    if (setup.size === 'large' && !canStartLarge(setup)) {
      DH.UI.toast('Large (8×8) floors require High Complexity (C6)!', 'danger');
      return false;
    }
    setup.partySize = 1;

    // Cancel any active town crafting action when delving
    state.townAction = null;

    const map = DH.Generator.generateFloor(setup);
    const theme = DH.Data.getThemeForFloor(setup.floor);

    // Load Active 11-Slot Camp Loadout + pre-packed supplies withdrawn from Strongbox!
    const eqSrc = state.equipment || DH.State.createEmptyEquipment();
    const equipment = { ...DH.State.createEmptyEquipment(), ...eqSrc };
    const bag = {};

    // Merge supplies pre-loaded from Town Bank (`dungeonPack`)
    for (const itemId of Object.keys(state.dungeonPack || {})) {
      const qty = state.dungeonPack[itemId] || 0;
      if (qty > 0 && DH.Data.ITEMS[itemId]) {
        const it = DH.Data.ITEMS[itemId];
        const offhandBlocked = it.slot === 'shield' && DH.State.isTwoHanded(equipment.weapon);
        if (it.slot && !equipment[it.slot] && qty === 1 && !offhandBlocked) {
          equipment[it.slot] = itemId;
        } else {
          bag[itemId] = (bag[itemId] || 0) + qty;
        }
      }
    }
    // Save template for 1-click Refill Pack, then consume the withdrawn pack so duplicates aren't created
    if (Object.keys(state.dungeonPack || {}).some((id) => (state.dungeonPack[id] || 0) > 0 && DH.Data.ITEMS[id])) {
      DH.State.savePackTemplate();
    }
    if (DH.State.recordSaveSnapshot) {
      DH.State.recordSaveSnapshot(`Floor ${setup.floor} Start`, false);
    }
    state.dungeonPack = {};

    // Equipped Ammo/Runes auto-carry: the whole equipped stack travels with you (unused ammo banks back on return)
    const ammoPtr = equipment.ammo;
    if (ammoPtr && (state.bank[ammoPtr] || 0) > 0) {
      const q = state.bank[ammoPtr];
      DH.State.removeBankItem(ammoPtr, q);
      bag[ammoPtr] = (bag[ammoPtr] || 0) + q;
    }

    if (state.rewards.gatestone_pouch) {
      state.teleportCharges = DH.State.getMaxTeleportCharges();
    }
    const startTpCharges = Math.max(0, Math.min(DH.State.getMaxTeleportCharges(), Number(state.teleportCharges) || 0));

    const bonuses = DH.State.getStatBonuses();
    const baseMaxHp = bonuses.baseMaxHp + (state.ringActiveClass === 'tank' ? (state.ringTiers.tank || 0) * 20 : 0);
    const baseMaxMana = bonuses.maxMana;

    state.run = {
      floor: setup.floor,
      effectiveFloor: map.effectiveFloor || setup.floor,
      safeFarmActive: !!map.safeFarmActive,
      dungeonLevel: map.dungeonLevel,
      themeId: theme.id,
      size: setup.size,
      complexity: setup.complexity,
      partySize: setup.partySize,
      startedAt: Date.now(),

      map,
      currentKey: map.homeKey,
      lastSafeKey: map.homeKey,
      starterTableClaimed: false,

      hp: baseMaxHp,
      maxHp: baseMaxHp,
      mana: baseMaxMana,
      maxMana: baseMaxMana,
      inCombat: false,
      targetUid: null,
      attackTimer: 0.5,
      activeGather: null,

      equipment,
      bag,
      coins: 0,
      keys: [],
      teleportCharges: startTpCharges,
      pgsKey: null,
      ggsKey: null,
      freePgsUsed: false,
      familiar: null,
      buffs: {},

      kills: 0,
      deaths: 0,
      puzzlesSolved: 0,
      bossDefeated: false,
      summary: null,
    };

    DH.Combat.getPlayerStats(state.run);
    state.run.hp = state.run.maxHp;
    state.run.mana = state.run.maxMana;
    state.ui.runTab = 'room';
    state.ui.homeSubTab = 'table';

    document.body.setAttribute('data-theme', theme.id);
    DH.State.save();
    DH.UI.toast(
      `Entered Floor ${setup.floor} (${theme.name} • Dungeon Lv.${map.dungeonLevel} • ${DH.Data.SIZES[setup.size].name})!`,
      'success'
    );
    return true;
  }

  function claimStarterTable() {
    const run = DH.State.get().run;
    if (!run || run.starterTableClaimed) return;
    run.starterTableClaimed = true;

    const tier = DH.Generator.getTierForLevel(run.dungeonLevel, false);
    const foodId = `food_t${tier}`;
    run.bag[foodId] = (run.bag[foodId] || 0) + 4;
    const maxTp = DH.State.getMaxTeleportCharges();
    const addedTp = Math.min(3, Math.max(0, maxTp - (run.teleportCharges || 0)));
    run.teleportCharges = Math.min(maxTp, (run.teleportCharges || 0) + addedTp);

    if (!run.equipment.weapon) {
      run.equipment.weapon = 'melee_wep_t1';
      DH.Combat.getPlayerStats(run);
    }

    DH.UI.toast(`📦 Claimed Starter Table: 4× ${DH.Data.ITEMS[foodId].name} & +${addedTp} Teleport Charges!`, 'success');
    DH.State.save();
  }

  function addBagItem(run, itemId, qty = 1) {
    run.bag[itemId] = (run.bag[itemId] || 0) + qty;
  }

  function removeBagItem(run, itemId, qty = 1) {
    if ((run.bag[itemId] || 0) < qty) return false;
    run.bag[itemId] -= qty;
    if (run.bag[itemId] <= 0) delete run.bag[itemId];
    return true;
  }

  // Deposit gathered materials, dungeon reagents, spare loot & gold into Town Bank on exit
  function extractRunToBank(run, completed) {
    const state = DH.State.get();
    if (!run) return { bankedCount: 0, goldGained: 0 };

    let bankedCount = 0;
    for (const itemId of Object.keys(run.bag || {})) {
      const qty = run.bag[itemId] || 0;
      const item = DH.Data.ITEMS[itemId];
      if (!item || qty <= 0) continue;
      DH.State.addBankItem(itemId, qty);
      bankedCount += qty;
    }

    // Bank any equipped dungeon upgrades that differ from your persistent Camp loadout
    const campEq = state.equipment || {};
    for (const slot of DH.State.STAT_GEAR_SLOTS) {
      const id = run.equipment[slot];
      if (id && campEq[slot] !== id) {
        DH.State.addBankItem(id, 1);
        bankedCount += 1;
      }
    }

    // Sync remaining Teleporter charges back to Camp
    if (typeof run.teleportCharges === 'number') {
      state.teleportCharges = Math.max(0, Math.min(DH.State.getMaxTeleportCharges(), run.teleportCharges));
    }

    const goldGained = Math.round((run.coins || 0) * (completed ? 1.0 : DH.Balance.economy.abandonGoldRetention));
    state.gold += goldGained;
    return { bankedCount, goldGained };
  }

  // A room is completed (safe) when explored and nothing more can be done in it
  function isRoomCompleted(run, room) {
    if (!room || !room.explored) return false;
    if (room.kind === 'home') return true;
    if (room.monsters && room.monsters.some((m) => m.hp > 0)) return false;
    if (room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved) return false;
    if (room.loot && room.loot.length > 0) return false;
    if (room.nodes && room.nodes.some((n) => n.charges > 0)) return false;
    return true;
  }

  let autoMapTimer = null;

  function clearAutoMapTimer() {
    if (autoMapTimer) {
      clearTimeout(autoMapTimer);
      autoMapTimer = null;
    }
  }

  function checkRoomAutoMap(run) {
    if (!run || !run.map) return;
    const state = DH.State.get();
    const room = run.map.rooms[run.currentKey];
    if (!room || room.kind === 'home' || room.kind === 'boss' || room.autoMapDone) return;
    if (!isRoomCompleted(run, room)) return;

    run.lastSafeKey = room.key;
    room.autoMapDone = true;
    clearAutoMapTimer();
    const roomKey = room.key;
    autoMapTimer = setTimeout(() => {
      autoMapTimer = null;
      const curState = DH.State.get();
      const curRun = curState.run;
      if (!curRun || curRun.currentKey !== roomKey || curState.ui.runTab !== 'room') return;
      const curRoom = curRun.map && curRun.map.rooms[roomKey];
      if (!curRoom || !isRoomCompleted(curRun, curRoom)) return;
      curState.ui.runTab = 'map';
      if (DH.UI && DH.UI.render) DH.UI.render();
    }, 900);
  }

  function updateLastSafeRoom(run) {
    if (!run || !run.map) return;
    const cur = run.map.rooms[run.currentKey];
    if (cur && isRoomCompleted(run, cur)) {
      run.lastSafeKey = cur.key;
    }
  }

  function fleeToSafeRoom() {
    const run = DH.State.get().run;
    if (!run || !run.map) return false;
    const cur = run.map.rooms[run.currentKey];
    const hasEnemies = !!(cur && cur.monsters && cur.monsters.some((m) => m.hp > 0));
    if (!hasEnemies) {
      DH.UI.toast('No enemies here — you are already safe!', 'info');
      return false;
    }

    let safeKey = run.lastSafeKey || run.map.homeKey;
    const safeRoom = run.map.rooms[safeKey];
    if (!safeRoom || safeKey === run.currentKey || !isRoomCompleted(run, safeRoom)) {
      safeKey = run.map.homeKey;
    }
    const dest = run.map.rooms[safeKey];
    clearAutoMapTimer();
    run.currentKey = safeKey;
    run.inCombat = false;
    run.targetUid = null;
    run.activeGather = null;
    const label = safeKey === run.map.homeKey
      ? 'Home Room'
      : `completed room (${dest.x}, ${dest.y})`;
    DH.UI.toast(`🏃 Fled safely to ${label}!`, 'gold');
    DH.State.save();
    return true;
  }

  // ==========================================================================
  // MOVEMENT, DOORS & GATESTONES
  // ==========================================================================
  function moveDirection(dirKey) {
    const run = DH.State.get().run;
    if (!run) return false;
    const room = run.map.rooms[run.currentKey];
    const doorEntry = room.doors[dirKey];
    if (!doorEntry) return false;

    const dRef = doorEntry.ref;
    const targetRoom = run.map.rooms[doorEntry.toKey];

    if (room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved && doorEntry.toKey !== room.parentKey) {
      DH.UI.toast('🧩 Solve the puzzle first to unlock deeper doors!', 'danger');
      return false;
    }

    if (!dRef.unlocked) {
      if (dRef.type === 'guardian') {
        const alive = room.monsters.filter((m) => m.hp > 0);
        if (alive.length > 0 && dRef.guardianRoomKey === room.key) {
          DH.UI.toast('⚔️ Guardian Door! Defeat all monsters in this room first.', 'danger');
          return false;
        }
        dRef.unlocked = true;
      } else if (dRef.type === 'key') {
        const keyDef = DH.Data.KEY_BY_ID[dRef.keyId];
        if (!run.keys.includes(dRef.keyId)) {
          DH.UI.toast(`🔑 Locked! Requires ${keyDef ? keyDef.name : dRef.keyId}.`, 'danger');
          return false;
        }
        // Reusable Color Keys: stays in Key Pouch for the whole floor to open all matching color doors!
        dRef.unlocked = true;
        DH.UI.toast(`🔓 Unlocked with ${keyDef.name}!`, 'gold');
      } else if (dRef.type === 'skill') {
        const effLvl = DH.State.getEffectiveSkillLevel(dRef.skill);
        if (effLvl < dRef.req) {
          DH.UI.toast(
            `${dRef.icon} Requires ${dRef.skill} Lv.${dRef.req} (You: ${effLvl}). Drink a Gatherer/Artisan potion to boost!`,
            'danger'
          );
          return false;
        }
        dRef.unlocked = true;
        const xp = Math.round(DH.Balance.xp.skillDoorBaseXp + dRef.req * DH.Balance.xp.skillDoorXpPerReq);
        DH.State.addSkillXp(dRef.skill, xp);
        DH.UI.toast(`${dRef.icon} Cleared ${dRef.doorName}! (+${xp} ${dRef.skill} XP)`, 'success');
      }
    }

    // Record current room as last safe room if completely finished before leaving
    updateLastSafeRoom(run);
    clearAutoMapTimer();

    run.currentKey = targetRoom.key;
    run.inCombat = false;
    run.targetUid = null;
    run.activeGather = null;
    if (!targetRoom.explored) {
      targetRoom.explored = true;
      if (targetRoom.kind === 'boss') {
        DH.UI.toast(`💀 BOSS ROOM: ${targetRoom.monsters[0].name} (Lv.${targetRoom.monsters[0].level}) awaits!`, 'danger');
      }
    }
    updateLastSafeRoom(run);
    DH.State.save();
    return true;
  }

  function fastTravelToRoom(destKey) {
    const run = DH.State.get().run;
    if (!run || destKey === run.currentKey) return false;
    const currentRoom = run.map.rooms[run.currentKey];

    for (const dirKey of Object.keys(currentRoom.doors)) {
      if (currentRoom.doors[dirKey].toKey === destKey) {
        return moveDirection(dirKey);
      }
    }

    const dest = run.map.rooms[destKey];
    if (!dest || !dest.explored) {
      DH.UI.toast('Explore adjacent doors to reach unexplored rooms.', 'danger');
      return false;
    }

    const visited = new Set([run.currentKey]);
    const queue = [run.currentKey];
    let reachable = false;
    while (queue.length > 0) {
      const k = queue.shift();
      if (k === destKey) {
        reachable = true;
        break;
      }
      const r = run.map.rooms[k];
      for (const dirKey of Object.keys(r.doors)) {
        const d = r.doors[dirKey];
        if (!d.ref.unlocked) continue;
        if (!run.map.rooms[d.toKey].explored) continue;
        if (!visited.has(d.toKey)) {
          visited.add(d.toKey);
          queue.push(d.toKey);
        }
      }
    }

    if (!reachable) {
      DH.UI.toast('No unlocked path to that room — use a Waystone or clear doors!', 'danger');
      return false;
    }

    run.currentKey = destKey;
    run.inCombat = false;
    run.targetUid = null;
    run.activeGather = null;
    return true;
  }

  function usePersonalGatestone(forceDrop = false) {
    const state = DH.State.get();
    const run = state.run;
    if (!run) return;

    if (!forceDrop && run.pgsKey && run.pgsKey !== run.currentKey) {
      if ((run.teleportCharges || 0) < 1) {
        DH.UI.toast('🌀 Out of Teleport Charges! Recharge your Teleporter in Camp Loadout.', 'danger');
        return;
      }
      run.teleportCharges = Math.max(0, (run.teleportCharges || 0) - 1);
      run.currentKey = run.pgsKey;
      run.inCombat = false;
      run.targetUid = null;
      run.activeGather = null;
      DH.UI.toast(`🌀 Teleported to Waystone! (${run.teleportCharges}/${DH.State.getMaxTeleportCharges()} charges left)`, 'success');
      DH.State.save();
      return;
    }

    const free = !run.freePgsUsed || !!state.rewards.gatestone_pouch;
    const cost = free ? 0 : 1;
    if (cost > 0 && (run.teleportCharges || 0) < cost) {
      DH.UI.toast('🌀 Need 1 Teleport Charge to move your Waystone!', 'danger');
      return;
    }
    if (cost > 0) run.teleportCharges = Math.max(0, (run.teleportCharges || 0) - cost);
    run.freePgsUsed = true;
    run.pgsKey = run.currentKey;
    DH.UI.toast(`🌀 Waystone dropped! (${run.teleportCharges}/${DH.State.getMaxTeleportCharges()} charges left)`, 'success');
    DH.State.save();
  }

  function useGroupGatestone(forceDrop = false) {
    const run = DH.State.get().run;
    if (!run) return;

    if (!forceDrop && run.ggsKey && run.ggsKey !== run.currentKey) {
      run.currentKey = run.ggsKey;
      run.inCombat = false;
      run.targetUid = null;
      run.activeGather = null;
      DH.UI.toast('🟡 Teleported to Anchor Waystone!', 'gold');
      return;
    }

    run.ggsKey = run.currentKey;
    DH.UI.toast('🟡 Placed Anchor Waystone in this room!', 'gold');
    DH.State.save();
  }

  function teleportHome() {
    const run = DH.State.get().run;
    if (!run) return;
    if (run.currentKey === run.map.homeKey) {
      DH.UI.toast('Already in the Home Room!', 'info');
      return;
    }
    run.currentKey = run.map.homeKey;
    run.inCombat = false;
    run.targetUid = null;
    run.activeGather = null;
    DH.UI.toast('🏠 Teleported back to Home Room (Peddler & Crafting)!', 'success');
    DH.State.save();
  }

  // ==========================================================================
  // LOOT & TIMED DUNGEON GATHERING (Uses 5 Stat Speed/Crit/Bonus Formulas!)
  // ==========================================================================
  function pickupLoot(uid) {
    const run = DH.State.get().run;
    if (!run) return;
    const room = run.map.rooms[run.currentKey];
    const idx = room.loot.findIndex((l) => l.uid === uid);
    if (idx === -1) return;
    const entry = room.loot[idx];
    room.loot.splice(idx, 1);

    if (entry.type === 'coins') {
      run.coins += entry.amount;
      DH.UI.toast(`🪙 Collected ${DH.UI.formatMoneyText(entry.amount)}`, 'gold');
    } else if (entry.type === 'key') {
      if (!run.keys.includes(entry.keyId)) run.keys.push(entry.keyId);
      DH.UI.toast(`🔑 Added ${entry.name} to Shared Key Pouch!`, 'gold');
    } else if (entry.type === 'item') {
      addBagItem(run, entry.itemId, entry.qty || 1);
      const item = DH.Data.ITEMS[entry.itemId];
      DH.UI.toast(`🎒 Looted ${entry.qty > 1 ? entry.qty + '× ' : ''}${item ? item.name : entry.itemId}`, 'success');
    }
    checkRoomAutoMap(run);
    DH.State.save();
  }

  function lootAllInRoom() {
    const run = DH.State.get().run;
    if (!run) return;
    const room = run.map.rooms[run.currentKey];
    const ids = room.loot.map((l) => l.uid);
    for (const id of ids) pickupLoot(id);
  }

  function gatherNode(uid) {
    const run = DH.State.get().run;
    if (!run) return;
    const room = run.map.rooms[run.currentKey];
    if (room && room.monsters && room.monsters.some((m) => m.hp > 0)) {
      DH.UI.toast('⚔️ Clear all enemies in the room before gathering!', 'danger');
      return;
    }
    const node = room.nodes.find((n) => n.uid === uid);
    if (!node || node.charges <= 0) return;

    const effLvl = DH.State.getEffectiveSkillLevel('gathering');
    if (effLvl < node.req) {
      DH.UI.toast(`Requires Gathering Lv.${node.req} (You: ${effLvl})!`, 'danger');
      return;
    }

    const b = DH.State.getStatBonuses();
    const tool = DH.State.getActiveToolForDiscipline(node.discipline);
    const isStrDisc = node.discipline === 'mining' || node.discipline === 'woodcutting';
    const speedBonus = (isStrDisc ? b.mineWoodSpeed : b.fishForageSpeed) + tool.speedBonus;
    // ATK Crit Gathering = 2x speed!
    const critSpeed = Math.random() < b.gatherCritChance;
    const finalTime = DH.State.getActionTime(node.baseTime || 2.0, speedBonus) * (critSpeed ? 0.5 : 1.0);

    run.activeGather = {
      uid: node.uid,
      name: node.name,
      icon: tool.item ? tool.item.icon : node.icon,
      toolLabel: tool.item ? `${tool.isMasterwork ? '★' : ''}T${tool.tier} ${tool.slotDef.name}` : 'Bare Hands',
      progress: 0,
      duration: finalTime,
      critSpeed,
    };
  }

  function tickGatherAction(dt) {
    const run = DH.State.get().run;
    if (!run || !run.activeGather) return false;
    const room = run.map.rooms[run.currentKey];
    const node = room && room.nodes ? room.nodes.find((n) => n.uid === run.activeGather.uid) : null;
    if (!node || node.charges <= 0) {
      run.activeGather = null;
      return true;
    }

    run.activeGather.progress += dt;
    if (run.activeGather.progress >= run.activeGather.duration) {
      const b = DH.State.getStatBonuses();
      const tool = DH.State.getActiveToolForDiscipline(node.discipline);
      const isStrDisc = node.discipline === 'mining' || node.discipline === 'woodcutting';
      node.charges -= 1;

      // Apply Combined Gear + Toolbelt Gathering Yield Multiplier!
      const mult = Number(((b.gatherYieldMult || 1) + tool.yieldBonus).toFixed(2));
      const baseYield = Math.floor(mult);
      const fracChance = mult - baseYield;
      let qty = baseYield + (Math.random() < fracChance ? 1 : 0);

      const bd = DH.Balance.drops;
      const bonusRoll = isStrDisc ? b.bonusOreLogChance : (DH.State.getRingBonus('gatherer') / 100);
      if (Math.random() < bonusRoll + (run.familiar === 'forager' ? bd.foragerFamiliarBonusChance : 0)) qty += 1;
      addBagItem(run, node.itemId, qty);

      // PER rare drop bonus: chance to unearth rare dungeon crafting material!
      let rareMsg = '';
      if (node.rareMat && Math.random() < bd.nodeRareMatBaseChance + b.rareDropBonus * bd.nodeRareMatPerScale) {
        addBagItem(run, node.rareMat, 1);
        const rm = DH.Data.ITEMS[node.rareMat];
        rareMsg = ` + 1× ${rm ? rm.name : node.rareMat}!`;
      }

      // Mineable Gem Shards (Mining) & Dungeon-Only Seeds (Foraging / Woodcutting)!
      let extraFindMsg = '';
      const nodeTier = (DH.Data.ITEMS[node.itemId] && DH.Data.ITEMS[node.itemId].tier) || 1;
      if (node.discipline === 'mining') {
        if (node.charges <= 0 || Math.random() < bd.miningGemShardChance) {
          const shards = 1 + Math.floor(nodeTier / 2);
          addBagItem(run, 'gem_shard', shards);
          extraFindMsg += ` + ${shards}× 💎 Gem Shard`;
        }
      } else if (node.discipline === 'foraging') {
        if (node.charges <= 0 || Math.random() < bd.foragingSeedChance) {
          const seedId = Math.random() < bd.foragingHerbSeedRatio ? `seed_herb_t${nodeTier}` : `seed_crop_t${nodeTier}`;
          addBagItem(run, seedId, 1);
          const sIt = DH.Data.ITEMS[seedId];
          extraFindMsg += ` + 1× ${sIt ? sIt.icon + ' ' + sIt.name : seedId}`;
        }
      } else if (node.discipline === 'woodcutting') {
        if (node.charges <= 0 || Math.random() < bd.woodcuttingSeedChance) {
          const seedId = `seed_tree_t${nodeTier}`;
          addBagItem(run, seedId, 1);
          const sIt = DH.Data.ITEMS[seedId];
          extraFindMsg += ` + 1× ${sIt ? sIt.icon + ' ' + sIt.name : seedId}`;
        }
      }

      DH.State.addSkillXp('gathering', node.xp);
      const item = DH.Data.ITEMS[node.itemId];
      const toolTag = tool.item ? ` • ${tool.item.icon}T${tool.tier}` : '';
      DH.UI.toast(
        `${node.icon} Gathered ${qty}× ${item ? item.name : node.itemId}${mult > 1 ? ` (${mult}×${toolTag})` : ''}${run.activeGather.critSpeed ? ' ⚡Crit' : ''}${rareMsg}${extraFindMsg}`,
        'success'
      );

      if (node.charges <= 0) {
        room.nodes = room.nodes.filter((n) => n.uid !== node.uid);
        run.activeGather = null;
        checkRoomAutoMap(run);
      } else {
        // Automatically continue next swing until node depletes!
        gatherNode(node.uid);
      }
      DH.State.save();
      if (DH.UI && DH.UI.render) DH.UI.render();
    }
    return true;
  }

  // ==========================================================================
  // FOOD, POTIONS (CON HEALING & DURATION BONUSES), EQUIPPING & BINDING
  // ==========================================================================
  function eatBestFood() {
    const run = DH.State.get().run;
    if (!run) return false;
    // Healing uses Potions only (Food grants timed stat buffs instead of HP!)
    const healPots = Object.keys(run.bag)
      .filter((id) => DH.Data.ITEMS[id] && (DH.Data.ITEMS[id].effect === 'heal' || DH.Data.ITEMS[id].effect === 'rejuv') && run.bag[id] > 0)
      .map((id) => DH.Data.ITEMS[id])
      .sort((a, b) => (b.healFlat || (b.healPct || 0) * 8) - (a.healFlat || (a.healPct || 0) * 8));

    if (healPots.length > 0) {
      return drinkPotion(healPots[0].id);
    }
    DH.UI.toast('No healing potions in bag! Brew at Camp Apothecary or buy from Merchant/Peddler.', 'danger');
    return false;
  }

  function eatFood(itemId) {
    const run = DH.State.get().run;
    if (!run) return false;
    const item = DH.Data.ITEMS[itemId];
    if (!item || item.category !== 'food') return false;
    const now = Date.now();
    if (run.mealCdUntil && now < run.mealCdUntil) {
      DH.UI.toast(`🍖 Meal recharging (${((run.mealCdUntil - now) / 1000).toFixed(1)}s)…`, 'info');
      return false;
    }
    if (!removeBagItem(run, itemId, 1)) return false;
    run.mealCdTotal = 3000;
    run.mealCdUntil = now + run.mealCdTotal;

    const b = DH.State.getStatBonuses();
    const fb = item.foodBuff || { stat: 3, conExtra: 0, duration: 180 };
    const durMult = 1 + (b.potionDurationBonus || 0);
    const durSec = Math.round((fb.duration || 180) * durMult);
    if (!run.buffs) run.buffs = {};
    run.buffs.foodBuff = {
      name: item.name,
      icon: item.icon || '🍖',
      stat: fb.stat || 3,
      conExtra: fb.conExtra || 0,
      until: Date.now() + durSec * 1000,
    };
    DH.Combat.getPlayerStats(run);
    const extraTxt = fb.conExtra ? ` & +${fb.conExtra} CON` : '';
    DH.Combat.pushSplat(`+${fb.stat} ALL STATS`, 'buff');
    DH.UI.toast(`${item.icon} Well-Fed (${item.name}): +${fb.stat} ALL Stats${extraTxt} for ${durSec}s!`, 'success');
    DH.State.save();
    return true;
  }

  function eatBestMeal() {
    const run = DH.State.get().run;
    if (!run) return false;
    const foods = Object.keys(run.bag || {})
      .filter((id) => DH.Data.ITEMS[id] && DH.Data.ITEMS[id].category === 'food' && run.bag[id] > 0)
      .map((id) => DH.Data.ITEMS[id])
      .sort((a, b) => ((b.foodBuff && b.foodBuff.stat) || 0) - ((a.foodBuff && a.foodBuff.stat) || 0));
    if (foods.length > 0) return eatFood(foods[0].id);
    DH.UI.toast('No meals in bag! Cook Fish or Farmed Crops at Camp Kitchen.', 'danger');
    return false;
  }

  function drinkBestPotionByEffect(effects) {
    const run = DH.State.get().run;
    if (!run) return false;
    const effArr = Array.isArray(effects) ? effects : [effects];
    const pots = Object.keys(run.bag || {})
      .filter((id) => DH.Data.ITEMS[id] && DH.Data.ITEMS[id].category === 'potion' && effArr.includes(DH.Data.ITEMS[id].effect) && run.bag[id] > 0)
      .map((id) => DH.Data.ITEMS[id])
      .sort((a, b) => (b.price || 0) - (a.price || 0));
    if (pots.length > 0) return drinkPotion(pots[0].id);
    DH.UI.toast('No matching potion in bag! Brew at Camp Apothecary.', 'danger');
    return false;
  }

  function drinkPotion(itemId) {
    const run = DH.State.get().run;
    if (!run) return false;
    const item = DH.Data.ITEMS[itemId];
    if (!item || item.category !== 'potion') return false;
    const now = Date.now();
    const isHealPot = item.effect === 'heal' || item.effect === 'rejuv';
    const isManaPot = item.effect === 'mana';
    if (isHealPot && run.healCdUntil && now < run.healCdUntil) {
      DH.UI.toast(`🧪 Heal recharging (${((run.healCdUntil - now) / 1000).toFixed(1)}s)…`, 'info');
      return false;
    }
    if (isManaPot && run.manaCdUntil && now < run.manaCdUntil) {
      DH.UI.toast(`🔵 Mana recharging (${((run.manaCdUntil - now) / 1000).toFixed(1)}s)…`, 'info');
      return false;
    }
    if (!removeBagItem(run, itemId, 1)) return false;
    if (isHealPot) {
      run.healCdTotal = Math.round(((DH.Balance.combat && DH.Balance.combat.autoEatCooldownSec) || 3.0) * 1000);
      run.healCdUntil = now + run.healCdTotal;
    }
    if (isManaPot) {
      run.manaCdTotal = 3000;
      run.manaCdUntil = now + run.manaCdTotal;
    }

    const b = DH.State.getStatBonuses();
    const durMult = 1 + b.potionDurationBonus; // CON lengthens potion duration!
    const healMult = (1 + b.foodHealBonus) * (1 + DH.State.getRingBonus('medic') / 100);

    if (item.effect === 'heal') {
      const heal = Math.round(item.healFlat * healMult);
      run.hp = Math.min(run.maxHp, run.hp + heal);
      DH.Combat.pushSplat(`+${heal} HP`, 'heal');
      DH.UI.toast(`🧪 ${item.name} restored ${heal} HP!`, 'success');
    } else if (item.effect === 'mana') {
      const gain = Math.round(item.manaFlat * (1 + b.foodHealBonus * 0.5));
      run.mana = Math.min(run.maxMana, run.mana + gain);
      DH.Combat.pushSplat(`+${gain} MP`, 'block');
      DH.UI.toast(`🔵 Restored ${gain} Mana/Prayer!`, 'success');
    } else if (item.effect === 'combat') {
      const sec = Math.round(item.duration * durMult);
      run.buffs.combatPotUntil = now + sec * 1000;
      DH.UI.toast(`🔥 Combat Potion active for ${sec}s (+18% Dmg, +15% Arm)!`, 'success');
    } else if (item.effect === 'skill_boost') {
      const sec = Math.round(item.duration * durMult);
      run.buffs.skillBoostUntil = now + sec * 1000;
      run.buffs.skillBoostAmt = item.boostAmount;
      DH.UI.toast(`🟢 Gatherer's Potion active for ${sec}s (+${item.boostAmount} Gathering)!`, 'success');
    } else if (item.effect === 'artisan_boost') {
      const sec = Math.round(item.duration * durMult);
      run.buffs.artisanBoostUntil = now + sec * 1000;
      run.buffs.artisanBoostAmt = item.boostAmount;
      DH.UI.toast(`🟣 Artisan's Potion active for ${sec}s (+${item.boostAmount} Artisan)!`, 'success');
    } else if (item.effect === 'rejuv') {
      const heal = Math.round(run.maxHp * (item.healPct / 100));
      const mana = Math.round(run.maxMana * ((item.manaPct || 50) / 100));
      run.hp = Math.min(run.maxHp, run.hp + heal);
      run.mana = Math.min(run.maxMana, run.mana + mana);
      DH.Combat.pushSplat(`+${heal} HP`, 'heal');
      DH.UI.toast(`⚗️ Restored ${heal} HP & ${mana} Mana!`, 'success');
    }
    DH.Combat.getPlayerStats(run);
    return true;
  }

  function equipItem(itemId) {
    const run = DH.State.get().run;
    if (!run) return false;
    const item = DH.Data.ITEMS[itemId];
    if (!item || !item.slot) return false;

    const combatLvl = DH.State.getCombatLevel();
    if (combatLvl < (item.req || 1)) {
      DH.UI.toast(`Requires Combat Lv.${item.req} to equip ${item.name}!`, 'danger');
      return false;
    }
    if (item.slot === 'ammo') {
      run.equipment.ammo = itemId;
      DH.UI.toast(`➶ Equipped ${item.name} in Ammo slot!`, 'success');
      DH.State.save();
      return true;
    }
    if (item.slot === 'shield' && DH.State.isTwoHanded(run.equipment.weapon)) {
      DH.UI.toast(`✋ Your 2H ${DH.Data.ITEMS[run.equipment.weapon].name} needs both hands — equip a 1H weapon first!`, 'danger');
      return false;
    }
    if (!removeBagItem(run, itemId, 1)) return false;

    const prev = run.equipment[item.slot];
    if (prev) addBagItem(run, prev, 1);
    run.equipment[item.slot] = itemId;
    const stowedRun = DH.State.enforceHandedRules(run.equipment, (id) => addBagItem(run, id, 1));
    DH.Combat.getPlayerStats(run);
    DH.UI.toast(`🛡️ Equipped ${item.name}!${stowedRun ? ` (2H — ${DH.Data.ITEMS[stowedRun].name} stowed in Bag)` : ''}`, 'success');
    DH.State.save();
    return true;
  }

  function unequipRunSlot(slot) {
    const run = DH.State.get().run;
    if (!run || !run.equipment || !run.equipment[slot]) return false;
    const prev = run.equipment[slot];
    run.equipment[slot] = null;
    if (slot !== 'ammo') addBagItem(run, prev, 1);
    DH.Combat.getPlayerStats(run);
    const it = DH.Data.ITEMS[prev];
    DH.UI.toast(`🎒 Unequipped ${it ? it.name : prev}`, 'info');
    DH.State.save();
    return true;
  }

  function equipFromStash(itemId) {
    const state = DH.State.get();
    const item = DH.Data.ITEMS[itemId];
    if (!item || !item.slot) return false;

    const combatLvl = DH.State.getCombatLevel();
    if (combatLvl < (item.req || 1)) {
      DH.UI.toast(`Requires Combat Lv.${item.req} to equip ${item.name}!`, 'danger');
      return false;
    }
    if (!state.equipment) state.equipment = DH.State.createEmptyEquipment();

    // Ammo stacks stay in Strongbox/Pack; equipping sets the active ammo slot pointer!
    if (item.slot === 'ammo') {
      state.equipment.ammo = itemId;
      DH.UI.toast(`➶ Active Ammo set to ${item.name}!`, 'success');
      DH.State.save();
      return true;
    }

    if (item.slot === 'shield' && DH.State.isTwoHanded(state.equipment.weapon)) {
      DH.UI.toast(`✋ Your 2H ${DH.Data.ITEMS[state.equipment.weapon].name} needs both hands — equip a 1H weapon first!`, 'danger');
      return false;
    }
    if (!DH.State.removeBankItem(itemId, 1)) return false;
    const prev = state.equipment[item.slot];
    if (prev && prev !== itemId) {
      DH.State.addBankItem(prev, 1);
    }
    state.equipment[item.slot] = itemId;
    const stowed = DH.State.enforceHandedRules(state.equipment, (id) => DH.State.addBankItem(id, 1));
    syncActiveLoadoutPreset();
    DH.UI.toast(`🛡️ Equipped ${item.name}!${stowed ? ` (2H — ${DH.Data.ITEMS[stowed].name} stowed in Strongbox)` : ''}`, 'success');
    DH.State.save();
    return true;
  }

  function unequipToStash(slot) {
    const state = DH.State.get();
    if (!state.equipment || !state.equipment[slot]) return false;
    const prev = state.equipment[slot];
    state.equipment[slot] = null;
    if (slot !== 'ammo') DH.State.addBankItem(prev, 1);
    syncActiveLoadoutPreset();
    const item = DH.Data.ITEMS[prev];
    DH.UI.toast(`📦 Unequipped ${item ? item.name : prev} → Stash`, 'info');
    DH.State.save();
    return true;
  }

  function syncActiveLoadoutPreset() {
    const state = DH.State.get();
    const idx = state.activeLoadoutIndex;
    if (typeof idx !== 'number' || !DH.State.isLoadoutUnlocked(idx)) return;
    const eq = state.equipment || DH.State.createEmptyEquipment();
    const wep = eq.weapon ? DH.Data.ITEMS[eq.weapon] : null;
    const style = wep ? wep.style : 'melee';
    const existing = state.loadouts[idx];
    const defaultName = `Loadout ${idx + 1}`;
    state.loadouts[idx] = {
      name: (existing && existing.customName) ? existing.name : defaultName,
      customName: !!(existing && existing.customName),
      customIcon: (existing && existing.customIcon) || null,
      style,
      ringClass: state.ringActiveClass,
      equipment: { ...DH.State.createEmptyEquipment(), ...eq },
    };
  }

  function switchLoadoutPreset(idx) {
    const state = DH.State.get();
    if (!DH.State.isLoadoutUnlocked(idx)) {
      const rewardDef = DH.Data.MARMAROS_REWARDS.find((r) => r.id === `loadout_slot_${idx + 1}`);
      state.ui.townTab = 'rewards';
      DH.UI.toast(
        `🔒 Unlock Loadout #${idx + 1} at Quartermaster Orin (${rewardDef ? rewardDef.cost.toLocaleString() : '?'} Tokens)!`,
        'info'
      );
      return true;
    }

    if (state.activeLoadoutIndex === idx) {
      syncActiveLoadoutPreset();
      DH.State.save();
      return true;
    }

    // Auto-save current active loadout before switching
    if (typeof state.activeLoadoutIndex === 'number' && DH.State.isLoadoutUnlocked(state.activeLoadoutIndex)) {
      syncActiveLoadoutPreset();
    }

    state.activeLoadoutIndex = idx;
    const preset = state.loadouts[idx];
    if (!state.equipment) state.equipment = DH.State.createEmptyEquipment();

    // Return currently equipped gear cleanly to Strongbox
    for (const sl of DH.State.STAT_GEAR_SLOTS) {
      const cur = state.equipment[sl];
      if (cur) {
        DH.State.addBankItem(cur, 1);
        state.equipment[sl] = null;
      }
    }
    state.equipment.ammo = null;

    if (!preset) {
      // Brand new empty preset ready to build!
      syncActiveLoadoutPreset();
      DH.UI.toast(`📋 Switched to Loadout #${idx + 1} — equip gear from Strongbox to build it!`, 'gold');
      DH.State.save();
      return true;
    }

    const combatLvl = DH.State.getCombatLevel();
    let equippedCount = 0;
    const missing = [];
    for (const sl of DH.State.STAT_GEAR_SLOTS) {
      const targetId = preset.equipment && preset.equipment[sl];
      if (!targetId) continue;
      const it = DH.Data.ITEMS[targetId];
      if (!it) continue;
      if (combatLvl < (it.req || 1)) {
        missing.push(it.name);
        continue;
      }
      if (DH.State.removeBankItem(targetId, 1)) {
        state.equipment[sl] = targetId;
        equippedCount++;
      } else {
        missing.push(it.name);
      }
    }
    if (preset.equipment && preset.equipment.ammo) {
      state.equipment.ammo = preset.equipment.ammo;
    }
    if (preset.ringClass) {
      state.ringActiveClass = preset.ringClass;
    }

    if (missing.length > 0) {
      DH.UI.toast(`⚡ Loadout #${idx + 1}: "${preset.name}" (${equippedCount} equipped; missing: ${missing.slice(0, 2).join(', ')})`, 'gold');
    } else {
      DH.UI.toast(`⚡ Switched to "${preset.name}" (${equippedCount} pieces)!`, 'success');
    }
    DH.State.save();
    return true;
  }

  function saveLoadoutPreset(idx) {
    const state = DH.State.get();
    if (!DH.State.isLoadoutUnlocked(idx)) {
      DH.UI.toast(`Unlock Loadout Preset ${idx + 1} at Quartermaster Orin first!`, 'danger');
      return false;
    }
    const eq = DH.State.getEquippedGearIds();
    const wep = eq.weapon ? DH.Data.ITEMS[eq.weapon] : null;
    const style = wep ? wep.style : 'melee';
    const existing = state.loadouts[idx];
    const defaultName = `Loadout ${idx + 1}`;

    state.loadouts[idx] = {
      name: (existing && existing.customName) ? existing.name : defaultName,
      customName: !!(existing && existing.customName),
      customIcon: (existing && existing.customIcon) || null,
      style,
      ringClass: state.ringActiveClass,
      equipment: { ...DH.State.createEmptyEquipment(), ...eq },
    };
    DH.UI.toast(`💾 Saved "${state.loadouts[idx].name}" to Slot ${idx + 1}!`, 'gold');
    DH.State.save();
    return true;
  }

  function applyLoadoutPreset(idx) {
    const state = DH.State.get();
    if (!DH.State.isLoadoutUnlocked(idx)) {
      DH.UI.toast(`Unlock Loadout Preset ${idx + 1} at Quartermaster Orin first!`, 'danger');
      return false;
    }
    const preset = state.loadouts[idx];
    if (!preset) {
      DH.UI.toast(`Preset ${idx + 1} is empty — tap Save to store your current gear!`, 'info');
      return false;
    }
    if (!state.equipment) state.equipment = DH.State.createEmptyEquipment();

    // 1. Return all currently equipped non-ring/non-ammo items cleanly into Stash first
    for (const sl of DH.State.STAT_GEAR_SLOTS) {
      const cur = state.equipment[sl];
      if (cur) {
        DH.State.addBankItem(cur, 1);
        state.equipment[sl] = null;
      }
    }
    state.equipment.ammo = null;

    // 2. Equip every saved item available in Strongbox (meeting Combat Lv req)
    const combatLvl = DH.State.getCombatLevel();
    let equippedCount = 0;
    const missing = [];

    for (const sl of DH.State.STAT_GEAR_SLOTS) {
      const targetId = preset.equipment && preset.equipment[sl];
      if (!targetId) continue;
      const it = DH.Data.ITEMS[targetId];
      if (!it) continue;
      if (combatLvl < (it.req || 1)) {
        missing.push(it.name);
        continue;
      }
      if (DH.State.removeBankItem(targetId, 1)) {
        state.equipment[sl] = targetId;
        equippedCount++;
      } else {
        missing.push(it.name);
      }
    }

    // Restore ammo pointer if saved
    if (preset.equipment && preset.equipment.ammo) {
      state.equipment.ammo = preset.equipment.ammo;
    }

    // Restore active Ring of Kinship class
    if (preset.ringClass) {
      state.ringActiveClass = preset.ringClass;
    }

    if (missing.length > 0) {
      DH.UI.toast(`⚡ Loaded "${preset.name}" (${equippedCount} equipped; missing: ${missing.slice(0, 2).join(', ')})`, 'gold');
    } else {
      DH.UI.toast(`⚡ Loaded "${preset.name}" (${equippedCount} pieces + Ring)!`, 'success');
    }
    DH.State.save();
    return true;
  }

  function setLoadoutPresetIcon(idx, icon) {
    const state = DH.State.get();
    if (!DH.State.isLoadoutUnlocked(idx)) return;
    if (!state.loadouts[idx]) syncActiveLoadoutPreset();
    if (!state.loadouts[idx]) return;
    state.loadouts[idx].customIcon = icon || null;
    DH.State.save();
  }

  function equipToolFromStash(itemId) {
    const state = DH.State.get();
    const item = DH.Data.ITEMS[itemId];
    if (!item || !item.toolType) return false;
    const isArt = item.toolKind === 'artisan';
    const reqSkill = isArt ? 'artisan' : 'gathering';
    const curLvl = DH.State.getSkillLevel(reqSkill);
    if (curLvl < (item.req || 1)) {
      DH.UI.toast(`Requires ${isArt ? 'Artisan' : 'Gathering'} Lv.${item.req} to equip ${item.name}!`, 'danger');
      return false;
    }
    if (!DH.State.removeBankItem(itemId, 1)) return false;
    if (!state.toolbelt) state.toolbelt = DH.State.createDefaultToolbelt();
    const prev = state.toolbelt[item.toolType];
    if (prev) DH.State.addBankItem(prev, 1);
    state.toolbelt[item.toolType] = itemId;
    DH.UI.toast(`🧰 Equipped ${item.icon} ${item.name} onto your Toolbelt!`, 'success');
    DH.State.save();
    return true;
  }

  function unequipToolToStash(toolKey) {
    const state = DH.State.get();
    if (!state.toolbelt || !state.toolbelt[toolKey]) return false;
    const prev = state.toolbelt[toolKey];
    state.toolbelt[toolKey] = null;
    DH.State.addBankItem(prev, 1);
    const it = DH.Data.ITEMS[prev];
    DH.UI.toast(`📦 Stored ${it ? it.name : prev} in Strongbox`, 'info');
    DH.State.save();
    return true;
  }

  function equipToolFromRun(itemId) {
    const state = DH.State.get();
    const run = state.run;
    if (!run) return false;
    const item = DH.Data.ITEMS[itemId];
    if (!item || !item.toolType) return false;
    const gatherLvl = DH.State.getEffectiveSkillLevel('gathering');
    if (gatherLvl < (item.req || 1)) {
      DH.UI.toast(`Requires Gathering Lv.${item.req} to equip ${item.name}!`, 'danger');
      return false;
    }
    if (!removeBagItem(run, itemId, 1)) return false;
    if (!state.toolbelt) state.toolbelt = DH.State.createDefaultToolbelt();
    const prev = state.toolbelt[item.toolType];
    if (prev) DH.State.addBankItem(prev, 1);
    state.toolbelt[item.toolType] = itemId;
    DH.UI.toast(`🧰 Upgraded Toolbelt: ${item.icon} ${item.name}!`, 'success');
    DH.State.save();
    return true;
  }

  function renameLoadoutPreset(idx, newName) {
    const state = DH.State.get();
    if (!state.loadouts[idx]) return;
    const clean = String(newName || '').trim().slice(0, 22);
    if (!clean) return;
    state.loadouts[idx].name = clean;
    state.loadouts[idx].customName = true;
    DH.State.save();
  }

  // ==========================================================================
  // TOWN: BANK, MARKET, ALTAR, CRAFTER (ARTISAN) & APOTHECARY
  // ==========================================================================
  function packFromBank(itemId, qty = 1) {
    const state = DH.State.get();
    const avail = state.bank[itemId] || 0;
    if (avail <= 0 || qty <= 0) return;
    if (!state.dungeonPack) state.dungeonPack = {};

    const maxSlots = DH.State.getMaxPackSlots();
    const stackLimit = DH.State.getPackStackLimit();
    const curInPack = state.dungeonPack[itemId] || 0;
    const usedSlots = Object.keys(state.dungeonPack).filter((id) => (state.dungeonPack[id] || 0) > 0 && DH.Data.ITEMS[id]).length;

    if (curInPack <= 0 && usedSlots >= maxSlots) {
      DH.UI.toast(`🎒 Pack full (${usedSlots}/${maxSlots} slots)! Unlock more slots at Quartermaster Orin.`, 'danger');
      return;
    }

    const roomLeft = Math.max(0, stackLimit - curInPack);
    if (roomLeft <= 0) {
      DH.UI.toast(`🎒 Max ${stackLimit} items per Pack slot!`, 'danger');
      return;
    }

    const move = Math.min(avail, qty, roomLeft);
    if (move <= 0) return;
    DH.State.removeBankItem(itemId, move);
    state.dungeonPack[itemId] = curInPack + move;
    DH.State.savePackTemplate();
    DH.State.save();
  }

  function refillDungeonPack() {
    const state = DH.State.get();
    const tpl = state.lastPackTemplate;
    if (!tpl || typeof tpl !== 'object') {
      DH.UI.toast('🎒 Pack items once first to save a Refill template!', 'info');
      return false;
    }
    const tplIds = Object.keys(tpl).filter((id) => (Number(tpl[id]) || 0) > 0 && DH.Data.ITEMS[id]);
    if (tplIds.length === 0) {
      DH.UI.toast('🎒 Pack items once first to save a Refill template!', 'info');
      return false;
    }
    if (!state.dungeonPack) state.dungeonPack = {};
    const maxSlots = DH.State.getMaxPackSlots();
    const stackLimit = DH.State.getMaxPackStack ? DH.State.getMaxPackStack() : DH.State.getPackStackLimit();
    let totalMoved = 0;

    for (const id of tplIds) {
      const target = Math.min(stackLimit, Number(tpl[id]) || 0);
      const curInPack = state.dungeonPack[id] || 0;
      const usedSlots = Object.keys(state.dungeonPack).filter((k) => (state.dungeonPack[k] || 0) > 0 && DH.Data.ITEMS[k]).length;
      if (curInPack <= 0 && usedSlots >= maxSlots) continue;
      const need = Math.max(0, target - curInPack);
      const avail = state.bank[id] || 0;
      const move = Math.min(need, avail);
      if (move > 0) {
        DH.State.removeBankItem(id, move);
        state.dungeonPack[id] = curInPack + move;
        totalMoved += move;
      }
    }
    if (totalMoved > 0) {
      DH.UI.toast(`🔁 Refilled ${totalMoved} items into Dungeon Pack!`, 'success');
      DH.State.save();
      return true;
    }
    DH.UI.toast('🎒 Pack already matches your template (or Strongbox is out of stock).', 'info');
    return false;
  }

  function unpackToBank(itemId, qty = 1) {
    const state = DH.State.get();
    const avail = state.dungeonPack[itemId] || 0;
    const move = Math.min(avail, qty);
    if (move <= 0) return;
    state.dungeonPack[itemId] -= move;
    if (state.dungeonPack[itemId] <= 0) delete state.dungeonPack[itemId];
    DH.State.addBankItem(itemId, move);
    DH.State.save();
  }

  function buyFromMarket(itemId, qty = 1) {
    const state = DH.State.get();
    const item = DH.Data.ITEMS[itemId];
    if (!item) return;
    const cost = Math.round(item.price * qty);
    if (state.gold < cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(cost)} (have ${DH.UI.formatMoneyText(state.gold)}).`, 'danger');
      return;
    }
    state.gold -= cost;
    DH.State.addBankItem(itemId, qty);
    DH.UI.toast(`⚖️ Bought ${qty}× ${item.name} → sent to Strongbox!`, 'success');
    DH.State.save();
  }

  function getBankSellUnitPrice(itemId) {
    const state = DH.State.get();
    const item = DH.Data.ITEMS[itemId];
    if (!item) return 0;
    const ec = DH.Balance.economy;
    const mwMult = state.masterwork && state.masterwork[itemId] ? ec.masterworkSellMult : 1.0;
    const sellBonus = (state.rewards && state.rewards.charming_imp ? 0.15 : 0) + (DH.State.getEquippedRingEffects().goldFindBonus || 0);
    const maxRatio = ec.merchantSellMaxRatio || 0.42;
    const effectiveRatio = Math.min(maxRatio, ec.merchantSellRatio * mwMult * (1 + sellBonus));
    return Math.max(1, Math.round((item.price || 20) * effectiveRatio));
  }

  function sellFromBank(itemId, qty = 1) {
    const state = DH.State.get();
    const item = DH.Data.ITEMS[itemId];
    if (DH.State.isItemLocked && DH.State.isItemLocked(itemId)) {
      DH.UI.toast('🔒 Item is locked! Unlock it in Item Info before selling.', 'danger');
      return false;
    }
    const avail = state.bank[itemId] || 0;
    const count = Math.min(avail, qty);
    if (!item || count <= 0) return false;
    DH.State.removeBankItem(itemId, count);
    const goldGain = getBankSellUnitPrice(itemId) * count;
    state.gold += goldGain;
    DH.UI.toast(`🪙 Sold ${count}× ${item.name} for ${DH.UI.formatMoneyText(goldGain)}!`, 'gold');
    DH.State.save();
    return true;
  }

  function sellAllUnlockedInFilter(itemIds) {
    const state = DH.State.get();
    let totalCount = 0;
    let totalGold = 0;
    for (const id of (itemIds || [])) {
      if (id === 'soul_heart') continue;
      if (DH.State.isItemLocked && DH.State.isItemLocked(id)) continue;
      const qty = state.bank[id] || 0;
      if (qty <= 0 || !DH.Data.ITEMS[id]) continue;
      const unit = getBankSellUnitPrice(id);
      DH.State.removeBankItem(id, qty);
      totalCount += qty;
      totalGold += unit * qty;
    }
    if (totalCount > 0) {
      state.gold += totalGold;
      DH.UI.toast(`🪙 Sold ${totalCount} unlocked items for ${DH.UI.formatMoneyText(totalGold)}!`, 'gold');
      DH.State.save();
    } else {
      DH.UI.toast('Nothing unlocked to sell in this view.', 'info');
    }
    return { count: totalCount, gold: totalGold };
  }

  function activateAltarBlessing(blessingId) {
    const state = DH.State.get();
    const def = DH.Data.ALTAR_BLESSINGS.find((b) => b.id === blessingId);
    if (!def) return false;
    const tier = DH.State.getBlessingTier(blessingId);
    if (tier <= 0) {
      return upgradeAltarBlessing(blessingId);
    }
    if (state.altarBlessing === blessingId) {
      DH.UI.toast(`${def.name} is already active!`, 'info');
      return false;
    }
    state.altarBlessing = blessingId;
    DH.UI.toast(`🗿 Activated ${def.name} (T${tier})!`, 'gold');
    DH.State.save();
    return true;
  }

  function upgradeAltarBlessing(blessingId) {
    const state = DH.State.get();
    const def = DH.Data.ALTAR_BLESSINGS.find((b) => b.id === blessingId);
    if (!def) return false;
    if (!state.blessingTiers) state.blessingTiers = { valor: 0, ward: 0, fortune: 0, craft: 0 };
    const cur = state.blessingTiers[blessingId] || 0;
    const maxTier = def.maxTier || 5;
    if (cur >= maxTier) {
      DH.UI.toast(`${def.name} is already Max Tier (T${maxTier})!`, 'info');
      return false;
    }
    const cost = DH.State.getBlessingUpgradeCost(blessingId);
    if (state.gold < cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(cost)} for ${def.name} T${cur + 1}.`, 'danger');
      return false;
    }
    state.gold -= cost;
    state.blessingTiers[blessingId] = cur + 1;
    if (cur === 0 || !state.altarBlessing) {
      state.altarBlessing = blessingId;
    }
    DH.UI.toast(`🗿 ${def.name} upgraded to T${cur + 1}/${maxTier}!`, 'gold');
    DH.State.save();
    return true;
  }

  // Build Camp Crafting Recipes:
  // Artificer (STR): melee | ranged | arrows | tools
  // Apothecary (INT): magic | runes (+ getApothecaryRecipes for potions)
  // Camp Kitchen (INT): cooking
  function getTownCraftRecipes(category) {
    const cat = category === 'smithing' ? 'melee' : (category === 'woodworking' ? 'ranged' : category);
    const recipes = [];

    if (cat === 'runes') {
      recipes.push({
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
      });
    }

    for (const td of DH.Data.TIERS) {
      const gearXp = DH.Balance.getTierArtisanXp(td.tier, 1.0);
      const armXp = DH.Balance.getTierArtisanXp(td.tier, 1.12);
      const cookXp = DH.Balance.getTierArtisanXp(td.tier, DH.Balance.xp.cookXpMult);
      const ammoXp = DH.Balance.getTierArtisanXp(td.tier, 0.65);

      if (cat === 'melee') {
        recipes.push({
          id: `smith_wep_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `melee_wep_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.3,
          xp: gearXp,
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `smith_1h_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `melee_1h_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.26,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `smith_arm_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `melee_arm_t${td.tier}`,
          req: td.req,
          baseTime: 2.5 + td.tier * 0.32,
          xp: armXp,
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 3 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `smith_head_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `head_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.25,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [{ id: `ore_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `smith_legs_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `legs_t${td.tier}`,
          req: td.req,
          baseTime: 2.3 + td.tier * 0.28,
          xp: Math.round(gearXp * 0.95),
          isGear: true,
          inputs: [{ id: `ore_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `smith_shield_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `shield_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.28,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [{ id: `ore_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `smith_gloves_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `gloves_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.78),
          isGear: true,
          inputs: [{ id: `ore_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `smith_boots_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `boots_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.78),
          isGear: true,
          inputs: [{ id: `ore_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `smith_melee_cape_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `melee_cape_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.23,
          xp: Math.round(gearXp * 0.82),
          isGear: true,
          inputs: [{ id: `ore_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `smith_neck_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `neck_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.26,
          xp: Math.round(gearXp * 0.96),
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            { id: td.rareReq || 'gem_shard', qty: 1 },
          ],
        });
        recipes.push({
          id: `smith_melee_neck_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `melee_neck_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            { id: 'gem_shard', qty: 1 },
          ],
        });
        recipes.push({
          id: `smith_melee_ring_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `melee_ring_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 1 },
            { id: 'gem_shard', qty: 1 },
          ],
        });
        recipes.push({
          id: `smith_special_ring_${td.tier}`,
          category: 'melee',
          speedStat: 'STR',
          outId: `special_ring_t${td.tier}`,
          req: td.req,
          baseTime: 2.1 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            { id: td.rareReq || 'gem_shard', qty: 1 },
          ],
        });
      } else if (cat === 'ranged') {
        recipes.push({
          id: `wood_bow_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_wep_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.3,
          xp: gearXp,
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `wood_xbow_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_1h_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.26,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `wood_rhead_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_head_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_arm_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_arm_t${td.tier}`,
          req: td.req,
          baseTime: 2.4 + td.tier * 0.3,
          xp: armXp,
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 3 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `wood_rlegs_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_legs_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.26,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_roff_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_off_t${td.tier}`,
          req: td.req,
          baseTime: 2.1 + td.tier * 0.25,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_ranged_neck_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_neck_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 2 },
            { id: 'gem_shard', qty: 1 },
          ],
        });
        recipes.push({
          id: `wood_ranged_gloves_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_gloves_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.78),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `wood_ranged_boots_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_boots_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.78),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `wood_ranged_cape_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_cape_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.23,
          xp: Math.round(gearXp * 0.82),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_ranged_ring_${td.tier}`,
          category: 'ranged',
          speedStat: 'STR',
          outId: `ranged_ring_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 1 },
            { id: 'gem_shard', qty: 1 },
          ],
        });
      } else if (cat === 'arrows') {
        recipes.push({
          id: `ammo_arrows_${td.tier}`,
          category: 'arrows',
          speedStat: 'STR',
          outId: `arrows_t${td.tier}`,
          outQty: 15,
          req: td.req,
          baseTime: 1.7 + td.tier * 0.16,
          xp: ammoXp,
          isGear: false,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 1 },
            { id: `log_t${td.tier}`, qty: 1 },
          ],
        });
      } else if (cat === 'magic') {
        recipes.push({
          id: `wood_staff_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_wep_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.3,
          xp: gearXp,
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `wood_wand_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_1h_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.26,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `wood_mhead_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_head_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_marm_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_arm_t${td.tier}`,
          req: td.req,
          baseTime: 2.4 + td.tier * 0.3,
          xp: armXp,
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 3 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `wood_mlegs_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_legs_t${td.tier}`,
          req: td.req,
          baseTime: 2.2 + td.tier * 0.26,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_moff_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_off_t${td.tier}`,
          req: td.req,
          baseTime: 2.1 + td.tier * 0.25,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `wood_cape_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `cape_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 2 }],
        });
        recipes.push({
          id: `weave_magic_gloves_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_gloves_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.78),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `weave_magic_boots_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_boots_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.78),
          isGear: true,
          inputs: [{ id: `log_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `weave_magic_neck_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_neck_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 1 },
            { id: 'rune_essence', qty: 2 },
            { id: 'gem_shard', qty: 1 },
          ],
        });
        recipes.push({
          id: `weave_magic_ring_${td.tier}`,
          category: 'magic',
          speedStat: 'INT',
          outId: `magic_ring_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 1 },
            { id: 'gem_shard', qty: 1 },
          ],
        });
      } else if (cat === 'runes') {
        recipes.push({
          id: `ammo_runes_${td.tier}`,
          category: 'runes',
          speedStat: 'INT',
          outId: `runes_t${td.tier}`,
          outQty: 15,
          req: td.req,
          baseTime: 1.7 + td.tier * 0.16,
          xp: ammoXp,
          isGear: false,
          inputs: [
            { id: 'rune_essence', qty: 2 },
            { id: 'gem_shard', qty: Math.max(1, Math.ceil(td.tier / 2)) },
          ],
        });
      } else if (cat === 'tools') {
        recipes.push({
          id: `tool_pickaxe_${td.tier}`,
          category: 'tools',
          outId: `pickaxe_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.25,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            { id: `log_t${td.tier}`, qty: 1 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `tool_hatchet_${td.tier}`,
          category: 'tools',
          outId: `hatchet_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.25,
          xp: Math.round(gearXp * 0.92),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            { id: `log_t${td.tier}`, qty: 1 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `tool_rod_${td.tier}`,
          category: 'tools',
          outId: `rod_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `log_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `tool_sickle_${td.tier}`,
          category: 'tools',
          outId: `sickle_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.85),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `tool_hammer_${td.tier}`,
          category: 'tools',
          outId: `hammer_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            { id: `log_t${td.tier}`, qty: 1 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `tool_knife_${td.tier}`,
          category: 'tools',
          outId: `knife_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.22,
          xp: Math.round(gearXp * 0.88),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 1 },
            { id: `log_t${td.tier}`, qty: 1 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
        recipes.push({
          id: `tool_pan_${td.tier}`,
          category: 'tools',
          outId: `pan_t${td.tier}`,
          req: td.req,
          baseTime: 2.0 + td.tier * 0.24,
          xp: Math.round(gearXp * 0.90),
          isGear: true,
          isTool: true,
          inputs: [
            { id: `ore_t${td.tier}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : []),
          ],
        });
      } else if (cat === 'cooking') {
        recipes.push({
          id: `cook_fish_${td.tier}`,
          category: 'cooking',
          speedStat: 'INT',
          outId: `food_t${td.tier}`,
          req: td.req,
          baseTime: 1.8 + td.tier * 0.18,
          xp: cookXp,
          isGear: false,
          inputs: [{ id: `raw_fish_t${td.tier}`, qty: 1 }],
        });
        recipes.push({
          id: `cook_meal_${td.tier}`,
          category: 'cooking',
          speedStat: 'INT',
          outId: `meal_t${td.tier}`,
          req: td.req,
          baseTime: 1.9 + td.tier * 0.18,
          xp: Math.round(cookXp * 1.15),
          isGear: false,
          inputs: [{ id: `crop_t${td.tier}`, qty: 1 }],
        });
      }
    }

    // Swappable Utility Ring recipes under Melee / Smithing (Jewelcrafting)!
    if (cat === 'melee') {
      for (const r of DH.Data.UTILITY_RINGS) {
        const t = r.tier || 1;
        const td = DH.Data.TIERS[t - 1] || DH.Data.TIERS[0];
        recipes.push({
          id: `smith_${r.id}`,
          category: 'melee',
          speedStat: 'STR',
          outId: r.id,
          req: r.req || td.req,
          baseTime: 2.2 + t * 0.25,
          xp: DH.Balance.getTierArtisanXp(t, 1.05),
          isGear: true,
          inputs: [
            { id: `ore_t${t}`, qty: 2 },
            ...(td.rareReq ? [{ id: td.rareReq, qty: 1 }] : [{ id: 'rune_essence', qty: 2 }]),
          ],
        });
      }
    }

    return recipes;
  }

  function getApothecaryRecipes() {
    return DH.Data.POTIONS.map((p) => ({
      id: `brew_${p.id}`,
      category: 'alchemy',
      speedStat: 'INT',
      outId: p.id,
      req: p.artisanReq || 1,
      baseTime: p.baseTime || 2.4,
      xp: DH.Balance.getTierArtisanXp(p.herbTier || 1, 0.85),
      isGear: false,
      inputs: [
        { id: 'empty_vial', qty: 1 },
        { id: `herb_t${p.herbTier || 1}`, qty: 1 },
        ...(p.rareMat ? [{ id: p.rareMat, qty: 1 }] : []),
      ],
    }));
  }

  function findTownRecipe(recipeId) {
    for (const cat of ['melee', 'ranged', 'arrows', 'tools', 'magic', 'runes', 'cooking']) {
      const found = getTownCraftRecipes(cat).find((r) => r.id === recipeId);
      if (found) return found;
    }
    return getApothecaryRecipes().find((r) => r.id === recipeId) || null;
  }

  function isSoldByMerchant(itemId) {
    return DH.State.getDynamicMerchantStock().some((e) => e.id === itemId);
  }

  function getQuickBuyCost(itemId, qty = 1) {
    const item = DH.Data.ITEMS[itemId];
    if (!item || qty <= 0) return 0;
    const markup = (DH.Balance.economy && DH.Balance.economy.quickBuyMarkup) || 1.20;
    return Math.ceil((item.price || 0) * qty * markup);
  }

  function buyMissingMaterial(itemId, qty = 1) {
    const state = DH.State.get();
    const item = DH.Data.ITEMS[itemId];
    if (!item || qty <= 0 || !isSoldByMerchant(itemId)) return false;
    const cost = getQuickBuyCost(itemId, qty);
    if (state.gold < cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(cost)} (have ${DH.UI.formatMoneyText(state.gold)}).`, 'danger');
      return false;
    }
    const markupPct = Math.round((((DH.Balance.economy && DH.Balance.economy.quickBuyMarkup) || 1.20) - 1) * 100);
    state.gold -= cost;
    DH.State.addBankItem(itemId, qty);
    DH.UI.toast(`🪙 Quick-bought ${qty}× ${item.name} for ${DH.UI.formatMoneyText(cost)} (+${markupPct}% fee)`, 'gold');
    DH.State.save();
    return true;
  }

  function getMissingMaterialsInfo(recipe) {
    const state = DH.State.get();
    const markup = (DH.Balance.economy && DH.Balance.economy.quickBuyMarkup) || 1.20;
    const markupPct = Math.round((markup - 1) * 100);
    const rows = [];
    let missingCount = 0;
    let hasBuyableMissing = false;
    let allBuyable = true;
    let totalBuyCost = 0;

    for (const inp of (recipe && recipe.inputs) || []) {
      const item = DH.Data.ITEMS[inp.id];
      const have = state.bank[inp.id] || 0;
      const need = inp.qty;
      const missing = Math.max(0, need - have);
      const soldByMerchant = isSoldByMerchant(inp.id);
      const buyCost = missing > 0 && soldByMerchant ? getQuickBuyCost(inp.id, missing) : 0;
      if (missing > 0) {
        missingCount += 1;
        if (soldByMerchant) {
          hasBuyableMissing = true;
          totalBuyCost += buyCost;
        } else {
          allBuyable = false;
        }
      }
      rows.push({
        id: inp.id,
        item,
        have,
        need,
        missing,
        soldByMerchant,
        buyCost,
        canAfford: state.gold >= buyCost,
      });
    }

    return {
      rows,
      allHave: missingCount === 0,
      missingCount,
      hasBuyableMissing,
      allBuyable: missingCount > 0 && allBuyable,
      totalBuyCost,
      markupPct,
      canAffordAll: state.gold >= totalBuyCost,
    };
  }

  function buyMissingAndCraft(recipeId) {
    const state = DH.State.get();
    const recipe = findTownRecipe(recipeId);
    if (!recipe) return false;
    const artLvl = DH.State.getSkillLevel('artisan');
    if (artLvl < recipe.req) {
      DH.UI.toast(`Requires Artisan Lv.${recipe.req} (You: ${artLvl})!`, 'danger');
      return false;
    }
    const info = getMissingMaterialsInfo(recipe);
    if (info.allHave) {
      startTownCraft(recipeId);
      return true;
    }
    if (!info.allBuyable) {
      DH.UI.toast('Some missing materials must be gathered or looted in the Dungeon.', 'danger');
      return false;
    }
    if (state.gold < info.totalBuyCost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(info.totalBuyCost)} (have ${DH.UI.formatMoneyText(state.gold)}).`, 'danger');
      return false;
    }

    state.gold -= info.totalBuyCost;
    for (const r of info.rows) {
      if (r.missing > 0) DH.State.addBankItem(r.id, r.missing);
    }
    DH.UI.toast(`🪙 Quick-bought missing materials for ${DH.UI.formatMoneyText(info.totalBuyCost)} (+${info.markupPct}% fee)!`, 'gold');
    DH.State.save();
    startTownCraft(recipeId);
    return true;
  }

  function hasRecipeInputs(recipe) {
    const bank = DH.State.get().bank;
    return recipe.inputs.every((inp) => (bank[inp.id] || 0) >= inp.qty);
  }

  function startTownCraft(recipeId, repeat = false) {
    const state = DH.State.get();
    const recipe = findTownRecipe(recipeId);
    if (!recipe) return;

    const artLvl = DH.State.getSkillLevel('artisan');
    if (artLvl < recipe.req) {
      DH.UI.toast(`Requires Artisan Lv.${recipe.req} (You: ${artLvl})!`, 'danger');
      return;
    }
    if (!hasRecipeInputs(recipe)) {
      DH.UI.toast('Missing materials in Strongbox! Buy base mats from the Merchant or gather in Dungeon.', 'danger');
      return;
    }

    const cb = DH.State.getCraftBonuses(recipe);
    const finalTime = DH.State.getActionTime(recipe.baseTime, cb.speed);
    const outItem = DH.Data.ITEMS[recipe.outId];
    const batchQty = recipe.outQty || 1;

    state.townAction = {
      recipeId: recipe.id,
      name: `${batchQty > 1 ? batchQty + '× ' : ''}${outItem ? outItem.name : recipe.outId}`,
      icon: outItem ? outItem.icon : '🔨',
      progress: 0,
      duration: finalTime,
      repeat: !!repeat,
    };
  }

  function cancelTownCraft() {
    DH.State.get().townAction = null;
  }

  function tickTownAction(dt) {
    const state = DH.State.get();
    if (!state.townAction) return false;
    const recipe = findTownRecipe(state.townAction.recipeId);
    if (!recipe || !hasRecipeInputs(recipe)) {
      state.townAction = null;
      return true;
    }

    state.townAction.progress += dt;
    if (state.townAction.progress >= state.townAction.duration) {
      const b = DH.State.getStatBonuses();
      const cb = DH.State.getCraftBonuses(recipe);
      // INT Save Materials chance (+ Artisan Toolbelt bonus)!
      const savedMats = Math.random() < cb.saveMat;
      if (!savedMats) {
        for (const inp of recipe.inputs) {
          DH.State.removeBankItem(inp.id, inp.qty);
        }
      }

      // PER Extra Output (2x items) chance — consumables (food, potions & batch ammo/runes) only, never equipment!
      const baseQty = recipe.outQty || 1;
      const extraOut = !recipe.isGear && Math.random() < b.extraOutputChance;
      const outQty = extraOut ? baseQty * 2 : baseQty;
      DH.State.addBankItem(recipe.outId, outQty);

      // ATK Masterwork (+15% stats), STR Bonus Power & Artisan Craft Quality (+2.5%/lvl over req, max +30%) on crafted gear!
      let mwMsg = '';
      let qualMsg = '';
      if (recipe.isGear) {
        if (!recipe.isTool && b.craftGearPowerBonus > 0) {
          state.craftPowerBonus[recipe.outId] = Math.max(
            state.craftPowerBonus[recipe.outId] || 0,
            b.craftGearPowerBonus
          );
        }
        if (!recipe.isTool) {
          if (!state.craftQuality) state.craftQuality = {};
          const artQual = DH.State.getArtisanCraftQuality(recipe.req || 1);
          const prevQual = state.craftQuality[recipe.outId] || 0;
          if (artQual > prevQual) {
            state.craftQuality[recipe.outId] = artQual;
            qualMsg = ` [+${Math.round(artQual * 100)}% Quality!]`;
          }
        }
        if (Math.random() < cb.masterwork) {
          state.masterwork[recipe.outId] = true;
          state.records.masterworksForged += 1;
          mwMsg = ' ★MASTERWORK (+15%)!';
        }
      }

      state.records.itemsCrafted += outQty;
      DH.State.addSkillXp('artisan', recipe.xp);
      const outItem = DH.Data.ITEMS[recipe.outId];
      DH.UI.toast(
        `${outItem.icon} Crafted ${outQty}× ${outItem.name}${mwMsg}${qualMsg}${savedMats ? ' [INT Saved Mats!]' : ''}${extraOut ? ' [PER 2×!]' : ''}`,
        (mwMsg || qualMsg) ? 'gold' : 'success'
      );

      // Default: craft 1 item and stop. Only auto-repeat when player chose "All" for training!
      if (state.townAction && state.townAction.repeat && hasRecipeInputs(recipe)) {
        startTownCraft(recipe.id, true);
      } else {
        state.townAction = null;
      }
      DH.State.save();
      if (DH.UI && DH.UI.render) DH.UI.render();
    }
    return true;
  }

  // ==========================================================================
  // CAMP GARDEN (REAL-TIME DUNGEON SEED FARMING: 1..4 PLOTS + 1 TREE PATCH)
  // ==========================================================================
  function ensureGardenState() {
    const state = DH.State.get();
    if (!state.garden) {
      state.garden = {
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
      };
    }
    const maxPlots = DH.State.getMaxFarmPlots ? DH.State.getMaxFarmPlots() : 8;
    if (!Array.isArray(state.garden.plots)) state.garden.plots = [];
    while (state.garden.plots.length < maxPlots) state.garden.plots.push(null);
    state.garden.tree2Unlocked = !!state.garden.tree2Unlocked;
    if (state.garden.tree2Plot === undefined) state.garden.tree2Plot = null;
    if (!state.garden.compost) state.garden.compost = { compost_1: 0, compost_2: 0, compost_3: 0 };
    return state.garden;
  }

  function getGardenGrowSec(seed) {
    const g = ensureGardenState();
    const wellDef = DH.Data.GARDEN_WELL_TIERS[g.wellTier || 0] || DH.Data.GARDEN_WELL_TIERS[0];
    const base = (seed && seed.growSec) || 60;
    return Math.max(15, Math.round(base * (1 - (wellDef.speedCut || 0))));
  }

  function hasGardenMats(mats) {
    if (!Array.isArray(mats) || mats.length === 0) return true;
    const bank = DH.State.get().bank || {};
    return mats.every((m) => (bank[m.id] || 0) >= m.qty);
  }

  function formatGardenMatsText(mats) {
    if (!Array.isArray(mats) || mats.length === 0) return '';
    return mats.map((m) => {
      const it = DH.Data.ITEMS[m.id];
      return `${m.qty}× ${it ? it.name : m.id}`;
    }).join(' + ');
  }

  function consumeGardenMats(mats) {
    if (!Array.isArray(mats)) return;
    for (const m of mats) {
      DH.State.removeBankItem(m.id, m.qty);
    }
  }

  function upgradeGardenWell() {
    const state = DH.State.get();
    const g = ensureGardenState();
    const nextTier = (g.wellTier || 0) + 1;
    const def = DH.Data.GARDEN_WELL_TIERS[nextTier];
    if (!def) return false;
    const gathLvl = DH.State.getSkillLevel('gathering');
    if (gathLvl < (def.req || 1)) {
      DH.UI.toast(`Requires Gathering Lv.${def.req} for ${def.name}!`, 'danger');
      return false;
    }
    if (state.gold < def.cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(def.cost)} for ${def.name}!`, 'danger');
      return false;
    }
    if (!hasGardenMats(def.mats)) {
      DH.UI.toast(`Need ${formatGardenMatsText(def.mats)} in Strongbox for ${def.name}!`, 'danger');
      return false;
    }
    state.gold -= def.cost;
    consumeGardenMats(def.mats);
    g.wellTier = nextTier;
    DH.UI.toast(`⛲ Upgraded to ${def.name} (${def.desc})`, 'gold');
    DH.State.save();
    return true;
  }

  function upgradeGardenScarecrow() {
    const state = DH.State.get();
    const g = ensureGardenState();
    const nextTier = (g.scarecrowTier || 0) + 1;
    const def = DH.Data.GARDEN_SCARECROW_TIERS[nextTier];
    if (!def) return false;
    const gathLvl = DH.State.getSkillLevel('gathering');
    if (gathLvl < (def.req || 1)) {
      DH.UI.toast(`Requires Gathering Lv.${def.req} for ${def.name}!`, 'danger');
      return false;
    }
    if (state.gold < def.cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(def.cost)} for ${def.name}!`, 'danger');
      return false;
    }
    if (!hasGardenMats(def.mats)) {
      DH.UI.toast(`Need ${formatGardenMatsText(def.mats)} in Strongbox for ${def.name}!`, 'danger');
      return false;
    }
    state.gold -= def.cost;
    consumeGardenMats(def.mats);
    g.scarecrowTier = nextTier;
    DH.UI.toast(`🎃 Built ${def.name} (${def.desc})`, 'gold');
    DH.State.save();
    return true;
  }

  function getOrganicCountInStash() {
    const bank = DH.State.get().bank || {};
    let total = 0;
    for (const id of Object.keys(bank)) {
      if ((id.startsWith('herb_t') || id.startsWith('crop_t')) && bank[id] > 0) {
        total += bank[id];
      }
    }
    return total;
  }

  function makeCompost(compostId) {
    const state = DH.State.get();
    const g = ensureGardenState();
    const def = DH.Data.COMPOST_DEFS.find((c) => c.id === compostId);
    if (!def) return false;
    let need = def.matQty;
    if (getOrganicCountInStash() < need) {
      DH.UI.toast(`Need ${need} Herbs or Crops in Strongbox to make ${def.name}!`, 'danger');
      return false;
    }
    // Consume lowest-tier herbs/crops first
    const organicIds = Object.keys(state.bank)
      .filter((id) => (id.startsWith('herb_t') || id.startsWith('crop_t')) && state.bank[id] > 0)
      .sort((a, b) => ((DH.Data.ITEMS[a] && DH.Data.ITEMS[a].tier) || 1) - ((DH.Data.ITEMS[b] && DH.Data.ITEMS[b].tier) || 1));
    for (const id of organicIds) {
      if (need <= 0) break;
      const take = Math.min(state.bank[id], need);
      DH.State.removeBankItem(id, take);
      need -= take;
    }
    g.compost[compostId] = (g.compost[compostId] || 0) + 1;
    DH.UI.toast(`${def.icon} Composted 1× ${def.name} (${def.desc})`, 'success');
    DH.State.save();
    return true;
  }

  function unlockGardenPlot() {
    const state = DH.State.get();
    const g = ensureGardenState();
    const maxPlots = DH.State.getMaxFarmPlots ? DH.State.getMaxFarmPlots() : 6;
    if (g.unlockedPlots >= maxPlots) return false;
    const req = (DH.Data.GARDEN_PLOT_REQS && DH.Data.GARDEN_PLOT_REQS[g.unlockedPlots]) || 1;
    const gathLvl = DH.State.getSkillLevel('gathering');
    if (gathLvl < req) {
      DH.UI.toast(`Requires Gathering Lv.${req} to unlock Plot ${g.unlockedPlots + 1}!`, 'danger');
      return false;
    }
    const cost = DH.Data.GARDEN_PLOT_COSTS[g.unlockedPlots] || 8000;
    if (state.gold < cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(cost)} to unlock Plot ${g.unlockedPlots + 1}!`, 'danger');
      return false;
    }
    const mats = (DH.Data.GARDEN_PLOT_MATS && DH.Data.GARDEN_PLOT_MATS[g.unlockedPlots]) || [];
    if (!hasGardenMats(mats)) {
      DH.UI.toast(`Need ${formatGardenMatsText(mats)} in Strongbox to unlock Plot ${g.unlockedPlots + 1}!`, 'danger');
      return false;
    }
    state.gold -= cost;
    consumeGardenMats(mats);
    g.unlockedPlots += 1;
    DH.UI.toast(`🌱 Unlocked Garden Plot ${g.unlockedPlots}/${maxPlots}!`, 'gold');
    DH.State.save();
    return true;
  }

  function unlockTreePatch(treeKey = 'tree') {
    const state = DH.State.get();
    const g = ensureGardenState();
    const isTree2 = treeKey === 'tree2';
    const unlockedKey = isTree2 ? 'tree2Unlocked' : 'treeUnlocked';
    const label = isTree2 ? 'Courtyard II Elder Tree Patch' : 'Camp Tree Patch';
    if (g[unlockedKey]) return false;
    const req = isTree2 ? (DH.Data.GARDEN_TREE2_REQ || 70) : (DH.Data.GARDEN_TREE_REQ || 15);
    const gathLvl = DH.State.getSkillLevel('gathering');
    if (gathLvl < req) {
      DH.UI.toast(`Requires Gathering Lv.${req} to unlock the ${label}!`, 'danger');
      return false;
    }
    const cost = isTree2 ? (DH.Data.GARDEN_TREE2_COST || 350000) : (DH.Data.GARDEN_TREE_COST || 20000);
    if (state.gold < cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(cost)} to unlock the ${label}!`, 'danger');
      return false;
    }
    const mats = isTree2 ? (DH.Data.GARDEN_TREE2_MATS || []) : (DH.Data.GARDEN_TREE_MATS || []);
    if (!hasGardenMats(mats)) {
      DH.UI.toast(`Need ${formatGardenMatsText(mats)} in Strongbox to unlock the ${label}!`, 'danger');
      return false;
    }
    state.gold -= cost;
    consumeGardenMats(mats);
    g[unlockedKey] = true;
    DH.UI.toast(`🌳 Unlocked the ${label}!`, 'gold');
    DH.State.save();
    return true;
  }

  function plantGardenSeed(plotKey, seedId, compostId) {
    const state = DH.State.get();
    const g = ensureGardenState();
    const seed = DH.Data.ITEMS[seedId];
    if (!seed || seed.category !== 'seed') return false;
    if ((state.bank[seedId] || 0) < 1) {
      DH.UI.toast('No seeds left in Strongbox! Forage or fight in Dungeons for seeds.', 'danger');
      return false;
    }

    const gatherLvl = DH.State.getSkillLevel('gathering');
    if (gatherLvl < (seed.req || 1)) {
      DH.UI.toast(`Requires Gathering Lv.${seed.req} to plant ${seed.name}!`, 'danger');
      return false;
    }

    let appliedCompost = null;
    const chosenCompost = compostId !== undefined ? compostId : g.selectedCompost;
    if (chosenCompost && chosenCompost !== 'none' && (g.compost[chosenCompost] || 0) > 0) {
      appliedCompost = chosenCompost;
    }

    const now = Date.now();
    const growSec = getGardenGrowSec(seed);
    const readyAt = now + growSec * 1000;

    if (plotKey === 'tree' || plotKey === 'tree2') {
      const isTree2 = plotKey === 'tree2';
      const treeUnlocked = isTree2 ? g.tree2Unlocked : g.treeUnlocked;
      const treeField = isTree2 ? 'tree2Plot' : 'treePlot';
      const label = isTree2 ? 'Elder Tree Patch' : 'Tree Patch';
      if (!treeUnlocked || seed.seedType !== 'tree') return false;
      if (g[treeField]) {
        DH.UI.toast(`${label} already has a growing tree!`, 'info');
        return false;
      }
      DH.State.removeBankItem(seedId, 1);
      if (appliedCompost) g.compost[appliedCompost] -= 1;
      g[treeField] = { seedId, plantedAt: now, readyAt, compostId: appliedCompost };
    } else {
      const idx = Number(plotKey);
      if (Number.isNaN(idx) || idx < 0 || idx >= g.unlockedPlots) return false;
      if (seed.seedType === 'tree') {
        DH.UI.toast('Plant Tree Acorns in a Central Tree Patch!', 'danger');
        return false;
      }
      if (g.plots[idx]) {
        DH.UI.toast(`Plot ${idx + 1} is already growing!`, 'info');
        return false;
      }
      DH.State.removeBankItem(seedId, 1);
      if (appliedCompost) g.compost[appliedCompost] -= 1;
      g.plots[idx] = { seedId, plantedAt: now, readyAt, compostId: appliedCompost };
    }

    const cDef = appliedCompost ? DH.Data.COMPOST_DEFS.find((c) => c.id === appliedCompost) : null;
    DH.UI.toast(`${seed.icon} Planted ${seed.name} (${growSec}s${cDef ? ` • ${cDef.icon} ${cDef.name}` : ''})!`, 'success');
    DH.State.save();
    return true;
  }

  function applyCompostToPlot(plotKey, compostId) {
    const g = ensureGardenState();
    const isTree = plotKey === 'tree' || plotKey === 'tree2';
    const treeField = plotKey === 'tree2' ? 'tree2Plot' : 'treePlot';
    const plot = isTree ? g[treeField] : g.plots[Number(plotKey)];
    if (!plot) {
      DH.UI.toast('Plant a seed in this patch first!', 'danger');
      return false;
    }
    const cDef = DH.Data.COMPOST_DEFS.find((c) => c.id === compostId);
    if (!cDef) return false;
    if ((g.compost[compostId] || 0) <= 0) {
      DH.UI.toast(`No ${cDef.name} stored in Compost Bin!`, 'danger');
      return false;
    }
    const existing = plot.compostId ? DH.Data.COMPOST_DEFS.find((c) => c.id === plot.compostId) : null;
    if (existing && existing.yieldBonus >= cDef.yieldBonus) {
      DH.UI.toast(`This patch already has ${existing.name} (+${Math.round(existing.yieldBonus * 100)}%)!`, 'info');
      return false;
    }
    g.compost[compostId] -= 1;
    plot.compostId = compostId;
    const label = plotKey === 'tree2' ? 'Elder Tree' : (isTree ? 'Tree Patch' : `Patch ${Number(plotKey) + 1}`);
    DH.UI.toast(`${cDef.icon} Applied ${cDef.name} (+${Math.round(cDef.yieldBonus * 100)}% yield) to ${label}!`, 'success');
    DH.State.save();
    return true;
  }

  function harvestGardenPlot(plotKey) {
    const g = ensureGardenState();
    const isTree = plotKey === 'tree' || plotKey === 'tree2';
    const treeField = plotKey === 'tree2' ? 'tree2Plot' : 'treePlot';
    const plot = isTree ? g[treeField] : g.plots[Number(plotKey)];
    if (!plot) return false;
    if (Date.now() < plot.readyAt) {
      DH.UI.toast('Still growing! Check back soon or delve a floor.', 'info');
      return false;
    }
    const seed = DH.Data.ITEMS[plot.seedId];
    if (!seed) {
      if (isTree) g[treeField] = null;
      else g.plots[Number(plotKey)] = null;
      DH.State.save();
      return true;
    }

    const b = DH.State.getStatBonuses();
    const tool = DH.State.getActiveToolForDiscipline(isTree ? 'woodcutting' : 'foraging');
    const cDef = plot.compostId ? DH.Data.COMPOST_DEFS.find((c) => c.id === plot.compostId) : null;
    const scDef = DH.Data.GARDEN_SCARECROW_TIERS[g.scarecrowTier || 0] || DH.Data.GARDEN_SCARECROW_TIERS[0];
    const mult = (b.gatherYieldMult || 1) + (tool.yieldBonus || 0) + (cDef ? cDef.yieldBonus : 0) + (scDef.yieldBonus || 0);
    const qty = Math.max(seed.baseYield || 3, Math.round((seed.baseYield || 4) * mult));
    DH.State.addBankItem(seed.yieldId, qty);
    DH.State.addSkillXp('gathering', seed.xp || 35);

    // Seed recovery chance on harvest: 20% base + 5% per Scarecrow tier (up to 35% at T3)
    const seedReturnChance = 0.20 + (scDef.seedReturnBonus || 0);
    const savedSeed = Math.random() < seedReturnChance;
    if (savedSeed) {
      DH.State.addBankItem(plot.seedId, 1);
    }

    if (isTree) g[treeField] = null;
    else g.plots[Number(plotKey)] = null;

    const out = DH.Data.ITEMS[seed.yieldId];
    const compNote = cDef ? ` (${cDef.icon} +${Math.round(cDef.yieldBonus * 100)}% ${cDef.name})` : '';
    const seedNote = savedSeed ? ' • 🌱 +1 Seed saved!' : '';
    DH.UI.toast(`🌾 Harvested ${qty}× ${out ? out.name : seed.yieldId} → Stash!${compNote}${seedNote}`, 'gold');
    DH.State.save();
    return true;
  }

  function harvestAllGarden() {
    const g = ensureGardenState();
    const now = Date.now();
    let count = 0;
    for (let i = 0; i < g.unlockedPlots; i++) {
      if (g.plots[i] && now >= g.plots[i].readyAt) {
        if (harvestGardenPlot(i)) count += 1;
      }
    }
    if (g.treeUnlocked && g.treePlot && now >= g.treePlot.readyAt) {
      if (harvestGardenPlot('tree')) count += 1;
    }
    if (g.tree2Unlocked && g.tree2Plot && now >= g.tree2Plot.readyAt) {
      if (harvestGardenPlot('tree2')) count += 1;
    }
    return count > 0;
  }

  // ==========================================================================
  // CAMPFIRE CONTRACT & BOUNTY BOARD (Harvest Produce, Artisan Orders, Bounties)
  // ==========================================================================
  function getTierForSkillLevel(lvl) {
    let best = 1;
    for (const t of DH.Data.TIERS) {
      if (lvl >= t.req) best = t.tier;
    }
    return Math.max(1, Math.min(DH.Data.TIERS.length, best));
  }

  function getGuildRankInfo(completedOverride) {
    const state = DH.State.get();
    const completed = typeof completedOverride === 'number'
      ? completedOverride
      : ((state.contracts && state.contracts.completedCount) || 0);
    const ranks = DH.Data.GUILD_RANKS || [];
    let cur = ranks[0] || { rank: 1, name: 'Initiate', req: 0, coinBonus: 0, refreshMin: 5, extraCache: 0, eliteChance: 0, perk: 'Base contract rewards' };
    let next = null;
    for (let i = 0; i < ranks.length; i++) {
      if (completed >= ranks[i].req) {
        cur = ranks[i];
        next = ranks[i + 1] || null;
      }
    }
    return { cur, next, completed };
  }

  function applyGuildRankToContract(c) {
    c.accepted = false;
    const { cur } = getGuildRankInfo();
    const coinMult = 1 + (cur.coinBonus || 0);
    c.goldReward = Math.round((c.goldReward || 0) * coinMult);
    if ((cur.extraCache || 0) > 0 && Array.isArray(c.cache) && c.cache.length > 0) {
      c.cache[0].qty += cur.extraCache;
    }
    if ((cur.eliteChance || 0) > 0 && Math.random() < cur.eliteChance) {
      c.isElite = true;
      c.goldReward *= 2;
      if (c.tokenReward > 0) c.tokenReward *= 2;
      if (c.xpReward > 0) c.xpReward *= 2;
      if (Array.isArray(c.cache)) {
        for (const d of c.cache) d.qty *= 2;
      }
    }
    return c;
  }

  function fillAvailableOrders(board, targetCount) {
    const types = ['harvest', 'artisan', 'bounty'];
    const goal = Math.max(3, Math.min(6, targetCount || 4));
    while (board.available.length < goal) {
      // Ensure variety: pick the least-represented contract type first
      const counts = { harvest: 0, artisan: 0, bounty: 0 };
      for (const c of board.available) {
        if (c && counts[c.slot] !== undefined) counts[c.slot] += 1;
      }
      const minCnt = Math.min(counts.harvest, counts.artisan, counts.bounty);
      const candidates = types.filter((t) => counts[t] === minCnt);
      const pickType = candidates[Math.floor(Math.random() * candidates.length)];
      board.available.push(generateContract(pickType));
    }
    if (board.available.length > 6) {
      board.available = board.available.slice(0, 6);
    }
  }

  function ensureContractsState() {
    const state = DH.State.get();
    if (!state.contracts) {
      state.contracts = {
        active: [],
        available: [],
        nextFreeRefreshAt: 0,
        completedCount: 0,
      };
    }
    const board = state.contracts;
    if (!Array.isArray(board.active)) board.active = [];
    if (!Array.isArray(board.available)) board.available = [];

    let changed = false;
    // Migrate legacy { slots: { harvest, artisan, bounty } } cleanly
    if (board.slots && typeof board.slots === 'object') {
      for (const k of ['harvest', 'artisan', 'bounty']) {
        const legacy = board.slots[k];
        if (!legacy) continue;
        if (legacy.accepted) board.active.push(legacy);
        else board.available.push(legacy);
      }
      delete board.slots;
      changed = true;
    }

    if (board.available.length < 3) {
      const target = board.available.length === 0 ? (3 + Math.floor(Math.random() * 4)) : 3; // 3–6 fresh, min 3
      fillAvailableOrders(board, target);
      changed = true;
    } else if (board.available.length > 6) {
      board.available = board.available.slice(0, 6);
      changed = true;
    }

    if (changed) DH.State.save();
    return board;
  }

  function generateContract(slotType) {
    const state = DH.State.get();
    const gathTier = getTierForSkillLevel(DH.State.getSkillLevel('gathering'));
    const artTier = getTierForSkillLevel(DH.State.getSkillLevel('artisan'));
    const matTier = Math.max(1, DH.State.getHighestUnlockedMaterialTier());

    if (slotType === 'harvest') {
      const t = gathTier;
      const roll = Math.random();
      let reqItemId = `crop_t${t}`;
      let reqQty = 6 + Math.floor(Math.random() * 5); // 6–10
      let seedRewardId = `seed_crop_t${t}`;
      if (roll < 0.50) {
        reqItemId = `crop_t${t}`;
        seedRewardId = `seed_crop_t${t}`;
      } else if (roll < 0.80) {
        reqItemId = `herb_t${t}`;
        reqQty = 5 + Math.floor(Math.random() * 4); // 5–8
        seedRewardId = `seed_herb_t${t}`;
      } else {
        reqItemId = `log_t${t}`;
        reqQty = 8 + Math.floor(Math.random() * 5); // 8–12
        seedRewardId = `seed_tree_t${t}`;
      }
      const reqItem = DH.Data.ITEMS[reqItemId] || DH.Data.ITEMS.crop_t1;
      // ~2.5x Merchant sell rate (Merchant pays 0.6x price; contracts pay 1.5x price + flat tier stipend)
      const goldReward = Math.max(120, Math.round(reqQty * (reqItem.price || 15) * 1.5 + t * 90));
      const cache = [
        { id: DH.Data.ITEMS[seedRewardId] ? seedRewardId : 'seed_crop_t1', qty: t >= 4 ? 2 : 1 },
        { id: Math.random() < 0.5 ? `herb_t${t}` : 'empty_vial', qty: Math.random() < 0.5 ? 3 : 4 },
      ];
      return applyGuildRankToContract({
        uid: `ct_h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        slot: 'harvest',
        kind: 'deliver',
        tier: t,
        title: `Harvest Delivery: ${reqItem.name}`,
        desc: `Deliver fresh ${reqItem.name} from your Camp Garden or expeditions.`,
        reqItemId,
        reqQty,
        goldReward,
        tokenReward: 0,
        xpSkill: 'gathering',
        xpReward: Math.round(45 * t * (1 + (t - 1) * 0.25)),
        cache,
      });
    }

    if (slotType === 'artisan') {
      const t = artTier;
      const potId = t >= 6 ? 'heal_pot_4' : t >= 4 ? 'heal_pot_3' : t >= 2 ? 'heal_pot_2' : 'heal_pot_1';
      const gearPick = ['melee_wep', 'melee_arm', 'ranged_wep', 'magic_wep'][Math.floor(Math.random() * 4)] + `_t${t}`;
      const candidates = [
        { id: `meal_t${t}`, qty: 3 + Math.floor(Math.random() * 3) },
        { id: `food_t${t}`, qty: 4 + Math.floor(Math.random() * 3) },
        { id: potId, qty: 2 + Math.floor(Math.random() * 2) },
        { id: gearPick, qty: 1 },
      ].filter((c) => DH.Data.ITEMS[c.id]);
      const pick = candidates[Math.floor(Math.random() * candidates.length)] || { id: 'heal_pot_1', qty: 3 };
      const reqItem = DH.Data.ITEMS[pick.id];
      const goldReward = Math.max(180, Math.round(pick.qty * (reqItem.price || 40) * 1.35 + t * 140));
      const rareMat = t >= 6 ? 'occult_essence' : t >= 4 ? 'dungeon_core' : t >= 2 ? 'frost_shard' : null;
      const cache = [
        { id: Math.random() < 0.5 ? `ore_t${t}` : `log_t${t}`, qty: 4 + Math.floor(Math.random() * 3) },
        { id: rareMat && Math.random() < 0.45 ? rareMat : 'gem_shard', qty: rareMat ? 1 : 3 },
      ];
      return applyGuildRankToContract({
        uid: `ct_a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        slot: 'artisan',
        kind: 'deliver',
        tier: t,
        title: `Artisan Order: ${reqItem.name}`,
        desc: `Supply crafted ${reqItem.name} to outfit Eldervale scouts.`,
        reqItemId: pick.id,
        reqQty: pick.qty,
        goldReward,
        tokenReward: 0,
        xpSkill: 'artisan',
        xpReward: Math.round(60 * t * (1 + (t - 1) * 0.25)),
        cache,
      });
    }

    // Slot 3: Dungeon Bounty
    const t = matTier;
    const bRoll = Math.random();
    let goalType = 'slay_mobs';
    let target = 6 + t * 2;
    let title = `Monster Hunt (${target} Slain)`;
    let desc = `Slay ${target} dungeon monsters across any Eldervale floor.`;
    if (bRoll >= 0.45 && bRoll < 0.75) {
      goalType = 'slay_boss';
      target = 1;
      title = 'Boss Bounty: Slay a Guardian';
      desc = 'Defeat 1 Dungeon Boss on any Eldervale floor.';
    } else if (bRoll >= 0.75) {
      goalType = 'clear_floor';
      target = 1;
      title = 'Expedition Clear';
      desc = 'Complete 1 full Dungeon Floor and return to Campfire.';
    }
    const seedPool = [`seed_crop_t${t}`, `seed_herb_t${t}`, `seed_tree_t${t}`].filter((id) => DH.Data.ITEMS[id]);
    const seedPick = seedPool[Math.floor(Math.random() * seedPool.length)] || 'seed_crop_t1';
    const goldReward = Math.round(320 * t * (1 + (t - 1) * 0.35));
    const tokenReward = 15 + t * 12;
    const cache = [
      { id: seedPick, qty: t >= 4 ? 2 : 1 },
      { id: Math.random() < 0.5 ? `ore_t${t}` : `log_t${t}`, qty: 3 + Math.min(5, t) },
    ];
    return applyGuildRankToContract({
      uid: `ct_b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      slot: 'bounty',
      kind: 'bounty',
      tier: t,
      goalType,
      target,
      progress: 0,
      title,
      desc,
      goldReward,
      tokenReward,
      xpSkill: 'dungeoneering',
      xpReward: Math.round(70 * t * (1 + (t - 1) * 0.25)),
      cache,
    });
  }

  function recordContractProgress(goalType, amount = 1) {
    const state = DH.State.get();
    if (!state.contracts || !Array.isArray(state.contracts.active)) return;
    for (const b of state.contracts.active) {
      if (!b || b.kind !== 'bounty' || b.goalType !== goalType) continue;
      if ((b.progress || 0) >= b.target) continue;
      b.progress = Math.min(b.target, (b.progress || 0) + amount);
      if (b.progress >= b.target) {
        DH.UI.toast(`📜 Bounty Complete: ${b.title}! Claim at Campfire Contract Board!`, 'gold');
      }
    }
  }

  function getActiveContractCount() {
    const board = ensureContractsState();
    return board.active.length;
  }

  function acceptContract(uid) {
    const board = ensureContractsState();
    const idx = board.available.findIndex((c) => c && c.uid === uid);
    if (idx === -1) return false;
    const maxActive = getGuildRankInfo().cur.maxActive || 1;
    if (board.active.length >= maxActive) {
      DH.UI.toast(`Max ${maxActive} active contract${maxActive > 1 ? 's' : ''} at your Guild Rank! Complete or cancel one first.`, 'danger');
      return false;
    }
    const [c] = board.available.splice(idx, 1);
    c.accepted = true;
    board.active.push(c);
    // Keep at least 3 available orders on the board
    if (board.available.length < 3) fillAvailableOrders(board, 3);
    DH.UI.toast(`📜 Accepted: ${c.title}`, 'info');
    DH.State.save();
    return true;
  }

  function cancelContract(uid) {
    const board = ensureContractsState();
    const idx = board.active.findIndex((c) => c && c.uid === uid);
    if (idx === -1) return false;
    const prevRank = getGuildRankInfo(board.completedCount || 0).cur.rank;
    const [c] = board.active.splice(idx, 1);
    if ((board.completedCount || 0) > 0) {
      board.completedCount = Math.max(0, (board.completedCount || 0) - 1);
    }
    const newInfo = getGuildRankInfo(board.completedCount || 0);
    if (newInfo.cur.rank < prevRank) {
      DH.UI.toast(`📉 Guild Demotion! Dropped to Rank ${newInfo.cur.rank}: ${newInfo.cur.name} (-1 Rep)`, 'danger');
    } else {
      DH.UI.toast(`📜 Cancelled ${c.title} (-1 Guild Rep)`, 'danger');
    }
    DH.State.save();
    return true;
  }

  function claimContract(uid) {
    const state = DH.State.get();
    const board = ensureContractsState();
    const idx = board.active.findIndex((c) => c && c.uid === uid);
    if (idx === -1) return false;
    const c = board.active[idx];

    if (c.kind === 'deliver') {
      const have = (state.bank && state.bank[c.reqItemId]) || 0;
      if (have < c.reqQty) {
        const it = DH.Data.ITEMS[c.reqItemId];
        DH.UI.toast(`Need ${c.reqQty}× ${it ? it.name : c.reqItemId} in Strongbox (have ${have})!`, 'danger');
        return false;
      }
      DH.State.removeBankItem(c.reqItemId, c.reqQty);
    } else if (c.kind === 'bounty') {
      if ((c.progress || 0) < c.target) {
        DH.UI.toast(`Bounty progress: ${c.progress || 0}/${c.target}. Keep delving!`, 'info');
        return false;
      }
    }

    state.gold += c.goldReward || 0;
    if (c.tokenReward > 0) state.tokens += c.tokenReward;
    if (c.xpSkill && c.xpReward > 0) DH.State.addSkillXp(c.xpSkill, c.xpReward);
    const cacheNotes = [];
    if (Array.isArray(c.cache)) {
      for (const drop of c.cache) {
        if (drop && drop.id && drop.qty > 0 && DH.Data.ITEMS[drop.id]) {
          DH.State.addBankItem(drop.id, drop.qty);
          const it = DH.Data.ITEMS[drop.id];
          cacheNotes.push(`${drop.qty}× ${it.name}`);
        }
      }
    }
    const prevRank = getGuildRankInfo(board.completedCount || 0).cur.rank;
    board.completedCount = (board.completedCount || 0) + 1;
    const newRankInfo = getGuildRankInfo(board.completedCount);
    board.active.splice(idx, 1);
    if (board.available.length < 3) fillAvailableOrders(board, 3);
    const tokPart = c.tokenReward > 0 ? ` + ${c.tokenReward} Tokens` : '';
    const cachePart = cacheNotes.length > 0 ? ` • Cache: ${cacheNotes.join(', ')}` : '';
    DH.UI.toast(`📜 Contract Complete! +${DH.UI.formatMoneyText(c.goldReward)}${tokPart}${cachePart}`, 'gold');
    if (newRankInfo.cur.rank > prevRank) {
      if (DH.Audio) DH.Audio.play('levelUp');
      DH.UI.toast(`🏅 Guild Rank Up! Rank ${newRankInfo.cur.rank}: ${newRankInfo.cur.name} (${newRankInfo.cur.perk})!`, 'gold');
    }
    DH.State.save();
    return true;
  }

  function refreshContractBoard() {
    const state = DH.State.get();
    const board = ensureContractsState();
    const now = Date.now();
    const free = now >= (board.nextFreeRefreshAt || 0);
    const fee = Math.max(1, DH.State.getHighestUnlockedMaterialTier()) * 150;
    if (!free) {
      if (state.gold < fee) {
        DH.UI.toast(`Need ${DH.UI.formatMoneyText(fee)} to reroll now (or wait for free refresh)!`, 'danger');
        return false;
      }
      state.gold -= fee;
    }
    // Roll 3 to 6 fresh available orders while keeping all Active Contracts untouched!
    board.available = [];
    fillAvailableOrders(board, 3 + Math.floor(Math.random() * 4));
    if (free) {
      const refreshMin = getGuildRankInfo().cur.refreshMin || 5;
      board.nextFreeRefreshAt = now + refreshMin * 60 * 1000;
    }
    DH.UI.toast(free ? `📜 Refreshed ${board.available.length} available orders (active kept)!` : `📜 Rerolled ${board.available.length} orders (${DH.UI.formatMoneyText(fee)})!`, 'info');
    DH.State.save();
    return true;
  }

  // ==========================================================================
  // DUNGEON SMUGGLER & HOME ROOM CRAFTING
  // ==========================================================================
  function getSmugglerStock(run) {
    const tier = DH.Generator.getTierForLevel(run.dungeonLevel, false);
    const nextTier = Math.min(DH.Data.TIERS.length, tier + 1);
    return [
      { id: `food_t${tier}`, qty: 1 },
      { id: `food_t${nextTier}`, qty: 1 },
      { id: 'heal_pot_1', qty: 1 },
      { id: 'pot_mana', qty: 1 },
      { id: 'law_rune', qty: 5 },
      { id: `runes_t${tier}`, qty: 20 },
      { id: `arrows_t${tier}`, qty: 20 },
      { id: `ore_t${tier}`, qty: 1 },
      { id: `log_t${tier}`, qty: 1 },
      { id: 'pot_combat', qty: 1 },
      { id: 'pot_gatherer', qty: 1 },
      { id: 'pot_artisan', qty: 1 },
    ];
  }

  function buyFromSmuggler(itemId, qty = 1) {
    const run = DH.State.get().run;
    if (!run) return;
    const item = DH.Data.ITEMS[itemId];
    if (!item) return;
    const cost = Math.round(item.price * qty);
    if (run.coins < cost) {
      DH.UI.toast(`Need ${DH.UI.formatMoneyText(cost)} (have ${DH.UI.formatMoneyText(run.coins)}).`, 'danger');
      return;
    }
    run.coins -= cost;
    addBagItem(run, itemId, qty);
    DH.UI.toast(`🛒 Bought ${qty}× ${item.name} from Dungeon Peddler`, 'success');
    DH.State.save();
  }

  function sellToSmuggler(itemId) {
    const run = DH.State.get().run;
    if (!run) return;
    const item = DH.Data.ITEMS[itemId];
    if (!item || !removeBagItem(run, itemId, 1)) return;
    const state = DH.State.get();
    const ec = DH.Balance.economy;
    const sellBonus = (state.rewards.charming_imp ? 0.15 : 0) + (DH.State.getEquippedRingEffects().goldFindBonus || 0);
    const maxRatio = ec.smugglerSellMaxRatio || 0.45;
    const effectiveRatio = Math.min(maxRatio, ec.smugglerSellRatio * (1 + sellBonus));
    const refund = Math.max(1, Math.round((item.price || 20) * effectiveRatio));
    run.coins += refund;
    DH.UI.toast(`🪙 Sold ${item.name} for ${DH.UI.formatMoneyText(refund)}`, 'gold');
    DH.State.save();
  }

  function craftAtHome(recipeType, tierOrId) {
    const state = DH.State.get();
    const run = state.run;
    if (!run) return false;
    const now = Date.now();
    if (recipeType !== 'summon' && run.homeCraftCdUntil && now < run.homeCraftCdUntil) {
      const rem = ((run.homeCraftCdUntil - now) / 1000).toFixed(1);
      DH.UI.toast(`⏳ Crafting in progress (${rem}s)…`, 'info');
      return false;
    }
    const b = DH.State.getStatBonuses();
    const saveMat = Math.random() < b.saveMatChance;
    const extraOut = Math.random() < b.extraOutputChance ? 2 : 1;
    const artLvl = DH.State.getEffectiveSkillLevel('artisan');

    if (recipeType === 'cook') {
      const t = tierOrId;
      const rawId = `raw_fish_t${t}`;
      const tierDef = DH.Data.TIERS[t - 1];
      if (!tierDef) return false;
      if (artLvl < tierDef.req) {
        DH.UI.toast(`Requires Artisan Lv.${tierDef.req}`, 'danger');
        return false;
      }
      if (!(run.bag[rawId] > 0)) return false;
      const cookTime = DH.State.getActionTime(1.8 + t * 0.18, b.cookAlchSpeed);
      run.homeCraftCdUntil = now + Math.round(cookTime * 1000);
      if (!saveMat) removeBagItem(run, rawId, 1);
      addBagItem(run, `food_t${t}`, extraOut);
      const xp = DH.Balance.getTierArtisanXp(t, DH.Balance.xp.cookXpMult);
      DH.State.addSkillXp('artisan', xp);
      DH.UI.toast(`🍖 Cooked ${extraOut}× ${tierDef.fish} (+${xp} Artisan XP)${saveMat ? ' [Saved!]' : ''}`, 'success');
    } else if (recipeType === 'smith_wep' || recipeType === 'smith_arm') {
      const t = tierOrId;
      const oreId = `ore_t${t}`;
      const tierDef = DH.Data.TIERS[t - 1];
      if (!tierDef) return false;
      if (artLvl < tierDef.req) {
        DH.UI.toast(`Requires Artisan Lv.${tierDef.req}`, 'danger');
        return false;
      }
      const oreNeed = recipeType === 'smith_arm' ? 3 : 2;
      if ((run.bag[oreId] || 0) < oreNeed) {
        DH.UI.toast(`Need ${oreNeed}× ${tierDef.metal} Ore in bag!`, 'danger');
        return false;
      }
      if (tierDef.rareReq && (run.bag[tierDef.rareReq] || 0) < 1) {
        const rm = DH.Data.ITEMS[tierDef.rareReq];
        DH.UI.toast(`Need 1× ${rm ? rm.name : tierDef.rareReq} in bag!`, 'danger');
        return false;
      }
      const smithTime = DH.State.getActionTime(recipeType === 'smith_arm' ? (2.5 + t * 0.32) : (2.2 + t * 0.3), b.smithWoodSpeed);
      run.homeCraftCdUntil = now + Math.round(smithTime * 1000);
      if (!saveMat) {
        removeBagItem(run, oreId, oreNeed);
        if (tierDef.rareReq) removeBagItem(run, tierDef.rareReq, 1);
      }
      const outId = recipeType === 'smith_wep' ? `melee_wep_t${t}` : `melee_arm_t${t}`;
      addBagItem(run, outId, 1);
      if (b.craftGearPowerBonus > 0) {
        state.craftPowerBonus[outId] = Math.max(state.craftPowerBonus[outId] || 0, b.craftGearPowerBonus);
      }
      if (!state.craftQuality) state.craftQuality = {};
      const artQual = DH.State.getArtisanCraftQuality(tierDef.req || 1);
      let qualMsg = '';
      if (artQual > (state.craftQuality[outId] || 0)) {
        state.craftQuality[outId] = artQual;
        qualMsg = ` [+${Math.round(artQual * 100)}% Quality!]`;
      }
      let mw = '';
      if (Math.random() < b.masterworkChance) {
        state.masterwork[outId] = true;
        mw = ' ★MASTERWORK!';
      }
      const xp = DH.Balance.getTierArtisanXp(t, recipeType === 'smith_arm' ? 1.12 : 1.0);
      DH.State.addSkillXp('artisan', xp);
      DH.UI.toast(`🔨 Forged ${DH.Data.ITEMS[outId].name}${mw}${qualMsg} (+${xp} Artisan XP)!`, (mw || qualMsg) ? 'gold' : 'success');
    } else if (recipeType === 'fletch_bow' || recipeType === 'craft_staff') {
      const t = tierOrId;
      const logId = `log_t${t}`;
      const tierDef = DH.Data.TIERS[t - 1];
      if (!tierDef) return false;
      if (artLvl < tierDef.req) {
        DH.UI.toast(`Requires Artisan Lv.${tierDef.req}`, 'danger');
        return false;
      }
      if ((run.bag[logId] || 0) < 2) {
        DH.UI.toast(`Need 2× ${tierDef.wood} Logs in bag!`, 'danger');
        return false;
      }
      if (tierDef.rareReq && (run.bag[tierDef.rareReq] || 0) < 1) {
        const rm = DH.Data.ITEMS[tierDef.rareReq];
        DH.UI.toast(`Need 1× ${rm ? rm.name : tierDef.rareReq} in bag!`, 'danger');
        return false;
      }
      const spd = recipeType === 'craft_staff' ? b.cookAlchSpeed : b.smithWoodSpeed;
      const woodTime = DH.State.getActionTime(2.2 + t * 0.3, spd);
      run.homeCraftCdUntil = now + Math.round(woodTime * 1000);
      if (!saveMat) {
        removeBagItem(run, logId, 2);
        if (tierDef.rareReq) removeBagItem(run, tierDef.rareReq, 1);
      }
      const outId = recipeType === 'fletch_bow' ? `ranged_wep_t${t}` : `magic_wep_t${t}`;
      addBagItem(run, outId, 1);
      if (b.craftGearPowerBonus > 0) {
        state.craftPowerBonus[outId] = Math.max(state.craftPowerBonus[outId] || 0, b.craftGearPowerBonus);
      }
      if (!state.craftQuality) state.craftQuality = {};
      const artQual = DH.State.getArtisanCraftQuality(tierDef.req || 1);
      let qualMsg = '';
      if (artQual > (state.craftQuality[outId] || 0)) {
        state.craftQuality[outId] = artQual;
        qualMsg = ` [+${Math.round(artQual * 100)}% Quality!]`;
      }
      let mw = '';
      if (Math.random() < b.masterworkChance) {
        state.masterwork[outId] = true;
        mw = ' ★MASTERWORK!';
      }
      const xp = DH.Balance.getTierArtisanXp(t, 1.0);
      DH.State.addSkillXp('artisan', xp);
      DH.UI.toast(`🏹 Crafted ${DH.Data.ITEMS[outId].name}${mw}${qualMsg} (+${xp} Artisan XP)!`, (mw || qualMsg) ? 'gold' : 'success');
    } else if (recipeType === 'brew_pot') {
      const potId = tierOrId;
      const potDef = DH.Data.POTIONS.find((p) => p.id === potId);
      if (!potDef) return false;
      const reqLvl = potDef.artisanReq || 1;
      if (artLvl < reqLvl) {
        DH.UI.toast(`Requires Artisan Lv.${reqLvl} to brew ${potDef.name}!`, 'danger');
        return false;
      }
      const herbTier = potDef.herbTier || 1;
      const herbKey = `herb_t${herbTier}`;
      if ((run.bag.empty_vial || 0) < 1) {
        DH.UI.toast('Need 1× Crystal Vial in bag to brew!', 'danger');
        return false;
      }
      if ((run.bag[herbKey] || 0) < 1) {
        const hIt = DH.Data.ITEMS[herbKey];
        DH.UI.toast(`Need 1× ${hIt ? hIt.name : herbKey} in bag to brew ${potDef.name}!`, 'danger');
        return false;
      }
      if (potDef.rareMat && (run.bag[potDef.rareMat] || 0) < 1) {
        const rm = DH.Data.ITEMS[potDef.rareMat];
        DH.UI.toast(`Need 1× ${rm ? rm.name : potDef.rareMat} in bag to brew ${potDef.name}!`, 'danger');
        return false;
      }
      const brewTime = DH.State.getActionTime(potDef.baseTime || 2.4, b.cookAlchSpeed);
      run.homeCraftCdUntil = now + Math.round(brewTime * 1000);
      if (!saveMat) {
        removeBagItem(run, 'empty_vial', 1);
        removeBagItem(run, herbKey, 1);
        if (potDef.rareMat) removeBagItem(run, potDef.rareMat, 1);
      }
      addBagItem(run, potId, extraOut);
      const xp = DH.Balance.getTierArtisanXp(herbTier, 0.85);
      DH.State.addSkillXp('artisan', xp);
      DH.UI.toast(`🧪 Brewed ${extraOut}× ${potDef.name} (+${xp} Artisan XP)!`, 'success');
    } else if (recipeType === 'summon') {
      const compDef = DH.Data.COMPLEXITIES.find((c) => c.level === run.complexity);
      if (!compDef || !compDef.hasSummoning) {
        DH.UI.toast('Summoning Obelisk is active on High Complexity (C6)!', 'danger');
        return false;
      }
      if (run.coins < 150) {
        DH.UI.toast(`Requires ${DH.UI.formatMoneyText(150)}.`, 'danger');
        return false;
      }
      run.coins -= 150;
      run.familiar = tierOrId;
      DH.Combat.getPlayerStats(run);
      DH.UI.toast(`✨ Summoned ${tierOrId.toUpperCase()} familiar for this floor!`, 'gold');
    }
    DH.State.save();
    return true;
  }

  // ==========================================================================
  // END-OF-FLOOR XP & 20% TOKEN REWARDS + BANK EXTRACTION
  // ==========================================================================
  function calculateFloorRewards(run) {
    const state = DH.State.get();
    const sizeDef = DH.Data.SIZES[run.size];
    const compDef = DH.Data.COMPLEXITIES.find((c) => c.level === run.complexity) || DH.Data.COMPLEXITIES[5];

    const bx = DH.Balance.xp;
    const floorNum = run.floor;
    const rewardFloor = run.safeFarmActive
      ? Math.min(floorNum, run.effectiveFloor || Math.max(1, Math.ceil((run.dungeonLevel || 1) / 2)))
      : floorNum;
    const prestigeBase = Math.max(1, state.prestige || DH.State.getCompletedFloorCount() + 1);
    const effectivePrestige = run.safeFarmActive ? Math.min(prestigeBase, rewardFloor) : prestigeBase;
    const targetLv = Math.min(119, Math.max(2, rewardFloor * 2));
    const stepXp = DH.Data.xpForLevel(targetLv) - DH.Data.xpForLevel(targetLv - 1);
    const minFloorXp = bx.floorBaseMinXp + (rewardFloor - 1) * (bx.floorBasePerFloor || 0);
    const baseXp = Math.round(
      Math.max(minFloorXp, stepXp * bx.floorStepFactor) *
      (bx.prestigeBaseFactor + Math.min(effectivePrestige, 60) * bx.prestigePerFloor)
    );

    const sizeMultPct = sizeDef.xpBonusPct;
    const compModPct = compDef.xpModPct;

    const allRooms = Object.values(run.map.rooms);
    const bonusRooms = allRooms.filter((r) => !r.isCritPath);
    const bonusExplored = bonusRooms.filter((r) => r.explored).length;
    const bonusRatio = bonusRooms.length > 0 ? bonusExplored / bonusRooms.length : 1;
    const bonusRoomsPct = Math.round(bonusRatio * bx.maxBonusRoomsPct);

    const clearRatio = run.map.totalMonsters > 0 ? Math.min(1, run.kills / run.map.totalMonsters) : 1;
    const levelModPct = Math.round(clearRatio * bx.maxMonstersClearedPct);

    const deathPenaltyPct = -Math.min(bx.deathPenaltyMaxPct, run.deaths * bx.deathPenaltyPerDeathPct);
    const auraPct = state.rewards.eldervale_aura ? 10 : 0;
    const capePct = state.rewards.dg_cape ? 15 : 0;

    const afterSize = baseXp * (1 + sizeMultPct / 100);
    const afterComp = afterSize * (1 + compModPct / 100);
    const modSum = 1 + (bonusRoomsPct + levelModPct + deathPenaltyPct + auraPct + capePct) / 100;
    const finalXp = Math.max(50, Math.round(afterComp * Math.max(0.25, modSum)));
    const tokens = Math.max(10, Math.round(finalXp * bx.tokenRatioOfXp));

    return {
      floor: floorNum,
      rewardFloor,
      safeFarmActive: !!run.safeFarmActive,
      dungeonLevel: run.dungeonLevel,
      themeName: DH.Data.getThemeForFloor(floorNum).name,
      sizeName: sizeDef.name,
      complexity: run.complexity,
      baseXp,
      sizeMultPct,
      compModPct,
      bonusExplored,
      bonusTotal: bonusRooms.length,
      bonusRoomsPct,
      kills: run.kills,
      totalMonsters: run.map.totalMonsters,
      levelModPct,
      deaths: run.deaths,
      deathPenaltyPct,
      auraPct,
      capePct,
      finalXp,
      tokens,
      durationSec: Math.max(1, Math.round((Date.now() - run.startedAt) / 1000)),
    };
  }

  function finishFloor() {
    const state = DH.State.get();
    const run = state.run;
    if (!run || !run.bossDefeated) return null;

    const summary = calculateFloorRewards(run);
    const extracted = extractRunToBank(run, true);
    summary.bankedCount = extracted.bankedCount;
    summary.goldGained = extracted.goldGained;
    run.summary = summary;

    DH.State.addSkillXp('dungeoneering', summary.finalXp);
    state.tokens += summary.tokens;
    state.completedFloors[run.floor] = true;
    state.records.floorsCleared += 1;
    recordContractProgress('clear_floor', 1);
    state.records.totalXpEarned += summary.finalXp;
    state.records.totalTokensEarned += summary.tokens;
    DH.State.recomputeUnlockedFloors();

    // Progressive Complexity Unlock (C1 -> C2 -> C3 -> C4 -> C5 -> C6)
    if (run.complexity >= (state.maxComplexityUnlocked || 1) && (state.maxComplexityUnlocked || 1) < 6) {
      state.maxComplexityUnlocked = (state.maxComplexityUnlocked || 1) + 1;
      state.setup.complexity = state.maxComplexityUnlocked;
      const unlockedDef = DH.Data.COMPLEXITIES.find((c) => c.level === state.maxComplexityUnlocked);
      summary.unlockedComplexity = unlockedDef || null;
      if (unlockedDef) {
        DH.UI.toast(`🔓 Unlocked ${unlockedDef.name}!`, 'gold');
      }
    }

    if (run.floor < 60 && DH.State.isFloorUnlocked(run.floor + 1)) {
      state.setup.floor = run.floor + 1;
      state.setup.selectedTheme = DH.Data.getThemeForFloor(state.setup.floor).id;
    }

    DH.State.save();
    if (DH.State.recordSaveSnapshot) {
      DH.State.recordSaveSnapshot(`Floor ${run.floor} Clear`, true);
    }
    return summary;
  }

  function exitToTown(abandon = false) {
    const state = DH.State.get();
    if (state.run && abandon && !state.run.summary) {
      const ex = extractRunToBank(state.run, false);
      DH.UI.toast(`📦 Extracted ${ex.bankedCount} items & ${DH.UI.formatMoneyText(ex.goldGained)} to Strongbox!`, 'gold');
    }
    state.run = null;
    const theme = DH.Data.getThemeForFloor(state.setup.floor);
    document.body.setAttribute('data-theme', theme.id);
    DH.State.save();
  }

  function upgradeRingClass(classId) {
    const state = DH.State.get();
    const def = DH.Data.RING_CLASSES.find((c) => c.id === classId);
    if (!def) return;
    const cur = state.ringTiers[classId] || 0;
    if (cur >= def.maxTier) return;
    const cost = DH.State.getRingUpgradeCost(classId);
    if (state.tokens < cost) {
      DH.UI.toast(`Need ${cost.toLocaleString()} Tokens.`, 'danger');
      return;
    }
    state.tokens -= cost;
    state.ringTiers[classId] = cur + 1;
    state.ringActiveClass = classId;
    DH.UI.toast(`🔮 Upgraded Eldervale Relic: ${def.name} Tier ${cur + 1}!`, 'gold');
    DH.State.save();
  }

  function grantTestStash() {
    const debugOn = DH.DEBUG === true || (typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('debug') === '1');
    if (!debugOn) return false;
    const state = DH.State.get();

    // 1. Currencies & Maxed Progression (unlocks all 8 tiers, 60 floors, C1-C6, Large 8x8)
    state.gold += 500000;
    state.tokens += 50000;
    state.combat.xp = Math.max(state.combat.xp || 0, DH.Data.combatXpForLevel(80));
    state.combat.statPoints = (state.combat.statPoints || 0) + 120;
    state.skills.gathering.xp = Math.max(state.skills.gathering.xp || 0, DH.Data.xpForLevel(95));
    state.skills.artisan.xp = Math.max(state.skills.artisan.xp || 0, DH.Data.xpForLevel(95));
    state.skills.dungeoneering.xp = Math.max(state.skills.dungeoneering.xp || 0, DH.Data.xpForLevel(120));
    state.highestFloorUnlocked = 60;
    state.maxComplexityUnlocked = 6;
    for (let f = 1; f <= 60; f++) state.completedFloors[f] = true;
    state.teleportCharges = DH.State.getMaxTeleportCharges();

    // 2. Unlock ALL Quartermaster Rewards, Pack Slots, Loadouts, Blessings & Relic Classes
    if (Array.isArray(DH.Data.MARMAROS_REWARDS)) {
      for (const r of DH.Data.MARMAROS_REWARDS) state.rewards[r.id] = true;
    }
    if (state.blessingTiers) {
      for (const k of Object.keys(state.blessingTiers)) state.blessingTiers[k] = 5;
    }
    if (state.ringTiers) {
      for (const k of Object.keys(state.ringTiers)) state.ringTiers[k] = 3;
    }

    // 3. Unlock Full Basecamp Garden + Max Stations + Compost
    const g = ensureGardenState();
    g.unlockedPlots = DH.State.getMaxFarmPlots ? DH.State.getMaxFarmPlots() : 8;
    g.treeUnlocked = true;
    g.tree2Unlocked = true;
    g.wellTier = 3;
    g.scarecrowTier = 3;
    g.compost = { compost_1: 20, compost_2: 20, compost_3: 20 };

    // 4. Guild Rank 6 (3 Active Contract Slots + 30% Elite 2x)
    const board = ensureContractsState();
    board.completedCount = Math.max(board.completedCount || 0, 75);
    board.available = [];
    fillAvailableOrders(board, 6);

    // 5. Grant T1, T4, T8 Gear, Tools, Rings, Seeds, Mats, Potions, Meals & Ammo
    const kit = [
      ['law_rune', 50], ['soul_heart', 10], ['empty_vial', 50], ['gem_shard', 40], ['rune_essence', 60],
      ['frost_shard', 15], ['dungeon_core', 15], ['occult_essence', 15], ['warped_crystal', 15],
      ['heal_pot_1', 15], ['heal_pot_2', 15], ['heal_pot_t3', 15], ['heal_pot_3', 15], ['heal_pot_t5', 15], ['heal_pot_4', 15], ['heal_pot_t7', 15], ['heal_pot_t8', 15],
      ['pot_mana', 15], ['pot_mana_2', 15], ['pot_mana_3', 15], ['pot_mana_4', 15], ['pot_combat', 10], ['pot_gatherer', 10], ['pot_artisan', 10], ['pot_rejuv', 10],
      ['ring_crit_t3', 1], ['ring_wealth_t3', 1], ['ring_gather_t3', 1], ['ring_artisan_t3', 1], ['ring_ward_t3', 1],
    ];
    for (const t of [1, 4, 8]) {
      kit.push(
        [`melee_wep_t${t}`, 1], [`ranged_wep_t${t}`, 1], [`magic_wep_t${t}`, 1],
        [`melee_1h_t${t}`, 1], [`ranged_1h_t${t}`, 1], [`magic_1h_t${t}`, 1],
        [`melee_arm_t${t}`, 1], [`ranged_arm_t${t}`, 1], [`magic_arm_t${t}`, 1],
        [`head_t${t}`, 1], [`legs_t${t}`, 1], [`shield_t${t}`, 1],
        [`gloves_t${t}`, 1], [`ranged_gloves_t${t}`, 1], [`magic_gloves_t${t}`, 1],
        [`boots_t${t}`, 1], [`ranged_boots_t${t}`, 1], [`magic_boots_t${t}`, 1],
        [`melee_cape_t${t}`, 1], [`ranged_cape_t${t}`, 1], [`cape_t${t}`, 1], [`neck_t${t}`, 1],
        [`melee_neck_t${t}`, 1], [`ranged_neck_t${t}`, 1], [`magic_neck_t${t}`, 1],
        [`melee_ring_t${t}`, 1], [`ranged_ring_t${t}`, 1], [`magic_ring_t${t}`, 1], [`special_ring_t${t}`, 1],
        [`pickaxe_t${t}`, 1], [`hatchet_t${t}`, 1], [`rod_t${t}`, 1], [`sickle_t${t}`, 1],
        [`hammer_t${t}`, 1], [`knife_t${t}`, 1], [`pan_t${t}`, 1],
        [`ore_t${t}`, 25], [`log_t${t}`, 25], [`herb_t${t}`, 20], [`crop_t${t}`, 20],
        [`raw_fish_t${t}`, 15], [`food_t${t}`, 15], [`meal_t${t}`, 15],
        [`seed_crop_t${t}`, 10], [`seed_herb_t${t}`, 10], [`seed_tree_t${t}`, 10],
        [`arrows_t${t}`, 150], [`runes_t${t}`, 150]
      );
    }
    for (const [id, qty] of kit) {
      if (DH.Data.ITEMS[id]) DH.State.addBankItem(id, qty);
    }
    if (state.activeLoadoutIndex === null) {
      state.activeLoadoutIndex = 0;
      syncActiveLoadoutPreset();
    }
    DH.UI.toast('🧪 Full Test Kit unlocked! All 60 floors, C1-C6, Lv.95 skills, Garden, Guild Rank 6 & T1/T4/T8 gear!', 'gold');
    DH.State.save();
  }

  function buyMarmarosReward(rewardId) {
    const state = DH.State.get();
    const def = DH.Data.MARMAROS_REWARDS.find((r) => r.id === rewardId);
    if (!def || state.rewards[rewardId]) return;
    const dgLvl = DH.State.getSkillLevel('dungeoneering');
    if (dgLvl < def.reqDg) {
      DH.UI.toast(`Requires Expedition Lv.${def.reqDg}!`, 'danger');
      return;
    }
    if (state.tokens < def.cost) {
      DH.UI.toast(`Need ${def.cost.toLocaleString()} Tokens!`, 'danger');
      return;
    }
    state.tokens -= def.cost;
    state.rewards[rewardId] = true;
    if (rewardId === 'loadout_slot_1' && state.activeLoadoutIndex === null) {
      state.activeLoadoutIndex = 0;
      syncActiveLoadoutPreset();
    }
    DH.UI.toast(`🏆 Unlocked ${def.name} from Quartermaster Orin!`, 'gold');
    DH.State.save();
  }

  function buyQuartermasterSupply(itemId, qty = 1) {
    const state = DH.State.get();
    if (itemId !== 'soul_heart') return false;
    const count = Math.max(1, Number(qty) || 1);
    const tokenCost = count === 3 ? 6800 : 2500 * count;
    if (state.tokens < tokenCost) {
      DH.UI.toast(`Need ${tokenCost.toLocaleString()} Tokens!`, 'danger');
      return false;
    }
    state.tokens -= tokenCost;
    DH.State.addBankItem('soul_heart', count);
    DH.UI.toast(`💜 Bought ${count}× Soul Heart for ${tokenCost.toLocaleString()} Tokens!`, 'gold');
    DH.State.save();
    return true;
  }

  DH.Dungeon = {
    canStartLarge,
    startFloor,
    claimStarterTable,
    moveDirection,
    fastTravelToRoom,
    isRoomCompleted,
    updateLastSafeRoom,
    checkRoomAutoMap,
    fleeToSafeRoom,
    usePersonalGatestone,
    useGroupGatestone,
    teleportHome,
    pickupLoot,
    lootAllInRoom,
    gatherNode,
    tickGatherAction,
    eatBestFood,
    eatBestMeal,
    drinkBestPotionByEffect,
    eatFood,
    drinkPotion,
    equipItem,
    unequipRunSlot,
    equipFromStash,
    unequipToStash,
    equipToolFromStash,
    unequipToolToStash,
    equipToolFromRun,
    syncActiveLoadoutPreset,
    switchLoadoutPreset,
    saveLoadoutPreset,
    applyLoadoutPreset,
    setLoadoutPresetIcon,
    renameLoadoutPreset,
    packFromBank,
    refillDungeonPack,
    unpackToBank,
    buyFromMarket,
    getBankSellUnitPrice,
    sellFromBank,
    sellAllUnlockedInFilter,
    activateAltarBlessing,
    upgradeAltarBlessing,
    getTownCraftRecipes,
    getApothecaryRecipes,
    isSoldByMerchant,
    getQuickBuyCost,
    buyMissingMaterial,
    getMissingMaterialsInfo,
    buyMissingAndCraft,
    hasRecipeInputs,
    unlockGardenPlot,
    unlockTreePatch,
    getGardenGrowSec,
    upgradeGardenWell,
    upgradeGardenScarecrow,
    getOrganicCountInStash,
    makeCompost,
    applyCompostToPlot,
    plantGardenSeed,
    harvestGardenPlot,
    harvestAllGarden,
    ensureContractsState,
    getGuildRankInfo,
    recordContractProgress,
    getActiveContractCount,
    acceptContract,
    cancelContract,
    claimContract,
    refreshContractBoard,
    startTownCraft,
    cancelTownCraft,
    tickTownAction,
    getSmugglerStock,
    buyFromSmuggler,
    sellToSmuggler,
    craftAtHome,
    calculateFloorRewards,
    finishFloor,
    exitToTown,
    upgradeRingClass,
    buyMarmarosReward,
    buyQuartermasterSupply,
    grantTestStash,
  };
})(window.Eldervale);
