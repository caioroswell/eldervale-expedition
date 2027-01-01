// ============================================================================
// Eldervale Expedition — Clean Auto-Combat, 5 Stats + Gear Bonuses,
// Boss Interactive Counter Mechanics & Safe Death
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  function pushSplat(text, kind) {
    if (DH.UI && DH.UI.spawnSplat) {
      DH.UI.spawnSplat(text, kind);
    }
  }

  function getSplats() {
    return [];
  }

  function getItemEffectiveStats(itemId) {
    const state = DH.State.get();
    const item = DH.Data.getItem(itemId);
    if (!item) {
      return { power: 0, armour: 0, hpBonus: 0, isMasterwork: false, quality: 'novice', artQual: 0, gearStats: { atk: 0, str: 0, con: 0, int: 0, per: 0, gatherMultBonus: 0 } };
    }
    const baseId = DH.Data.baseItemId(itemId);
    const quality = DH.Data.getQualityKey(itemId);
    const isMw = quality === 'master';
    const qMult = DH.Data.getQualityStatMult(itemId);
    const strBonus = (state.craftPowerBonus && state.craftPowerBonus[baseId]) || 0;
    const gearStats = DH.State.getItemGearBonus(itemId);
    return {
      power: Math.round(((item.power || 0) + strBonus) * qMult),
      armour: Math.round((item.armour || 0) * qMult),
      hpBonus: Math.round((item.hpBonus || 0) * qMult),
      isMasterwork: isMw,
      quality,
      artQual: 0,
      gearStats,
    };
  }

  // Picks the equipped Ammo stack if it matches the weapon style, else the strongest matching stack in the bag
  function getActiveAmmo(run, style) {
    if (!run || !run.bag || (style !== 'ranged' && style !== 'magic')) return null;
    const pref = run.equipment && run.equipment.ammo;
    const prefIt = pref ? DH.Data.ITEMS[pref] : null;
    if (prefIt && prefIt.ammoStyle === style && (run.bag[pref] || 0) > 0) return pref;
    let best = null;
    let bestPct = -1;
    for (const id of Object.keys(run.bag)) {
      const it = DH.Data.ITEMS[id];
      if (!it || it.ammoStyle !== style || (run.bag[id] || 0) <= 0) continue;
      if ((it.ammoBonusPct || 0) > bestPct) {
        best = id;
        bestPct = it.ammoBonusPct || 0;
      }
    }
    return best;
  }

  function ensureResources(run) {
    if (DH.State && DH.State.ensureRunResources) return DH.State.ensureRunResources(run);
    if (!run) return run;
    const rc = (DH.Balance.combat && DH.Balance.combat.resources) || {};
    if (typeof run.maxRage !== 'number' || run.maxRage <= 0) run.maxRage = (rc.melee && rc.melee.max) || 100;
    if (typeof run.rage !== 'number') run.rage = 0;
    if (typeof run.maxFocus !== 'number' || run.maxFocus <= 0) run.maxFocus = (rc.ranged && rc.ranged.max) || 100;
    if (typeof run.focus !== 'number') run.focus = run.maxFocus;
    return run;
  }

  function getEquippedStyle(run) {
    const wep = run && run.equipment && run.equipment.weapon ? DH.Data.ITEMS[run.equipment.weapon] : null;
    return (wep && wep.style) || 'melee';
  }

  // Single source of truth for the active style's resource bar, Power Strike cost, and ammo badge
  function getResourceInfo(run, pStatsOpt) {
    ensureResources(run);
    const style = (pStatsOpt && pStatsOpt.style) || getEquippedStyle(run);
    const bc = DH.Balance.combat;
    const resMap = bc.resources || {};
    const cfg = resMap[style] || resMap.melee;
    const key = cfg.key;
    const max = key === 'mana'
      ? Math.max(1, run.maxMana || 20)
      : key === 'rage'
        ? Math.max(1, run.maxRage || cfg.max || 100)
        : Math.max(1, run.maxFocus || cfg.max || 100);
    const current = Math.max(0, Math.min(max, Number(run[key]) || 0));
    const pct = Math.max(0, Math.min(100, (current / max) * 100));

    const ps = bc.powerStrike;
    const baseCost = (ps.costs && typeof ps.costs[style] === 'number') ? ps.costs[style] : ps.manaCost;
    const manaCostCut = style === 'magic' ? (DH.State.getRingEffect('blazer').manaCostCut || 0) : 0;
    const psCost = Math.max(1, Math.round(baseCost * (1 - manaCostCut)));

    const usesAmmo = !!cfg.usesAmmo;
    const ammoId = usesAmmo ? (pStatsOpt ? pStatsOpt.ammoId : getActiveAmmo(run, style)) : null;
    const ammoQty = ammoId && run.bag ? (run.bag[ammoId] || 0) : 0;
    const noAmmo = usesAmmo && ammoQty <= 0;

    return {
      style,
      key,
      label: cfg.label,
      shortLabel: cfg.shortLabel,
      icon: cfg.icon,
      color: cfg.color,
      pulseColor: cfg.pulseColor || null,
      current,
      max,
      pct,
      psCost,
      canFinisher: current >= psCost,
      usesAmmo,
      ammoSymbol: cfg.ammoSymbol || '',
      emptyAmmoLabel: cfg.emptyAmmoLabel || '',
      ammoId,
      ammoQty,
      noAmmo,
    };
  }

  function getPlayerStats(run) {
    ensureResources(run);
    const state = DH.State.get();
    const b = DH.State.getStatBonuses(); // Includes Base + Equipped Gear stats!
    const combatLvl = DH.State.getCombatLevel();
    const wep = run.equipment.weapon ? DH.Data.ITEMS[run.equipment.weapon] : null;
    const style = wep ? wep.style : 'melee';

    const styleLinearDmg = style === 'melee'
      ? b.meleeMaxHitBonus
      : style === 'magic'
        ? b.magicDmgBonus
        : b.rangedDmgBonus;

    const bc = DH.Balance.combat;
    let power = bc.basePlayerPower + combatLvl * bc.playerPowerPerCombatLv + styleLinearDmg;
    let armour = bc.basePlayerArmour + b.defenceBonus + combatLvl * bc.playerArmourPerCombatLv;
    let maxHp = b.baseMaxHp + DH.State.getRingEffect('tank').hpBonus;
    let maxMana = b.maxMana;

    const twoH = !!(wep && wep.handed === '2h');
    for (const slot of DH.State.STAT_GEAR_SLOTS) {
      const id = run.equipment[slot];
      if (!id) continue;
      if (slot === 'shield' && twoH) continue; // 2H weapons can't use an off-hand
      const es = getItemEffectiveStats(id);
      power += es.power;
      armour += es.armour;
      maxHp += es.hpBonus;
    }
    if (twoH) power *= bc.twoHandedDmgMult || 1.14;

    // Ammo & Runes: tiered damage bonus, or a weak 50% fallback shot/cantrip at 0 ammo (never hard-locked!)
    const usesAmmo = style === 'ranged' || style === 'magic';
    const ammoId = usesAmmo ? getActiveAmmo(run, style) : null;
    const noAmmo = usesAmmo && !ammoId;
    if (ammoId) power *= 1 + (DH.Data.ITEMS[ammoId].ammoBonusPct || 14) / 100;
    else if (noAmmo) power *= bc.noAmmoFallbackMult || 0.50;
    const runeSave = style === 'magic' && wep ? (wep.runeSaveBonus || 0) : 0;

    // Matching-Style Armour Set Synergy (+4% accuracy & damage per matching piece)
    const synergy = DH.State.getSetSynergy(run.equipment);
    power *= 1 + synergy.pct;
    const hitChance = Math.min(0.98, b.hitChance * (1 + synergy.pct));

    const styleRingMap = { melee: 'berserker', ranged: 'sniper', magic: 'blazer' };
    power *= 1 + DH.State.getRingBonus(styleRingMap[style]) / 100;
    const tankRingPct = DH.State.getRingBonus('tank');

    const valorBonus = DH.State.getBlessingBonus('valor');
    const wardBonus = DH.State.getBlessingBonus('ward');
    if (valorBonus.dmgPct > 0) power *= 1 + valorBonus.dmgPct;
    if (wardBonus.hpPct > 0) maxHp = Math.round(maxHp * (1 + wardBonus.hpPct));
    if (state.rewards.chaotic_relic) power *= 1.15;
    if (state.rewards.dg_cape) {
      power *= 1.12;
      armour *= 1.12;
      maxHp = Math.round(maxHp * 1.12);
    }

    const now = Date.now();
    if (run.buffs.combatPotUntil && run.buffs.combatPotUntil > now) {
      power *= 1.18;
      armour *= 1.15;
    }
    const bf = bc.familiars;
    if (run.familiar === 'bloodrager') power *= bf.bloodragerPowerMult;
    if (run.familiar === 'titan') {
      armour *= bf.titanArmourMult;
      maxHp = Math.round(maxHp * bf.titanHpMult);
    }

    // Style-Specific Combat Stances (auto-matched to Melee / Ranged / Magic weapon!)
    const stance = state.combatStance || 'balanced';
    const manaCostCut = DH.State.getRingEffect('blazer').manaCostCut;
    const overchargeCost = Number((3 * (1 - manaCostCut)).toFixed(2));
    const manaShieldCost = Number((2 * (1 - manaCostCut)).toFixed(2));
    const quickShotCost = (bc.resources && bc.resources.ranged && bc.resources.ranged.quickShotCost) || 4;
    let stanceDrBonus = 0;
    let stanceCritBonus = 0;
    let stanceDodgeBonus = 0;
    let stanceSpeedMult = 1.0;
    let overchargeActive = false;
    let manaShieldActive = false;
    let quickShotActive = false;

    if (style === 'melee') {
      if (stance === 'strike') {
        power *= 1.15;
        armour *= 0.85;
        stanceCritBonus = 0.05;
      } else if (stance === 'defence') {
        power *= 0.85;
        armour *= 1.25;
        stanceDrBonus = 0.08;
      }
    } else if (style === 'ranged') {
      if (stance === 'strike') {
        // Quick Shot: faster shots + crit when Focus >= quickShotCost
        armour *= 0.90;
        if ((run.focus || 0) >= quickShotCost) {
          stanceSpeedMult = 0.82;
          stanceCritBonus = 0.06;
          quickShotActive = true;
        }
      } else if (stance === 'defence') {
        // Evade: high dodge + light armour boost (+ faster Focus regen)
        power *= 0.88;
        armour *= 1.15;
        stanceDodgeBonus = 0.14;
      }
    } else if (style === 'magic') {
      if (stance === 'strike') {
        // Overcharge: massive spell burst when Mana >= overchargeCost
        if ((run.mana || 0) >= overchargeCost) {
          power *= 1.24;
          stanceCritBonus = 0.08;
          overchargeActive = true;
        }
      } else if (stance === 'defence') {
        // Mana Shield: absorbs incoming damage using Mana
        power *= 0.88;
        if ((run.mana || 0) >= manaShieldCost) {
          stanceDrBonus = 0.14;
          manaShieldActive = true;
        }
      }
    }

    const ringDrBonus = (b.ringEffects && b.ringEffects.drBonus) || 0;
    const sniperCritBonus = style === 'ranged' ? DH.State.getRingEffect('sniper').critPct / 100 : 0;
    const dmgReduction = Math.min(bc.maxDmgReduction, (armour / (armour + bc.armourSoftCapDivisor)) * bc.armourDrFactor + tankRingPct / 100 + stanceDrBonus + ringDrBonus);
    const baseInterval = state.rewards.chaotic_relic ? bc.chaoticAttackIntervalSec : bc.attackIntervalSec;
    const attackInterval = Math.max(0.9, baseInterval * ((wep && wep.speedMult) || 1) * stanceSpeedMult);

    run.maxHp = Math.round(maxHp);
    run.maxMana = Math.round(maxMana);
    if (run.hp > run.maxHp) run.hp = run.maxHp;
    if (run.mana > run.maxMana) run.mana = run.maxMana;
    run.rage = Math.max(0, Math.min(run.maxRage, run.rage || 0));
    run.focus = Math.max(0, Math.min(run.maxFocus, run.focus || 0));

    return {
      style,
      power: Math.round(power),
      armour: Math.round(armour),
      maxHp: run.maxHp,
      maxMana: run.maxMana,
      maxRage: run.maxRage,
      maxFocus: run.maxFocus,
      hitChance,
      critChance: Math.min(0.85, b.critChance + stanceCritBonus + sniperCritBonus),
      dodgeChance: Math.min(0.65, b.dodgeChance + stanceDodgeBonus),
      combatStance: stance,
      overchargeActive,
      manaShieldActive,
      quickShotActive,
      overchargeCost,
      manaShieldCost,
      quickShotCost,
      manaCostCut,
      dmgReduction,
      attackInterval,
      ammoId,
      noAmmo,
      runeSave,
      synergy,
      handed: wep ? (wep.handed || '1h') : null,
    };
  }

  function styleMultiplier(attackerStyle, defenderStyle) {
    const bc = DH.Balance.combat;
    if (attackerStyle === 'melee' && defenderStyle === 'ranged') return bc.triangleAdvMult;
    if (attackerStyle === 'ranged' && defenderStyle === 'magic') return bc.triangleAdvMult;
    if (attackerStyle === 'magic' && defenderStyle === 'melee') return bc.triangleAdvMult;
    if (attackerStyle === defenderStyle) return 1.0;
    return bc.triangleDisadvMult;
  }

  function getCurrentRoom(run) {
    return run && run.map ? run.map.rooms[run.currentKey] : null;
  }

  function getActiveTarget(run) {
    const room = getCurrentRoom(run);
    if (!room || !room.monsters || room.monsters.length === 0) return null;
    const alive = room.monsters.filter((m) => m.hp > 0);
    if (alive.length === 0) return null;
    let t = alive.find((m) => m.uid === run.targetUid);
    if (!t) {
      t = alive[0];
      run.targetUid = t.uid;
    }
    return t;
  }

  function selectTarget(uid) {
    const run = DH.State.get().run;
    if (!run) return;
    run.targetUid = uid;
    run.inCombat = true;
  }

  // Single-source-of-truth Monster & Boss Drop Table with 5 Rarity Ranks (Always / Common / Uncommon / Rare / Very Rare)
  const RARITY_META = {
    always:    { id: 'always',    label: 'Always',    order: 0 },
    common:    { id: 'common',    label: 'Common',    order: 1 },
    uncommon:  { id: 'uncommon',  label: 'Uncommon',  order: 2 },
    rare:      { id: 'rare',      label: 'Rare',      order: 3 },
    very_rare: { id: 'very_rare', label: 'Very Rare', order: 4 },
  };

  function getEffectiveFloorTierCap(run) {
    const activeRun = run || (DH.State && DH.State.get && DH.State.get().run) || null;
    if (!activeRun) return DH.Data.TIERS.length;
    const effFloor = activeRun.effectiveFloor
      || (activeRun.map && activeRun.map.effectiveFloor)
      || activeRun.floor
      || 1;
    return DH.Generator.getTierForFloor(effFloor);
  }

  function isBeastBlockedItem(itemId) {
    const it = DH.Data.getItem(itemId);
    if (!it) return false;
    return Boolean(it.slot && it.slot !== 'ammo');
  }

  function resolveDropTemplate(str, ctx) {
    return String(str)
      .replace(/\{resT\}/g, String(ctx.resT))
      .replace(/\{t\}/g, String(ctx.t))
      .replace(/\{nextT\}/g, String(ctx.nextT))
      .replace(/\{rareMat\}/g, ctx.rareMat || 'gem_shard');
  }

  function normalizeDropWeights(entries) {
    const positive = entries.filter((e) => e.weight > 0 && e.pool && e.pool.length > 0);
    if (positive.length === 0) return [];
    const rawSum = positive.reduce((s, e) => s + e.weight, 0);
    const scaled = positive.map((e) => ({ ...e, weight: Math.max(1, Math.round((e.weight / rawSum) * 100)) }));
    let diff = 100 - scaled.reduce((s, e) => s + e.weight, 0);
    if (diff !== 0) {
      let maxIdx = 0;
      for (let i = 1; i < scaled.length; i++) {
        if (scaled[i].weight > scaled[maxIdx].weight) maxIdx = i;
      }
      scaled[maxIdx].weight = Math.max(1, scaled[maxIdx].weight + diff);
    }
    return scaled;
  }

  function getMonsterDropTable(enemy, tier, resourceTierCap) {
    const t = Math.max(1, Math.min(DH.Data.TIERS.length, Number(tier) || 1));
    const cap = typeof resourceTierCap === 'number'
      ? Math.max(1, Math.min(DH.Data.TIERS.length, Math.floor(resourceTierCap)))
      : getEffectiveFloorTierCap();
    const resT = Math.min(t, cap);
    const nextT = Math.min(DH.Data.TIERS.length, t + 1);
    const td = DH.Data.TIERS[t - 1] || DH.Data.TIERS[0];
    const resTd = DH.Data.TIERS[resT - 1] || DH.Data.TIERS[0];
    const nextTd = DH.Data.TIERS[nextT - 1] || td;
    const style = (enemy && enemy.style) || 'melee';
    const bodyType = (enemy && enemy.bodyType) || 'humanoid';
    const isBeast = bodyType === 'beast';
    const b = DH.State.getStatBonuses();
    const bd = DH.Balance.drops;
    const btm = (bd.bodyTypeModifiers && bd.bodyTypeModifiers[bodyType]) || null;
    const rareMatMult = btm && typeof btm.rareMatMult === 'number' ? btm.rareMatMult : 1.0;

    const rareChance = enemy && enemy.isBoss
      ? 1.0
      : Math.min(1, (bd.mobRareMatBaseChance + b.rareDropBonus * bd.mobRareMatPerScale) * rareMatMult);
    const tableChance = enemy && enemy.isBoss
      ? 1.0
      : Math.min(bd.mobLootMaxChance, bd.mobLootBaseChance + b.rareDropBonus * bd.mobLootPerScale);

    const potId = t >= 8 ? 'heal_pot_t8' : t >= 7 ? 'heal_pot_t7' : t >= 6 ? 'heal_pot_4' : t >= 5 ? 'heal_pot_t5' : t >= 4 ? 'heal_pot_3' : t >= 3 ? 'heal_pot_t3' : t >= 2 ? 'heal_pot_2' : 'heal_pot_1';
    const ringTier = t >= 7 ? 3 : t >= 4 ? 2 : 1;
    const ringPool = ['ring_crit', 'ring_wealth', 'ring_gather', 'ring_artisan', 'ring_ward'].map((r) => `${r}_t${ringTier}`);
    const styleGearName = style === 'ranged' ? nextTd.wood : style === 'magic' ? nextTd.cloth : nextTd.metal;

    let entries = [];
    if (enemy && enemy.isBoss) {
      const mt = bd.monsterTables.boss;
      entries = [
        {
          key: 'shardsOrRunes',
          rarity: 'common',
          ...mt.shardsOrRunes,
          icon: '💎',
          label: '4–6× Gem Shards or 4× Law Runes',
          pool: ['gem_shard', 'law_rune'],
        },
        {
          key: 'seeds',
          rarity: 'uncommon',
          ...mt.seeds,
          icon: '🌳',
          label: `2× T${resT} Tree Acorn or Herb Seeds`,
          pool: [`seed_tree_t${resT}`, `seed_herb_t${resT}`],
        },
        {
          key: 'styleGear',
          rarity: 'rare',
          ...mt.styleGear,
          icon: style === 'ranged' ? '🏹' : style === 'magic' ? '🪄' : '⚔️',
          label: `T${nextT} ${styleGearName} ${style[0].toUpperCase() + style.slice(1)} Gear (+1 Tier!)`,
          pool: [`${style}_wep_t${nextT}`, `${style}_arm_t${nextT}`],
        },
        {
          key: 'ringsOrNeck',
          rarity: 'very_rare',
          ...mt.ringsOrNeck,
          icon: '💍',
          label: `T${ringTier} Adventurer or T${t} Special Ring`,
          pool: [...ringPool, `special_ring_t${t}`, `neck_t${t}`],
        },
        {
          key: 'soulHeart',
          rarity: 'very_rare',
          ...mt.soulHeart,
          icon: '💜',
          label: 'Soul Heart (Respawn Token)',
          pool: ['soul_heart'],
        },
      ];
    } else if (style === 'ranged') {
      const mt = bd.monsterTables.ranged;
      entries = [
        {
          key: 'arrows',
          rarity: 'common',
          ...mt.arrows,
          icon: '➶',
          label: `12–20× T${t} Arrows`,
          pool: [`arrows_t${t}`],
        },
        {
          key: 'logs',
          rarity: 'common',
          ...mt.logs,
          icon: '🪵',
          label: `2–3× ${resTd.wood} Logs`,
          pool: [`log_t${resT}`],
        },
        {
          key: 'seeds',
          rarity: 'uncommon',
          ...mt.seeds,
          icon: '🌱',
          label: `T${resT} Herb or Crop Seed`,
          pool: [`seed_herb_t${resT}`, `seed_crop_t${resT}`],
        },
        {
          key: 'fish',
          rarity: 'uncommon',
          ...mt.fish,
          icon: '🐟',
          label: `Raw ${resTd.fish}`,
          pool: [`raw_fish_t${resT}`],
        },
        {
          key: 'styleGear',
          rarity: 'rare',
          ...mt.styleGear,
          icon: '🏹',
          label: `T${t} ${td.wood} Ranged Gear`,
          pool: [`ranged_wep_t${t}`, `ranged_arm_t${t}`, `ranged_head_t${t}`, `ranged_legs_t${t}`, `ranged_off_t${t}`, `ranged_gloves_t${t}`, `ranged_boots_t${t}`, `ranged_cape_t${t}`, `ranged_neck_t${t}`, `ranged_ring_t${t}`],
        },
        {
          key: 'ringOrNext',
          rarity: 'very_rare',
          ...mt.ringOrNext,
          icon: '💍',
          label: `T${ringTier} Adventurer Ring or T${nextT} Bow`,
          pool: [ringPool[0], ringPool[2], `ranged_wep_t${nextT}`],
        },
      ];
    } else if (style === 'magic') {
      const mt = bd.monsterTables.magic;
      entries = [
        {
          key: 'runes',
          rarity: 'common',
          ...mt.runes,
          icon: '✨',
          label: `12–20× T${t} Battle Runes`,
          pool: [`runes_t${t}`],
        },
        {
          key: 'gemShards',
          rarity: 'common',
          ...mt.gemShards,
          icon: '💎',
          label: '2–3× Gem Shards',
          pool: ['gem_shard'],
        },
        {
          key: 'lawRunes',
          rarity: 'uncommon',
          ...mt.lawRunes,
          icon: '🌀',
          label: '3× Law Runes',
          pool: ['law_rune'],
        },
        {
          key: 'seeds',
          rarity: 'uncommon',
          ...mt.seeds,
          icon: '🌿',
          label: `T${resT} ${resTd.herb} Seed`,
          pool: [`seed_herb_t${resT}`],
        },
        {
          key: 'styleGear',
          rarity: 'rare',
          ...mt.styleGear,
          icon: '🪄',
          label: `T${t} ${td.cloth} Magic Gear`,
          pool: [`magic_wep_t${t}`, `magic_arm_t${t}`, `magic_head_t${t}`, `magic_legs_t${t}`, `magic_off_t${t}`, `magic_gloves_t${t}`, `magic_boots_t${t}`, `cape_t${t}`, `neck_t${t}`, `magic_neck_t${t}`, `magic_ring_t${t}`],
        },
        {
          key: 'ringOrNext',
          rarity: 'very_rare',
          ...mt.ringOrNext,
          icon: '💍',
          label: `T${ringTier} Adventurer Ring or T${nextT} Staff`,
          pool: [ringPool[3], ringPool[4], `magic_wep_t${nextT}`],
        },
      ];
    } else {
      // Melee archetype
      const mt = bd.monsterTables.melee;
      entries = [
        {
          key: 'ore',
          rarity: 'common',
          ...mt.ore,
          icon: '🪨',
          label: `2–3× ${resTd.metal} Ore`,
          pool: [`ore_t${resT}`],
        },
        {
          key: 'fish',
          rarity: 'common',
          ...mt.fish,
          icon: '🐟',
          label: `Raw ${resTd.fish}`,
          pool: [`raw_fish_t${resT}`],
        },
        {
          key: 'seeds',
          rarity: 'uncommon',
          ...mt.seeds,
          icon: '🌱',
          label: `T${resT} Crop or Tree Seed`,
          pool: [`seed_crop_t${resT}`, `seed_tree_t${resT}`],
        },
        {
          key: 'potion',
          rarity: 'uncommon',
          ...mt.potion,
          icon: '🧪',
          label: DH.Data.ITEMS[potId] ? DH.Data.ITEMS[potId].name : 'Healing Potion',
          pool: [potId],
        },
        {
          key: 'styleGear',
          rarity: 'rare',
          ...mt.styleGear,
          icon: '⚔️',
          label: `T${t} ${td.metal} Melee Gear`,
          pool: [`melee_wep_t${t}`, `melee_arm_t${t}`, `head_t${t}`, `legs_t${t}`, `shield_t${t}`, `gloves_t${t}`, `boots_t${t}`, `melee_cape_t${t}`, `melee_neck_t${t}`, `melee_ring_t${t}`],
        },
        {
          key: 'ringOrNext',
          rarity: 'very_rare',
          ...mt.ringOrNext,
          icon: '💍',
          label: `T${ringTier} Adventurer Ring or T${nextT} Sword`,
          pool: [ringPool[0], ringPool[1], `melee_wep_t${nextT}`],
        },
      ];
    }

    const tplCtx = { t, resT, nextT, rareMat: enemy && enemy.rareMat ? enemy.rareMat : null };
    if (btm && btm.weights) {
      entries = entries.map((e) => {
        const mult = Object.prototype.hasOwnProperty.call(btm.weights, e.key) ? btm.weights[e.key] : 1.0;
        return { ...e, weight: e.weight * mult };
      });
    }
    const extraLists = [
      (btm && btm.extraEntries) || [],
      (enemy && enemy.templateId && bd.monsterOverrides && bd.monsterOverrides[enemy.templateId]) || [],
    ];
    for (const list of extraLists) {
      for (const raw of list) {
        entries.push({
          ...raw,
          label: resolveDropTemplate(raw.label || '', tplCtx),
          pool: (raw.pool || []).map((id) => resolveDropTemplate(id, tplCtx)),
        });
      }
    }

    if (isBeast) {
      entries = entries
        .map((e) => ({ ...e, pool: e.pool.filter((id) => !isBeastBlockedItem(id)) }))
        .filter((e) => e.pool.length > 0);
    }

    entries = normalizeDropWeights(entries);
    const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0) || 100;
    return {
      tier: t,
      resourceTier: resT,
      bodyType,
      rareMat: enemy && enemy.rareMat ? enemy.rareMat : null,
      rareRarity: enemy && enemy.isBoss ? 'always' : 'rare',
      rareChance,
      rareQtyText: enemy && enemy.isBoss ? '2–3×' : '1×',
      tableChance,
      entries: entries.map((e) => {
        const rm = RARITY_META[e.rarity] || RARITY_META.common;
        return {
          ...e,
          rarityLabel: rm.label,
          rarityOrder: rm.order,
          effectivePct: Math.max(1, Math.round(tableChance * (e.weight / totalWeight) * 100)),
        };
      }),
    };
  }

  function handleEnemyDeath(run, room, enemy) {
    const state = DH.State.get();
    const b = DH.State.getStatBonuses();
    enemy.hp = 0;
    run.kills += 1;
    state.records.totalKills += 1;

    DH.State.addCombatXp(enemy.combatXp);

    if (enemy.coins > 0) {
      const goldMult = 1 + ((DH.State.getEquippedRingEffects && DH.State.getEquippedRingEffects().goldFindBonus) || 0);
      room.loot.push({
        uid: `coins_${Math.random().toString(36).slice(2, 8)}`,
        type: 'coins',
        amount: Math.max(1, Math.round(enemy.coins * goldMult)),
      });
    }

    const tier = DH.Generator.getTierForLevel(enemy.level, room.isCritPath);
    const resourceTierCap = getEffectiveFloorTierCap(run);
    const dt = getMonsterDropTable(enemy, tier, resourceTierCap);

    if (dt.rareMat && Math.random() < dt.rareChance) {
      const qty = enemy.isBoss ? 2 + (Math.random() < b.rareDropBonus ? 1 : 0) : 1;
      room.loot.push({
        uid: `rare_${Math.random().toString(36).slice(2, 8)}`,
        type: 'item',
        itemId: dt.rareMat,
        qty,
      });
    }

    if (Math.random() < dt.tableChance && dt.entries.length > 0) {
      const totalW = dt.entries.reduce((s, e) => s + e.weight, 0);
      let roll = Math.random() * totalW;
      let picked = dt.entries[0];
      for (const e of dt.entries) {
        roll -= e.weight;
        if (roll <= 0) {
          picked = e;
          break;
        }
      }
      const isBeast = ((enemy && enemy.bodyType) || 'humanoid') === 'beast';
      const validPool = picked.pool.filter((id) => DH.Data.ITEMS[id] && (!isBeast || !isBeastBlockedItem(id)));
      const rawItemId = validPool[Math.floor(Math.random() * validPool.length)] || (isBeast ? 'gem_shard' : 'heal_pot_1');
      const itemId = DH.Data.isQualityEligible(rawItemId)
        ? DH.Data.toQualityId(rawItemId, 'worn')
        : rawItemId;
      const qty = picked.qtyMin === picked.qtyMax
        ? picked.qtyMin
        : picked.qtyMin + Math.floor(Math.random() * (picked.qtyMax - picked.qtyMin + 1));

      room.loot.push({
        uid: `drop_${Math.random().toString(36).slice(2, 8)}`,
        type: 'item',
        itemId,
        qty: rawItemId === 'law_rune' && enemy.isBoss ? 4 : qty,
      });
    }

    const trashCfg = DH.Balance.drops && DH.Balance.drops.trash;
    if (trashCfg) {
      const trashChance = enemy.isBoss ? trashCfg.bossChance : (enemy.isElite ? trashCfg.eliteChance : trashCfg.normalChance);
      if (Math.random() < trashChance) {
        const trashSuffixMap = { humanoid: 'hum', beast: 'bst', undead_eldritch: 'und', construct: 'con' };
        const suffix = trashSuffixMap[(enemy && enemy.bodyType) || 'humanoid'] || 'hum';
        const trashTier = Math.max(1, Math.min(8, resourceTierCap));
        const trashId = `trash_t${trashTier}_${suffix}`;
        if (DH.Data.ITEMS[trashId]) {
          const [qMin, qMax] = enemy.isBoss ? trashCfg.bossQty : (enemy.isElite ? trashCfg.eliteQty : trashCfg.normalQty);
          const trashQty = qMin === qMax ? qMin : qMin + Math.floor(Math.random() * (qMax - qMin + 1));
          room.loot.push({
            uid: `trash_${Math.random().toString(36).slice(2, 8)}`,
            type: 'item',
            itemId: trashId,
            qty: trashQty,
          });
        }
      }
    }

    if (DH.Dungeon && DH.Dungeon.recordContractProgress) {
      DH.Dungeon.recordContractProgress('slay_mobs', 1);
      if (enemy.isBoss) DH.Dungeon.recordContractProgress('slay_boss', 1);
    }

    const remaining = room.monsters.filter((m) => m.hp > 0);
    if (remaining.length === 0) {
      room.cleared = true;
      run.inCombat = false;
      run.targetUid = null;
      if (room.loot && room.loot.length > 0) {
        room.lootRevealAt = Date.now();
        if (DH.Audio) DH.Audio.play('loot');
      }

      let unlockedGuardian = false;
      for (const dirKey of Object.keys(room.doors)) {
        const dRef = room.doors[dirKey].ref;
        if (dRef.type === 'guardian' && !dRef.unlocked && dRef.guardianRoomKey === room.key) {
          dRef.unlocked = true;
          unlockedGuardian = true;
        }
      }
      if (unlockedGuardian) {
        DH.UI.toast('⚔️ Room cleared! Guardian doors unlocked!', 'success');
      }

      if (enemy.isBoss) {
        run.bossDefeated = true;
        state.records.bossesDefeated += 1;
        DH.UI.toast(`🏆 ${enemy.name} defeated! The Dungeon Peddler arrived in the Boss Room!`, 'gold');
      } else if (DH.Dungeon && DH.Dungeon.checkRoomAutoMap) {
        DH.Dungeon.checkRoomAutoMap(run);
      }
    } else {
      run.targetUid = remaining[0].uid;
    }
  }

  function handlePlayerDeath(run, killer) {
    const state = DH.State.get();
    const curRoom = getCurrentRoom(run);
    const killerMob = killer || (curRoom && curRoom.monsters && curRoom.monsters.find((m) => m.hp > 0)) || null;
    const killerName = killerMob ? killerMob.name : 'Dungeon Foe';
    const killerIcon = killerMob ? killerMob.icon : '💀';
    const killerLevel = killerMob ? killerMob.level : run.dungeonLevel;
    const floor = run.floor;

    state.records.deaths += 1;
    run.inCombat = false;
    run.targetUid = null;
    run.activeGather = null;

    const maxRevives = 2;
    const usedRevives = run.soulHeartRevives || 0;
    const hasSoulHeart = (run.bag && run.bag.soul_heart > 0) && usedRevives < maxRevives;

    if (hasSoulHeart) {
      run.bag.soul_heart -= 1;
      if (run.bag.soul_heart <= 0) delete run.bag.soul_heart;
      run.soulHeartRevives = usedRevives + 1;
      run.deaths += 1;
      run.hp = run.maxHp;
      run.mana = run.maxMana;
      run.rage = 0;
      run.focus = run.maxFocus;
      run.currentKey = run.map.homeKey;

      const totalPenalty = Math.min(DH.Balance.xp.deathPenaltyMaxPct, run.deaths * DH.Balance.xp.deathPenaltyPerDeathPct);
      if (DH.Audio) DH.Audio.play('death');
      DH.State.save();
      if (DH.UI && DH.UI.render) DH.UI.render();
      if (DH.UI && DH.UI.showDeathPrompt) {
        DH.UI.showDeathPrompt({
          revived: true,
          killerName,
          killerIcon,
          killerLevel,
          floor,
          deaths: run.deaths,
          totalPenalty,
          soulHeartsLeft: run.bag.soul_heart || 0,
          revivesUsed: run.soulHeartRevives,
          maxRevives,
        });
      } else {
        DH.UI.toast(`💜 Soul Heart consumed! Revived in Home Room (-${totalPenalty}% Floor XP).`, 'danger');
      }
      return;
    }

    const capReached = usedRevives >= maxRevives;
    if (DH.Audio) DH.Audio.play('death');
    if (DH.Dungeon && DH.Dungeon.exitToTown) {
      DH.Dungeon.exitToTown(true);
    } else {
      state.run = null;
      DH.State.save();
    }
    if (DH.UI && DH.UI.render) DH.UI.render();
    if (DH.UI && DH.UI.showDeathPrompt) {
      DH.UI.showDeathPrompt({
        revived: false,
        kickedOut: true,
        capReached,
        killerName,
        killerIcon,
        killerLevel,
        floor,
      });
    } else {
      DH.UI.toast(`💀 Defeated on Floor ${floor}! Kicked out to Campfire.`, 'danger');
    }
  }

  function performAutoAttack(run, room, pStats) {
    const target = getActiveTarget(run);
    if (!target) return false;

    // Ammo salvage (84–92% by tier) + Staff/Wand rune conservation + Valor Ammo/Rune Saver
    if (pStats.ammoId) {
      const ammoIt = DH.Data.ITEMS[pStats.ammoId];
      let consumeChance = 1 - (ammoIt.salvageRate || 0.85);
      if (pStats.style === 'magic') consumeChance *= 1 - (pStats.runeSave || 0);
      const valorAmmoSave = DH.State.getBlessingBonus('valor').ammoSavePct || 0;
      if (valorAmmoSave > 0) consumeChance *= 1 - valorAmmoSave;
      if (Math.random() < consumeChance) {
        run.bag[pStats.ammoId] -= 1;
        if (run.bag[pStats.ammoId] <= 0) {
          delete run.bag[pStats.ammoId];
          if (!getActiveAmmo(run, pStats.style)) {
            DH.UI.toast(pStats.style === 'magic'
              ? '✨ Out of Runes! Casting weak cantrips until you find more.'
              : '➶ Out of Arrows! Firing weak basic shots until you find more.', 'danger');
          }
        }
      }
    }

    // Magic Overcharge spends MP; Ranged Quick Shot spends Focus
    const ocCost = pStats.overchargeCost || 3;
    if (pStats.overchargeActive && run.mana >= ocCost) {
      run.mana = Math.max(0, run.mana - ocCost);
    }
    const qsCost = pStats.quickShotCost || 4;
    if (pStats.style === 'ranged' && pStats.quickShotActive && run.focus >= qsCost) {
      run.focus = Math.max(0, run.focus - qsCost);
    }

    // ATK Accuracy / Hit chance check
    if (Math.random() > pStats.hitChance) {
      pushSplat('MISS', 'block');
      if (DH.Audio) DH.Audio.play('miss');
      return true;
    }

    const bc = DH.Balance.combat;
    let tri = styleMultiplier(pStats.style, target.style);
    if (tri < 1.0) {
      const triLift = DH.State.getBlessingBonus('ward').triangleLift || 0;
      if (triLift > 0) tri = Math.min(1.0, Number((tri + triLift).toFixed(3)));
    }
    const vulnMult = target.vulnerableTimer > 0 ? bc.bossCounterVulnMult : 1.0;
    const variance = 0.85 + Math.random() * 0.32;
    const isCrit = Math.random() < pStats.critChance;
    const rawDmg = pStats.power * bc.autoAttackMult * tri * vulnMult * variance * (isCrit ? DH.Balance.stats.atk.critDmgMult : 1.0);
    const mitigated = Math.max(4, Math.round(rawDmg * (100 / (100 + target.defence * 0.7))));

    // Melee builds Rage when dealing hits (boosted by Valor Rage Surge & Ravager Relic)
    if (pStats.style === 'melee') {
      const mCfg = bc.resources && bc.resources.melee;
      const baseGain = ((mCfg && mCfg.gainOnHit) || 10) + (isCrit ? ((mCfg && mCfg.gainOnCritBonus) || 4) : 0);
      const rageMult = 1 + (DH.State.getBlessingBonus('valor').rageGainPct || 0) + (DH.State.getRingEffect('berserker').rageGainPct || 0) / 100;
      run.rage = Math.min(run.maxRage || 100, (run.rage || 0) + Math.round(baseGain * rageMult));
    }

    target.hp = Math.max(0, target.hp - mitigated);
    pushSplat(`${isCrit ? '💥' : ''}${mitigated}`, isCrit ? 'crit' : 'hit');
    if (DH.Audio) DH.Audio.play(isCrit ? 'crit' : 'hit');

    if (target.hp <= 0) {
      handleEnemyDeath(run, room, target);
    }
    return true;
  }

  // Auto-Eat: eats the best healing potion when HP drops below the clamped Guild Rank tier threshold
  function tryAutoEat(run) {
    const cfg = DH.State.getAutoEatConfig();
    if (cfg.step <= 0 || cfg.maxThresholdPct <= 0) return false;
    const thr = DH.State.getEffectiveAutoEatThreshold();
    if (thr <= 0 || !run.maxHp || run.hp <= 0) return false;
    if (run.hp / run.maxHp >= thr) return false;
    const now = Date.now();
    if (run.healCdUntil && now < run.healCdUntil) return false;
    const cd = cfg.effectiveCooldownMs;
    if (run.autoEatAt && now - run.autoEatAt < cd) return false;
    run.autoEatAt = now;
    const hasHeal = Object.keys(run.bag).some((id) => {
      const it = DH.Data.ITEMS[id];
      return it && run.bag[id] > 0 && (it.effect === 'heal' || it.effect === 'rejuv');
    });
    if (!hasHeal) {
      if (!run.autoEatWarned) {
        run.autoEatWarned = true;
        DH.UI.toast('🧪 Auto-Heal: no healing potions left in your bag!', 'danger');
      }
      return false;
    }
    run.autoEatWarned = false;
    return DH.Dungeon.eatBestFood({ isAutoEat: true, healEff: cfg.healEff, cooldownMs: cd });
  }

  function counterBossMechanic() {
    const run = DH.State.get().run;
    if (!run) return;
    const room = getCurrentRoom(run);
    if (!room) return;
    const boss = room.monsters.find((m) => m.isBoss && m.hp > 0 && m.mechanicActive);
    if (!boss) return;

    const bc = DH.Balance.combat;
    boss.mechanicActive = false;
    boss.mechanicWindow = 0;
    boss.mechanicTimer = bc.bossMechIntervalSec + Math.random() * 2.5;
    boss.stunTimer = bc.bossCounterStunSec;
    boss.vulnerableTimer = bc.bossCounterVulnSec;
    const res = getResourceInfo(run);
    const rCfg = bc.resources && bc.resources[res.style];
    const gainPct = (rCfg && rCfg.bossCounterGainPct) || 0.15;
    run[res.key] = Math.min(res.max, (run[res.key] || 0) + Math.round(res.max * gainPct));
    pushSplat('COUNTERED!', 'block');
    if (DH.Audio) DH.Audio.play('bossCounter');
    DH.UI.toast(`⚡ ${boss.mechanicSuccess}`, 'success');
  }

  function tick(dt) {
    const state = DH.State.get();
    const run = state.run;

    if (!run) {
      if (state.townAction && DH.Dungeon && DH.Dungeon.tickTownAction) {
        return DH.Dungeon.tickTownAction(dt);
      }
      return false;
    }

    const room = getCurrentRoom(run);
    if (!room) return false;

    let dirty = false;

    if (run.activeGather && DH.Dungeon && DH.Dungeon.tickGatherAction) {
      if (DH.Dungeon.tickGatherAction(dt)) dirty = true;
    }

    if (room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved) {
      if (DH.Puzzles.tick(room, dt)) dirty = true;
    }

    ensureResources(run);
    const bc = DH.Balance.combat;
    const resMap = bc.resources || {};
    const mCfg = resMap.melee || {};
    const rCfg = resMap.ranged || {};
    const mgCfg = resMap.magic || {};

    if (room.kind === 'home') {
      if (run.hp < run.maxHp) {
        run.hp = Math.min(run.maxHp, run.hp + Math.ceil(run.maxHp * 0.25 * dt));
        dirty = true;
      }
      if (run.mana < run.maxMana) {
        run.mana = Math.min(run.maxMana, run.mana + Math.ceil(run.maxMana * (mgCfg.homeRegenPctPerSec || 0.35) * dt));
        dirty = true;
      }
      if (run.focus < run.maxFocus) {
        run.focus = Math.min(run.maxFocus, run.focus + Math.ceil(run.maxFocus * (rCfg.homeRegenPctPerSec || 0.40) * dt));
        dirty = true;
      }
    }

    const alive = room.monsters ? room.monsters.filter((m) => m.hp > 0) : [];
    const flowBless = DH.State.getBlessingBonus('ward');
    if (room.kind !== 'home') {
      if (run.mana < run.maxMana) {
        const baseRegen = mgCfg.passiveRegenPerSec || bc.manaPassiveRegenPerSec || 0.25;
        const blazerRegen = DH.State.getRingEffect('blazer').manaRegenPerSec || 0;
        run.mana = Math.min(run.maxMana, run.mana + (baseRegen + blazerRegen) * (1 + flowBless.resourceFlowPct) * dt);
      }
      if (run.focus < run.maxFocus) {
        const stance = state.combatStance || 'balanced';
        const stanceMult = (rCfg.stanceRegenMult && rCfg.stanceRegenMult[stance]) || 1.0;
        const rangerFocusPct = (DH.State.getRingEffect('sniper').focusRegenPct || 0) / 100;
        const focusRegen = (rCfg.regenPerSec || 4.5) * stanceMult * (1 + flowBless.focusFlowPct + rangerFocusPct);
        run.focus = Math.min(run.maxFocus, run.focus + focusRegen * dt);
      }
    }

    if (alive.length === 0) {
      // Rage decays slowly outside combat (slowed by Blessing of Flow)
      if (run.rage > 0) {
        const decayRate = (mCfg.decayOutOfCombatPerSec || 4.0) * (1 - flowBless.rageDecayCutPct);
        run.rage = Math.max(0, run.rage - decayRate * dt);
        dirty = true;
      }
      return dirty;
    }

    const wasInCombat = !!run.inCombat;
    run.inCombat = true;
    const pStats = getPlayerStats(run);

    // Ravager Relic: starting combat Rage on entering a fresh Melee encounter
    if (!wasInCombat && !room.combatStartBonusApplied && pStats.style === 'melee') {
      room.combatStartBonusApplied = true;
      const startRage = Math.round(DH.State.getRingEffect('berserker').startRage);
      if (startRage > 0 && run.rage < run.maxRage) {
        const beforeRage = run.rage;
        run.rage = Math.min(run.maxRage, run.rage + startRage);
        const gained = Math.round(run.rage - beforeRage);
        if (gained > 0) pushSplat(`+${gained} Rage`, 'block');
      }
    }

    // Deliberate Auto-Attack Cadence (controlled by DH.Balance.combat.attackIntervalSec)
    run.attackTimer = (run.attackTimer ?? 1.0) - dt;
    if (run.attackTimer <= 0) {
      run.attackTimer = pStats.attackInterval;
      if (performAutoAttack(run, room, pStats)) dirty = true;
    }

    // Enemy Attacks & Boss Mechanics
    for (const foe of alive) {
      if (foe.hp <= 0) continue;
      if (foe.stunTimer > 0) foe.stunTimer = Math.max(0, foe.stunTimer - dt);
      if (foe.vulnerableTimer > 0) foe.vulnerableTimer = Math.max(0, foe.vulnerableTimer - dt);

      if (foe.isBoss && foe.mechanicName) {
        if (foe.mechanicActive) {
          foe.mechanicWindow -= dt;
          dirty = true;
          if (foe.mechanicWindow <= 0) {
            foe.mechanicActive = false;
            foe.mechanicTimer = bc.bossMechIntervalSec;
            if (foe.failEffect === 'heal' || foe.failEffect === 'both') {
              const heal = Math.round(foe.maxHp * bc.bossFailHealPct);
              foe.hp = Math.min(foe.maxHp, foe.hp + heal);
              pushSplat(`+${heal} BOSS`, 'heal');
            }
            if (foe.failEffect === 'damage' || foe.failEffect === 'both') {
              const nuke = Math.round(foe.maxHit * bc.bossFailNukeMult * (1 - pStats.dmgReduction));
              run.hp = Math.max(0, run.hp - nuke);
              pushSplat(`-${nuke}!`, 'boss');
              if (run.hp <= 0) {
                handlePlayerDeath(run);
                return true;
              }
            }
            DH.UI.toast(`⚠️ ${foe.mechanicFail}`, 'danger');
          }
        } else {
          foe.mechanicTimer -= dt;
          if (foe.mechanicTimer <= 0) {
            foe.mechanicActive = true;
            foe.mechanicWindow = DH.Balance.combat.bossMechWindowSec;
            DH.UI.toast(`🚨 ${foe.name}: ${foe.mechanicName}! Tap Counter!`, 'danger');
            dirty = true;
          }
        }
      }

      if (foe.stunTimer <= 0) {
        foe.attackCd -= dt;
        if (foe.attackCd <= 0) {
          const nextInterval = foe.isBoss ? bc.bossAttackIntervalSec : bc.mobAttackIntervalSec + Math.random() * 0.5;
          foe.attackCd = nextInterval;
          foe.attackMaxCd = nextInterval;
          if (Math.random() < pStats.dodgeChance) {
            pushSplat('DODGE!', 'block');
            dirty = true;
            continue;
          }
          let tri = styleMultiplier(foe.style, pStats.style);
          if (tri > 1.0) {
            const triWard = flowBless.triangleWard || 0;
            if (triWard > 0) tri = Math.max(1.0, Number((tri - triWard).toFixed(3)));
          }
          const hit = Math.max(
            1,
            Math.round((0.4 + Math.random() * 0.65) * foe.maxHit * tri * (1 - pStats.dmgReduction))
          );
          const msCost = pStats.manaShieldCost || 2;
          if (pStats.manaShieldActive && run.mana >= msCost) {
            run.mana = Math.max(0, run.mana - msCost);
          }
          if (pStats.style === 'melee') {
            const rageMult = 1 + (DH.State.getBlessingBonus('valor').rageGainPct || 0) + (DH.State.getRingEffect('berserker').rageGainPct || 0) / 100;
            run.rage = Math.min(run.maxRage || 100, (run.rage || 0) + Math.round((mCfg.gainOnTakeHit || 8) * rageMult));
          }
          run.hp = Math.max(0, run.hp - hit);
          pushSplat(`-${hit}`, 'boss');
          dirty = true;

          if (run.hp <= 0) {
            handlePlayerDeath(run);
            return true;
          }
        }
      }
    }

    if (tryAutoEat(run)) dirty = true;

    return dirty;
  }

  function castPowerStrike() {
    const run = DH.State.get().run;
    if (!run) return false;
    const room = getCurrentRoom(run);
    const target = getActiveTarget(run);
    if (!room || !target || target.hp <= 0) {
      DH.UI.toast('No active enemy to strike!', 'info');
      return false;
    }
    const bc = DH.Balance.combat;
    const ps = bc.powerStrike;
    const pStats = getPlayerStats(run);
    const res = getResourceInfo(run, pStats);
    if (res.current < res.psCost) {
      DH.UI.toast(`Need ${res.psCost} ${res.label} for Power Strike!`, 'danger');
      return false;
    }
    const now = Date.now();
    if (run.specialCdUntil && now < run.specialCdUntil) {
      const rem = ((run.specialCdUntil - now) / 1000).toFixed(1);
      DH.UI.toast(`⚡ Power Strike recharging (${rem}s)…`, 'info');
      return false;
    }

    run[res.key] = Math.max(0, (run[res.key] || 0) - res.psCost);
    run.specialCdTotal = ps.cooldownMs;
    run.specialCdUntil = now + run.specialCdTotal;
    let tri = styleMultiplier(pStats.style, target.style);
    if (tri < 1.0) {
      const triLift = DH.State.getBlessingBonus('ward').triangleLift || 0;
      if (triLift > 0) tri = Math.min(1.0, Number((tri + triLift).toFixed(3)));
    }
    const vulnMult = target.vulnerableTimer > 0 ? bc.bossCounterVulnMult : 1.0;
    const variance = ps.varianceMin + Math.random() * ps.varianceRange;
    const isCrit = Math.random() < (pStats.critChance + ps.critBonus);
    const rawDmg = pStats.power * ps.dmgMult * tri * vulnMult * variance * (isCrit ? DH.Balance.stats.atk.critDmgMult : 1.0);
    const mitigated = Math.max(ps.minDmg, Math.round(rawDmg * (100 / (100 + target.defence * ps.defFactor))));

    target.hp = Math.max(0, target.hp - mitigated);
    pushSplat(`⚡${isCrit ? '💥' : ''}${mitigated}`, 'crit');
    if (DH.Audio) DH.Audio.play('crit');

    if (target.hp <= 0) {
      handleEnemyDeath(run, room, target);
    }
    DH.State.save();
    return true;
  }

  DH.Combat = {
    getItemEffectiveStats,
    getPlayerStats,
    getResourceInfo,
    getMonsterDropTable,
    getActiveAmmo,
    styleMultiplier,
    getActiveTarget,
    selectTarget,
    counterBossMechanic,
    castPowerStrike,
    tick,
    getSplats,
    pushSplat,
  };
})(window.Eldervale);
