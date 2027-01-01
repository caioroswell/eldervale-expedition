// ============================================================================
// Eldervale Expedition — Mobile-First UI (Campfire, Monolith, Artificer,
// Apothecary, Camp Kitchen, Stash, Merchant + Dungeon: Map, Combat & Puzzles)
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  const el = {
    hud: null,
    main: null,
    dock: null,
    nav: null,
    toasts: null,
    sheetBackdrop: null,
    sheetTitle: null,
    sheetBody: null,
    sheetClose: null,
  };

  const lastSkillLevels = {};
  const skillLevelUpUntil = {};
  const skillLevelUpTimers = {};

  const uiIcon = (id, fb = '') => (DH.Icons && DH.Icons.ui) ? DH.Icons.ui(id, fb) : fb;
  const TOOL_UI_ICON = {
    pickaxe: 'pickaxe',
    hatchet: 'hatchet',
    rod: 'fishing_rod',
    sickle: 'herb_sickle',
    hammer: 'smithing_hammer',
  };

  const GATHER_RING_RADIUS = 37.2;
  const GATHER_RING_CIRC = 2 * Math.PI * GATHER_RING_RADIUS;
  const GATHER_DISC_META = {
    mining:       { label: 'Mining',       action: `${uiIcon('pickaxe', '⛏️')} Mine Vein` },
    woodcutting:  { label: 'Woodcutting',  action: `${uiIcon('hatchet', '🪓')} Chop Tree` },
    fishing:      { label: 'Fishing',      action: `${uiIcon('fishing_rod', '🎣')} Fish Pool` },
    foraging:     { label: 'Foraging',     action: `${uiIcon('herb_sickle', '🌿')} Forage Herb` },
    herblore:     { label: 'Herblore',     action: `${uiIcon('herb_sickle', '🌿')} Gather Herb` },
    runecrafting: { label: 'Runecrafting', action: '✨ Channel Rune' },
    farming:      { label: 'Farming',      action: '🌾 Harvest Crop' },
  };
  let gatherModalUid = null;
  let gatherModalEl = null;
  let gatherFloatStageEl = null;
  let contractRankPerksOpen = false;

  const DEV_TOOLS_ENABLED = false;
  function isDevToolsEnabled() {
    if (DEV_TOOLS_ENABLED || DH.DEBUG === true) return true;
    if (typeof location === 'undefined') return false;
    const h = location.hostname || '';
    if (location.protocol === 'file:') return true;
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
    if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
    return new URLSearchParams(location.search || '').get('debug') === '1';
  }

  const QUALITY_SHORT_LABELS = {
    worn: 'WORN',
    novice: 'NOV',
    apprentice: 'APP',
    master: '★ MW',
  };
  function qualityShortLabel(id) {
    if (!id || !DH.Data.isQualityEligible || !DH.Data.isQualityEligible(id)) return '';
    const q = DH.Data.getQualityKey(id);
    return QUALITY_SHORT_LABELS[q] || 'NOV';
  }
  function qualityBadgeHtml(id, extraCls = '') {
    if (!id || !DH.Data.isQualityEligible || !DH.Data.isQualityEligible(id)) return '';
    const q = DH.Data.getQualityKey(id);
    const lbl = QUALITY_SHORT_LABELS[q] || 'NOV';
    return `<span class="q-badge q-${q}${extraCls ? ' ' + extraCls : ''}">${lbl}</span>`;
  }

  function triggerSkillLevelUp(skillId) {
    if (!skillId) return;
    skillLevelUpUntil[skillId] = Date.now() + 1350;
    if (skillLevelUpTimers[skillId]) clearTimeout(skillLevelUpTimers[skillId]);
    skillLevelUpTimers[skillId] = setTimeout(() => {
      delete skillLevelUpUntil[skillId];
      delete skillLevelUpTimers[skillId];
      const badge = document.querySelector(`.skill-badge[data-skill="${skillId}"]`);
      if (badge) badge.classList.remove('is-levelup');
    }, 1350);
  }

  function initDom() {
    el.hud = document.getElementById('top-hud');
    el.main = document.getElementById('main-content');
    el.dock = document.getElementById('action-dock');
    el.nav = document.getElementById('bottom-nav');
    el.subbar = document.getElementById('bottom-subbar');
    if (!el.subbar && el.nav && el.nav.parentNode) {
      el.subbar = document.createElement('div');
      el.subbar.id = 'bottom-subbar';
      el.subbar.className = 'bottom-subbar hidden';
      el.subbar.setAttribute('role', 'tablist');
      el.nav.parentNode.insertBefore(el.subbar, el.nav);
    }
    el.toasts = document.getElementById('toast-layer');
    el.sheetBackdrop = document.getElementById('sheet-backdrop');
    el.sheetTitle = document.getElementById('sheet-title');
    el.sheetBody = document.getElementById('sheet-body');
    el.sheetClose = document.getElementById('sheet-close');

    el.sheetClose.addEventListener('click', closeSheet);
    el.sheetBackdrop.addEventListener('click', (e) => {
      if (e.target === el.sheetBackdrop) closeSheet();
    });

    document.getElementById('app').addEventListener('click', handleActionClick);
    document.getElementById('app').addEventListener('input', handleRangeInput);
    document.getElementById('app').addEventListener('change', handleControlChange);
    window.addEventListener('resize', () => {
      const vp = el.main && el.main.querySelector('.minimap-wrap.is-overview .minimap-viewport');
      if (vp) fitMinimapOverview(vp);
    });
  }

  function handleControlChange(e) {
    const state = DH.State.get();
    const sortSel = e.target.closest('select[data-action="set-stash-sort"]');
    if (sortSel) {
      state.ui.stashSort = sortSel.value || 'tier';
      render();
      return;
    }
    const swapSel = e.target.closest('select[data-action="set-swap-mode"]');
    if (swapSel) {
      state.ui.swapMode = swapSel.value || 'slot';
      state.ui.showAllSwapGear = state.ui.swapMode === 'all';
      render();
      return;
    }
    const bagSortSel = e.target.closest('select[data-action="set-bag-sort"]');
    if (bagSortSel) {
      state.ui.bagSort = bagSortSel.value || 'upgrades';
      render();
      return;
    }
    const compSel = e.target.closest('select[data-action="select-complexity-select"]');
    if (compSel) {
      const lv = Number(compSel.value);
      if (DH.State.isComplexityUnlocked(lv)) {
        state.setup.complexity = lv;
        DH.State.save();
        render();
      }
      return;
    }
  }

  function handleRangeInput(e) {
    if (e.target && (e.target.id === 'stash-search-input' || e.target.id === 'bag-search-input')) {
      const state = DH.State.get();
      const inputId = e.target.id;
      const pos = e.target.selectionStart || e.target.value.length;
      if (inputId === 'stash-search-input') state.ui.stashSearch = e.target.value;
      else state.ui.bagSearch = e.target.value;
      render();
      const next = document.getElementById(inputId);
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (_) {}
      }
      return;
    }
    const target = e.target.closest('[data-range]');
    if (!target) return;
    const state = DH.State.get();
    if (!state.settings) state.settings = { themeMode: 'night', soundVolume: 60, musicVolume: 40, muted: false, showSplats: true };
    const val = Math.max(0, Math.min(100, Number(target.value) || 0));
    const kind = target.dataset.range;
    if (kind === 'sound') {
      state.settings.soundVolume = val;
      const lbl = document.getElementById('set-sound-val');
      if (lbl) lbl.textContent = `${val}%`;
      if (DH.Audio) DH.Audio.play('coin');
    } else if (kind === 'music') {
      state.settings.musicVolume = val;
      const lbl = document.getElementById('set-music-val');
      if (lbl) lbl.textContent = `${val}%`;
      if (DH.Audio) DH.Audio.syncMusic();
    } else if (kind === 'autoeat') {
      const aeCfg = DH.State.getAutoEatConfig();
      const clamped = aeCfg.step > 0 ? Math.max(0, Math.min(aeCfg.maxThresholdPct, val)) : 0;
      state.autoEatThreshold = clamped / 100;
      const lbl = document.getElementById('set-autoeat-val');
      if (lbl) lbl.textContent = clamped > 0 ? `${clamped}% HP` : 'Off';
    }
    DH.State.save();
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function itemIcon(id) {
    if (DH.Icons && DH.Icons.html) return DH.Icons.html(id);
    const it = DH.Data.ITEMS && DH.Data.ITEMS[id];
    return (it && it.icon) || '📦';
  }

  function pctStr(val) {
    return `${(val * 100).toFixed(1)}%`;
  }

  // Currency Conversion: 100 Copper (c) = 1 Silver (s), 10 Silver (s) = 1 Gold (g) (1g = 1000c)
  function splitCurrency(totalCopper) {
    const n = Math.max(0, Math.floor(Number(totalCopper) || 0));
    const gold = Math.floor(n / 1000);
    const silver = Math.floor((n % 1000) / 100);
    const copper = n % 100;
    return { gold, silver, copper };
  }

  function formatMoneyText(totalCopper) {
    const { gold, silver, copper } = splitCurrency(totalCopper);
    const parts = [];
    if (copper > 0 || (gold === 0 && silver === 0)) parts.push(`${copper}c`);
    if (silver > 0) parts.push(`${silver}s`);
    if (gold > 0) parts.push(`${gold}g`);
    return parts.join(' ');
  }

  function formatMoney(totalCopper) {
    const { gold, silver, copper } = splitCurrency(totalCopper);
    const parts = [];
    if (copper > 0 || (gold === 0 && silver === 0)) parts.push(`<span class="coin-c">${copper}c</span>`);
    if (silver > 0) parts.push(`<span class="coin-s">${silver}s</span>`);
    if (gold > 0) parts.push(`<span class="coin-g">${gold}g</span>`);
    return parts.join(' ');
  }

  function formatGearBonusText(itemId) {
    const g = DH.State.getItemGearBonus(itemId);
    const parts = [];
    if (g.atk) parts.push(`+${g.atk} ATK`);
    if (g.str) parts.push(`+${g.str} STR`);
    if (g.con) parts.push(`+${g.con} CON`);
    if (g.int) parts.push(`+${g.int} INT`);
    if (g.per) parts.push(`+${g.per} PER`);
    if (g.gatherMultBonus) parts.push(`⛏️ +${Math.round(g.gatherMultBonus * 100)}% Gather`);
    return parts.join(' • ');
  }

  function toast(msg, kind = 'info') {
    if (!el.toasts) return;
    el.toasts.innerHTML = '';
    const node = document.createElement('div');
    node.className = `toast ${kind}`;
    node.textContent = msg;
    el.toasts.appendChild(node);
    const ms = kind === 'danger' ? 2400 : 1800;
    setTimeout(() => node.remove(), ms);
  }

  function showDeathPrompt(info) {
    const kName = esc((info && info.killerName) || 'Dungeon Foe');
    const kIcon = (info && info.killerIcon) || '💀';
    const kLv = (info && info.killerLevel) || 1;
    const flr = (info && info.floor) || 1;

    if (info && info.revived) {
      const deaths = info.deaths || 1;
      const pen = info.totalPenalty || 6;
      const left = info.soulHeartsLeft || 0;
      const used = info.revivesUsed || 1;
      const maxR = info.maxRevives || 2;
      openSheet('💜 Soul Heart Triggered', `
        <div style="text-align:center;padding:6px 4px 10px">
          <div style="width:58px;height:58px;margin:0 auto 8px;border-radius:50%;background:radial-gradient(circle, rgba(168,85,247,0.32), rgba(24,14,28,0.95));border:2px solid rgba(192,132,252,0.85);display:grid;place-items:center;font-size:28px;box-shadow:0 0 18px rgba(168,85,247,0.35)">💜</div>
          <div style="font-size:16px;font-weight:900;color:#e9d5ff;letter-spacing:0.6px;margin-bottom:4px">SOUL HEART CONSUMED ON FLOOR ${flr}</div>
          <div class="card-sub">Struck down by <strong>${kIcon} ${kName}</strong> (Lv.${kLv})</div>
        </div>
        <div class="breakdown-table" style="margin-bottom:12px">
          <div class="breakdown-row"><span>💜 Soul Hearts Left</span><strong>${left} in Pack (${used}/${maxR} revives used)</strong></div>
          <div class="breakdown-row"><span>🏠 Respawn Location</span><strong>Home Room (Full HP/MP)</strong></div>
          <div class="breakdown-row"><span>⚠️ Floor XP Penalty</span><strong class="text-neg">-${pen}% (${deaths} ${deaths === 1 ? 'death' : 'deaths'})</strong></div>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" style="flex:1.4" data-action="close-death-prompt">🏠 Rise in Home Room</button>
          <button class="btn btn-danger" style="flex:1" data-action="abandon-floor">🔥 Campfire</button>
        </div>
      `);
      return;
    }

    const reason = (info && info.capReached)
      ? 'Max Soul Heart revives (2/2) reached'
      : 'No Soul Heart in Dungeon Pack';
    openSheet('💀 Expedition Failed', `
      <div style="text-align:center;padding:6px 4px 10px">
        <div style="width:58px;height:58px;margin:0 auto 8px;border-radius:50%;background:radial-gradient(circle, rgba(244,63,94,0.28), rgba(24,14,18,0.95));border:2px solid rgba(244,63,94,0.8);display:grid;place-items:center;font-size:28px;box-shadow:0 0 18px rgba(244,63,94,0.3)">💀</div>
        <div style="font-size:16px;font-weight:900;color:#fda4af;letter-spacing:0.6px;margin-bottom:4px">KICKED OUT OF FLOOR ${flr}</div>
        <div class="card-sub">Struck down by <strong>${kIcon} ${kName}</strong> (Lv.${kLv})</div>
      </div>
      <div class="breakdown-table" style="margin-bottom:12px">
        <div class="breakdown-row"><span>💜 Respawn Safety Net</span><strong class="text-neg">${reason}</strong></div>
        <div class="breakdown-row"><span>🛡️ Equipment &amp; Loot</span><strong class="text-pos">Extracted to Strongbox</strong></div>
        <div class="breakdown-row"><span>🔥 Status</span><strong>Returned to Campfire</strong></div>
      </div>
      <button class="btn btn-danger btn-block" data-action="close-death-prompt">🔥 Continue at Campfire</button>
    `);
  }

  function openSheet(title, html) {
    el.sheetTitle.textContent = title;
    el.sheetBody.innerHTML = html;
    el.sheetBackdrop.classList.remove('hidden');
  }

  let practiceRoom = null;

  function closeSheet() {
    practiceRoom = null;
    el.sheetBackdrop.classList.add('hidden');
  }

  // ==========================================================================
  // TOP HUD RENDERING (THREE LEVEL SYSTEMS + STAT POINTS + LIVE BARS)
  // ==========================================================================
  function renderContextGuide() {
    const state = DH.State.get();
    const shell = document.querySelector('.app-shell') || document.body;
    let layer = document.getElementById('guide-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'guide-layer';
      layer.className = 'guide-layer hidden';
      shell.appendChild(layer);
    }

    if (!state.hero || !state.hero.created) {
      layer.classList.add('hidden');
      layer.innerHTML = '';
      return;
    }

    if (!state.tutorialsDone) state.tutorialsDone = { floor1: true, camp: true };
    if (!state.tutorialStep) state.tutorialStep = { floor1: 0, camp: 0 };

    let guideKey = null;
    let steps = null;
    if (state.run && state.run.floor === 1 && !state.tutorialsDone.floor1) {
      guideKey = 'floor1';
      const run = state.run;
      const cur = state.tutorialStep.floor1 || 0;
      if (cur === 0 && run.currentKey !== run.map.homeKey) state.tutorialStep.floor1 = 1;
      if (state.tutorialStep.floor1 === 1 && (run.inCombat || run.kills > 0)) state.tutorialStep.floor1 = 2;
      if (state.tutorialStep.floor1 === 2 && state.ui.runTab === 'bag') state.tutorialStep.floor1 = 3;
      if (state.tutorialStep.floor1 === 3 && run.currentKey === run.map.homeKey && (run.kills > 0 || run.exploredRooms > 1)) {
        state.tutorialsDone.floor1 = true;
        DH.State.save();
        layer.classList.add('hidden');
        layer.innerHTML = '';
        return;
      }
      steps = [
        { title: 'Explore', text: 'Move to an adjacent room on the Map.' },
        { title: 'Fight', text: 'Engage an enemy to start combat.' },
        { title: 'Bag & Gear', text: 'Open Bag & Gear to equip loot or eat food.' },
        { title: 'Return', text: 'Return to Home Base to store loot, craft, or heal.' },
      ];
    } else if (!state.run && !state.tutorialsDone.camp) {
      guideKey = 'camp';
      const cur = state.tutorialStep.camp || 0;
      if (cur === 0 && state.ui.townTab === 'loadout') state.tutorialStep.camp = 1;
      if (state.tutorialStep.camp === 1 && ['crafter', 'apothecary', 'kitchen'].includes(state.ui.townTab)) state.tutorialStep.camp = 2;
      if (state.tutorialStep.camp === 2 && ['garden', 'contracts', 'market'].includes(state.ui.townTab)) state.tutorialStep.camp = 3;
      if (state.tutorialStep.camp === 3 && state.ui.townTab === 'expedition') {
        state.tutorialsDone.camp = true;
        DH.State.save();
        layer.classList.add('hidden');
        layer.innerHTML = '';
        return;
      }
      steps = [
        { title: 'Strongbox', text: 'Store valuable gear and materials safely here.' },
        { title: 'Crafting', text: 'Forge gear and cook meals from gathered resources.' },
        { title: 'Farming & Guild', text: 'Plant seeds for steady supplies or take Contracts.' },
        { title: 'Next Expedition', text: 'Ready up in Dungeon and launch your next floor run.' },
      ];
    }

    if (!guideKey || !steps) {
      layer.classList.add('hidden');
      layer.innerHTML = '';
      return;
    }

    const idx = Math.max(0, Math.min(steps.length - 1, state.tutorialStep[guideKey] || 0));
    const step = steps[idx];
    const isLast = idx === steps.length - 1;
    layer.classList.remove('hidden');
    layer.innerHTML = `
      <div class="guide-card">
        <div class="guide-head">
          <span class="guide-badge">${guideKey === 'floor1' ? '🧭 Floor 1 Guide' : '🔥 Camp Guide'} • ${idx + 1}/${steps.length}</span>
          <div style="display:flex;gap:6px;align-items:center">
            <button class="btn btn-xs btn-primary" data-action="next-guide" data-guide="${guideKey}">${isLast ? 'Done' : 'Next ▸'}</button>
            <button class="btn btn-xs" data-action="skip-guide" data-guide="${guideKey}">Skip</button>
          </div>
        </div>
        <div class="guide-body"><strong>${step.title}:</strong> ${step.text}</div>
      </div>
    `;
  }

  function renderHud() {
    const state = DH.State.get();
    const run = state.run;
    const combatLvl = DH.State.getCombatLevel();
    const playerLvl = DH.State.getPlayerLevel();
    const dgLvl = DH.State.getSkillLevel('dungeoneering');
    const pts = state.combat.statPoints || 0;
    const ptsPill = pts > 0
      ? `<button class="chip chip-gold chip-btn" data-action="jump-stats">⭐ ${pts} Pts</button>`
      : '';

    if (!run) {
      const heroName = (state.hero && state.hero.name) ? esc(state.hero.name) : 'Eldervale Expedition';
      const heroCrest = (state.hero && state.hero.crest) || '🔥';
      const cXp = state.combat.xp;
      const cCur = DH.Data.combatXpForLevel(combatLvl);
      const cNext = DH.Data.combatXpForLevel(combatLvl + 1);
      const cPct = Math.min(100, Math.max(0, ((cXp - cCur) / Math.max(1, cNext - cCur)) * 100));

      el.hud.innerHTML = `
        <div class="hud-row">
          <div class="brand-pill">
            <div class="brand-icon">${heroCrest}</div>
            <div class="brand-text-wrap">
              <div class="brand-title">${heroName}</div>
              <div class="brand-sub">Cbt ${combatLvl} • Plr ${playerLvl} • Exp ${dgLvl}</div>
            </div>
          </div>
          <div class="hud-chips">
            ${ptsPill}
            <div class="chip chip-gold" title="100 Copper = 1 Silver • 10 Silver = 1 Gold">🪙 ${formatMoney(state.gold)}</div>
            <div class="chip chip-token">🔮 ${state.tokens.toLocaleString()}</div>
          </div>
        </div>
        <div class="hud-row">
          <div class="bar-wrap" style="flex:1">
            <div class="bar-meta">
              <span>Combat Lv.${combatLvl} XP (+${DH.Balance.economy.statPointsPerCombatLevel} Stat Pts/lv)</span>
              <span>${cXp.toLocaleString()} / ${cNext.toLocaleString()}</span>
            </div>
            <div class="bar-track"><div class="bar-fill bar-xp" style="width:${cPct.toFixed(1)}%"></div></div>
          </div>
          <button class="hud-gear-btn" data-action="open-settings" title="Settings" aria-label="Settings">⚙️</button>
        </div>
      `;
      return;
    }

    const theme = DH.Data.getThemeForFloor(run.floor);
    const deathPen = Math.min(DH.Balance.xp.deathPenaltyMaxPct, run.deaths * DH.Balance.xp.deathPenaltyPerDeathPct);
    const offRoomHpChip = state.ui.runTab !== 'room'
      ? `<div class="chip chip-danger" title="Current HP">❤️ <span id="live-hp-txt">${Math.ceil(run.hp)}/${run.maxHp}</span></div>`
      : '';

    el.hud.innerHTML = `
      <div class="hud-row">
        <div class="brand-pill">
          <div class="brand-icon">${theme.icon}</div>
          <div class="brand-text-wrap">
            <div class="brand-title">${theme.name} • F${run.floor} (DLv.${run.dungeonLevel})</div>
            <div class="brand-sub">${DH.Data.SIZES[run.size].name} • C${run.complexity}</div>
          </div>
        </div>
        <div class="hud-chips">
          ${ptsPill}
          ${offRoomHpChip}
          ${(run.coins || 0) > 0 ? `<div class="chip chip-gold" title="Dungeon Coins earned on this floor">🪙 ${formatMoney(run.coins)}</div>` : ''}
          ${run.deaths > 0 ? `<div class="chip chip-danger" title="Floor XP Death Penalty">💀 -${deathPen}%</div>` : ''}
          <button class="hud-gear-btn" data-action="open-settings" title="Settings" aria-label="Settings">⚙️</button>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // BOTTOM NAV & ACTION DOCK
  // ==========================================================================
  function renderBottomNav() {
    const state = DH.State.get();
    const run = state.run;
    const hasPts = (state.combat.statPoints || 0) > 0;

    if (!run) {
      const t = state.ui.townTab;
      const isCampfire = t === 'townhall' || t === 'crafter' || t === 'apothecary' || t === 'kitchen' || t === 'garden' || t === 'contracts' || t === 'altar';
      const isExpedition = t === 'expedition';
      const isStash = t === 'loadout' || t === 'bank';
      const isMerchant = t === 'market' || t === 'rewards';
      const tabs = [
        { id: 'townhall', icon: DH.Icons ? DH.Icons.nav('townhall') : '🔥', label: 'Campfire', active: isCampfire },
        { id: 'loadout', icon: DH.Icons ? DH.Icons.nav('loadout') : '📦', label: 'Strongbox', active: isStash },
        { id: 'expedition', icon: DH.Icons ? DH.Icons.nav('expedition') : '🧭', label: 'Dungeon', active: isExpedition },
        { id: 'market', icon: DH.Icons ? DH.Icons.nav('market') : '⚖️', label: 'Merchant', active: isMerchant },
        { id: 'stats', icon: DH.Icons ? DH.Icons.nav('stats') : '📊', label: 'Stats', active: t === 'stats', dot: hasPts },
      ];
      el.nav.innerHTML = tabs.map((tb) => `
        <button class="nav-btn ${tb.active ? 'active' : ''}" data-action="town-tab" data-tab="${tb.id}">
          <span class="nav-ic">${tb.icon}</span>
          <span>${tb.label}</span>
          ${tb.dot ? '<span class="nav-dot"></span>' : ''}
        </button>
      `).join('');
      return;
    }

    const tabs = [
      { id: 'room', icon: DH.Icons ? DH.Icons.nav('room') : '⚔️', label: 'Room' },
      { id: 'map', icon: DH.Icons ? DH.Icons.nav('map') : '🗺️', label: 'Map' },
      { id: 'bag', icon: DH.Icons ? DH.Icons.nav('bag') : '🎒', label: 'Bag & Gear' },
      { id: 'stats', icon: DH.Icons ? DH.Icons.nav('stats') : '📊', label: 'Stats', dot: hasPts },
      { id: 'info', icon: DH.Icons ? DH.Icons.nav('info') : '📜', label: 'Run Info' },
    ];
    el.nav.innerHTML = tabs.map((t) => `
      <button class="nav-btn ${state.ui.runTab === t.id ? 'active' : ''}" data-action="run-tab" data-tab="${t.id}">
        <span class="nav-ic">${t.icon}</span>
        <span>${t.label}</span>
        ${t.dot ? '<span class="nav-dot"></span>' : ''}
      </button>
    `).join('');
  }

  function renderBottomSubbar() {
    if (!el.subbar) return;
    const state = DH.State.get();
    if (state.run) {
      el.subbar.innerHTML = '';
      el.subbar.classList.add('hidden');
      el.main.classList.remove('has-subbar');
      return;
    }

    const tab = state.ui.townTab;
    let items = null;
    if (tab === 'loadout' || tab === 'bank') {
      items = [
        { tab: 'loadout', label: `${uiIcon('armour', '🛡️')} Loadout`, active: tab === 'loadout' },
        { tab: 'bank', label: 'Strongbox', active: tab === 'bank' },
      ];
    } else if (tab === 'market' || tab === 'rewards') {
      items = [
        { tab: 'market', label: `${uiIcon('merchant_scales', '⚖️')} Coin Merchant`, active: tab === 'market' },
        { tab: 'rewards', label: `${uiIcon('quartermaster', '🧔')} Quartermaster`, active: tab === 'rewards' },
      ];
    }

    if (!items) {
      el.subbar.innerHTML = '';
      el.subbar.classList.add('hidden');
      el.main.classList.remove('has-subbar');
      return;
    }

    el.subbar.innerHTML = items.map((it) => `
      <button class="bottom-subbar-btn ${it.active ? 'active' : ''}" role="tab" aria-selected="${it.active}" data-action="town-tab" data-tab="${it.tab}">
        <span>${it.label}</span>
      </button>
    `).join('');
    el.subbar.classList.remove('hidden');
    el.main.classList.add('has-subbar');
  }

  function renderActionDock() {
    // Quick Actions (Heal, Waystone, TP Home) now live in their dedicated box inside the Run UI
    el.dock.classList.add('hidden');
    el.dock.innerHTML = '';
  }

  function renderResourceBarHtml(run, pStatsOpt) {
    const res = DH.Combat.getResourceInfo(run, pStatsOpt);
    const badgeHtml = res.usesAmmo
      ? `<span id="live-ammo-badge" class="res-ammo-badge${res.noAmmo ? ' is-empty' : ''}" title="${res.noAmmo ? `${res.emptyAmmoLabel} Weak 50% basic attack` : `${res.ammoQty} remaining`}">${res.noAmmo ? `${res.ammoSymbol} 0 · ${res.emptyAmmoLabel}` : `${res.ammoSymbol} ${res.ammoQty}`}</span>`
      : '';
    return `
          <div class="bar-wrap">
            <div class="bar-meta"><span id="live-res-lbl">${res.icon} ${res.label}</span><span id="live-mana-txt">${Math.ceil(res.current)}/${res.max}</span></div>
            <div class="bar-track-row">
              <div class="bar-track"><div id="live-mana-fill" class="bar-fill bar-${res.key}${res.key === 'rage' && res.canFinisher ? ' is-ready' : ''}" style="width:${res.pct.toFixed(1)}%"></div></div>
              ${badgeHtml}
            </div>
          </div>`;
  }

  function renderRunStatusBox(run) {
    const state = DH.State.get();
    const hpPct = Math.max(0, Math.min(100, (run.hp / Math.max(1, run.maxHp)) * 100));
    const autoEatPct = Math.round(DH.State.getEffectiveAutoEatThreshold() * 100);

    return `
      <div class="card" style="padding:7px 8px">
        <div class="hud-bars">
          <div class="bar-wrap">
            <div class="bar-meta"><span>${uiIcon('con', '❤️')} HP</span><span id="live-hp-txt">${Math.ceil(run.hp)}/${run.maxHp}</span></div>
            <div class="bar-track">
              <div id="live-hp-fill" class="bar-fill bar-hp" style="width:${hpPct.toFixed(1)}%"></div>
              ${autoEatPct > 0 ? `<div class="bar-threshold" style="left:${autoEatPct}%" title="Auto-Eat at ${autoEatPct}% HP"></div>` : ''}
            </div>
          </div>
          ${renderResourceBarHtml(run)}
        </div>
      </div>
    `;
  }

  function renderRunCombatStatusBar(run, room) {
    const state = DH.State.get();
    const alive = room && room.monsters ? room.monsters.filter((m) => m.hp > 0) : [];
    const target = alive.length > 0 ? DH.Combat.getActiveTarget(run) : null;
    const pStats = DH.Combat.getPlayerStats(run);
    const swingPct = alive.length > 0
      ? Math.max(0, Math.min(100, (1 - (run.attackTimer || 0) / Math.max(0.1, pStats.attackInterval)) * 100))
      : 0;

    const styleIcons = { melee: uiIcon('atk', '⚔️'), ranged: uiIcon('ranged_bow', '🏹'), magic: uiIcon('magic_wand', '🪄') };
    const swingVerbs = { melee: `${uiIcon('atk', '⚔️')} Swing`, ranged: `${uiIcon('ranged_bow', '🏹')} Shot`, magic: `${uiIcon('magic_wand', '🪄')} Cast` };
    const autoEatPct = Math.round(DH.State.getEffectiveAutoEatThreshold() * 100);

    const statusChips = [
      `<span class="chip">${styleIcons[pStats.style] || '⚔️'} ${pStats.handed ? pStats.handed.toUpperCase() : 'UNARMED'}</span>`,
    ];
    if (target) {
      const tri = DH.Combat.styleMultiplier(pStats.style, target.style);
      if (tri > 1) {
        statusChips.push(`<span class="chip chip-pos" title="Combat Triangle advantage vs ${target.style}">▲ Strong +${Math.round((tri - 1) * 100)}%</span>`);
      } else if (tri < 1) {
        statusChips.push(`<span class="chip chip-danger" title="Combat Triangle disadvantage vs ${target.style}">▼ Weak -${Math.round((1 - tri) * 100)}%</span>`);
      } else {
        statusChips.push(`<span class="chip">= Neutral</span>`);
      }
    } else {
      statusChips.push(`<span class="chip" style="opacity:0.7">= Neutral</span>`);
    }
    if (pStats.synergy && pStats.synergy.count > 0) {
      statusChips.push(`<span class="chip chip-accent" title="Matching-style armour synergy">${uiIcon('set_bonus', '🧩')} +${Math.round(pStats.synergy.pct * 100)}%</span>`);
    }
    const resInfo = DH.Combat.getResourceInfo(run, pStats);
    if (resInfo.usesAmmo) {
      if (resInfo.noAmmo) {
        statusChips.push(`<span id="live-ammo-chip" class="chip chip-danger">${resInfo.ammoSymbol} 0 · ${resInfo.emptyAmmoLabel}</span>`);
      } else {
        statusChips.push(`<span id="live-ammo-chip" class="chip chip-gold">${resInfo.ammoSymbol} ${resInfo.ammoQty}</span>`);
      }
    }
    statusChips.push(`<span class="chip" style="${autoEatPct <= 0 ? 'opacity:0.55' : ''}">🍖 Auto ${autoEatPct > 0 ? autoEatPct + '%' : 'Off'}</span>`);

    return `
      <div class="card combat-dash-card" style="padding:7px 8px">
        <div class="combat-status-strip">${statusChips.join('')}</div>
        <div class="swing-strip">
          <span>${swingVerbs[pStats.style] || '⚔️ Swing'}</span>
          <div class="bar-track" style="flex:1;height:6px">
            <div id="live-player-swing" class="bar-fill bar-swing" style="width:${swingPct.toFixed(1)}%"></div>
          </div>
          <span>${pStats.attackInterval.toFixed(1)}s</span>
        </div>
      </div>
    `;
  }

  function renderRunVitalsAndCombatCard(run) {
    const state = DH.State.get();
    const hpPct = Math.max(0, Math.min(100, (run.hp / Math.max(1, run.maxHp)) * 100));
    const autoEatPct = Math.round(DH.State.getEffectiveAutoEatThreshold() * 100);
    const heroName = (state.hero && state.hero.name) ? esc(state.hero.name) : 'Adventurer';
    const heroCrest = (state.hero && state.hero.crest) || '🛡️';
    const combatLvl = DH.State.getCombatLevel();
    const fb = run.buffs && run.buffs.foodBuff && run.buffs.foodBuff.until > Date.now() ? run.buffs.foodBuff : null;
    const fbBadge = fb ? `<span class="badge badge-clear" title="${esc(fb.name)}">${fb.icon} +${fb.stat} Stats (${formatRemainSec(fb.until - Date.now())})</span>` : '';

    return `
      <div class="card combat-dash-card room-vitals-combined">
        <div class="card-header" style="margin-bottom:2px;padding-bottom:4px">
          <div class="card-title" style="font-size:12.5px">${heroCrest} ${heroName}</div>
          <div style="display:flex;align-items:center;gap:6px">${fbBadge}<span class="card-sub">Combat Lv.${combatLvl}</span></div>
        </div>
        <div class="hud-bars">
          <div class="bar-wrap">
            <div class="bar-meta"><span>${uiIcon('con', '❤️')} HP</span><span id="live-hp-txt">${Math.ceil(run.hp)}/${run.maxHp}</span></div>
            <div class="bar-track">
              <div id="live-hp-fill" class="bar-fill bar-hp" style="width:${hpPct.toFixed(1)}%"></div>
              ${autoEatPct > 0 ? `<div class="bar-threshold" style="left:${autoEatPct}%" title="Auto-Eat at ${autoEatPct}% HP"></div>` : ''}
            </div>
          </div>
          ${renderResourceBarHtml(run)}
        </div>
      </div>
    `;
  }

  function renderRunUnifiedDock(run) {
    const state = DH.State.get();
    const curRoom = run.map.rooms[run.currentKey];
    const alive = curRoom && curRoom.monsters ? curRoom.monsters.filter((m) => m.hp > 0) : [];
    const inDanger = alive.length > 0;
    const target = inDanger ? DH.Combat.getActiveTarget(run) : null;
    const pStats = DH.Combat.getPlayerStats(run);
    const res = DH.Combat.getResourceInfo(run, pStats);
    const swingPct = inDanger
      ? Math.max(0, Math.min(100, (1 - (run.attackTimer || 0) / Math.max(0.1, pStats.attackInterval)) * 100))
      : 0;
    const autoEatPct = Math.round(DH.State.getEffectiveAutoEatThreshold() * 100);
    const hpPct = Math.max(0, Math.min(100, (run.hp / Math.max(1, run.maxHp)) * 100));
    const heroName = (state.hero && state.hero.name) ? esc(state.hero.name) : 'Adventurer';
    const heroCrest = (state.hero && state.hero.crest) || '🛡️';
    const combatLvl = DH.State.getCombatLevel();
    const fb = run.buffs && run.buffs.foodBuff && run.buffs.foodBuff.until > Date.now() ? run.buffs.foodBuff : null;
    const fbBadge = fb ? `<span class="badge badge-clear" title="${esc(fb.name)}">${fb.icon} +${fb.stat} (${formatRemainSec(fb.until - Date.now())})</span>` : '';
    const styleIcons = { melee: uiIcon('atk', '⚔️'), ranged: uiIcon('ranged_bow', '🏹'), magic: uiIcon('magic_wand', '🪄') };

    let stanceTxt = '= Neutral';
    let stanceCls = '';
    if (target) {
      const tri = DH.Combat.styleMultiplier(pStats.style, target.style);
      if (tri > 1) { stanceTxt = `▲ +${Math.round((tri - 1) * 100)}%`; stanceCls = 'is-pos'; }
      else if (tri < 1) { stanceTxt = `▼ -${Math.round((1 - tri) * 100)}%`; stanceCls = 'is-neg'; }
    }

    let healCount = 0;
    let mealCount = 0;
    let manaCount = 0;
    let combatPotCount = 0;
    let gatherPotCount = 0;
    let artisanPotCount = 0;
    let rejuvCount = 0;
    for (const id of Object.keys(run.bag || {})) {
      const qty = run.bag[id] || 0;
      const it = DH.Data.ITEMS[id];
      if (!it || qty <= 0) continue;
      if (it.effect === 'heal' || it.effect === 'rejuv') healCount += qty;
      if (it.category === 'food') mealCount += qty;
      if (it.effect === 'mana') manaCount += qty;
      if (it.effect === 'combat') combatPotCount += qty;
      if (it.effect === 'skill_boost') gatherPotCount += qty;
      if (it.effect === 'artisan_boost') artisanPotCount += qty;
      if (it.effect === 'rejuv') rejuvCount += qty;
    }

    const ps = DH.Balance.combat.powerStrike;
    const canStrike = inDanger && res.current >= res.psCost && (!run.specialCdUntil || Date.now() >= run.specialCdUntil);

    const curStance = state.combatStance || 'balanced';
    const styleStances = (DH.Data.STYLE_STANCES && DH.Data.STYLE_STANCES[pStats.style]) || DH.Data.STYLE_STANCES.melee;
    const stDef = styleStances.defence;
    const stBal = styleStances.balanced;
    const stAtk = styleStances.strike;
    const stanceBarHtml = `
      <div class="dock-stance-row" role="group" aria-label="Combat Stance">
        <button class="dock-stance-btn ${curStance === 'defence' ? 'active is-def' : ''}" data-action="set-combat-stance" data-stance="defence" title="${stDef.desc}">${stDef.icon} ${stDef.name}</button>
        <button class="dock-stance-btn ${curStance === 'balanced' ? 'active is-bal' : ''}" data-action="set-combat-stance" data-stance="balanced" title="${stBal.desc}">${stBal.icon} ${stBal.name}</button>
        <button class="dock-stance-btn ${curStance === 'strike' ? 'active is-atk' : ''}" data-action="set-combat-stance" data-stance="strike" title="${stAtk.desc}">${stAtk.icon} ${stAtk.name}</button>
      </div>
    `;

    const isPuzzleCompact = !!(curRoom && curRoom.kind === 'puzzle' && curRoom.puzzle && !curRoom.puzzle.solved);
    const styleLabel = pStats.style === 'ranged' ? 'Ranged' : (pStats.style === 'magic' ? 'Magic' : 'Melee');
    return `
      <div class="card combat-dash-card room-vitals-combined action-dock-card${isPuzzleCompact ? ' combat-deck--compact' : ''}">
        <div class="combat-deck-head">
          <div class="combat-deck-hero"><span class="combat-deck-crest">${heroCrest}</span><span class="combat-deck-name">${heroName}</span></div>
          <div class="combat-deck-meta">${fbBadge}<span class="combat-deck-lvl">Combat Lv.${combatLvl}</span></div>
        </div>

        <div class="hud-bars">
          <div class="bar-wrap">
            <div class="bar-meta"><span>${uiIcon('con', '❤️')} HP</span><span id="live-hp-txt">${Math.ceil(run.hp)}/${run.maxHp}</span></div>
            <div class="bar-track">
              <div id="live-hp-fill" class="bar-fill bar-hp" style="width:${hpPct.toFixed(1)}%"></div>
              ${autoEatPct > 0 ? `<div class="bar-threshold" style="left:${autoEatPct}%" title="Auto-Heal at ${autoEatPct}% HP"></div>` : ''}
            </div>
          </div>
          ${renderResourceBarHtml(run, pStats)}
        </div>

        <div class="combat-deck-body">
          <div class="dock-combat-strip">
            <span class="dock-timer-tag">${styleIcons[pStats.style] || '⚔️'} ${styleLabel} <span class="dock-timer-sep">|</span> <span class="dock-timer-tri ${stanceCls}">${stanceTxt}</span></span>
            <div class="dock-swing-wrap" title="Auto-attack timer">
              <div class="bar-track dock-swing-track">
                <div id="live-player-swing" class="bar-fill bar-swing" style="width:${swingPct.toFixed(1)}%"></div>
              </div>
              <span class="dock-swing-sec">${pStats.attackInterval.toFixed(1)}s</span>
            </div>
          </div>

          ${stanceBarHtml}

          <div class="combat-wheel-stage">
            <div class="cw-col cw-col-left">
              <button id="live-heal-btn" class="cw-quad cw-nw is-heal ${healCount > 0 ? 'is-ready' : ''}" data-action="eat-best" ${healCount <= 0 ? 'disabled' : ''}>
                <span class="cw-row"><span class="cw-main"><span class="cw-ic">${uiIcon('heal_vial', '🧪')}</span><span class="cw-lbl">Heal</span></span><span class="act-cnt cw-badge">${healCount}</span></span>
                <span class="cw-cd-bar"><span id="live-heal-cd-fill" class="cw-cd-fill"></span></span>
              </button>
              <button id="live-mana-btn" class="cw-quad cw-sw is-mana ${manaCount > 0 ? 'is-ready' : ''}" data-action="drink-pot-eff" data-eff="mana" ${manaCount <= 0 ? 'disabled' : ''}>
                <span class="cw-row"><span class="cw-main"><span class="cw-ic">${uiIcon('mana_orb', '🔵')}</span><span class="cw-lbl">Mana</span></span><span class="act-cnt cw-badge">${manaCount}</span></span>
                <span class="cw-cd-bar"><span id="live-mana-cd-fill" class="cw-cd-fill"></span></span>
              </button>
            </div>

            <button id="live-special-btn" class="cw-hub ${canStrike ? 'is-charged' : ''}" data-action="cast-special" ${!canStrike ? 'disabled' : ''} title="Power Strike: ${ps.dmgMult}× heavy hit (${res.psCost} ${res.label})">
              <svg class="cw-cd-svg" viewBox="0 0 80 80" aria-hidden="true">
                <circle class="cw-cd-track" cx="40" cy="40" r="36"/>
                <circle id="live-special-ring" class="cw-cd-ring" cx="40" cy="40" r="36" stroke-dasharray="226.19" stroke-dashoffset="${canStrike ? '0' : '226.19'}" style="stroke:${canStrike ? '#C89B54' : '#ef4444'}"/>
              </svg>
              <span class="cw-hub-ring" aria-hidden="true"></span>
              <span class="cw-hub-ic">${uiIcon('lightning_speed', '⚡')}</span>
              <span class="cw-hub-lbl">Strike</span>
              <span id="live-special-cost" class="cw-hub-cost">${res.psCost} ${res.shortLabel}</span>
            </button>

            <div class="cw-col cw-col-right">
              <button id="live-meal-btn" class="cw-quad cw-ne is-meal ${mealCount > 0 ? 'is-ready' : ''}" data-action="eat-best-meal" ${mealCount <= 0 ? 'disabled' : ''} title="Eat best meal for Well-Fed Stat Buff">
                <span class="cw-row"><span class="act-cnt cw-badge">${mealCount}</span><span class="cw-main"><span class="cw-lbl">Meal</span><span class="cw-ic">${uiIcon('meal_meat', '🍖')}</span></span></span>
                <span class="cw-cd-bar"><span id="live-meal-cd-fill" class="cw-cd-fill"></span></span>
              </button>
              <button class="cw-quad cw-se is-flee ${inDanger ? 'is-danger-ready' : ''}" data-action="flee-room" ${!inDanger ? 'disabled' : ''} title="Retreat to the last completed safe room">
                <span class="cw-row"><span class="cw-flee-tag">${inDanger ? 'Retreat' : 'Safe'}</span><span class="cw-main"><span class="cw-lbl">Flee</span><span class="cw-ic">${uiIcon('flee_boots', '🏃')}</span></span></span>
              </button>
            </div>
          </div>

          <div class="combat-buff-strip">
            <button class="cw-buff-btn" data-action="drink-pot-eff" data-eff="combat" ${combatPotCount <= 0 ? 'disabled' : ''}>${uiIcon('boost_combat_low', '🔥')}<span class="cw-buff-lbl">Combat</span><span class="cw-buff-cnt">${combatPotCount}</span></button>
            <button class="cw-buff-btn" data-action="drink-pot-eff" data-eff="skill_boost" ${gatherPotCount <= 0 ? 'disabled' : ''}>${uiIcon('boost_gather_low', '🟢')}<span class="cw-buff-lbl">Gather</span><span class="cw-buff-cnt">${gatherPotCount}</span></button>
            <button class="cw-buff-btn" data-action="drink-pot-eff" data-eff="artisan_boost" ${artisanPotCount <= 0 ? 'disabled' : ''}>${uiIcon('boost_artisan_low', '🟣')}<span class="cw-buff-lbl">Artisan</span><span class="cw-buff-cnt">${artisanPotCount}</span></button>
            <button class="cw-buff-btn" data-action="drink-pot-eff" data-eff="rejuv" ${rejuvCount <= 0 ? 'disabled' : ''}>${uiIcon('heal_vial', '💖')}<span class="cw-buff-lbl">Rejuv</span><span class="cw-buff-cnt">${rejuvCount}</span></button>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // TOWN VIEWS (BASE CAMP, CRAFTER, APOTHECARY, BANK, MARKET, ALTAR, STATS)
  // ==========================================================================
  function renderTown() {
    const state = DH.State.get();
    const tab = state.ui.townTab;

    const actionBanner = state.townAction ? renderTownActionProgress(state.townAction) : '';

    let view = '';
    if (tab === 'townhall') view = renderCampfireHub();
    else if (tab === 'expedition') view = renderExpeditionPrep();
    else if (tab === 'crafter') view = renderArtificerView();
    else if (tab === 'apothecary') view = renderApothecaryView();
    else if (tab === 'kitchen') view = renderCampKitchenView();
    else if (tab === 'garden') view = renderCampGardenView();
    else if (tab === 'contracts') view = renderCampContractsView();
    else if (tab === 'loadout') view = renderTownBankShell('loadout');
    else if (tab === 'bank') view = renderTownBankShell('bank');
    else if (tab === 'market') view = renderMerchantShell('market');
    else if (tab === 'rewards') view = renderMerchantShell('rewards');
    else if (tab === 'altar') view = renderTownAltar();
    else view = renderStatsAndSkillsView(false);

    return actionBanner + view;
  }

  function renderTownActionProgress(act) {
    const pct = Math.min(100, (act.progress / Math.max(0.1, act.duration)) * 100);
    return `
      <div class="action-progress-card" id="live-town-action">
        <div class="card-header" style="margin-bottom:5px">
          <div class="card-title">${act.icon} Crafting ${esc(act.name)} (${act.duration.toFixed(1)}s)</div>
          <button class="btn btn-xs btn-danger" data-action="cancel-craft">Stop</button>
        </div>
        <div class="bar-track" style="height:8px">
          <div id="live-town-fill" class="bar-fill bar-action" style="width:${pct.toFixed(1)}%"></div>
        </div>
      </div>
    `;
  }

  const CAMP_HUB_SVGS = {
    monolith: `<svg viewBox="0 0 48 48" class="cm-svg" aria-hidden="true">
      <path d="M16 40 L19 10 L24 6 L29 10 L32 40 Z" fill="#5D6770" stroke="#0D131A" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M19 10 L24 6 L25 40 L16 40 Z" fill="#737E88" opacity="0.55"/>
      <path d="M24 16 L28 21 L24 26 L20 21 Z M24 26 L28 31 L24 36 L20 31 Z" fill="none" stroke="#F0BE69" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="24" cy="40" rx="11" ry="3" fill="#2E362E" stroke="#0D131A" stroke-width="1.5"/>
    </svg>`,
    artificer: `<svg viewBox="0 0 48 48" class="cm-svg" aria-hidden="true">
      <path d="M11 26 L37 26 L33 32 L30 32 L33 39 L15 39 L18 32 L14 32 Z" fill="#5D6770" stroke="#0D131A" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M6 26 L13 26 L14 31 L8 29 Z" fill="#7E8A94" stroke="#0D131A" stroke-width="2" stroke-linejoin="round"/>
      <line x1="18" y1="22" x2="31" y2="9" stroke="#8C5A32" stroke-width="3.6" stroke-linecap="round"/>
      <rect x="24" y="6" width="12" height="7" rx="1.5" transform="rotate(42 30 9.5)" fill="#8B96A1" stroke="#0D131A" stroke-width="2"/>
    </svg>`,
    apothecary: `<svg viewBox="0 0 48 48" class="cm-svg" aria-hidden="true">
      <path d="M16 11 L21 11 L21 18 L27 29 C29 33 26 38 21 38 L15 38 C10 38 7 33 9 29 L15 18 L15 11 Z" fill="#3B4E63" stroke="#0D131A" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M10.5 29 C14 27 22 27 25.5 29 C27.2 32.5 25 36.2 21 36.2 L15 36.2 C11 36.2 8.8 32.5 10.5 29 Z" fill="#8B5CF6"/>
      <circle cx="15.5" cy="31.5" r="1.8" fill="#C4B5FD"/>
      <rect x="14" y="8" width="8" height="3.5" rx="1" fill="#A16207" stroke="#0D131A" stroke-width="1.6"/>
      <path d="M27 28 L41 28 C40 35 37 38 34 38 C31 38 28 35 27 28 Z" fill="#8A9298" stroke="#0D131A" stroke-width="2" stroke-linejoin="round"/>
      <line x1="33" y1="28" x2="39" y2="18" stroke="#C0C7CC" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`,
    kitchen: `<svg viewBox="0 0 48 48" class="cm-svg" aria-hidden="true">
      <path d="M12 20 L36 20 C37 31 33 36 24 36 C15 36 11 31 12 20 Z" fill="#2A323A" stroke="#0D131A" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="24" cy="20" rx="12.5" ry="3.8" fill="#D9822B" stroke="#0D131A" stroke-width="1.8"/>
      <path d="M18 14 C17 11 19 9 18 7 M24 13 C23 10 25 8 24 6 M30 14 C29 11 31 9 30 7" fill="none" stroke="#E5E7EB" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
      <path d="M18 39 C19 35 22 34 24 39 C26 34 29 35 30 39 Z" fill="#F97316"/>
      <circle cx="24" cy="39" r="3" fill="#FACC15"/>
    </svg>`,
    garden: `<svg viewBox="0 0 48 48" class="cm-svg" aria-hidden="true">
      <path d="M8 29 L24 21 L40 29 L24 38 Z" fill="#4B3423" stroke="#0D131A" stroke-width="2" stroke-linejoin="round"/>
      <path d="M8 29 L24 38 L24 41 L8 32 Z M40 29 L24 38 L24 41 L40 32 Z" fill="#6E4E34" stroke="#0D131A" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M24 28 L24 15 M24 22 C19 20 17 16 18 13 C22 14 24 17 24 22 Z M24 20 C29 18 31 14 30 11 C26 12 24 15 24 20 Z" fill="#4ADE80" stroke="#0D131A" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="16" cy="28" r="3" fill="#22C55E" stroke="#0D131A" stroke-width="1.4"/>
      <circle cx="32" cy="28" r="3" fill="#22C55E" stroke="#0D131A" stroke-width="1.4"/>
    </svg>`,
    contracts: `<svg viewBox="0 0 48 48" class="cm-svg" aria-hidden="true">
      <rect x="8" y="10" width="32" height="25" rx="2" fill="#6D4A2E" stroke="#0D131A" stroke-width="2.2"/>
      <rect x="11" y="13" width="26" height="19" rx="1" fill="#46301D"/>
      <rect x="14" y="15" width="9" height="12" rx="0.8" fill="#E8D8B8" stroke="#0D131A" stroke-width="1.2"/>
      <rect x="25" y="16" width="10" height="13" rx="0.8" fill="#DFCAA4" stroke="#0D131A" stroke-width="1.2"/>
      <line x1="16" y1="19" x2="21" y2="19" stroke="#7A6248" stroke-width="1.2"/>
      <line x1="16" y1="22" x2="21" y2="22" stroke="#7A6248" stroke-width="1.2"/>
      <line x1="27" y1="20" x2="33" y2="20" stroke="#7A6248" stroke-width="1.2"/>
      <circle cx="30" cy="26" r="2.2" fill="#C04848"/>
      <line x1="14" y1="35" x2="14" y2="41" stroke="#5A3C24" stroke-width="3" stroke-linecap="round"/>
      <line x1="34" y1="35" x2="34" y2="41" stroke="#5A3C24" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  };

  function renderCampfireHub() {
    const state = DH.State.get();
    const activeBlessing = DH.Data.ALTAR_BLESSINGS.find((b) => b.id === state.altarBlessing);
    const gardenReady = DH.State.getGardenReadyCount();
    const contractsReady = DH.State.getReadyContractsCount ? DH.State.getReadyContractsCount() : 0;

    // Live Monolith upgrade availability
    let canUpgradeMonolith = false;
    for (const b of DH.Data.ALTAR_BLESSINGS || []) {
      const t = DH.State.getBlessingTier(b.id);
      if (t < (b.maxTier || 5) && state.gold >= DH.State.getBlessingUpgradeCost(b.id)) {
        canUpgradeMonolith = true;
        break;
      }
    }
    if (!canUpgradeMonolith) {
      for (const c of DH.Data.RING_CLASSES || []) {
        const t = (state.ringTiers && state.ringTiers[c.id]) || 0;
        if (t < (c.maxTier || (DH.Balance.relics && DH.Balance.relics.maxTier) || 10) && state.tokens >= DH.State.getRingUpgradeCost(c.id)) {
          canUpgradeMonolith = true;
          break;
        }
      }
    }

    // Live Artisan level & active craft station
    const artLvl = DH.State.getSkillLevel('artisan');
    let craftingTab = null;
    if (state.townAction && state.townAction.recipeId) {
      const rId = String(state.townAction.recipeId);
      if (/^pot_|^runes_|wand|staff|robe|hood|cowl|mage/i.test(rId)) craftingTab = 'apothecary';
      else if (/^food_|^meal_|cook/i.test(rId)) craftingTab = 'kitchen';
      else craftingTab = 'crafter';
    }

    // Live Garden counts
    const g = state.garden || {};
    const gardenActive = (Array.isArray(g.plots) ? g.plots.filter(Boolean).length : 0) + (g.treePlot ? 1 : 0) + (g.tree2Plot ? 1 : 0);
    const gardenTotal = (g.unlockedPlots || 1) + (g.treeUnlocked ? 1 : 0) + (g.tree2Unlocked ? 1 : 0);

    // Live Contract counts
    const board = DH.Dungeon.ensureContractsState ? DH.Dungeon.ensureContractsState() : { active: [] };
    const rankInfo = DH.Dungeon.getGuildRankInfo ? DH.Dungeon.getGuildRankInfo() : { maxActive: 1 };
    const activeContracts = Array.isArray(board.active) ? board.active.length : 0;
    const maxContracts = rankInfo.maxActive || 1;

    const nodes = [
      {
        id: 'monolith',
        tab: 'altar',
        name: 'Monolith',
        pill: canUpgradeMonolith ? 'Can Upgrade' : 'Blessings & Relic',
        pillCls: canUpgradeMonolith ? 'is-alert' : '',
      },
      {
        id: 'artificer',
        tab: 'crafter',
        name: 'Artificer',
        pill: craftingTab === 'crafter' ? 'Crafting…' : `Lv. ${artLvl}`,
        pillCls: craftingTab === 'crafter' ? 'is-alert' : '',
      },
      {
        id: 'apothecary',
        tab: 'apothecary',
        name: 'Apothecary',
        pill: craftingTab === 'apothecary' ? 'Crafting…' : `Lv. ${artLvl}`,
        pillCls: craftingTab === 'apothecary' ? 'is-alert' : '',
      },
      {
        id: 'kitchen',
        tab: 'kitchen',
        name: 'Camp Kitchen',
        pill: craftingTab === 'kitchen' ? 'Crafting…' : `Lv. ${artLvl}`,
        pillCls: craftingTab === 'kitchen' ? 'is-alert' : '',
      },
      {
        id: 'garden',
        tab: 'garden',
        name: 'Camp Garden',
        pill: gardenReady > 0 ? `${gardenReady} Ready!` : `${gardenActive}/${gardenTotal} Active`,
        pillCls: gardenReady > 0 ? 'is-ready' : '',
      },
      {
        id: 'contracts',
        tab: 'contracts',
        name: 'Contracts',
        pill: contractsReady > 0 ? `${contractsReady} Claimable` : `${activeContracts}/${maxContracts} Active`,
        pillCls: contractsReady > 0 ? 'is-alert' : '',
      },
    ];

    const nodesHtml = nodes.map((n) => `
      <button type="button" class="camp-medallion-btn ${n.pillCls}" data-action="town-tab" data-tab="${n.tab}">
        <img class="camp-medallion-img" src="assets/camp-${n.id}.png" alt="" draggable="false" />
        <span class="camp-medallion-name">${n.name}</span>
        <span class="camp-medallion-pill ${n.pillCls}">${n.pill}</span>
      </button>
    `).join('');

    return `
      <div class="split-single">
        <div class="card card-themed camp-hub-card">
          <div class="card-header" style="margin-bottom:8px">
            <div class="card-title">${uiIcon('blazer', '🔥')} Campfire — Quick Access</div>
            ${activeBlessing ? `<span class="chip chip-accent">${activeBlessing.icon} ${activeBlessing.name}</span>` : ''}
          </div>
          <div class="camp-clearing-stage">
            <div class="camp-clearing-ember" aria-hidden="true"></div>
            <div class="camp-clearing-nodes">${nodesHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCampContractsView() {
    const state = DH.State.get();
    const board = DH.Dungeon.ensureContractsState();
    const rankInfo = DH.Dungeon.getGuildRankInfo();
    const curR = rankInfo.cur;
    const nextR = rankInfo.next;
    const rankPct = nextR
      ? Math.min(100, Math.round(((rankInfo.completed - curR.req) / Math.max(1, nextR.req - curR.req)) * 100))
      : 100;
    const now = Date.now();
    const freeRefresh = now >= (board.nextFreeRefreshAt || 0);
    const rerollFee = Math.max(1, DH.State.getHighestUnlockedMaterialTier()) * DH.Balance.contracts.rerollFeePerTier;
    const remRefresh = Math.max(0, (board.nextFreeRefreshAt || 0) - now);

    const slotMeta = {
      harvest: { icon: '🌾', label: 'Harvest Contract', badge: '2.5× Coin Value' },
      artisan: { icon: '🔨', label: 'Artisan Order',    badge: 'Material Cache' },
      bounty:  { icon: '⚔️', label: 'Expedition Bounty', badge: 'Coins + Tokens' },
    };

    const maxActive = curR.maxActive || 1;
    const activeCount = DH.Dungeon.getActiveContractCount ? DH.Dungeon.getActiveContractCount() : 0;
    const canAcceptMore = activeCount < maxActive;

    const renderContractRow = (c, isActive) => {
      if (!c) return '';
      const meta = slotMeta[c.slot] || slotMeta.harvest;
      let cur = 0;
      let target = 1;
      let goalTxt = '';
      if (c.kind === 'deliver') {
        const it = DH.Data.ITEMS[c.reqItemId];
        cur = (state.bank && state.bank[c.reqItemId]) || 0;
        target = c.reqQty || 1;
        goalTxt = `${it ? it.icon : '📦'} ${Math.min(cur, target)}/${target} ${it ? it.name : c.reqItemId}`;
      } else {
        cur = c.progress || 0;
        target = c.target || 1;
        goalTxt = `${esc(c.title)} (${Math.min(cur, target)}/${target})`;
      }
      const ready = isActive && cur >= target;
      const pct = Math.min(100, Math.round((cur / Math.max(1, target)) * 100));
      const cacheTxt = (c.cache || []).map((drop) => {
        const it = DH.Data.ITEMS[drop.id];
        return `${drop.qty}× ${it ? it.name : drop.id}`;
      }).join(', ');
      const skillShort = c.xpSkill === 'dungeoneering' ? 'Exp' : (c.xpSkill === 'gathering' ? 'Gath' : 'Art');

      const actionBtnHtml = !isActive
        ? `<button class="btn btn-xs btn-primary contract-claim-btn" data-action="contract-accept" data-uid="${c.uid}" ${!canAcceptMore ? 'disabled title="Active contract limit reached"' : ''}>Accept</button>`
        : ready
          ? `<button class="btn btn-xs btn-success contract-claim-btn" data-action="contract-claim" data-uid="${c.uid}">${c.kind === 'deliver' ? 'Deliver' : 'Claim'}</button>`
          : `<div style="display:flex;align-items:center;gap:4px;flex-shrink:0"><span class="contract-pct-pill">${pct}%</span><button class="btn btn-xs" style="padding:3px 6px;min-width:0" data-action="contract-cancel" data-uid="${c.uid}" title="Cancel active contract (-1 Guild Rep)">✕</button></div>`;

      return `
        <div class="item-row contract-row ${ready ? 'is-ready' : ''} ${c.isElite ? 'is-elite' : ''}" style="flex-direction:column;align-items:stretch;gap:0;padding:8px 10px">
          <div class="contract-top">
            <div class="contract-emblem">${meta.icon}</div>
            <div class="contract-mid">
              <div class="contract-title">${c.isElite ? '★ ' : ''}${meta.label}${c.isElite ? ' <span class="badge chip-gold">2×</span>' : ''}</div>
              <div class="contract-goal ${ready ? 'text-pos' : ''}">${goalTxt}</div>
            </div>
            ${actionBtnHtml}
          </div>
          ${isActive ? `<div class="bar-track" style="height:5px;margin:6px 0"><div class="bar-fill ${ready ? 'bar-hp' : 'bar-xp'}" style="width:${pct}%"></div></div>` : '<div style="height:5px"></div>'}
          <div class="contract-rewards-line">
            <span class="text-gold">🪙 ${formatMoney(c.goldReward || 0)}</span>
            ${c.tokenReward > 0 ? `<span class="text-accent">🔮 +${c.tokenReward}</span>` : ''}
            ${c.xpReward > 0 ? `<span>+${c.xpReward} ${skillShort}</span>` : ''}
            ${cacheTxt ? `<span class="contract-cache-txt">🎁 ${cacheTxt}</span>` : ''}
          </div>
        </div>
      `;
    };

    const activeList = board.active || [];
    const availList = board.available || [];

    const activeBoxHtml = `
      <div class="card" style="padding:10px 12px">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">⚡ Active Contracts</div>
          <span class="badge ${activeList.length > 0 ? 'badge-clear' : ''}">${activeCount}/${maxActive} Slots</span>
        </div>
        ${activeList.length > 0
          ? `<div class="list-stack">${activeList.map((c) => renderContractRow(c, true)).join('')}</div>`
          : `<div class="card-sub" style="text-align:center;padding:6px 0">No active contracts — accept an order below!</div>`}
      </div>
    `;

    const availBoxHtml = `
      <div class="card" style="padding:10px 12px">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">📋 Available Orders</div>
          <span class="badge">${availList.length >= 6 ? 'Full (6/6)' : `${availList.length}/6`}</span>
        </div>
        <div class="list-stack">${availList.map((c) => renderContractRow(c, false)).join('')}</div>
      </div>
    `;

    const guildRanks = DH.Data.GUILD_RANKS || [];
    const autoEatByRank = {};
    ((DH.Balance && DH.Balance.combat && DH.Balance.combat.autoEatTiers) || []).forEach((t) => {
      if (t.step > 0 && t.guildRankReq) autoEatByRank[t.guildRankReq] = t;
    });
    const baseRefreshMin = (guildRanks[0] && guildRanks[0].refreshMin) || 5;
    const rankPerksListHtml = contractRankPerksOpen ? `
      <div class="rank-perks-list">
        ${guildRanks.map((r) => {
          const isUnlocked = curR.rank >= r.rank;
          const isCurrent = curR.rank === r.rank;
          const ae = autoEatByRank[r.rank];
          const perks = [`${r.maxActive} Slot${r.maxActive > 1 ? 's' : ''}`];
          if (r.coinBonus > 0) perks.push(`+${Math.round(r.coinBonus * 100)}% Coins`);
          if (r.refreshMin < baseRefreshMin) perks.push(`${r.refreshMin}m Refresh`);
          if (r.extraCache > 0) perks.push(`+${r.extraCache} Cache`);
          if (r.eliteChance > 0) perks.push(`${Math.round(r.eliteChance * 100)}% ★ Elite`);
          const statusIcon = isUnlocked ? '<span class="rank-perk-check">✓</span>' : `<span class="rank-perk-lock">${uiIcon('lock', '🔒')}</span>`;
          const reqTxt = r.req > 0 ? `${r.req}` : '0';
          return `
            <div class="rank-perk-row ${isCurrent ? 'is-current' : (isUnlocked ? 'is-unlocked' : 'is-locked')}">
              ${statusIcon}
              <span class="rank-perk-num">R${r.rank}</span>
              <span class="rank-perk-name">${r.name}</span>
              <span class="rank-perk-req">(${reqTxt})</span>
              <span class="rank-perk-desc">${perks.join(' • ')}</span>
              ${ae ? `<span class="rank-perk-pill">🍖 ${ae.name} (${ae.maxThresholdPct}%)</span>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    return `
      <div class="split-single">
        <div class="card card-themed" style="padding:10px 12px">
          <div class="card-header" style="margin-bottom:5px">
            <div>
              <div class="card-title">📜 Contract Board</div>
              <div class="card-sub">🏅 <strong>Rank ${curR.rank}/6: ${curR.name}</strong> • ${curR.perk}</div>
            </div>
            <button class="btn btn-xs ${freeRefresh ? 'btn-primary' : 'btn-gold'}" data-action="contract-refresh" ${(!freeRefresh && state.gold < rerollFee) ? 'disabled' : ''}>
              ${freeRefresh ? '🔄 Refresh' : `🔄 ${formatMoneyText(rerollFee)}`}
            </button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin:2px 0 4px">
            <span class="card-sub">${nextR ? `Next: <strong>Rank ${nextR.rank} ${nextR.name}</strong>` : '★ <strong>Max Guild Rank!</strong>'}</span>
            <span class="card-sub"><strong>${rankInfo.completed}${nextR ? `/${nextR.req}` : ''}</strong>${!freeRefresh ? ` • Free in ${formatRemainSec(remRefresh)}` : ''}</span>
          </div>
          <div class="bar-track" style="height:6px">
            <div class="bar-fill bar-xp" style="width:${rankPct}%"></div>
          </div>
          <button type="button" class="rank-perks-toggle ${contractRankPerksOpen ? 'is-open' : ''}" data-action="contract-rank-perks-toggle" aria-expanded="${contractRankPerksOpen ? 'true' : 'false'}">
            <span>Rank Perks &amp; Unlocks</span>
            <span class="rank-perks-chevron">${contractRankPerksOpen ? '▴' : '▾'}</span>
          </button>
          ${rankPerksListHtml}
        </div>
        ${activeBoxHtml}
        ${availBoxHtml}
      </div>
    `;
  }

  function formatRemainSec(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}m ${r}s` : `${r}s`;
  }

  const FARM_PATCH_META = [
    { idx: 0, name: 'Allotment 1', sub: 'Fast Crops', icon: '🥕', seedKind: 'crop' },
    { idx: 1, name: 'Herb Patch',  sub: 'Herbal Flora', icon: '🌿', seedKind: 'herb' },
    { idx: 2, name: 'Allotment 2', sub: 'Mid-Tier Crops', icon: '🌾', seedKind: 'crop' },
    { idx: 3, name: 'Allotment 3', sub: 'Root & Herbs', icon: '🥔', seedKind: 'any' },
    { idx: 4, name: 'Herb Grove',  sub: 'High-Tier Flora', icon: '🌺', seedKind: 'herb' },
    { idx: 5, name: 'Grand Plot',  sub: 'Any Seed', icon: '🌻', seedKind: 'any' },
    { idx: 6, name: 'Elder Bed',   sub: 'Rich Crops', icon: '🎃', seedKind: 'crop' },
    { idx: 7, name: 'Mystic Plot', sub: 'Any Seed', icon: '🍄', seedKind: 'any' },
  ];

  function openGardenCompostSheet(focusPlotKey) {
    const state = DH.State.get();
    const g = state.garden || { compost: { compost_1: 0, compost_2: 0, compost_3: 0 }, plots: [null, null, null, null], treePlot: null };
    const orgCount = DH.Dungeon.getOrganicCountInStash();

    // If opened for a specific growing patch, show quick-apply picker first
    let applySection = '';
    const activePatches = [];
    for (let i = 0; i < (g.unlockedPlots || 1); i++) {
      if (g.plots && g.plots[i]) {
        activePatches.push({ key: String(i), name: (FARM_PATCH_META[i] && FARM_PATCH_META[i].name) || `Patch ${i + 1}`, plot: g.plots[i] });
      }
    }
    if (g.treeUnlocked && g.treePlot) {
      activePatches.push({ key: 'tree', name: 'Tree Patch', plot: g.treePlot });
    }
    if (g.tree2Unlocked && g.tree2Plot) {
      activePatches.push({ key: 'tree2', name: 'Elder Tree', plot: g.tree2Plot });
    }

    const filteredPatches = focusPlotKey !== undefined && focusPlotKey !== null
      ? activePatches.filter((p) => p.key === String(focusPlotKey))
      : activePatches;

    if (filteredPatches.length > 0) {
      const patchRows = filteredPatches.map((ap) => {
        const seed = DH.Data.ITEMS[ap.plot.seedId];
        const out = seed ? DH.Data.ITEMS[seed.yieldId] : null;
        const curC = ap.plot.compostId ? DH.Data.COMPOST_DEFS.find((c) => c.id === ap.plot.compostId) : null;
        const btns = DH.Data.COMPOST_DEFS.map((c) => {
          const owned = (g.compost && g.compost[c.id]) || 0;
          const blocked = owned <= 0 || (curC && curC.yieldBonus >= c.yieldBonus);
          return `<button class="btn btn-xs ${!blocked ? 'btn-success' : ''}" data-action="garden-apply-compost" data-plot="${ap.key}" data-id="${c.id}" ${blocked ? 'disabled' : ''}>${c.icon} +${Math.round(c.yieldBonus * 100)}% (${owned})</button>`;
        }).join('');
        return `
          <div class="item-row" style="flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <div class="item-title">${out ? out.icon : '🌱'} ${ap.name} — ${out ? out.name : ap.plot.seedId}</div>
              <span class="badge ${curC ? 'badge-clear' : ''}">${curC ? `${curC.icon} +${Math.round(curC.yieldBonus * 100)}%` : 'No Compost'}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">${btns}</div>
          </div>
        `;
      }).join('');
      applySection = `
        <div class="card-sub" style="margin-bottom:6px"><strong>🌱 Apply Compost to Growing Patches:</strong></div>
        <div class="list-stack" style="margin-bottom:12px">${patchRows}</div>
      `;
    } else if (focusPlotKey === undefined || focusPlotKey === null) {
      applySection = `<div class="card-sub" style="margin-bottom:10px">Tip: Select Compost when planting a seed, or tap <strong>🪣 Add Compost</strong> on any growing patch.</div>`;
    }

    const rows = DH.Data.COMPOST_DEFS.map((c) => {
      const owned = (g.compost && g.compost[c.id]) || 0;
      const canMake = orgCount >= c.matQty;
      return `
        <div class="item-row">
          <div class="item-left">
            <div class="item-ic">${c.icon}</div>
            <div style="min-width:0">
              <div class="item-title">${c.name} <span class="badge">Owned: ${owned}</span></div>
              <div class="item-meta">${c.desc} • Uses ${c.matQty} Herbs/Crops</div>
            </div>
          </div>
          <button class="btn btn-xs btn-success" data-action="garden-make-compost" data-id="${c.id}" ${!canMake ? 'disabled' : ''}>Brew</button>
        </div>
      `;
    }).join('');
    openSheet(`${uiIcon('compost_bucket', '🪣')} Compost Bin`, `
      ${applySection}
      <div class="card-sub" style="margin-bottom:6px"><strong>Brew Compost</strong> — Herbs &amp; Crops in Strongbox: <strong>${orgCount}</strong></div>
      <div class="list-stack">${rows}</div>
    `);
  }

  function openGardenPlantSheet(plotKey) {
    const state = DH.State.get();
    const g = state.garden || { compost: { compost_1: 0, compost_2: 0, compost_3: 0 }, selectedCompost: 'none', wellTier: 0 };
    const isTree = plotKey === 'tree' || plotKey === 'tree2';
    const meta = isTree
      ? { name: plotKey === 'tree2' ? 'Elder Tree Patch' : 'Central Tree Patch', icon: '🌳', seedKind: 'tree' }
      : (FARM_PATCH_META[Number(plotKey)] || FARM_PATCH_META[0]);
    const gathLvl = DH.State.getSkillLevel('gathering');
    const wellDef = DH.Data.GARDEN_WELL_TIERS[g.wellTier || 0] || DH.Data.GARDEN_WELL_TIERS[0];

    const matchingSeeds = Object.keys(state.bank)
      .filter((id) => {
        if ((state.bank[id] || 0) <= 0) return false;
        const it = DH.Data.ITEMS[id];
        if (!it || it.category !== 'seed') return false;
        if (isTree) return it.seedType === 'tree';
        if (it.seedType === 'tree') return false;
        if (meta.seedKind === 'herb') return it.seedType === 'herb';
        if (meta.seedKind === 'crop') return it.seedType === 'crop';
        return true;
      })
      .map((id) => DH.Data.ITEMS[id]);

    let curComp = g.selectedCompost || 'none';
    if (curComp !== 'none' && ((g.compost && g.compost[curComp]) || 0) <= 0) {
      curComp = 'none';
      if (state.garden) state.garden.selectedCompost = 'none';
    }
    const activeCompDef = curComp !== 'none' ? DH.Data.COMPOST_DEFS.find((c) => c.id === curComp) : null;
    const compostPills = [
      `<button type="button" class="filter-pill ${curComp === 'none' ? 'active' : ''}" data-action="garden-select-compost" data-plot="${plotKey}" data-id="none">None</button>`,
      ...DH.Data.COMPOST_DEFS.map((c) => {
        const cnt = (g.compost && g.compost[c.id]) || 0;
        return `<button type="button" class="filter-pill ${curComp === c.id ? 'active' : ''}" data-action="garden-select-compost" data-plot="${plotKey}" data-id="${c.id}" ${cnt <= 0 ? 'disabled style="opacity:0.4"' : ''}>${c.icon} ${c.name} (+${Math.round(c.yieldBonus * 100)}%) <span class="filter-cnt">${cnt}</span></button>`;
      }),
    ].join('');

    const selSeed = matchingSeeds.find((s) => s.id === state.ui.selectedPlantSeedId)
      || matchingSeeds.find((s) => gathLvl >= (s.req || 1))
      || matchingSeeds[0]
      || null;

    let previewHtml = '';
    if (selSeed) {
      const qty = state.bank[selSeed.id] || 0;
      const out = DH.Data.ITEMS[selSeed.yieldId];
      const adjSec = DH.Dungeon.getGardenGrowSec(selSeed);
      const timeTxt = wellDef.speedCut > 0 ? `${selSeed.growSec}s → <strong>${adjSec}s</strong>` : `<strong>${adjSec}s</strong>`;
      const canPlant = gathLvl >= (selSeed.req || 1);
      const compTag = activeCompDef ? ` • <span class="text-pos">${activeCompDef.icon} +${Math.round(activeCompDef.yieldBonus * 100)}%</span>` : '';
      previewHtml = `
        <div class="inline-inspect-bar plant-preview-bar">
          <div class="plant-preview-left">
            <div class="plant-preview-ic">${itemIcon(selSeed.yieldId || selSeed.id)}</div>
            <div class="plant-preview-meta">
              <div class="plant-preview-title">
                <span>${esc(out ? out.name : selSeed.name)}</span>
                <span class="badge">×${qty}</span>
              </div>
              <div class="plant-preview-sub">Gath Lv.${selSeed.req || 1} • ⏱ ${timeTxt}${compTag}</div>
            </div>
          </div>
          <button type="button" class="btn btn-xs btn-success plant-cta-btn" data-action="garden-plant" data-plot="${plotKey}" data-seed="${selSeed.id}" ${!canPlant ? 'disabled' : ''}>Plant</button>
        </div>
      `;
    }

    const seedGridHtml = matchingSeeds.length > 0
      ? `<div class="plant-seed-grid">${matchingSeeds.map((s) => {
          const qty = state.bank[s.id] || 0;
          const out = DH.Data.ITEMS[s.yieldId];
          const adjSec = DH.Dungeon.getGardenGrowSec(s);
          const canPlant = gathLvl >= (s.req || 1);
          const isSel = selSeed && selSeed.id === s.id;
          return `
            <button type="button" class="merchant-buy-tile plant-seed-tile ${isSel ? 'selected' : ''} ${!canPlant ? 'is-locked' : ''}" data-action="garden-select-seed" data-plot="${plotKey}" data-seed="${s.id}" title="${esc(out ? out.name : s.name)} (×${qty}) • ${adjSec}s">
              ${s.tier ? `<span class="loadout-tile-tier">T${s.tier}</span>` : ''}
              <span class="merchant-tile-stock">×${qty > 999 ? Math.floor(qty / 1000) + 'k' : qty}</span>
              <span class="merchant-tile-ic">${itemIcon(s.yieldId || s.id)}</span>
              <span class="merchant-tile-price ${!canPlant ? 'is-locked' : ''}">${adjSec}s</span>
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">No matching ${isTree ? 'Tree Acorns' : (meta.seedKind === 'herb' ? 'Herb Seeds' : 'Crop Seeds')} in Strongbox. Forage patches, chop trees, or fight monsters in Dungeons to find seeds!</div>`;

    openSheet(`${meta.icon} Plant in ${meta.name}`, `
      <div class="filter-strip is-scrollable plant-compost-strip">${compostPills}</div>
      ${previewHtml}
      ${seedGridHtml}
    `);
  }

  function renderCampGardenView() {
    const state = DH.State.get();
    const g = state.garden || { unlockedPlots: 1, treeUnlocked: false, tree2Unlocked: false, wellTier: 0, scarecrowTier: 0, compost: { compost_1: 0, compost_2: 0, compost_3: 0 }, plots: [null, null, null, null, null, null, null, null], treePlot: null, tree2Plot: null };
    const now = Date.now();
    const readyCount = DH.State.getGardenReadyCount();
    const wellDef = DH.Data.GARDEN_WELL_TIERS[g.wellTier || 0] || DH.Data.GARDEN_WELL_TIERS[0];
    const nextWell = DH.Data.GARDEN_WELL_TIERS[(g.wellTier || 0) + 1] || null;
    const scDef = DH.Data.GARDEN_SCARECROW_TIERS[g.scarecrowTier || 0] || DH.Data.GARDEN_SCARECROW_TIERS[0];
    const nextSc = DH.Data.GARDEN_SCARECROW_TIERS[(g.scarecrowTier || 0) + 1] || null;
    const totalCompost = ((g.compost && g.compost.compost_1) || 0) + ((g.compost && g.compost.compost_2) || 0) + ((g.compost && g.compost.compost_3) || 0);
    const gathLvl = DH.State.getSkillLevel('gathering');
    const sickle = DH.State.getActiveToolForDiscipline('foraging');
    const hatchet = DH.State.getActiveToolForDiscipline('woodcutting');

    // Clean vector SVG icons (consistent 1.8px stroke, aria-hidden)
    const SVG = {
      sprout: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V11"/><path d="M12 11C12 7 8.5 4 4 4c0 4.5 3 7 8 7Z"/><path d="M12 14c0-3.5 3-6 7.5-6 0 4-2.5 6-7.5 6Z"/></svg>`,
      lock: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
      drop: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5C12 3.5 6 10.2 6 14.5a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z"/></svg>`,
      compost: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16l-1.5 13h-13L4 7Z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/><path d="M9 13h6"/></svg>`,
      shield: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3Z"/><path d="M9.5 12.2l1.8 1.8 3.5-3.8"/></svg>`,
      steward: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10h12l-1 9H7l-1-9Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/><path d="M4 10h16"/></svg>`,
      clock: `<svg class="farm-svg farm-svg-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
      tree: `<svg class="farm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21v-6"/><path d="M12 3l6 7h-3l4 5H5l4-5H6l6-7Z"/></svg>`,
      harvest: `<svg class="farm-svg farm-svg-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>`,
    };

    const countSeedsByKind = (kind) => Object.keys(state.bank || {}).reduce((sum, id) => {
      const qty = state.bank[id] || 0;
      if (qty <= 0) return sum;
      const it = DH.Data.ITEMS[id];
      if (!it || it.category !== 'seed') return sum;
      if (kind === 'tree' && it.seedType === 'tree') return sum + qty;
      if (kind === 'herb' && it.seedType === 'herb') return sum + qty;
      if (kind === 'crop' && it.seedType === 'crop') return sum + qty;
      return sum;
    }, 0);

    const cropSeedCount = countSeedsByKind('crop');
    const herbSeedCount = countSeedsByKind('herb');
    const treeSeedCount = countSeedsByKind('tree');
    const activePlotsCount = g.plots.filter(Boolean).length + (g.treePlot ? 1 : 0) + (g.tree2Plot ? 1 : 0);
    const totalUnlockedCount = (g.unlockedPlots || 1) + (g.treeUnlocked ? 1 : 0) + (g.tree2Unlocked ? 1 : 0);

    const renderTierPips = (tier, max = 3) => {
      let html = '<span class="farm-tier-pips" aria-label="Tier ' + tier + ' of ' + max + '">';
      for (let t = 1; t <= max; t++) html += `<span class="farm-pip ${t <= tier ? 'is-on' : ''}"></span>`;
      return html + '</span>';
    };

    const hasMats = (mats) => !Array.isArray(mats) || mats.every((m) => ((state.bank && state.bank[m.id]) || 0) >= m.qty);
    const renderMatsLine = (mats) => {
      if (!Array.isArray(mats) || mats.length === 0) return '';
      const parts = mats.map((m) => {
        const it = DH.Data.ITEMS[m.id];
        const have = (state.bank && state.bank[m.id]) || 0;
        const ok = have >= m.qty;
        const shortName = it ? it.name.replace(/ Logs$| Ore$/i, '') : m.id;
        return `<span class="${ok ? 'text-pos' : 'text-neg'}" title="${it ? it.name : m.id}">${it ? it.icon : '📦'} ${have}/${m.qty} ${shortName}</span>`;
      });
      return `<div class="farm-plot-sub" style="display:flex;flex-wrap:wrap;gap:4px 8px;line-height:1.25">${parts.join('')}</div>`;
    };

    const renderCornerPlot = (meta) => {
      const i = meta.idx;
      const kindCls = meta.seedKind === 'herb' ? 'is-herb' : 'is-allotment';
      if (i >= g.unlockedPlots) {
        const isNext = i === g.unlockedPlots;
        const cost = DH.Data.GARDEN_PLOT_COSTS[i] || 8000;
        const req = (DH.Data.GARDEN_PLOT_REQS && DH.Data.GARDEN_PLOT_REQS[i]) || 1;
        const mats = (DH.Data.GARDEN_PLOT_MATS && DH.Data.GARDEN_PLOT_MATS[i]) || [];
        const canUnlock = gathLvl >= req && state.gold >= cost && hasMats(mats);
        return `
          <div class="garden-plot ${kindCls} is-locked">
            <div class="garden-plot-top">
              <span class="farm-plot-label">${SVG.lock} ${meta.name}</span>
              <span class="farm-seed-pill ${gathLvl >= req ? 'has-seeds' : ''}">Lv.${req}</span>
            </div>
            <div class="farm-plot-sub">${meta.sub}</div>
            ${isNext ? renderMatsLine(mats) : ''}
            ${isNext
              ? `<button class="btn btn-xs btn-gold farm-btn" data-action="garden-unlock-plot" ${!canUnlock ? 'disabled' : ''}>${gathLvl < req ? `Gath Lv.${req} • ${formatMoneyText(cost)}` : `Unlock (${formatMoneyText(cost)})`}</button>`
              : `<div class="farm-locked-hint">Unlock Plot ${i} first • ${formatMoneyText(cost)}</div>`}
          </div>
        `;
      }

      const p = g.plots[i];
      if (!p) {
        const availSeeds = meta.seedKind === 'herb'
          ? herbSeedCount
          : (meta.seedKind === 'any' ? herbSeedCount + cropSeedCount : cropSeedCount);
        return `
          <div class="garden-plot ${kindCls} is-empty">
            <div class="garden-plot-top">
              <span class="farm-plot-label">${meta.name}</span>
              <span class="farm-seed-pill ${availSeeds > 0 ? 'has-seeds' : ''}">${availSeeds > 0 ? `${availSeeds} seeds` : 'No seeds'}</span>
            </div>
            <div class="farm-empty-bed">
              <span class="farm-medallion is-empty-ic" aria-hidden="true">${meta.icon}</span>
              <span class="farm-plot-sub">${meta.sub}</span>
            </div>
            <button class="btn btn-xs btn-primary farm-btn" data-action="garden-open-plant" data-plot="${i}">
              ${SVG.sprout} Plant Seed
            </button>
          </div>
        `;
      }

      const seed = DH.Data.ITEMS[p.seedId];
      const out = seed ? DH.Data.ITEMS[seed.yieldId] : null;
      const totalMs = Math.max(1000, p.readyAt - p.plantedAt);
      const remMs = Math.max(0, p.readyAt - now);
      const pct = Math.min(100, Math.max(0, ((totalMs - remMs) / totalMs) * 100));
      const isReady = remMs <= 0;
      const cDef = p.compostId ? DH.Data.COMPOST_DEFS.find((c) => c.id === p.compostId) : null;

      return `
        <div class="garden-plot ${kindCls} ${isReady ? 'is-ready' : 'is-growing'}">
          <div class="garden-plot-top">
            <span class="farm-plot-label">${meta.name}</span>
            <span class="farm-timer-pill ${isReady ? 'is-ready' : ''}" id="live-garden-txt-${i}">${isReady ? 'Ready!' : formatRemainSec(remMs)}</span>
          </div>
          <div class="farm-crop-row">
            <span class="farm-medallion ${isReady ? 'is-ready' : ''}" aria-hidden="true">${out ? out.icon : '🌿'}</span>
            <div class="farm-crop-info">
              <div class="farm-crop-name">${out ? out.name : p.seedId}</div>
              <div class="farm-plot-sub">${cDef ? `${cDef.name} (+${Math.round(cDef.yieldBonus * 100)}%)` : (isReady ? 'Ready to collect' : 'Growing…')}</div>
            </div>
          </div>
          <div class="bar-track farm-bar">
            <div id="live-garden-fill-${i}" class="bar-fill ${isReady ? 'bar-hp' : 'bar-action'}" style="width:${pct.toFixed(1)}%"></div>
          </div>
          ${isReady
            ? `<button class="btn btn-xs btn-success farm-btn" data-action="garden-harvest" data-plot="${i}">${SVG.harvest} Harvest</button>`
            : (!cDef && totalCompost > 0
                ? `<button class="btn btn-xs farm-btn" data-action="garden-open-compost" data-plot="${i}">${uiIcon('compost_bucket', '🪣')} Add Compost</button>`
                : ``)}
        </div>
      `;
    };

    const TREE_R = 72;
    const TREE_CIRC = 2 * Math.PI * TREE_R;
    const renderTreeCircle = (treeKey) => {
      const isTree2 = treeKey === 'tree2';
      const tUnlocked = isTree2 ? g.tree2Unlocked : g.treeUnlocked;
      const tp = isTree2 ? g.tree2Plot : g.treePlot;
      const tTitle = isTree2 ? 'Elder Tree' : 'Tree Patch';
      if (!tUnlocked) {
        const tCost = isTree2 ? (DH.Data.GARDEN_TREE2_COST || 350000) : (DH.Data.GARDEN_TREE_COST || 20000);
        const tReq = isTree2 ? (DH.Data.GARDEN_TREE2_REQ || 70) : (DH.Data.GARDEN_TREE_REQ || 15);
        const tMats = isTree2 ? (DH.Data.GARDEN_TREE2_MATS || []) : (DH.Data.GARDEN_TREE_MATS || []);
        const canTree = gathLvl >= tReq && state.gold >= tCost && hasMats(tMats);
        return `
          <div class="farm-tree-circle is-locked">
            <div class="farm-tree-ring-svg" aria-hidden="true">
              <svg viewBox="0 0 156 156"><circle class="farm-ring-track" cx="78" cy="78" r="${TREE_R}" stroke-dasharray="6 5"/></svg>
            </div>
            <div class="farm-tree-inner">
              <span class="farm-tree-ic-locked">${SVG.lock}</span>
              <div class="farm-tree-title">${tTitle}</div>
              <div class="farm-plot-sub">Gath Lv.${tReq} • ${formatMoneyText(tCost)}</div>
              <div class="farm-plot-sub" style="font-size:10px;text-align:center;line-height:1.2">${tMats.map((m) => { const it = DH.Data.ITEMS[m.id]; const have = (state.bank && state.bank[m.id]) || 0; return `<span class="${have >= m.qty ? 'text-pos' : 'text-neg'}">${it ? it.icon : ''}${have}/${m.qty}</span>`; }).join(' ')}</div>
              <button class="btn btn-xs btn-gold farm-tree-btn" data-action="garden-unlock-tree" data-plot="${treeKey}" ${!canTree ? 'disabled' : ''}>${gathLvl < tReq ? `Gath Lv.${tReq}` : `Unlock (${formatMoneyText(tCost)})`}</button>
            </div>
          </div>
        `;
      }
      if (!tp) {
        return `
          <div class="farm-tree-circle is-empty">
            <div class="farm-tree-ring-svg" aria-hidden="true">
              <svg viewBox="0 0 156 156"><circle class="farm-ring-track" cx="78" cy="78" r="${TREE_R}"/></svg>
            </div>
            <div class="farm-tree-inner">
              <span class="farm-medallion is-tree-ic" aria-hidden="true">🌳</span>
              <div class="farm-tree-title">${tTitle}</div>
              <span class="farm-seed-pill ${treeSeedCount > 0 ? 'has-seeds' : ''}">${treeSeedCount > 0 ? `${treeSeedCount} acorns` : 'No acorns'}</span>
              <button class="btn btn-xs btn-primary farm-tree-btn" data-action="garden-open-plant" data-plot="${treeKey}">${SVG.sprout} Plant</button>
            </div>
          </div>
        `;
      }
      const seed = DH.Data.ITEMS[tp.seedId];
      const out = seed ? DH.Data.ITEMS[seed.yieldId] : null;
      const totalMs = Math.max(1000, tp.readyAt - tp.plantedAt);
      const remMs = Math.max(0, tp.readyAt - now);
      const pct = Math.min(100, Math.max(0, ((totalMs - remMs) / totalMs) * 100));
      const isReady = remMs <= 0;
      const offset = TREE_CIRC * (1 - pct / 100);
      return `
        <div class="farm-tree-circle ${isReady ? 'is-ready' : 'is-growing'}">
          <div class="farm-tree-ring-svg" aria-hidden="true">
            <svg viewBox="0 0 156 156">
              <circle class="farm-ring-track" cx="78" cy="78" r="${TREE_R}"/>
              <circle id="live-garden-ring-${treeKey}" class="farm-ring-fill ${isReady ? 'is-ready' : ''}" cx="78" cy="78" r="${TREE_R}"
                      stroke-dasharray="${TREE_CIRC.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
            </svg>
          </div>
          <div class="farm-tree-inner">
            <span class="farm-medallion is-tree-ic ${isReady ? 'is-ready' : ''}" aria-hidden="true">🌳</span>
            <div class="farm-tree-title">${out ? out.name : tp.seedId}</div>
            <span class="farm-timer-pill ${isReady ? 'is-ready' : ''}" id="live-garden-txt-${treeKey}">${isReady ? 'Ready!' : formatRemainSec(remMs)}</span>
            <div id="live-garden-fill-${treeKey}" style="display:none;width:${pct.toFixed(1)}%"></div>
            ${isReady
              ? `<button class="btn btn-xs btn-success farm-tree-btn" data-action="garden-harvest" data-plot="${treeKey}">${SVG.harvest} Harvest</button>`
              : (!tp.compostId && totalCompost > 0
                  ? `<button class="btn btn-xs farm-tree-btn" data-action="garden-open-compost" data-plot="${treeKey}">${uiIcon('compost_bucket', '🪣')} Compost</button>`
                  : `<div class="farm-plot-sub">${tp.compostId ? `${uiIcon('compost_bucket', '🪣')} Composted` : 'Growing timber…'}</div>`)}
          </div>
        </div>
      `;
    };

    const renderCompassPlot = (meta, posCls) => {
      const i = meta.idx;
      const kindCls = meta.seedKind === 'herb' ? 'is-herb' : 'is-allotment';
      if (i >= g.unlockedPlots) {
        const isNext = i === g.unlockedPlots;
        const cost = DH.Data.GARDEN_PLOT_COSTS[i] || 8000;
        const req = (DH.Data.GARDEN_PLOT_REQS && DH.Data.GARDEN_PLOT_REQS[i]) || 1;
        const mats = (DH.Data.GARDEN_PLOT_MATS && DH.Data.GARDEN_PLOT_MATS[i]) || [];
        const canUnlock = gathLvl >= req && state.gold >= cost && hasMats(mats);
        if (isNext) {
          return `
            <button type="button" class="farm-rose-plot ${posCls} ${kindCls} is-locked is-next-unlock" data-action="garden-unlock-plot" ${!canUnlock ? 'disabled' : ''}>
              <div class="frp-head">
                <span class="frp-title">${SVG.lock} ${meta.name}</span>
                <span class="farm-seed-pill ${gathLvl >= req ? 'has-seeds' : ''}">Lv.${req}</span>
              </div>
              <div class="frp-sub">${formatMoneyText(cost)}</div>
              ${renderMatsLine(mats)}
            </button>
          `;
        }
        return `
          <div class="farm-rose-plot ${posCls} ${kindCls} is-locked">
            <div class="frp-head">
              <span class="frp-title">${SVG.lock} ${meta.name}</span>
            </div>
            <div class="frp-sub">Unlock Plot ${i}</div>
            <div class="frp-sub">${formatMoneyText(cost)}</div>
          </div>
        `;
      }

      const p = g.plots[i];
      if (!p) {
        const availSeeds = meta.seedKind === 'herb'
          ? herbSeedCount
          : (meta.seedKind === 'any' ? herbSeedCount + cropSeedCount : cropSeedCount);
        return `
          <button type="button" class="farm-rose-plot ${posCls} ${kindCls} is-empty" data-action="garden-open-plant" data-plot="${i}">
            <div class="frp-head">
              <span class="frp-title">${meta.name}</span>
            </div>
            <div class="frp-mid">
              <span class="farm-medallion is-empty-ic" aria-hidden="true">${meta.icon}</span>
              <span class="farm-seed-pill ${availSeeds > 0 ? 'has-seeds' : ''}">${availSeeds > 0 ? `${availSeeds} seeds` : 'No seeds'}</span>
            </div>
            <div class="frp-act">${SVG.sprout} Plant</div>
          </button>
        `;
      }

      const seed = DH.Data.ITEMS[p.seedId];
      const out = seed ? DH.Data.ITEMS[seed.yieldId] : null;
      const totalMs = Math.max(1000, p.readyAt - p.plantedAt);
      const remMs = Math.max(0, p.readyAt - now);
      const pct = Math.min(100, Math.max(0, ((totalMs - remMs) / totalMs) * 100));
      const isReady = remMs <= 0;
      const cDef = p.compostId ? DH.Data.COMPOST_DEFS.find((c) => c.id === p.compostId) : null;
      const canCompost = !isReady && !cDef && totalCompost > 0;
      const actionAttr = isReady
        ? `data-action="garden-harvest" data-plot="${i}"`
        : (canCompost ? `data-action="garden-open-compost" data-plot="${i}"` : '');

      return `
        <button type="button" class="farm-rose-plot ${posCls} ${kindCls} ${isReady ? 'is-ready' : 'is-growing'}" ${actionAttr} ${!actionAttr ? 'disabled' : ''}>
          <div class="frp-head">
            <span class="frp-title">${meta.name}</span>
            <span class="farm-timer-pill ${isReady ? 'is-ready' : ''}" id="live-garden-txt-${i}">${isReady ? 'Ready!' : formatRemainSec(remMs)}</span>
          </div>
          <div class="frp-mid">
            <span class="farm-medallion ${isReady ? 'is-ready' : ''}" aria-hidden="true">${out ? out.icon : '🌿'}</span>
            <span class="frp-crop">${out ? out.name : p.seedId}</span>
          </div>
          <div class="bar-track farm-bar">
            <div id="live-garden-fill-${i}" class="bar-fill ${isReady ? 'bar-hp' : 'bar-action'}" style="width:${pct.toFixed(1)}%"></div>
          </div>
          <div class="frp-act">${isReady ? `${SVG.harvest} Harvest` : (canCompost ? '🪣 +Compost' : (cDef ? `🪣 +${Math.round(cDef.yieldBonus * 100)}%` : 'Growing…'))}</div>
        </button>
      `;
    };

    const gardenTab = state.ui.gardenTab === 'courtyard2' ? 'courtyard2' : 'courtyard1';
    const gardenTabsHtml = `
      <div class="seg-row" style="margin-bottom:8px">
        <button class="seg-btn ${gardenTab === 'courtyard1' ? 'active' : ''}" data-action="garden-tab" data-tab="courtyard1"><span>🌱 Courtyard I</span><span class="seg-sub">Plots 1–4 + Tree</span></button>
        <button class="seg-btn ${gardenTab === 'courtyard2' ? 'active' : ''}" data-action="garden-tab" data-tab="courtyard2"><span>🌺 Courtyard II</span><span class="seg-sub">Plots 5–8 + Tree</span></button>
      </div>
    `;
    const sitePlanHtml = gardenTab === 'courtyard1'
      ? `
          <div class="farm-site-plan is-compass">
            <div class="farm-compass-stage">
              ${renderCompassPlot(FARM_PATCH_META[0], 'frp-nw')}
              ${renderCompassPlot(FARM_PATCH_META[1], 'frp-ne')}
              <div class="farm-compass-hub">${renderTreeCircle('tree')}</div>
              ${renderCompassPlot(FARM_PATCH_META[2], 'frp-sw')}
              ${renderCompassPlot(FARM_PATCH_META[3], 'frp-se')}
            </div>
          </div>
        `
      : `
          <div class="farm-site-plan is-compass">
            <div class="farm-compass-stage">
              ${renderCompassPlot(FARM_PATCH_META[4], 'frp-nw')}
              ${renderCompassPlot(FARM_PATCH_META[5], 'frp-ne')}
              <div class="farm-compass-hub">${renderTreeCircle('tree2')}</div>
              ${renderCompassPlot(FARM_PATCH_META[6], 'frp-sw')}
              ${renderCompassPlot(FARM_PATCH_META[7], 'frp-se')}
            </div>
          </div>
        `;

    return `
      <div class="split-single">
        <div class="card card-themed farm-root-card">
          <div class="farm-header">
            <div class="farm-header-title">
              <span class="farm-header-icon" aria-hidden="true">${SVG.sprout}</span>
              <div>
                <div class="card-title" style="line-height:1.15">Basecamp Farm Plot</div>
                <div class="farm-header-sub">${activePlotsCount}/${totalUnlockedCount} patches active${readyCount > 0 ? ` • <span class="text-pos">${readyCount} ready</span>` : ''}</div>
              </div>
            </div>
            <span class="chip chip-gold">🪙 ${formatMoney(state.gold)}</span>
          </div>

          ${gardenTabsHtml}

          <div class="farm-summary-strip">
            <span class="farm-stat-chip">${SVG.drop} ${wellDef.speedCut > 0 ? `-${Math.round(wellDef.speedCut * 100)}% Time` : 'Base Speed'}</span>
            <span class="farm-stat-chip">${SVG.shield} ${scDef.yieldBonus > 0 ? `+${Math.round(scDef.yieldBonus * 100)}% Yield` : 'No Ward'}</span>
            <span class="farm-stat-chip">${SVG.compost} ${totalCompost} Compost</span>
          </div>

          ${sitePlanHtml}

          <div class="farm-stations-label">Perimeter Support Stations</div>
          <div class="farm-perim-row">
            <div class="farm-station-card">
              <div class="farm-station-head">
                <span class="farm-station-ic is-amber" aria-hidden="true">${SVG.compost}</span>
                <div class="farm-station-meta">
                  <div class="farm-station-name">Compost Bin</div>
                  <div class="farm-plot-sub">${totalCompost} stored</div>
                </div>
              </div>
              <button class="btn btn-xs farm-btn" data-action="garden-open-compost">Open Bin</button>
            </div>

            <div class="farm-station-card">
              <div class="farm-station-head">
                <span class="farm-station-ic is-blue" aria-hidden="true">${SVG.drop}</span>
                <div class="farm-station-meta">
                  <div class="farm-station-name">Water Well ${renderTierPips(wellDef.tier, 3)}</div>
                  <div class="farm-plot-sub">${wellDef.speedCut > 0 ? `-${Math.round(wellDef.speedCut * 100)}% grow time` : 'Base grow speed'}</div>
                </div>
              </div>
              ${nextWell
                ? `${renderMatsLine(nextWell.mats)}<button class="btn btn-xs btn-gold farm-btn" data-action="garden-upgrade-well" ${(gathLvl < (nextWell.req || 1) || state.gold < nextWell.cost || !hasMats(nextWell.mats)) ? 'disabled' : ''}>${gathLvl < (nextWell.req || 1) ? `Gath Lv.${nextWell.req} • ${formatMoneyText(nextWell.cost)}` : `T${nextWell.tier} • ${formatMoneyText(nextWell.cost)}`}</button>`
                : `<div class="farm-max-pill">★ MAX (-30%)</div>`}
            </div>

            <div class="farm-station-card ${readyCount > 0 ? 'is-ready-station' : ''}">
              <div class="farm-station-head">
                <span class="farm-station-ic is-green" aria-hidden="true">${SVG.steward}</span>
                <div class="farm-station-meta">
                  <div class="farm-station-name">Farm Steward</div>
                  <div class="farm-plot-sub">${sickle.item ? 'Sickle T' + sickle.tier : 'No Sickle'} • ${hatchet.item ? 'Hatchet T' + hatchet.tier : 'No Hatchet'}</div>
                </div>
              </div>
              <div class="farm-steward-actions">
                <button class="btn btn-xs btn-success farm-btn" style="flex:1" data-action="garden-harvest-all" ${readyCount <= 0 ? 'disabled' : ''}>${SVG.harvest} Harvest All${readyCount > 0 ? ` (${readyCount})` : ''}</button>
                <button class="btn btn-xs farm-icon-btn" data-action="town-tab" data-tab="loadout" title="Open Toolbelt" aria-label="Open Toolbelt">${uiIcon('toolbelt', '🧰')}</button>
              </div>
            </div>

            <div class="farm-station-card">
              <div class="farm-station-head">
                <span class="farm-station-ic is-purple" aria-hidden="true">${SVG.shield}</span>
                <div class="farm-station-meta">
                  <div class="farm-station-name">Scarecrow ${renderTierPips(scDef.tier, 3)}</div>
                  <div class="farm-plot-sub">${scDef.yieldBonus > 0 ? `+${Math.round(scDef.yieldBonus * 100)}% yield • ${Math.round((DH.Balance.economy.baseSeedRecoveryChance + (scDef.seedReturnBonus || 0)) * 100)}% seed save` : `${Math.round(DH.Balance.economy.baseSeedRecoveryChance * 100)}% base seed save`}</div>
                </div>
              </div>
              ${nextSc
                ? `${renderMatsLine(nextSc.mats)}<button class="btn btn-xs btn-gold farm-btn" data-action="garden-upgrade-scarecrow" ${(gathLvl < (nextSc.req || 1) || state.gold < nextSc.cost || !hasMats(nextSc.mats)) ? 'disabled' : ''}>${gathLvl < (nextSc.req || 1) ? `Gath Lv.${nextSc.req} • ${formatMoneyText(nextSc.cost)}` : `T${nextSc.tier} • ${formatMoneyText(nextSc.cost)}`}</button>`
                : `<div class="farm-max-pill">★ MAX (+25% • 35% Seed)</div>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function isPackEligibleItem(itemId) {
    return !!(itemId && DH.Data.ITEMS[itemId] && (DH.Data.hasTag(itemId, 'consumable') || DH.Data.hasTag(itemId, 'ammo')));
  }

  function openPackSlotSheet(slotIdx, currentItemId) {
    const state = DH.State.get();
    const packLimit = DH.State.getPackStackLimit();
    const pack = state.dungeonPack || {};
    const curId = (currentItemId && pack[currentItemId] > 0 && DH.Data.ITEMS[currentItemId]) ? currentItemId : null;
    const curItem = curId ? DH.Data.ITEMS[curId] : null;
    const curQty = curId ? (pack[curId] || 0) : 0;
    const curBankQty = curId ? (state.bank[curId] || 0) : 0;
    const canAdd = curId ? Math.min(curBankQty, Math.max(0, packLimit - curQty)) : 0;

    const currentHtml = curItem ? `
      <div class="pack-sheet-current">
        <div class="item-left" style="min-width:0;flex:1">
          <div class="item-ic">${itemIcon(curId)}</div>
          <div style="min-width:0;flex:1">
            <div class="item-title">${DH.Data.isMasterworkId(curId) ? '★ ' : ''}${curItem.name}</div>
            <div class="item-meta">Packed: <strong>${curQty}/${packLimit}</strong> • Strongbox: <strong>${curBankQty}</strong></div>
          </div>
        </div>
        <div class="pack-sheet-actions">
          <button class="btn btn-xs btn-primary" data-action="pack-slot-add" data-slot="${slotIdx}" data-id="${curId}" data-qty="1" ${canAdd <= 0 ? 'disabled' : ''}>+1</button>
          <button class="btn btn-xs btn-gold" data-action="pack-slot-add" data-slot="${slotIdx}" data-id="${curId}" data-qty="${Math.max(1, canAdd)}" ${canAdd <= 0 ? 'disabled' : ''}>Fill (+${canAdd})</button>
          <button class="btn btn-xs btn-danger" data-action="pack-slot-return" data-slot="${slotIdx}" data-id="${curId}" data-qty="${curQty}">Return All</button>
        </div>
      </div>
    ` : `<div class="card-sub" style="margin-bottom:8px">Slot ${slotIdx + 1} is empty. Pick a consumable or ammo from Strongbox to pack (max ${packLimit}).</div>`;

    const bankCandidates = Object.keys(state.bank || {})
      .filter((id) => state.bank[id] > 0 && isPackEligibleItem(id) && id !== curId && !(pack[id] > 0))
      .sort((a, b) => {
        const ia = DH.Data.ITEMS[a];
        const ib = DH.Data.ITEMS[b];
        return (ib.tier || 0) - (ia.tier || 0) || (ia.name || '').localeCompare(ib.name || '');
      });

    const listHtml = bankCandidates.length > 0
      ? `<div class="pack-sheet-list">${bankCandidates.map((id) => {
          const it = DH.Data.ITEMS[id];
          const bQty = state.bank[id] || 0;
          const fillQty = Math.min(bQty, packLimit);
          return `
            <div class="pack-sheet-row">
              <div class="item-left" style="min-width:0;flex:1">
                <div class="item-ic">${itemIcon(id)}</div>
                <div style="min-width:0;flex:1">
                  <div class="item-title" style="font-size:12px">${DH.Data.isMasterworkId(id) ? '★ ' : ''}${it.name}</div>
                  <div class="item-meta">Strongbox: ×${bQty}${it.tier ? ` • T${it.tier}` : ''}</div>
                </div>
              </div>
              <div class="pack-sheet-row-btns">
                ${curId
                  ? `<button class="btn btn-xs btn-primary" data-action="pack-slot-swap" data-slot="${slotIdx}" data-old-id="${curId}" data-id="${id}" data-qty="${fillQty}">Swap (${fillQty})</button>`
                  : `<button class="btn btn-xs" data-action="pack-slot-add" data-slot="${slotIdx}" data-id="${id}" data-qty="1">+1</button>
                     <button class="btn btn-xs btn-primary" data-action="pack-slot-add" data-slot="${slotIdx}" data-id="${id}" data-qty="${fillQty}">Fill (${fillQty})</button>`}
              </div>
            </div>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">No other consumables or ammo in Strongbox.</div>`;

    openSheet(`🎒 Pack Slot ${slotIdx + 1}`, `
      ${currentHtml}
      <div class="card-sub" style="margin:10px 0 6px;font-weight:700">${curId ? 'Swap with Strongbox item' : 'Strongbox Supplies'}</div>
      ${listHtml}
    `);
  }

  function renderExpeditionPrep() {
    const state = DH.State.get();
    const setup = state.setup;
    const combatLvl = DH.State.getCombatLevel();
    const dungeonLvl = DH.State.getDungeonLevel();
    const compDef = DH.Data.COMPLEXITIES.find((c) => c.level === setup.complexity) || DH.Data.COMPLEXITIES[0];
    const largeOk = DH.Dungeon.canStartLarge(setup);
    const dgLvl = DH.State.getSkillLevel('dungeoneering');
    const floorUnlocked = DH.State.isFloorUnlocked(setup.floor);
    const floorReq = DH.Data.getFloorUnlockLevel(setup.floor);
    const packedCount = Object.values(state.dungeonPack || {}).reduce((a, b) => a + b, 0);

    const unlockedThemes = DH.Data.THEMES.filter((t) => DH.State.isFloorUnlocked(t.minFloor));
    const floorTheme = DH.Data.getThemeForFloor(setup.floor);
    const selectedTheme = unlockedThemes.find((t) => t.id === setup.selectedTheme) || floorTheme;

    const isSafeFarm = setup.safeFarmLevel !== null && setup.safeFarmLevel >= 1;
    const effectiveLvl = isSafeFarm ? dungeonLvl : Math.max(dungeonLvl, Math.round(setup.floor * 1.4));
    const unlockedTiers = DH.Data.TIERS.filter((t) => t.req <= Math.max(1, effectiveLvl));
    const tierCap = unlockedTiers.length > 0 ? unlockedTiers[unlockedTiers.length - 1].tier : 1;
    const highestFloor = Math.max(1, state.highestFloorUnlocked || 1);
    const prevFloor = Math.max(1, setup.floor - 1);
    const nextFloor = Math.min(highestFloor, setup.floor + 1);

    const themeButtons = unlockedThemes.map((t) => {
      const idx = DH.Data.THEMES.findIndex((x) => x.id === t.id);
      const nextTheme = DH.Data.THEMES[idx + 1];
      const rangeRevealed = nextTheme
        ? DH.State.isFloorUnlocked(nextTheme.minFloor)
        : DH.State.isFloorUnlocked(t.maxFloor);
      const rangeLabel = rangeRevealed ? `F${t.minFloor}–${t.maxFloor}` : `F${t.minFloor}–??`;
      return `
        <button class="theme-pill ${selectedTheme.id === t.id ? 'active' : ''}"
                data-action="select-theme" data-theme="${t.id}">
          <span class="theme-pill-name">${t.icon} ${t.name}</span>
          <span class="theme-pill-range">${rangeLabel}</span>
        </button>
      `;
    }).join('');

    const floorCells = [];
    for (let f = selectedTheme.minFloor; f <= selectedTheme.maxFloor; f++) {
      if (!DH.State.isFloorUnlocked(f)) continue;
      const done = !!state.completedFloors[f];
      floorCells.push(`
        <button class="floor-cell ${setup.floor === f ? 'selected' : ''} ${done ? 'completed' : ''}"
                data-action="select-floor" data-floor="${f}">
          ${f}
        </button>
      `);
    }

    const nextLockedFloor = state.highestFloorUnlocked < 60 ? state.highestFloorUnlocked + 1 : null;
    let nextHint = `<div class="card-sub text-pos" style="margin-top:8px">✨ All 60 Eldervale floors unlocked!</div>`;
    if (nextLockedFloor) {
      const nextFloorTheme = DH.Data.getThemeForFloor(nextLockedFloor);
      const isNewZone = !DH.State.isFloorUnlocked(nextFloorTheme.minFloor);
      const zoneLabel = isNewZone ? '❓ ???' : `${nextFloorTheme.icon} ${nextFloorTheme.name}`;
      nextHint = `<div class="card-sub" style="margin-top:8px">🔒 Next unlock: <strong>Floor ${nextLockedFloor}</strong> (${zoneLabel} — Clear F${nextLockedFloor - 1} & Exp Lv.${DH.Data.getFloorUnlockLevel(nextLockedFloor)})</div>`;
    }

    const completedCount = DH.State.getCompletedFloorCount();
    const activeBlessing = DH.Data.ALTAR_BLESSINGS.find((bl) => bl.id === state.altarBlessing);
    const blessTier = activeBlessing ? DH.State.getBlessingTier(activeBlessing.id) : 0;
    const relicTotals = DH.State.getTotalRelicTiers();

    // Loadout Preset 1-tap pills
    const maxPresets = DH.State.getMaxLoadoutPresets ? DH.State.getMaxLoadoutPresets() : 6;
    const unlockedPresets = [];
    for (let idx = 0; idx < maxPresets; idx++) {
      if (!DH.State.isLoadoutUnlocked(idx)) continue;
      const preset = state.loadouts && state.loadouts[idx];
      const isActive = state.activeLoadoutIndex === idx;
      const autoIcon = preset
        ? (preset.style === 'ranged' ? '🏹' : preset.style === 'magic' ? '🪄' : '⚔️')
        : '📋';
      const styleIcon = (preset && preset.customIcon) ? preset.customIcon : autoIcon;
      const label = (preset && preset.customName) ? esc(preset.name) : `L${idx + 1}`;
      unlockedPresets.push(`
        <button class="predive-loadout-pill ${isActive ? 'active' : ''}" data-action="switch-preset" data-idx="${idx}" title="Switch to ${label}">
          <span>${styleIcon}</span><span>${label}</span>
        </button>
      `);
    }
    const loadoutStripHtml = unlockedPresets.length > 0
      ? `<div class="predive-loadout-strip">${unlockedPresets.join('')}</div>`
      : `<div class="predive-loadout-empty"><button class="predive-loadout-pill is-locked" data-action="switch-preset" data-idx="0">🔒 Unlock Loadouts at Orin</button></div>`;

    // Dungeon Pack compact tiles
    const maxPackSlots = DH.State.getMaxPackSlots();
    const packLimit = DH.State.getPackStackLimit();
    const packIds = Object.keys(state.dungeonPack || {}).filter((id) => state.dungeonPack[id] > 0 && DH.Data.ITEMS[id]);
    const hasPackTemplate = !!(state.lastPackTemplate && Object.keys(state.lastPackTemplate).some((k) => (Number(state.lastPackTemplate[k]) || 0) > 0 && DH.Data.ITEMS[k]));
    const packSlotTiles = [];
    for (let s = 0; s < maxPackSlots; s++) {
      if (s < packIds.length) {
        const id = packIds[s];
        const it = DH.Data.ITEMS[id];
        const qty = state.dungeonPack[id];
        const isLow = qty < 5;
        packSlotTiles.push(`
          <button class="predive-pack-slot ${isLow ? 'is-low' : ''}" data-action="open-pack-slot-sheet" data-slot="${s}" data-id="${id}" title="Tap to fill, swap, or return ${esc(it.name)}">
            <span class="predive-pack-ic">${itemIcon(id)}</span>
            <span class="predive-pack-name">${DH.Data.isMasterworkId(id) ? '★ ' : ''}${esc(it.name)}</span>
            <span class="predive-pack-qty ${isLow ? 'is-low' : ''}">${qty}/${packLimit}</span>
          </button>
        `);
      } else {
        packSlotTiles.push(`
          <button class="predive-pack-slot is-empty" data-action="open-pack-slot-sheet" data-slot="${s}" data-id="" title="Tap to pack consumable or ammo">
            <span class="predive-pack-ic">＋</span>
            <span class="predive-pack-name">Empty</span>
            <span class="predive-pack-qty is-low">0/${packLimit}</span>
          </button>
        `);
      }
    }

    const sizeShorts = [
      { id: 'small', short: 'S', title: 'Small (4×4)' },
      { id: 'medium', short: 'M', title: 'Medium (4×8)' },
      { id: 'large', short: 'L', title: 'Large (8×8, C6)' },
    ];

    const expMapOpen = !!state.ui.expMapOpen;

    return `
      <div class="split-single">
        <div class="card card-themed predive-card">
          <div class="predive-readiness-row">
            <button class="predive-ready-pill ${relicTotals.total <= 0 ? 'is-empty' : ''}" data-action="open-monolith-relic" title="Open Eldervale Relics at the Monolith">
              <span class="predive-ready-txt">${uiIcon('relics', '🔮')} Relics T${relicTotals.total}/${relicTotals.max}</span>
              <span class="predive-ready-chev">›</span>
            </button>
            <button class="predive-ready-pill ${!activeBlessing ? 'is-empty' : ''}" data-action="open-monolith-blessing" title="Open Monolith Blessings">
              <span class="predive-ready-txt">${activeBlessing ? `${activeBlessing.id === 'valor' ? uiIcon('atk', activeBlessing.icon) : activeBlessing.icon} ${activeBlessing.name} (T${blessTier})` : 'Pick Blessing'}</span>
              <span class="predive-ready-chev">›</span>
            </button>
          </div>

          <div class="predive-section predive-section-bordered">
            <div class="predive-floor-bar">
              <button class="btn btn-xs predive-step-btn" data-action="select-floor" data-floor="${prevFloor}" ${setup.floor <= 1 ? 'disabled' : ''} aria-label="Previous floor">◀</button>
              <div class="predive-floor-label">
                <span class="predive-floor-main">Floor ${setup.floor} • ${floorTheme.name} (T${tierCap})</span>
              </div>
              <button class="btn btn-xs predive-step-btn" data-action="select-floor" data-floor="${nextFloor}" ${setup.floor >= highestFloor ? 'disabled' : ''} aria-label="Next floor">▶</button>
            </div>

            <div class="predive-controls-row">
              <div class="predive-size-pills" role="group" aria-label="Dungeon Size">
                ${sizeShorts.map((s) => `
                  <button class="predive-size-pill ${setup.size === s.id ? 'active' : ''}" data-action="select-size" data-size="${s.id}" title="${s.title}">${s.short}</button>
                `).join('')}
              </div>
              <select class="predive-comp-select" data-action="select-complexity-select" aria-label="Complexity">
                ${DH.Data.COMPLEXITIES.map((c) => {
                  const unlocked = DH.State.isComplexityUnlocked(c.level);
                  return `<option value="${c.level}" ${setup.complexity === c.level ? 'selected' : ''} ${!unlocked ? 'disabled' : ''}>${unlocked ? `C${c.level} • ${c.tierLabel}` : `C${c.level} (Locked)`}</option>`;
                }).join('')}
              </select>
            </div>

            <div class="predive-subline">
              <div class="predive-safefarm-group">
                ${isSafeFarm
                  ? `<button class="predive-safe-pill active" data-action="safefarm-auto" title="Tap to return to Auto Combat Lv.${combatLvl}">${uiIcon('armour', '🛡️')} Safe Lv.${dungeonLvl}</button>
                     <button class="predive-mini-btn" data-action="safefarm-dec" ${dungeonLvl <= 1 ? 'disabled' : ''} aria-label="Decrease Safe Farm level">−</button>
                     <button class="predive-mini-btn" data-action="safefarm-inc" ${dungeonLvl >= combatLvl ? 'disabled' : ''} aria-label="Increase Safe Farm level">+</button>`
                  : `<button class="predive-safe-pill" data-action="safefarm-dec" ${combatLvl <= 1 ? 'disabled' : ''} title="Lower Dungeon Level for Safe Farming">${uiIcon('armour', '🛡️')} Safe Farm: Off</button>`}
              </div>
              <span class="predive-meta-cap">Boss Lv.${dungeonLvl + 2}–${dungeonLvl + 4} • T${tierCap} Cap</span>
            </div>
            ${setup.size === 'large' && !largeOk ? `<div class="card-sub text-neg" style="margin-top:4px">Large (8×8) requires C6!</div>` : ''}
          </div>

          <div class="predive-section predive-section-bordered">
            <div class="predive-row-head">
              <span class="predive-label">${uiIcon('armour', '🛡️')} Loadout</span>
            </div>
            ${loadoutStripHtml}
          </div>

          <div class="predive-section predive-section-bordered">
            <div class="predive-row-head">
              <span class="predive-label">${uiIcon('dungeon_pack', '🎒')} Dungeon Pack <span class="predive-pack-count">${packIds.length}/${maxPackSlots} • Max ${packLimit}</span></span>
              <button type="button" class="btn btn-xs btn-gold" data-action="refill-pack" ${!hasPackTemplate ? 'disabled' : ''} title="Refill Pack from Strongbox up to ${packLimit}">${uiIcon('refill', '🔁')} Refill</button>
            </div>
            <div class="predive-pack-grid" style="--pack-cols:${Math.min(4, Math.max(2, maxPackSlots))}">
              ${packSlotTiles.join('')}
            </div>
          </div>
        </div>

        <button class="btn btn-primary btn-block" style="min-height:46px;font-size:13px" data-action="start-floor" ${!floorUnlocked || (setup.size === 'large' && !largeOk) ? 'disabled' : ''}>
          ${uiIcon('enter_door', '🚪')} Enter ${floorTheme.name} — Floor ${setup.floor} (DLv.${dungeonLvl} • ${packedCount} Packed)
        </button>
        ${!floorUnlocked ? `<div class="card-sub text-neg" style="text-align:center">Requires Expedition Lv.${floorReq} (You: ${dgLvl}) & Floor ${setup.floor - 1} cleared.</div>` : ''}

        <div class="card toolbelt-card">
          <button class="toolbelt-toggle" data-action="toggle-exp-map" aria-expanded="${expMapOpen}">
            <span class="card-title">${uiIcon('expedition', '🗺️')} Expedition Map</span>
            <span class="toolbelt-mini">
              <span class="chip chip-accent" style="padding:2px 6px;font-size:10px">${floorTheme.name} • F${setup.floor}</span>
              <strong style="color:var(--accent);font-size:12px">${expMapOpen ? '▴' : '▾'}</strong>
            </span>
          </button>
          ${expMapOpen ? `
            <div class="toolbelt-body">
              <div class="theme-pills" style="margin-bottom:8px">${themeButtons}</div>
              <div class="card-sub" style="margin-bottom:6px">${selectedTheme.desc} (Rare drop: <strong>${DH.Data.ITEMS[selectedTheme.rareMat].name}</strong>)</div>
              <div class="floor-grid">${floorCells.join('')}</div>
              ${nextHint}
              <div class="card-sub" style="margin-top:8px;display:flex;justify-content:space-between;align-items:center">
                <span>🔄 Prestige ${state.prestige} (${completedCount}/60 cleared)</span>
                <span>⚔️ Dungeon Lv.${dungeonLvl}${isSafeFarm ? ' (Safe Farm)' : ''}</span>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function isGearUpgrade(itemId, eq, toolbelt) {
    const it = DH.Data.ITEMS[itemId];
    if (!it) return false;
    if (it.toolType) {
      const curId = toolbelt && toolbelt[it.toolType];
      const curTier = (curId && DH.Data.ITEMS[curId] && DH.Data.ITEMS[curId].tier) || 0;
      return (it.tier || 0) > curTier;
    }
    if (it.slot && it.slot !== 'ammo') {
      const score = (id) => {
        if (!id || !DH.Data.ITEMS[id]) return 0;
        const es = DH.Combat.getItemEffectiveStats(id);
        const sb = DH.Data.ITEMS[id].statBonus || {};
        const sbSum = Object.values(sb).reduce((acc, v) => acc + (Number(v) || 0), 0);
        return (es.power || 0) + (es.armour || 0) + (es.hpBonus || 0) * 0.25 + sbSum * 2;
      };
      const curId = eq && eq[it.slot];
      return score(itemId) > score(curId);
    }
    return false;
  }

  function renderTagFilterStrip(itemIds, activeFilter, actionName, customGroups, extraClass = '') {
    const groups = customGroups || DH.Data.ITEM_FILTER_GROUPS;
    const pills = groups.map((g) => {
      const count = g.id === 'all'
        ? itemIds.length
        : itemIds.filter((id) => DH.Data.hasTag(id, g.id)).length;
      if (g.id !== 'all' && count === 0) return '';
      const isAct = (activeFilter || 'all') === g.id;
      return `<button class="filter-pill ${isAct ? 'active' : ''}" data-action="${actionName}" data-filter="${g.id}">${g.icon} ${g.label} (${count})</button>`;
    }).filter(Boolean).join('');
    return pills ? `<div class="filter-strip${extraClass ? ' ' + extraClass : ''}">${pills}</div>` : '';
  }

  function formatRingEffectText(item) {
    if (!item || !item.ringEffect) return '';
    const e = item.ringEffect;
    const parts = [];
    if (e.critBonus) parts.push(`+${Math.round(e.critBonus * 100)}% Crit`);
    if (e.goldFindBonus) parts.push(`+${Math.round(e.goldFindBonus * 100)}% Coins`);
    if (e.rareDropBonus) parts.push(`+${Math.round(e.rareDropBonus * 100)}% Rare Drops`);
    if (e.gatherSpeedBonus) parts.push(`+${Math.round(e.gatherSpeedBonus * 100)}% Gather Speed`);
    if (e.saveMatBonus) parts.push(`+${Math.round(e.saveMatBonus * 100)}% Save Mats`);
    if (e.masterworkBonus) parts.push(`+${Math.round(e.masterworkBonus * 100)}% Masterwork`);
    if (e.drBonus) parts.push(`+${Math.round(e.drBonus * 100)}% Dmg Reduction`);
    return parts.join(' • ');
  }

  function renderItemCompareGrid(itemId, eqGear, toolbelt) {
    const it = DH.Data.ITEMS[itemId];
    if (!it) return '';
    const fmtDelta = (nv, cv, suf = '') => {
      const d = nv - cv;
      if (d > 0) return `<span class="text-pos">+${d}${suf}</span>`;
      if (d < 0) return `<span class="text-neg">${d}${suf}</span>`;
      return `<span class="card-sub">=</span>`;
    };

    if (it.toolType) {
      const slotDef = DH.Data.TOOL_SLOTS.find((t) => t.key === it.toolType);
      const curId = toolbelt && toolbelt[it.toolType];
      const curItem = curId ? DH.Data.ITEMS[curId] : null;
      const curTs = DH.State.getToolEffectiveStats(curId);
      const newTs = DH.State.getToolEffectiveStats(itemId);
      const isArt = it.toolKind === 'artisan';
      const newSpd = Math.round((isArt ? newTs.artisanSpeedBonus : newTs.speedBonus) * 100);
      const curSpd = Math.round((isArt ? curTs.artisanSpeedBonus : curTs.speedBonus) * 100);
      const eqLabel = curItem ? `${curTs.isMasterwork ? '★ ' : ''}${curItem.name}` : `Empty ${slotDef ? slotDef.name : it.toolType}`;
      const isSave = (it.saveMatBonus || 0) > 0;
      const nv = Math.round((isArt ? (isSave ? newTs.saveMatBonus : newTs.masterworkBonus) : newTs.yieldBonus) * 100);
      const cv = Math.round((isArt ? (isSave ? curTs.saveMatBonus : curTs.masterworkBonus) : curTs.yieldBonus) * 100);
      const secLbl = isArt ? (isSave ? '✨ Save' : '★ MW') : '⛏️ Yield';
      return `
        <div class="cmp-head">
          <span><strong>🧰 vs. ${eqLabel}</strong></span>
          ${curId === itemId ? `<span class="badge badge-clear">Equipped</span>` : ''}
        </div>
        <div class="cmp-grid">
          <div class="cmp-cell"><span>⚡ Speed</span><span><strong>+${newSpd}%</strong> ${fmtDelta(newSpd, curSpd, '%')}</span></div>
          <div class="cmp-cell"><span>${secLbl}</span><span><strong>+${nv}%</strong> ${fmtDelta(nv, cv, '%')}</span></div>
        </div>
      `;
    }

    if (it.slot && it.slot !== 'ammo') {
      const curId = eqGear && eqGear[it.slot];
      const curItem = curId ? DH.Data.ITEMS[curId] : null;
      const newEs = DH.Combat.getItemEffectiveStats(itemId);
      const curEs = curId
        ? DH.Combat.getItemEffectiveStats(curId)
        : { power: 0, armour: 0, hpBonus: 0, isMasterwork: false, gearStats: { atk: 0, str: 0, con: 0, int: 0, per: 0, gatherMultBonus: 0 } };
      const cells = [];
      if (newEs.power || curEs.power) cells.push(`<div class="cmp-cell"><span>⚔️ Pwr</span><span><strong>${newEs.power}</strong> ${fmtDelta(newEs.power, curEs.power)}</span></div>`);
      if (newEs.armour || curEs.armour) cells.push(`<div class="cmp-cell"><span>🛡️ Arm</span><span><strong>${newEs.armour}</strong> ${fmtDelta(newEs.armour, curEs.armour)}</span></div>`);
      if (newEs.hpBonus || curEs.hpBonus) cells.push(`<div class="cmp-cell"><span>${uiIcon('con', '❤️')} HP</span><span><strong>+${newEs.hpBonus}</strong> ${fmtDelta(newEs.hpBonus, curEs.hpBonus)}</span></div>`);
      for (const [k, lbl] of [['atk', 'ATK'], ['str', 'STR'], ['con', 'CON'], ['int', 'INT'], ['per', 'PER']]) {
        const nv = newEs.gearStats[k] || 0;
        const cv = curEs.gearStats[k] || 0;
        if (nv || cv) cells.push(`<div class="cmp-cell"><span>${lbl}</span><span><strong>+${nv}</strong> ${fmtDelta(nv, cv)}</span></div>`);
      }
      const newGPct = Math.round((newEs.gearStats.gatherMultBonus || 0) * 100);
      const curGPct = Math.round((curEs.gearStats.gatherMultBonus || 0) * 100);
      if (newGPct || curGPct) cells.push(`<div class="cmp-cell"><span>⛏️ Yld</span><span><strong>+${newGPct}%</strong> ${fmtDelta(newGPct, curGPct, '%')}</span></div>`);
      if (it.ringEffect) cells.push(`<div class="cmp-cell" style="grid-column:span 2"><span>💍 Perk</span><strong class="text-pos">${formatRingEffectText(it)}</strong></div>`);
      const eqLabel = curItem ? `${curEs.isMasterwork ? '★ ' : ''}${curItem.name}` : `Empty ${it.slot.toUpperCase()}`;
      return `
        <div class="cmp-head">
          <span><strong>⚖️ vs. ${eqLabel}</strong>${it.handed ? ` <span class="card-sub">(${it.handed.toUpperCase()})</span>` : ''}</span>
          ${curId === itemId ? `<span class="badge badge-clear">Equipped</span>` : ''}
        </div>
        <div class="cmp-grid">${cells.join('')}</div>
      `;
    }

    if (it.slot === 'ammo') {
      const curId = eqGear && eqGear.ammo;
      const curItem = curId ? DH.Data.ITEMS[curId] : null;
      const newPct = it.ammoBonusPct || 0;
      const curPct = (curItem && curItem.ammoBonusPct) || 0;
      const eqLabel = curItem ? curItem.name : 'Empty AMMO';
      const cells = [`<div class="cmp-cell"><span>🎯 Dmg</span><span><strong>+${newPct}%</strong> ${fmtDelta(newPct, curPct, '%')}</span></div>`];
      const sb = it.statBonus || {};
      const csb = (curItem && curItem.statBonus) || {};
      for (const [k, lbl] of [['per', 'PER'], ['int', 'INT'], ['atk', 'ATK']]) {
        if (sb[k] || csb[k]) cells.push(`<div class="cmp-cell"><span>${lbl}</span><span><strong>+${sb[k] || 0}</strong> ${fmtDelta(sb[k] || 0, csb[k] || 0)}</span></div>`);
      }
      return `
        <div class="cmp-head">
          <span><strong>⚖️ vs. ${eqLabel}</strong></span>
          ${curId === itemId ? `<span class="badge badge-clear">Active</span>` : ''}
        </div>
        <div class="cmp-grid">${cells.join('')}</div>
      `;
    }

    if (it.foodBuff) {
      const fb = it.foodBuff;
      const b = DH.State.getStatBonuses();
      const durSec = Math.round((fb.duration || 180) * (1 + (b.foodDurationBonus || 0)));
      const cells = [
        `<div class="cmp-cell"><span>⭐ All Stats</span><strong class="text-pos">+${fb.stat || 0}</strong></div>`,
        `<div class="cmp-cell"><span>⏱️ Duration</span><strong>${durSec}s</strong></div>`,
      ];
      if (fb.conExtra) cells.push(`<div class="cmp-cell" style="grid-column:span 2"><span>❤️ Extra CON</span><strong class="text-pos">+${fb.conExtra} CON</strong></div>`);
      return `
        <div class="cmp-head"><span><strong>🍲 Meal Buff Effects</strong></span></div>
        <div class="cmp-grid">${cells.join('')}</div>
      `;
    }

    return '';
  }

  function renderRecipeInspector(recipe, inline = false) {
    if (!recipe) {
      return inline
        ? `<div class="inline-inspect-bar craft-inspect-card"><div class="empty-state">Tap any recipe below to inspect materials, bonuses & gear comparison.</div></div>`
        : `<div class="card"><div class="empty-state">Tap any recipe on the right to inspect applicable bonuses & gear comparison.</div></div>`;
    }
    const state = DH.State.get();
    const b = DH.State.getStatBonuses();
    const artLvl = DH.State.getSkillLevel('artisan');
    const out = DH.Data.ITEMS[recipe.outId];
    if (!out) return '';

    const isGear = !!recipe.isGear;
    const isTool = !!recipe.isTool || !!out.toolType;
    const unlocked = artLvl >= recipe.req;
    const canCraft = unlocked && DH.Dungeon.hasRecipeInputs(recipe);
    const cb = DH.State.getCraftBonuses(recipe);
    const speedBonus = cb.speed;
    const finalTime = DH.State.getActionTime(recipe.baseTime, speedBonus);
    const inStash = (state.bank[recipe.outId] || 0)
      + (state.bank[DH.Data.toQualityId(recipe.outId, 'worn')] || 0)
      + (state.bank[DH.Data.toQualityId(recipe.outId, 'apprentice')] || 0)
      + (state.bank[DH.Data.toMasterworkId(recipe.outId)] || 0);
    const batchQty = recipe.outQty || 1;

    const bonusChips = [];
    b.masterworkChance = cb.masterwork;
    b.saveMatChance = cb.saveMat;

    if (isTool || isGear) {
      const odds = DH.State.getCraftQualityOdds(out.tier || 1, artLvl, cb.masterwork);
      const novPct = Math.round(odds.novice * 100);
      const appPct = Math.round(odds.apprentice * 100);
      const mwPct = Math.round(odds.master * 100);
      const mwPart = odds.masterLocked
        ? `<span class="craft-q-lock">🔒 MW (Lv.${odds.rule.masterUnlockLv})</span>`
        : `<span class="craft-q-mw">★ MW ${mwPct}%</span>`;
      bonusChips.push(
        `<span class="craft-quality-strip"><span class="craft-q-nov">NOV ${novPct}%</span><span class="craft-q-sep">•</span><span class="craft-q-app">APP ${appPct}%</span><span class="craft-q-sep">•</span>${mwPart}</span>`
      );
      bonusChips.push(`<span class="recipe-bonus-chip">✨ Save ${pctStr(b.saveMatChance)}</span>`);
    } else {
      if (recipe.category === 'arrows' || recipe.category === 'runes' || recipe.category === 'ammo') {
        bonusChips.push(`<span class="recipe-bonus-chip is-pos">📦 ${batchQty}×</span>`);
        if (out.ammoBonusPct) bonusChips.push(`<span class="recipe-bonus-chip">🎯 +${out.ammoBonusPct}% Dmg</span>`);
      } else if (out.heal) {
        bonusChips.push(`<span class="recipe-bonus-chip is-pos">❤️ ${Math.round(out.heal * (1 + b.foodHealBonus))} HP</span>`);
      } else if (out.effect === 'heal') {
        bonusChips.push(`<span class="recipe-bonus-chip is-pos">❤️ ${Math.round((out.healFlat || out.value || 0) * (1 + b.foodHealBonus))} HP</span>`);
      } else if (out.duration) {
        bonusChips.push(`<span class="recipe-bonus-chip is-pos">⏳ ${Math.round(out.duration * (1 + b.potionDurationBonus))}s</span>`);
      }
      bonusChips.push(`<span class="recipe-bonus-chip">✨ ${pctStr(b.saveMatChance)} Save</span>`);
      bonusChips.push(`<span class="recipe-bonus-chip">👁️ ${pctStr(b.extraOutputChance)} 2×</span>`);
    }

    let compareHtml = '';
    const fmtDelta = (nv, cv, suf = '') => {
      const d = nv - cv;
      if (d > 0) return `<span class="text-pos">+${d}${suf}</span>`;
      if (d < 0) return `<span class="text-neg">${d}${suf}</span>`;
      return '';
    };

    if (isTool && out.toolType) {
      const slotDef = DH.Data.TOOL_SLOTS.find((t) => t.key === out.toolType);
      const curId = state.toolbelt && state.toolbelt[out.toolType];
      const curItem = curId ? DH.Data.getItem(curId) : null;
      const curTs = DH.State.getToolEffectiveStats(curId);
      const newTs = DH.State.getToolEffectiveStats(recipe.outId);
      const isArtTool = out.toolKind === 'artisan';
      const newSpd = Math.round((isArtTool ? newTs.artisanSpeedBonus : newTs.speedBonus) * 100);
      const curSpd = Math.round((isArtTool ? curTs.artisanSpeedBonus : curTs.speedBonus) * 100);
      const sameEquipped = curId === recipe.outId;
      const eqLabel = curItem
        ? `${curTs.isMasterwork ? '★ ' : ''}${curItem.name}`
        : `Empty ${slotDef ? slotDef.name : out.toolType}`;

      const parts = [`<span>⚡ Spd <strong>+${newSpd}%</strong>${fmtDelta(newSpd, curSpd, '%') ? ' ' + fmtDelta(newSpd, curSpd, '%') : ''}</span>`];
      if (isArtTool) {
        const isSave = (out.saveMatBonus || 0) > 0;
        const nv = Math.round((isSave ? newTs.saveMatBonus : newTs.masterworkBonus) * 100);
        const cv = Math.round((isSave ? curTs.saveMatBonus : curTs.masterworkBonus) * 100);
        const dStr = fmtDelta(nv, cv, '%');
        parts.push(`<span>${isSave ? '✨ Save' : '★ MW'} <strong>+${nv}%</strong>${dStr ? ' ' + dStr : ''}</span>`);
      } else {
        const newYld = Math.round(newTs.yieldBonus * 100);
        const curYld = Math.round(curTs.yieldBonus * 100);
        const dStr = fmtDelta(newYld, curYld, '%');
        parts.push(`<span>⛏ Yld <strong>+${newYld}%</strong>${dStr ? ' ' + dStr : ''}</span>`);
      }

      compareHtml = `
        <div class="craft-cmp-block">
          <div class="craft-cmp-head">
            <span>vs. <strong>${eqLabel}</strong></span>
            ${sameEquipped ? `<span class="badge badge-clear">Equipped</span>` : ''}
          </div>
          <div class="craft-cmp-line">${parts.join('<span class="craft-cmp-sep">•</span>')}</div>
        </div>
      `;
    } else if (isGear && out.slot) {
      const eq = DH.State.getEquippedGearIds();
      const curId = eq[out.slot];
      const curItem = curId ? DH.Data.getItem(curId) : null;
      const curEs = curId
        ? DH.Combat.getItemEffectiveStats(curId)
        : { power: 0, armour: 0, hpBonus: 0, isMasterwork: false, gearStats: { atk: 0, str: 0, con: 0, int: 0, per: 0, gatherMultBonus: 0 } };

      const effStrBonus = Math.max((state.craftPowerBonus && state.craftPowerBonus[recipe.outId]) || 0, b.craftGearPowerBonus);
      const newPwr = Math.round((out.power || 0) + effStrBonus);
      const newArm = Math.round(out.armour || 0);
      const newHp = Math.round(out.hpBonus || 0);
      const newGear = DH.State.getItemGearBonus(recipe.outId);

      const parts = [];
      const pushStat = (lbl, nv, cv, prefix = '', suf = '') => {
        const dStr = fmtDelta(nv, cv, suf);
        parts.push(`<span>${lbl} <strong>${prefix}${nv}${suf}</strong>${dStr ? ' ' + dStr : ''}</span>`);
      };
      if (newPwr || curEs.power) pushStat('⚔ Pwr', newPwr, curEs.power);
      if (newArm || curEs.armour) pushStat('🛡 Arm', newArm, curEs.armour);
      if (newHp || curEs.hpBonus) pushStat('HP', newHp, curEs.hpBonus, '+');

      for (const [k, lbl] of [['atk', 'ATK'], ['str', 'STR'], ['con', 'CON'], ['int', 'INT'], ['per', 'PER']]) {
        const nv = newGear[k] || 0;
        const cv = curEs.gearStats[k] || 0;
        if (nv || cv) pushStat(lbl, nv, cv, '+');
      }

      const newGPct = Math.round((newGear.gatherMultBonus || 0) * 100);
      const curGPct = Math.round((curEs.gearStats.gatherMultBonus || 0) * 100);
      if (newGPct || curGPct) pushStat('⛏ Yld', newGPct, curGPct, '+', '%');
      if (out.ringEffect) parts.push(`<span>💍 <strong class="text-pos">${formatRingEffectText(out)}</strong></span>`);

      const sameEquipped = curId === recipe.outId;
      const eqLabel = curItem
        ? `${curEs.isMasterwork ? '★ ' : ''}${curItem.name}`
        : `Empty ${out.slot.toUpperCase()}`;

      compareHtml = `
        <div class="craft-cmp-block">
          <div class="craft-cmp-head">
            <span>vs. <strong>${eqLabel}</strong>${out.handed ? ` <span class="card-sub">(${out.handed.toUpperCase()})</span>` : ''}</span>
            ${sameEquipped ? `<span class="badge badge-clear">Equipped</span>` : ''}
          </div>
          <div class="craft-cmp-line">${parts.join('<span class="craft-cmp-sep">•</span>')}</div>
        </div>
      `;
    } else if (out.foodBuff) {
      const fb = out.foodBuff;
      const durSec = Math.round((fb.duration || 180) * (1 + (b.foodDurationBonus || 0)));
      const parts = [
        `<span>⭐ All Stats <strong class="text-pos">+${fb.stat || 0}</strong></span>`,
        `<span>⏱ <strong>${durSec}s</strong></span>`,
      ];
      if (fb.conExtra) parts.push(`<span>❤️ <strong class="text-pos">+${fb.conExtra} CON</strong></span>`);
      compareHtml = `
        <div class="craft-cmp-block">
          <div class="craft-cmp-line">${parts.join('<span class="craft-cmp-sep">•</span>')}</div>
        </div>
      `;
    }

    const actionVerb = recipe.category === 'alchemy' ? 'Brew' : (recipe.category === 'cooking' ? 'Cook' : 'Craft');
    const actionBtnCls = (recipe.category === 'alchemy' || recipe.category === 'cooking') ? 'btn-success' : 'btn-primary';
    const matInfo = DH.Dungeon.getMissingMaterialsInfo(recipe);
    const reqBadgeCls = unlocked ? 'badge' : 'badge badge-danger';

    const matRowsHtml = matInfo.rows.map((r) => {
      const name = r.item ? r.item.name : r.id;
      if (r.missing === 0) {
        return `
          <div class="recipe-mat-row">
            <span class="text-pos">✓ ${r.have}/${r.need} ${name}</span>
            <span class="card-sub">Ready</span>
          </div>
        `;
      }
      if (r.soldByMerchant) {
        const costTxt = formatMoneyText(r.buyCost);
        return `
          <div class="recipe-mat-row">
            <span><span class="text-neg">${r.have}/${r.need} ${name}</span> <span class="card-sub">— Need ${r.missing}</span></span>
            <button class="btn btn-xs ${r.canAfford ? 'btn-gold' : 'btn-buy-short'}"
                    data-action="buy-missing-mat" data-id="${r.id}" data-qty="${r.missing}"
                    title="Quick-Buy includes +${matInfo.markupPct}% convenience fee (visit Merchant for base price)"
                    ${!r.canAfford ? 'disabled' : ''}>Buy ${r.missing} (${costTxt})</button>
          </div>
        `;
      }
      return `
        <div class="recipe-mat-row">
          <span><span class="text-neg">${r.have}/${r.need} ${name}</span> <span class="card-sub">— Need ${r.missing}</span></span>
          <span class="card-sub">Source: Gathering / Dungeon</span>
        </div>
      `;
    }).join('');

    const maxCrafts = canCraft
      ? Math.min(...recipe.inputs.map((inp) => Math.floor((state.bank[inp.id] || 0) / Math.max(1, inp.qty))))
      : 0;
    let primaryBtnHtml = `
      <div class="craft-action-row">
        <button class="btn btn-xs ${actionBtnCls}" data-action="start-craft" data-id="${recipe.id}" ${!canCraft ? 'disabled' : ''}>${actionVerb}</button>
        ${maxCrafts > 1 ? `<button class="btn btn-xs" data-action="start-craft-all" data-id="${recipe.id}" title="Auto-repeat (${maxCrafts}×) for training">🔁 All (${maxCrafts})</button>` : ''}
      </div>
    `;
    if (unlocked && !canCraft && matInfo.allBuyable) {
      const totalTxt = formatMoneyText(matInfo.totalBuyCost);
      primaryBtnHtml = `
        <div class="craft-action-row">
          <button class="btn btn-xs ${matInfo.canAffordAll ? 'btn-gold' : 'btn-buy-short'}"
                  data-action="buy-and-craft" data-id="${recipe.id}"
                  title="Quick-Buy includes +${matInfo.markupPct}% convenience fee (visit Merchant for base price)"
                  ${!matInfo.canAffordAll ? 'disabled' : ''}>🪙 Buy & ${actionVerb} (${totalTxt})</button>
        </div>
      `;
    }

    const tagBadge = isTool
      ? `TOOL T${out.tier || 1}`
      : (isGear && out.slot ? `${out.slot.toUpperCase()}${out.tier ? ' T' + out.tier : ''}` : (out.tier ? `T${out.tier}` : recipe.category.toUpperCase()));
    const reqPart = isGear ? ` • Cbt Lv.${out.req || 1}` : '';

    const wrapOpen = inline ? `<div class="inline-inspect-bar craft-inspect-card">` : `<div class="card card-themed">`;
    return `
      ${wrapOpen}
        <div class="stash-info-top">
          <div class="stash-info-ic">${itemIcon(out.id)}</div>
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
              <div class="item-title" style="min-width:0">${batchQty > 1 ? `${batchQty}× ` : ''}${out.name} <span class="badge">${tagBadge}</span></div>
              <span class="chip" style="flex-shrink:0">×${inStash}</span>
            </div>
            <div class="item-meta"><span class="${reqBadgeCls}">Art Lv.${recipe.req}</span> • +${recipe.xp} XP • ⏱ ${finalTime.toFixed(1)}s${reqPart}</div>
          </div>
        </div>
        <div class="recipe-bonus-strip craft-bonus-strip">${bonusChips.join('')}</div>
        ${compareHtml}
        <div class="recipe-mats-list craft-mats-list">
          ${matRowsHtml}
        </div>
        <div class="stash-info-actions craft-inspect-actions">${primaryBtnHtml}</div>
      </div>
    `;
  }

  function filterCraftRecipes(recipes, filterId, artLvl) {
    if (!filterId || filterId === 'all') return recipes;
    return recipes.filter((r) => {
      const out = DH.Data.ITEMS[r.outId];
      if (!out) return false;
      if (filterId === 'craftable') return artLvl >= r.req && DH.Dungeon.hasRecipeInputs(r);
      if (filterId === 'potion_heal') return out.effect === 'heal' || out.effect === 'rejuv';
      if (filterId === 'potion_buff') return out.category === 'potion' && out.effect !== 'heal' && out.effect !== 'rejuv';
      return DH.Data.hasTag(r.outId, filterId);
    });
  }

  function renderCraftGridPane(recipes, activeFilter, selectedRecipe, artLvl) {
    const candidates = [
      { id: 'all', label: 'All', icon: '📦' },
      { id: 'craftable', label: 'Craftable', icon: '✅' },
      { id: 'weapon', label: 'Weapons', icon: '⚔️' },
      { id: 'armour', label: 'Armour', icon: '🛡️' },
      { id: 'jewelry', label: 'Rings & Neck', icon: '💍' },
      { id: 'gathering_tool', label: 'Gathering', icon: '⛏️' },
      { id: 'artisan_tool', label: 'Artisan', icon: '🔨' },
      { id: 'potion_heal', label: 'Healing', icon: '🧪' },
      { id: 'potion_buff', label: 'Buffs', icon: '🔥' },
    ];

    const validIds = candidates
      .filter((c) => {
        if (c.id === 'all' || c.id === 'craftable') return true;
        const count = filterCraftRecipes(recipes, c.id, artLvl).length;
        return count > 0 && count < recipes.length;
      })
      .map((c) => c.id);
    const effFilter = validIds.includes(activeFilter) ? activeFilter : 'all';

    const pills = candidates
      .filter((c) => validIds.includes(c.id))
      .map((c) => {
        const count = c.id === 'all' ? recipes.length : filterCraftRecipes(recipes, c.id, artLvl).length;
        return `
          <button class="filter-pill ${effFilter === c.id ? 'active' : ''}" data-action="set-craft-filter" data-filter="${c.id}">
            ${c.icon} ${c.label} <span class="filter-cnt">${count}</span>
          </button>
        `;
      })
      .join('');

    const visible = filterCraftRecipes(recipes, effFilter, artLvl);
    const gridHtml = visible.length > 0
      ? `<div class="stash-grid craft-recipe-grid">${visible.map((r) => {
          const out = DH.Data.ITEMS[r.outId];
          const unlocked = artLvl >= r.req;
          const canCraft = unlocked && DH.Dungeon.hasRecipeInputs(r);
          const isMw = false;
          const isSel = selectedRecipe && selectedRecipe.id === r.id;
          const topBadge = isMw ? '★' : (out.tier ? `T${out.tier}` : '');
          const botBadge = !unlocked ? `🔒${r.req}` : (r.outQty > 1 ? `${r.outQty}×` : `Lv.${r.req}`);
          return `
            <button class="stash-tile ${isSel ? 'selected' : ''} ${isMw ? 'is-mw' : ''} ${canCraft ? 'is-craftable' : ''} ${!unlocked ? 'is-locked' : ''}"
                    data-action="select-recipe" data-id="${r.id}" title="${esc(out.name)} (Art Lv.${r.req})">
              ${topBadge ? `<span class="stash-tile-tier ${isMw ? 'mw' : ''}">${topBadge}</span>` : ''}
              <span class="stash-tile-ic">${itemIcon(out.id)}</span>
              <span class="stash-tile-qty">${botBadge}</span>
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">No recipes match this filter.</div>`;

    return {
      filterBar: `<div class="filter-strip is-scrollable craft-filter-strip">${pills}</div>`,
      gridHtml,
      visible,
    };
  }

  // --- ARTIFICER (PHYSICAL STR WORKSHOP: MELEE, RANGED, ARROWS & TOOLS) ---
  function renderArtificerView() {
    const state = DH.State.get();
    const artLvl = DH.State.getSkillLevel('artisan');

    const legacyMap = { smithing: 'melee', woodworking: 'ranged', ammo: 'arrows' };
    const rawCat = legacyMap[state.ui.craftCategory] || state.ui.craftCategory || 'melee';
    const cat = ['melee', 'ranged', 'arrows', 'tools'].includes(rawCat) ? rawCat : 'melee';
    const recipes = DH.Dungeon.getTownCraftRecipes(cat).filter((r) => r.req <= artLvl);
    const activeFilter = state.ui.craftFilter || 'all';
    const visible = filterCraftRecipes(recipes, activeFilter, artLvl);
    const selectedRecipe = visible.find((r) => r.id === state.ui.selectedCraftRecipeId) || visible[0] || recipes[0] || null;
    const { filterBar, gridHtml } = renderCraftGridPane(recipes, activeFilter, selectedRecipe, artLvl);

    const catLabels = {
      melee: '⚔️ MELEE',
      ranged: '🏹 RANGED',
      arrows: '➶ ARROWS',
      tools: '🧰 TOOLS',
    };

    return `
      <div class="split-single">
        <div class="card card-themed">
          <div class="card-header" style="margin-bottom:6px">
            <div class="card-title">🔨 Artificer (Lv.${artLvl})</div>
            <span class="chip">💪 STR Speed</span>
          </div>
          <div class="seg-row" style="margin-bottom:8px">
            <button class="seg-btn ${cat === 'melee' ? 'active' : ''}" data-action="craft-cat" data-cat="melee"><span>⚔️ Melee</span><span class="seg-sub">Plate & Rings</span></button>
            <button class="seg-btn ${cat === 'ranged' ? 'active' : ''}" data-action="craft-cat" data-cat="ranged"><span>🏹 Ranged</span><span class="seg-sub">Bows & Hide</span></button>
            <button class="seg-btn ${cat === 'arrows' ? 'active' : ''}" data-action="craft-cat" data-cat="arrows"><span>➶ Arrows</span><span class="seg-sub">15× Batch</span></button>
            <button class="seg-btn ${cat === 'tools' ? 'active' : ''}" data-action="craft-cat" data-cat="tools"><span>🧰 Tools</span><span class="seg-sub">Toolbelt</span></button>
          </div>
          ${renderRecipeInspector(selectedRecipe, true)}
          <div class="card-header craft-section-head">
            <div class="card-title">${catLabels[cat] || '📜 RECIPES'} (${visible.length}/${recipes.length})</div>
          </div>
          ${filterBar}
          ${gridHtml}
        </div>
      </div>
    `;
  }

  // --- APOTHECARY (ARCANE INT WORKSHOP: POTIONS, MAGIC GEAR & RUNES) ---
  function renderApothecaryView() {
    const state = DH.State.get();
    const artLvl = DH.State.getSkillLevel('artisan');
    const aCat = ['potions', 'magic', 'runes'].includes(state.ui.apothecaryCategory) ? state.ui.apothecaryCategory : 'potions';

    const recipes = (aCat === 'potions'
      ? DH.Dungeon.getApothecaryRecipes()
      : DH.Dungeon.getTownCraftRecipes(aCat)).filter((r) => r.req <= artLvl);
    const activeFilter = state.ui.craftFilter || 'all';
    const visible = filterCraftRecipes(recipes, activeFilter, artLvl);
    const selectedRecipe = visible.find((r) => r.id === state.ui.selectedCraftRecipeId) || visible[0] || recipes[0] || null;
    const { filterBar, gridHtml } = renderCraftGridPane(recipes, activeFilter, selectedRecipe, artLvl);

    const rightLabels = {
      potions: '⚗️ POTIONS',
      magic: '🪄 MAGIC',
      runes: '✨ RUNES',
    };

    return `
      <div class="split-single">
        <div class="card card-themed">
          <div class="card-header" style="margin-bottom:6px">
            <div class="card-title">🧪 Apothecary (Lv.${artLvl})</div>
            <span class="chip">✨ INT Speed</span>
          </div>
          <div class="seg-row" style="margin-bottom:8px">
            <button class="seg-btn ${aCat === 'potions' ? 'active' : ''}" data-action="apoth-cat" data-cat="potions"><span>⚗️ Potions</span><span class="seg-sub">Heal & Buff</span></button>
            <button class="seg-btn ${aCat === 'magic' ? 'active' : ''}" data-action="apoth-cat" data-cat="magic"><span>🪄 Magic</span><span class="seg-sub">Staff & Robes</span></button>
            <button class="seg-btn ${aCat === 'runes' ? 'active' : ''}" data-action="apoth-cat" data-cat="runes"><span>✨ Runes</span><span class="seg-sub">15× Batch</span></button>
          </div>
          ${renderRecipeInspector(selectedRecipe, true)}
          <div class="card-header craft-section-head">
            <div class="card-title">${rightLabels[aCat]} (${visible.length}/${recipes.length})</div>
          </div>
          ${filterBar}
          ${gridHtml}
        </div>
      </div>
    `;
  }

  // --- CAMP KITCHEN (DEDICATED COOKING & RATIONS STATION) ---
  function renderCampKitchenView() {
    const state = DH.State.get();
    const artLvl = DH.State.getSkillLevel('artisan');

    const recipes = DH.Dungeon.getTownCraftRecipes('cooking').filter((r) => r.req <= artLvl);
    const activeFilter = state.ui.craftFilter || 'all';
    const visible = filterCraftRecipes(recipes, activeFilter, artLvl);
    const selectedRecipe = visible.find((r) => r.id === state.ui.selectedCraftRecipeId) || visible[0] || recipes[0] || null;
    const { filterBar, gridHtml } = renderCraftGridPane(recipes, activeFilter, selectedRecipe, artLvl);

    return `
      <div class="split-single">
        <div class="card card-themed">
          <div class="card-header" style="margin-bottom:6px">
            <div class="card-title">🍳 Camp Kitchen (Lv.${artLvl})</div>
            <span class="chip">✨ INT Speed</span>
          </div>
          ${renderRecipeInspector(selectedRecipe, true)}
          <div class="card-header craft-section-head">
            <div class="card-title">🍖 RECIPES (${visible.length}/${recipes.length})</div>
          </div>
          ${filterBar}
          ${gridHtml}
        </div>
      </div>
    `;
  }

  // --- STASH & LOADOUT SHELL ---
  function renderTownBankShell(activeSub) {
    const state = DH.State.get();

    if (activeSub === 'loadout') {
      return renderCampLoadoutInner();
    }

    const maxPackSlots = DH.State.getMaxPackSlots();
    const packLimit = DH.State.getPackStackLimit();
    const packIds = Object.keys(state.dungeonPack || {}).filter((id) => state.dungeonPack[id] > 0 && DH.Data.ITEMS[id]);

    const isSellTaggedEligible = (id) => (
      id !== 'soul_heart' &&
      !DH.State.isTrashItem(id) &&
      DH.State.getItemTag(id) === 'sell' &&
      !DH.State.isManualSellOnly(id)
    );
    const isTrashSellable = (id) => (
      id !== 'soul_heart' &&
      DH.State.isTrashItem(id) &&
      DH.State.getItemTag(id) !== 'keep'
    );

    const getVisibleBankIds = () => {
      const allIds = Object.keys(state.bank).filter((id) => state.bank[id] > 0 && DH.Data.ITEMS[id]);
      const filter = state.ui.stashFilter || 'all';
      const gearStyle = state.ui.stashGearStyle || 'all';
      const q = (state.ui.stashSearch || '').trim().toLowerCase();
      const sortMode = state.ui.stashSort || 'tier';
      const SLOT_ORDER = { weapon: 1, shield: 2, head: 3, body: 4, legs: 5, gloves: 6, boots: 7, cape: 8, neck: 9, ring: 10, ammo: 11 };

      let ids = filter === 'all'
        ? allIds
        : (filter === 'tagged_sell'
            ? allIds.filter((id) => isSellTaggedEligible(id))
            : (filter === 'trash'
                ? allIds.filter((id) => DH.State.isTrashItem(id))
                : allIds.filter((id) => DH.Data.hasTag(id, filter))));
      if (filter === 'equipment' && gearStyle !== 'all') {
        ids = ids.filter((id) => DH.Data.hasTag(id, gearStyle));
      }
      if (q) {
        ids = ids.filter((id) => (DH.Data.ITEMS[id].name || '').toLowerCase().includes(q));
      }
      ids = ids.slice().sort((a, b) => {
        const ia = DH.Data.ITEMS[a];
        const ib = DH.Data.ITEMS[b];
        if (sortMode === 'name') return (ia.name || '').localeCompare(ib.name || '');
        if (sortMode === 'qty') return (state.bank[b] || 0) - (state.bank[a] || 0) || (ia.name || '').localeCompare(ib.name || '');
        if (sortMode === 'slot') {
          const sa = ia.slot ? (SLOT_ORDER[ia.slot] || 20) : (ia.toolType ? 25 : 40);
          const sb = ib.slot ? (SLOT_ORDER[ib.slot] || 20) : (ib.toolType ? 25 : 40);
          return sa - sb || (ib.tier || 0) - (ia.tier || 0) || (ia.name || '').localeCompare(ib.name || '');
        }
        return (ib.tier || 0) - (ia.tier || 0) || (ia.name || '').localeCompare(ib.name || '');
      });
      return { allIds, ids };
    };

    const { allIds: allBankIds, ids: bankIds } = getVisibleBankIds();
    const taggedSellIds = allBankIds.filter((id) => isSellTaggedEligible(id));
    const allTrashIds = allBankIds.filter((id) => DH.State.isTrashItem(id));
    const sellableTrashIds = allBankIds.filter((id) => isTrashSellable(id));
    const stashFilter = state.ui.stashFilter || 'all';
    const stashGearStyle = state.ui.stashGearStyle || 'all';
    const stashSort = state.ui.stashSort || 'tier';
    const stashSearch = state.ui.stashSearch || '';
    const baseFilterBar = renderTagFilterStrip(allBankIds, stashFilter, 'set-stash-filter', null, 'is-scrollable');
    const trashPill = (allTrashIds.length > 0 || stashFilter === 'trash')
      ? `<button class="filter-pill filter-pill-trash ${stashFilter === 'trash' ? 'active' : ''}" data-action="set-stash-filter" data-filter="trash">🗑️ Trash (${allTrashIds.length})</button>`
      : '';
    const taggedSellPill = `<button class="filter-pill filter-pill-sell ${stashFilter === 'tagged_sell' ? 'active' : ''}" data-action="set-stash-filter" data-filter="tagged_sell">🪙 Tagged: Sell (${taggedSellIds.length})</button>`;
    const extraPills = `${trashPill}${taggedSellPill}`;
    const stashFilterBar = baseFilterBar
      ? baseFilterBar.replace('</div>', `${extraPills}</div>`)
      : `<div class="filter-strip is-scrollable">${extraPills}</div>`;
    const gearSubFilterBar = stashFilter === 'equipment'
      ? `<div class="stash-subfilter-strip">${[
          { id: 'all', label: 'All Gear', icon: '📦' },
          { id: 'melee', label: 'Melee', icon: '⚔️' },
          { id: 'ranged', label: 'Ranged', icon: '🏹' },
          { id: 'magic', label: 'Magic', icon: '🪄' },
        ].map((s) => `<button class="filter-pill ${stashGearStyle === s.id ? 'active' : ''}" data-action="set-stash-gear-style" data-style="${s.id}">${s.icon} ${s.label}</button>`).join('')}</div>`
      : '';
    const stashToolbarHtml = `
      <div class="stash-toolbar">
        <input id="stash-search-input" class="stash-search-input" type="search" value="${esc(stashSearch)}" placeholder="Search items…" aria-label="Search Strongbox" autocomplete="off" />
        <select class="stash-sort-select" data-action="set-stash-sort" aria-label="Sort Strongbox">
          <option value="tier" ${stashSort === 'tier' ? 'selected' : ''}>Tier ↓</option>
          <option value="slot" ${stashSort === 'slot' ? 'selected' : ''}>Slot</option>
          <option value="name" ${stashSort === 'name' ? 'selected' : ''}>Name A–Z</option>
          <option value="qty" ${stashSort === 'qty' ? 'selected' : ''}>Qty ↓</option>
        </select>
      </div>
    `;
    const eqNow = DH.State.getEquippedGearIds();

    const selId = (state.ui.selectedStashId && bankIds.includes(state.ui.selectedStashId))
      ? state.ui.selectedStashId
      : (bankIds[0] || null);
    const selItem = selId ? DH.Data.ITEMS[selId] : null;
    const selQty = selId ? (state.bank[selId] || 0) : 0;
    const selMw = selId ? DH.Data.isMasterworkId(selId) : false;
    const selTag = selId ? DH.State.getItemTag(selId) : null;
    const selKeep = selTag === 'keep';
    const selManualOnly = selId ? DH.State.isManualSellOnly(selId) : false;
    const selTrash = selId ? DH.State.isTrashItem(selId) : false;
    const selSellUnit = selId && DH.Dungeon.getBankSellUnitPrice ? DH.Dungeon.getBankSellUnitPrice(selId) : 0;

    let infoCardHtml = `
      <div class="card card-themed">
        <div class="card-header" style="margin-bottom:4px">
          <div class="card-title">🔍 Item Info</div>
        </div>
        <div class="empty-state">Tap any item in your Strongbox Vault to inspect its stats, equip it, or pack supplies for your next Dungeon run.</div>
      </div>
    `;

    if (selItem) {
      const combatLvl = DH.State.getCombatLevel();
      const gatherLvl = DH.State.getSkillLevel('gathering');
      const artLvl = DH.State.getSkillLevel('artisan');
      let statLine = '';
      let actionBtns = '';

      if (selItem.toolType) {
        const ts = DH.State.getToolEffectiveStats(selId);
        const isArt = ts.kind === 'artisan';
        const canUse = (isArt ? artLvl : gatherLvl) >= (selItem.req || 1);
        statLine = `<div class="item-meta">Req ${isArt ? 'Art' : 'Gath'} Lv.${selItem.req || 1}</div>`;
        actionBtns = `<button class="btn btn-xs btn-success" data-action="stash-equip-tool" data-id="${selId}" ${!canUse ? 'disabled' : ''}>🧰 Equip Tool</button>`;
      } else {
        if (selItem.slot && selItem.slot !== 'ammo') {
          const canWear = combatLvl >= (selItem.req || 1);
          const styleLbl = (selItem.category === 'armour' && selItem.style)
            ? ` • +4% ${selItem.style.charAt(0).toUpperCase()}${selItem.style.slice(1)}`
            : '';
          statLine = `<div class="item-meta">Req Cbt Lv.${selItem.req || 1}${selItem.handed ? ` • ✋ ${selItem.handed.toUpperCase()}` : ''}${styleLbl}</div>`;
          actionBtns += `<button class="btn btn-xs btn-success" data-action="stash-equip" data-id="${selId}" ${!canWear ? 'disabled' : ''}>🛡️ Equip</button>`;
        } else if (selItem.slot === 'ammo') {
          actionBtns += `<button class="btn btn-xs btn-success" data-action="stash-equip" data-id="${selId}">➶ Active Ammo</button>`;
        }
        if (isPackEligibleItem(selId)) {
          const inPack = (state.dungeonPack && state.dungeonPack[selId]) || 0;
          const canFit = (inPack > 0 || packIds.length < maxPackSlots) ? Math.min(selQty, Math.max(0, packLimit - inPack)) : 0;
          actionBtns += `<button class="btn btn-xs btn-primary" data-action="pack-item" data-id="${selId}" data-qty="1" ${canFit <= 0 ? 'disabled' : ''}>+1 Pack</button>`;
          if (selQty > 1) {
            actionBtns += `<button class="btn btn-xs" data-action="pack-item" data-id="${selId}" data-qty="${Math.max(1, canFit)}" ${canFit <= 0 ? 'disabled' : ''}>Fill (${canFit})</button>`;
          }
        }
      }
      actionBtns += `<button class="btn btn-xs btn-danger" data-action="stash-quick-sell" data-id="${selId}" data-qty="1" ${selKeep ? 'disabled' : ''} title="${selKeep ? 'Clear Keep tag first' : 'Quick-sell 1'}">🪙 Sell 1 (${formatMoneyText(selSellUnit)})</button>`;
      if (selQty > 1) {
        actionBtns += `<button class="btn btn-xs btn-danger" data-action="stash-quick-sell" data-id="${selId}" data-qty="${selQty}" ${selKeep ? 'disabled' : ''}>Sell All (${selQty})</button>`;
      }

      const tagToggleHtml = selManualOnly
        ? `<div class="stash-inspect-tags">
            <button class="stash-tag-btn is-keep ${selKeep ? 'active' : ''}" data-action="stash-set-tag" data-id="${selId}" data-tag="keep">🔒 Keep</button>
            <span class="tag-manual-note">Manual sell only</span>
          </div>`
        : `<div class="stash-inspect-tags">
            <button class="stash-tag-btn is-keep ${selKeep ? 'active' : ''}" data-action="stash-set-tag" data-id="${selId}" data-tag="keep">🔒 Keep</button>
            <button class="stash-tag-btn is-sell ${selTag === 'sell' ? 'active' : ''}" data-action="stash-set-tag" data-id="${selId}" data-tag="sell">🪙 Sell</button>
          </div>`;

      const compareGridHtml = renderItemCompareGrid(selId, eqNow, state.toolbelt);
      const tagBadge = selItem.toolType
        ? `TOOL T${selItem.tier || 1}`
        : (selItem.slot ? `${selItem.slot.toUpperCase()}${selItem.tier ? ' T' + selItem.tier : ''}` : (selItem.tier ? `T${selItem.tier}` : (selItem.category || '').toUpperCase()));
      const isGearOrCompared = Boolean(selItem.toolType || selItem.slot || compareGridHtml);
      const descText = isGearOrCompared
        ? ''
        : `${selItem.category === 'dungeon_mat' ? '✨ Dungeon Material • ' : ''}${selItem.guide || ''}`;

      infoCardHtml = `
        <div class="inline-inspect-bar stash-inspect-card">
          <div class="stash-inspect-head">
            <div class="stash-inspect-title-wrap">
              <span class="stash-inspect-name">${selItem.name}</span>
              ${qualityBadgeHtml(selId)}
              <span class="badge">${tagBadge}</span>
              ${selTrash ? '<span class="badge badge-trash-tag">🗑️ Trash</span>' : ''}
            </div>
            <span class="chip stash-inspect-qty">×${selQty}</span>
          </div>
          <div class="stash-inspect-body">
            <div class="stash-inspect-left">
              ${descText ? `<div class="stash-inspect-desc">${descText}</div>` : ''}
              ${statLine ? `<div class="stash-inspect-req">${statLine}</div>` : ''}
              ${compareGridHtml ? `<div class="stash-inspect-cmp">${compareGridHtml}</div>` : ''}
            </div>
            <div class="stash-inspect-right">
              <div class="stash-inspect-ic">${itemIcon(selId)}</div>
              ${tagToggleHtml}
            </div>
          </div>
          <div class="stash-info-actions">${actionBtns}</div>
        </div>
      `;
    }

    const bankHtml = bankIds.length > 0
      ? `<div class="stash-grid">${bankIds.map((id) => {
          const it = DH.Data.ITEMS[id];
          const qty = state.bank[id];
          const mw = DH.Data.isMasterworkId(id);
          const isSel = id === selId;
          const tag = DH.State.getItemTag(id);
          const isTrash = DH.State.isTrashItem(id);
          const isUpg = isGearUpgrade(id, eqNow, state.toolbelt);
          const topBadge = it.tier ? `T${it.tier}` : '';
          const tagCorner = tag === 'keep'
            ? `<span class="stash-tile-lock" title="Tagged Keep">🔒</span>`
            : (tag === 'sell'
                ? `<span class="stash-tile-sell" title="Tagged Sell">🪙</span>`
                : (isTrash ? `<span class="stash-tile-trash" title="Trash">🗑️</span>` : ''));
          return `
            <button class="stash-tile ${isSel ? 'selected' : ''} ${mw ? 'is-mw' : ''}" data-action="select-stash-item" data-id="${id}" title="${esc(it.name)} (×${qty})">
              ${tagCorner}
              ${topBadge ? `<span class="stash-tile-tier ${mw ? 'mw' : ''}">${topBadge}</span>` : ''}
              ${isUpg ? `<span class="stash-tile-upg" title="Upgrade over equipped">↑</span>` : ''}
              <span class="stash-tile-ic">${itemIcon(id)}</span>
              ${qualityBadgeHtml(id, 'stash-tile-qual')}
              <span class="stash-tile-qty">${qty > 999 ? Math.floor(qty / 1000) + 'k' : qty}</span>
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">${allBankIds.length > 0 ? (stashFilter === 'tagged_sell' ? 'No items tagged "Sell". Tap an item and press 🪙 Sell to mark it.' : 'No items match this filter.') : 'Your Strongbox is empty. Buy supplies from the Merchant or delve the Dungeon!'}</div>`;

    return `
      <div class="split-single">
        <div class="card">
          <div class="card-header">
            <div class="card-title">📦 Strongbox Vault (${bankIds.length}/${allBankIds.length})</div>
            <div class="stash-header-actions">
              ${sellableTrashIds.length > 0 ? `<button type="button" class="btn btn-xs btn-trash" data-action="stash-sell-trash-prompt">🗑️ Sell Trash (${sellableTrashIds.length})</button>` : ''}
              <button type="button" class="btn btn-xs btn-danger" data-action="stash-sell-tagged-prompt" ${taggedSellIds.length <= 0 ? 'disabled' : ''}>🪙 Sell Tagged (${taggedSellIds.length})</button>
            </div>
          </div>
          ${stashFilterBar}
          ${gearSubFilterBar}
          ${stashToolbarHtml}
          ${infoCardHtml}
          ${bankHtml}
        </div>
      </div>
    `;
  }

  const PD_SILHOUETTES = {
    head: '<path d="M7 19V11a7 7 0 0 1 14 0v8l-3-2v-4h-8v4z"/><path d="M14 9v6"/>',
    cape: '<path d="M10 6h8l3 16H7z"/><path d="M11 6c1-2 5-2 6 0"/>',
    neck: '<path d="M7 8c1 7 13 7 14 0"/><circle cx="14" cy="17" r="3"/>',
    ammo: '<path d="M7 17L17 7M12 20l9-9M5 12l8-8"/><path d="M14 7h3v3M18 11h3v3M10 4h3v3"/>',
    weapon: '<path d="M6 21l15-15"/><path d="M15 6h6v6"/><path d="M8 15l4 4"/>',
    body: '<path d="M9 6l5 2 5-2 4 4-3 3-1-1v10H9V12l-1 1-3-3z"/>',
    shield: '<path d="M14 5l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V8z"/><path d="M14 9v8M10 13h8"/>',
    legs: '<path d="M9 5h10l1 17h-4l-2-9-2 9H8z"/>',
    gloves: '<path d="M6 12l3-4 4 3-2 4-4 1zM14 14l4-3 4 4-3 5-5-2z"/>',
    boots: '<path d="M7 7h4v10h3v3H7zM15 7h4v10h3v3h-7z"/>',
    ring: '<circle cx="14" cy="15" r="5.5"/><path d="M11 8l3-3 3 3-3 2z"/>',
  };

  const PD_META = [
    { key: 'head', label: 'Head', cls: 'pd-head' },
    { key: 'teleporter', label: 'TP', cls: 'pd-teleporter' },
    { key: 'cape', label: 'Cape', cls: 'pd-cape' },
    { key: 'neck', label: 'Neck', cls: 'pd-neck' },
    { key: 'ammo', label: 'Ammo', cls: 'pd-ammo' },
    { key: 'weapon', label: 'Weapon', cls: 'pd-weapon' },
    { key: 'body', label: 'Body', cls: 'pd-body' },
    { key: 'shield', label: 'Shield', cls: 'pd-shield' },
    { key: 'legs', label: 'Legs', cls: 'pd-legs' },
    { key: 'gloves', label: 'Gloves', cls: 'pd-gloves' },
    { key: 'boots', label: 'Boots', cls: 'pd-boots' },
    { key: 'ring', label: 'Ring', cls: 'pd-ring' },
  ];

  function renderPaperdoll(eq, inRun) {
    const state = DH.State.get();
    const selSlot = state.ui.selectedEquipSlot || 'weapon';
    const inv = inRun ? (state.run ? state.run.bag : {}) : state.bank;

    const slotBtns = PD_META.map((m) => {
      const id = eq[m.key];
      const isSelected = selSlot === m.key;

      // Dedicated Teleporter equipment slot (max 10 Teleport Charges!)
      if (m.key === 'teleporter') {
        const tpCur = inRun && state.run ? (state.run.teleportCharges || 0) : (state.teleportCharges || 0);
        const tpMax = DH.State.getMaxTeleportCharges();
        return `
          <button class="pd-slot ${tpCur > 0 ? 'filled' : ''} ${m.cls} ${isSelected ? 'selected' : ''}" data-action="select-slot" data-slot="teleporter" title="Teleporter (${tpCur}/${tpMax} Teleport Charges)">
            <span class="pd-item-ic" style="${tpCur <= 0 ? 'opacity:0.4' : ''}">🌀</span>
            <span class="pd-tier">${tpCur}/${tpMax}</span>
          </button>
        `;
      }

      // Expedition Cape fallback if owned and no other cape equipped
      if (m.key === 'cape' && !id && state.rewards.dg_cape) {
        return `
          <button class="pd-slot filled masterwork ${m.cls} ${isSelected ? 'selected' : ''}" data-action="select-slot" data-slot="cape" title="Expedition Cape">
            <span class="pd-item-ic">🧣</span>
            <span class="pd-tier">99</span>
          </button>
        `;
      }

      const it = id ? DH.Data.ITEMS[id] : null;
      if (!it) {
        return `
          <button class="pd-slot ${m.cls} ${isSelected ? 'selected' : ''}" data-action="select-slot" data-slot="${m.key}" title="Empty ${m.label}">
            <svg class="pd-sil" viewBox="0 0 28 28">${PD_SILHOUETTES[m.key]}</svg>
            <span class="pd-slot-lbl">${m.label}</span>
          </button>
        `;
      }

      const isMw = DH.Data.isMasterworkId(id);
      const badgeTxt = m.key === 'ammo'
        ? `×${inv[id] || 0}`
        : `T${it.tier || 1}`;

      return `
        <button class="pd-slot filled ${isMw ? 'masterwork' : ''} ${m.cls} ${isSelected ? 'selected' : ''}" data-action="select-slot" data-slot="${m.key}" title="${esc(it.name)}">
          ${qualityBadgeHtml(id, 'pd-qual')}
          <span class="pd-item-ic">${itemIcon(id)}</span>
          <span class="pd-tier">${badgeTxt}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="paperdoll-wrap">
        <div class="paperdoll-grid">${slotBtns}</div>
      </div>
    `;
  }

  function renderToolbeltCard(inRun) {
    const state = DH.State.get();
    const selSlot = state.ui.selectedEquipSlot || 'weapon';
    const belt = state.toolbelt || DH.State.createDefaultToolbelt();
    const isOpen = !!state.ui.toolbeltOpen;

    const gathSlots = DH.Data.TOOL_SLOTS.filter((ts) => ts.kind === 'gathering');
    const artSlots = DH.Data.TOOL_SLOTS.filter((ts) => ts.kind === 'artisan');

    const miniSummary = gathSlots.map((ts) => {
      const id = belt[ts.key];
      const it = id ? DH.Data.ITEMS[id] : null;
      const isMw = !!(it && DH.Data.isMasterworkId(id));
      const slotIcon = TOOL_UI_ICON[ts.key] ? uiIcon(TOOL_UI_ICON[ts.key], ts.icon) : ts.icon;
      return `<span>${slotIcon}${it ? `${isMw ? '★' : ''}T${it.tier}` : '—'}</span>`;
    }).join('') + `<span style="opacity:0.75">• ${artSlots.length}${uiIcon('smithing_hammer', '🔨')}</span>`;

    const renderSlotBtn = (ts) => {
      const id = belt[ts.key];
      const it = id ? DH.Data.ITEMS[id] : null;
      const stats = DH.State.getToolEffectiveStats(id);
      const isSelected = selSlot === `tool:${ts.key}`;
      const isArt = ts.kind === 'artisan';
      const spdPct = Math.round((isArt ? stats.artisanSpeedBonus : stats.speedBonus) * 100);
      const secTxt = isArt
        ? (stats.saveMatBonus > 0 ? `+${Math.round(stats.saveMatBonus * 100)}% save` : `+${Math.round(stats.masterworkBonus * 100)}% MW`)
        : `+${Math.round(stats.yieldBonus * 100)}% yld`;
      const emptyIcon = TOOL_UI_ICON[ts.key] ? uiIcon(TOOL_UI_ICON[ts.key], ts.icon) : ts.icon;
      return `
        <button class="tool-slot ${it ? 'is-equipped' : ''} ${stats.isMasterwork ? 'is-mw' : ''} ${isSelected ? 'is-selected' : ''}" data-action="select-slot" data-slot="tool:${ts.key}" data-equipped="${it ? 'true' : 'false'}" data-mw="${stats.isMasterwork ? 'true' : 'false'}" aria-pressed="${isSelected ? 'true' : 'false'}" title="${it ? esc(it.name) : 'Empty ' + ts.name}">
          ${it ? qualityBadgeHtml(id, 'tool-slot-qual') : ''}
          <span class="tool-slot-ic">${it ? itemIcon(id) : emptyIcon}</span>
          <span class="tool-slot-name">${ts.name}</span>
          <span class="tool-slot-meta">${it ? `T${it.tier} • +${spdPct}%` : 'Empty'}</span>
          ${it ? `<span class="card-sub" style="font-size:8px">${secTxt}</span>` : ''}
        </button>
      `;
    };

    return `
      <div class="card toolbelt-card">
        <button class="toolbelt-toggle" data-action="toggle-toolbelt" aria-expanded="${isOpen}">
          <span class="card-title">${uiIcon('toolbelt', '🧰')} Toolbelt</span>
          <span class="toolbelt-mini">${miniSummary} <strong style="color:var(--accent);font-size:12px">${isOpen ? '▴' : '▾'}</strong></span>
        </button>
        ${isOpen ? `
          <div class="toolbelt-body">
            <div class="card-sub" style="margin-bottom:4px">${uiIcon('gathering', '⛏️')} Gathering Tools</div>
            <div class="toolbelt-grid" style="margin-bottom:6px">${gathSlots.map(renderSlotBtn).join('')}</div>
            <div class="card-sub" style="margin-bottom:4px">${uiIcon('artisan', '🔨')} Artisan Tools</div>
            <div class="toolbelt-grid">${artSlots.map(renderSlotBtn).join('')}</div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderSelectedSlotPanel(eq, inRun) {
    const state = DH.State.get();
    const slotKey = state.ui.selectedEquipSlot || 'weapon';

    if (slotKey === 'teleporter') {
      const tpCur = inRun && state.run ? (state.run.teleportCharges || 0) : (state.teleportCharges || 0);
      const tpMax = DH.State.getMaxTeleportCharges();
      const runesInStash = state.bank.law_rune || 0;
      const room = Math.max(0, tpMax - tpCur);
      const canAdd = Math.min(room, runesInStash);
      return `
        <div class="item-row" style="border-color:var(--accent-glow)">
          <div class="item-left">
            <div class="item-ic">🌀</div>
            <div style="min-width:0">
              <div class="item-title">Teleporter <span class="badge">${tpCur}/${tpMax} Charges</span></div>
              <div class="item-meta">${inRun
                ? 'Powers Waystone drops & Waystone TP (1 charge each; Home TP is free). Recharge at Camp Loadout.'
                : `Charge with Teleport Runes before delving (${runesInStash} in Strongbox).`}</div>
            </div>
          </div>
          ${!inRun
            ? `<div style="display:flex;gap:4px;flex-shrink:0">
                 <button class="btn btn-xs btn-primary" data-action="charge-teleporter" data-qty="1" ${canAdd < 1 ? 'disabled' : ''}>+1</button>
                 <button class="btn btn-xs btn-gold" data-action="charge-teleporter" data-qty="10" ${canAdd < 1 ? 'disabled' : ''}>Fill (${canAdd})</button>
               </div>`
            : ''}
        </div>
      `;
    }

    if (slotKey.startsWith('tool:')) {
      const tKey = slotKey.slice(5);
      const ts = DH.Data.TOOL_SLOTS.find((t) => t.key === tKey);
      const toolId = state.toolbelt && state.toolbelt[tKey];
      if (!toolId || !DH.Data.ITEMS[toolId]) {
        return `<div class="item-row"><div class="item-left"><div class="item-ic">${ts ? ts.icon : '🧰'}</div><div><div class="item-title">${ts ? ts.name : tKey} — Empty</div><div class="item-meta">Craft tools at Artificer → 🧰 Tools or equip one from Strongbox below.</div></div></div></div>`;
      }
      const it = DH.Data.ITEMS[toolId];
      const stats = DH.State.getToolEffectiveStats(toolId);
      const isArt = stats.kind === 'artisan';
      const bonusLine = isArt
        ? `⚡ +${Math.round(stats.artisanSpeedBonus * 100)}% Craft Speed • ${stats.saveMatBonus > 0 ? `✨ +${Math.round(stats.saveMatBonus * 100)}% Save Mats` : `⚔️ +${Math.round(stats.masterworkBonus * 100)}% Masterwork`}`
        : `⚡ +${Math.round(stats.speedBonus * 100)}% Speed • ⛏️ +${Math.round(stats.yieldBonus * 100)}% Yield`;
      return `
        <div class="item-row" style="border-color:var(--accent-glow)">
          <div class="item-left">
            <div class="item-ic">${itemIcon(toolId)}</div>
            <div style="min-width:0">
              <div class="item-title">${it.name} ${qualityBadgeHtml(toolId)} <span class="badge">T${it.tier}</span></div>
              <div class="item-meta">${ts ? ts.activity : 'Tool'} • Req ${isArt ? 'Art' : 'Gath'} Lv.${it.req || 1}</div>
              <div class="item-meta" style="color:var(--accent)">${bonusLine}</div>
            </div>
          </div>
          ${!inRun ? `<button class="btn btn-xs" data-action="stash-unequip-tool" data-slot="${tKey}">Remove</button>` : ''}
        </div>
      `;
    }

    const meta = PD_META.find((m) => m.key === slotKey) || PD_META[4];
    const inv = inRun ? (state.run ? state.run.bag : {}) : state.bank;

    const id = eq[slotKey];
    if (!id && slotKey === 'cape' && state.rewards.dg_cape) {
      return `
        <div class="item-row" style="border-color:#fbbf24">
          <div class="item-left">
            <div class="item-ic">🧣</div>
            <div>
              <div class="item-title">Expedition Cape (Mastery 99)</div>
              <div class="item-meta">+12% all combat power, +15% Floor XP & permanent carry.</div>
            </div>
          </div>
        </div>
      `;
    }

    const it = id ? DH.Data.ITEMS[id] : null;
    if (!id || !it) {
      return `<div class="item-row"><div class="item-left"><div class="item-ic">⬜</div><div><div class="item-title">${meta.label} Slot — Empty</div><div class="item-meta">Tap Equip on a ${meta.label} item below (or craft at Artificer / loot in Dungeon).</div></div></div></div>`;
    }

    const es = DH.Combat.getItemEffectiveStats(id);
    const removeAct = inRun ? 'run-unequip' : 'stash-unequip';

    const qualBadge = qualityBadgeHtml(id);
    return `
      <div class="item-row" style="border-color:var(--accent-glow)">
        <div class="item-left">
          <div class="item-ic">${itemIcon(id)}</div>
          <div style="min-width:0">
            <div class="item-title">${it.name}${slotKey === 'ammo' ? ` ×${inv[id] || 0}` : ` ${qualBadge} <span class="badge">T${it.tier}</span>`}</div>
            <div class="item-meta">${slotKey === 'ammo' ? it.guide : `Pwr ${es.power} • Arm ${es.armour}${es.hpBonus ? ' • +' + es.hpBonus + ' HP' : ''}`}</div>
            ${slotKey !== 'ammo' ? `<div class="item-meta" style="color:var(--accent)">${it.ringEffect ? formatRingEffectText(it) : formatGearBonusText(id)}</div>` : ''}
          </div>
        </div>
        <div class="item-actions">
          <button class="btn btn-xs" data-action="${removeAct}" data-slot="${slotKey}">Remove</button>
        </div>
      </div>
    `;
  }

  function renderCampLoadoutInner() {
    const state = DH.State.get();
    const eq = DH.State.getEquippedGearIds();
    const b = DH.State.getStatBonuses();
    const combatLvl = DH.State.getCombatLevel();
    const wep = eq.weapon ? DH.Data.ITEMS[eq.weapon] : null;
    const style = wep ? wep.style : 'melee';
    const selSlot = state.ui.selectedEquipSlot || 'weapon';
    const showAllGear = !!state.ui.showAllSwapGear;

    const styleMeta = {
      melee: { icon: '⚔️', label: 'MELEE', note: 'Scales with STR • Strong vs Ranged • Weak vs Magic' },
      ranged: { icon: '🏹', label: 'RANGED', note: 'Scales with PER • Strong vs Magic • Arrows boost dmg (weak shot at 0)' },
      magic: { icon: '🪄', label: 'MAGIC', note: 'Scales with INT • Strong vs Melee • Runes boost dmg (cantrip at 0)' },
    }[style];
    const synergy = DH.State.getSetSynergy(eq);
    const twoH = DH.State.isTwoHanded(eq.weapon);
    const relicTotals = DH.State.getTotalRelicTiers();

    let totalPwr = DH.Balance.combat.basePlayerPower + combatLvl * DH.Balance.combat.playerPowerPerCombatLv
      + (style === 'melee' ? b.meleeMaxHitBonus : style === 'magic' ? b.magicDmgBonus : b.rangedDmgBonus);
    let totalArm = DH.Balance.combat.basePlayerArmour + b.defenceBonus + combatLvl * DH.Balance.combat.playerArmourPerCombatLv;
    let totalHp = b.baseMaxHp + DH.State.getRingEffect('tank').hpBonus;
    for (const sl of DH.State.STAT_GEAR_SLOTS) {
      if (!eq[sl]) continue;
      if (sl === 'shield' && twoH) continue;
      const es = DH.Combat.getItemEffectiveStats(eq[sl]);
      totalPwr += es.power;
      totalArm += es.armour;
      totalHp += es.hpBonus;
    }
    totalPwr *= 1 + synergy.pct;

    const gatherLvl = DH.State.getSkillLevel('gathering');
    const artLvl = DH.State.getSkillLevel('artisan');
    const isToolSel = selSlot.startsWith('tool:');
    const selToolKey = isToolSel ? selSlot.slice(5) : null;
    const allGearIds = Object.keys(state.bank).filter((id) => state.bank[id] > 0 && DH.Data.ITEMS[id] && (DH.Data.ITEMS[id].slot || DH.Data.ITEMS[id].toolType));
    const matchingIds = allGearIds.filter((id) => {
      const it = DH.Data.ITEMS[id];
      return isToolSel ? it.toolType === selToolKey : it.slot === selSlot;
    });
    const swapMode = state.ui.swapMode || (showAllGear ? 'all' : 'slot');
    const isBisAny = swapMode === 'bis' || swapMode === 'bis_slot';
    const bisStyle = state.ui.bisStyle || style || 'melee';
    const slotLabel = isToolSel
      ? ((DH.Data.TOOL_SLOTS.find((t) => t.key === selToolKey) || {}).name || selToolKey)
      : ((PD_META.find((m) => m.key === selSlot) || {}).label || selSlot);
    const BIS_SLOTS = ['weapon', 'shield', 'head', 'body', 'legs', 'gloves', 'boots', 'cape', 'neck', 'ring', 'ammo'];
    const scoreForBis = (id, slot, targetStyle) => {
      const it = DH.Data.ITEMS[id];
      if (!it || combatLvl < (it.req || 1)) return -1;
      if (slot === 'ammo') {
        if (it.style !== targetStyle && !DH.Data.hasTag(id, targetStyle)) return -1;
        return (it.tier || 0) * 100 + (it.ammoBonusPct || 0) * 100;
      }
      const es = DH.Combat.getItemEffectiveStats(id);
      const sb = it.statBonus || {};
      const sbSum = Object.values(sb).reduce((acc, v) => acc + (Number(v) || 0), 0);
      const isExactStyle = it.style === targetStyle || DH.Data.hasTag(id, targetStyle);
      const isNeutral = !it.style || it.style === 'neutral' || it.style === 'all';
      if (slot === 'weapon' || slot === 'shield') {
        if (!isExactStyle) return -1;
      } else if (!isExactStyle && !isNeutral) {
        return -1;
      }
      const stylePref = isExactStyle ? 15 : 0;
      return (es.power || 0) + (es.armour || 0) + (es.hpBonus || 0) * 0.25 + sbSum * 2 + stylePref;
    };
    const bisMap = new Map();
    const bisIds = [];
    if (swapMode === 'bis_slot') {
      if (isToolSel) {
        let bestId = null;
        let bestTier = -1;
        for (const id of allGearIds) {
          const it = DH.Data.ITEMS[id];
          if (it.toolType !== selToolKey) continue;
          const ts = DH.State.getToolEffectiveStats(id);
          const isArt = ts.kind === 'artisan';
          if ((isArt ? artLvl : gatherLvl) < (it.req || 1)) continue;
          if ((it.tier || 0) > bestTier) {
            bestTier = it.tier || 0;
            bestId = id;
          }
        }
        if (bestId) {
          const curId = state.toolbelt && state.toolbelt[selToolKey];
          const curTier = (curId && DH.Data.ITEMS[curId] && DH.Data.ITEMS[curId].tier) || 0;
          bisMap.set(bestId, { isUpg: bestTier > curTier });
          bisIds.push(bestId);
        }
      } else {
        let bestId = null;
        let bestScore = -1;
        for (const id of allGearIds) {
          const it = DH.Data.ITEMS[id];
          if (it.slot !== selSlot) continue;
          const sc = scoreForBis(id, selSlot, bisStyle);
          if (sc > bestScore) {
            bestScore = sc;
            bestId = id;
          }
        }
        if (bestId) {
          const eqId = eq && eq[selSlot];
          const eqScore = eqId ? scoreForBis(eqId, selSlot, bisStyle) : -1;
          bisMap.set(bestId, { isUpg: bestScore > eqScore });
          bisIds.push(bestId);
        }
      }
    } else if (swapMode === 'bis') {
      for (const sl of BIS_SLOTS) {
        let bestId = null;
        let bestScore = -1;
        for (const id of allGearIds) {
          const it = DH.Data.ITEMS[id];
          if (it.slot !== sl) continue;
          const sc = scoreForBis(id, sl, bisStyle);
          if (sc > bestScore) {
            bestScore = sc;
            bestId = id;
          }
        }
        if (bestId) {
          const eqId = eq && eq[sl];
          const eqScore = eqId ? scoreForBis(eqId, sl, bisStyle) : -1;
          bisMap.set(bestId, { isUpg: bestScore > eqScore });
          bisIds.push(bestId);
        }
      }
    }

    const swapFilter = state.ui.swapFilter || 'all';
    const basePool = isBisAny
      ? bisIds
      : (swapMode === 'all' || matchingIds.length === 0 ? allGearIds : matchingIds);
    const displayIds = !isBisAny && (swapMode === 'all' || matchingIds.length === 0) && swapFilter !== 'all'
      ? basePool.filter((id) => DH.Data.hasTag(id, swapFilter))
      : basePool;
    const swapGroups = [
      { id: 'all', label: 'All', icon: '📦' },
      { id: 'melee', label: 'Melee', icon: '⚔️' },
      { id: 'ranged', label: 'Ranged', icon: '🏹' },
      { id: 'magic', label: 'Magic', icon: '🪄' },
      { id: 'neutral', label: 'Neutral', icon: '🧤' },
      { id: 'ring', label: 'Rings', icon: '💍' },
      { id: 'ammo', label: 'Ammo', icon: '➶' },
      { id: 'tool', label: 'Tools', icon: '🧰' },
    ];
    const swapFilterBar = (swapMode === 'bis' || (swapMode === 'bis_slot' && !isToolSel))
      ? `<div class="filter-strip is-scrollable loadout-swap-filters">${[
          { id: 'melee', label: 'Melee', icon: '⚔️' },
          { id: 'ranged', label: 'Ranged', icon: '🏹' },
          { id: 'magic', label: 'Magic', icon: '🪄' },
        ].map((s) => `<button type="button" class="filter-pill ${bisStyle === s.id ? 'active' : ''}" data-action="set-bis-style" data-style="${s.id}">${s.icon} ${s.label}</button>`).join('')}</div>`
      : (!isBisAny && (swapMode === 'all' || matchingIds.length === 0)
          ? renderTagFilterStrip(allGearIds, swapFilter, 'set-swap-filter', swapGroups, 'is-scrollable loadout-swap-filters')
          : '');

    const selSwapId = (state.ui.selectedSwapId && displayIds.includes(state.ui.selectedSwapId))
      ? state.ui.selectedSwapId
      : (displayIds[0] || null);

    let swapCompareHtml = '';
    if (selSwapId && DH.Data.ITEMS[selSwapId]) {
      const it = DH.Data.ITEMS[selSwapId];
      const qty = state.bank[selSwapId] || 0;
      const bisInfo = isBisAny ? bisMap.get(selSwapId) : null;
      if (it.toolType) {
        const ts = DH.State.getToolEffectiveStats(selSwapId);
        const isArt = ts.kind === 'artisan';
        const canUse = (isArt ? artLvl : gatherLvl) >= (it.req || 1);
        const curToolId = state.toolbelt && state.toolbelt[it.toolType];
        const curTs = curToolId && DH.Data.ITEMS[curToolId] ? DH.State.getToolEffectiveStats(curToolId) : null;
        const deltaParts = [];
        if (isArt) {
          const dSpd = Math.round((ts.artisanSpeedBonus - (curTs ? curTs.artisanSpeedBonus : 0)) * 100);
          deltaParts.push(`Craft ${dSpd >= 0 ? '+' : ''}${dSpd}%`);
          if (ts.saveMatBonus > 0) {
            const dSave = Math.round((ts.saveMatBonus - (curTs ? curTs.saveMatBonus : 0)) * 100);
            deltaParts.push(`Save ${dSave >= 0 ? '+' : ''}${dSave}%`);
          } else {
            const dMw = Math.round((ts.masterworkBonus - (curTs ? curTs.masterworkBonus : 0)) * 100);
            deltaParts.push(`MW ${dMw >= 0 ? '+' : ''}${dMw}%`);
          }
        } else {
          const dSpd = Math.round((ts.speedBonus - (curTs ? curTs.speedBonus : 0)) * 100);
          const dYld = Math.round((ts.yieldBonus - (curTs ? curTs.yieldBonus : 0)) * 100);
          deltaParts.push(`Speed ${dSpd >= 0 ? '+' : ''}${dSpd}%`);
          deltaParts.push(`Yield ${dYld >= 0 ? '+' : ''}${dYld}%`);
        }
        swapCompareHtml = `
          <div class="loadout-swap-preview">
            <div class="loadout-swap-preview-left">
              <div class="loadout-swap-preview-ic">${itemIcon(selSwapId)}</div>
              <div class="loadout-swap-preview-meta">
                <div class="loadout-swap-preview-title">
                  ${esc(it.name)}${qty > 1 ? ` ×${qty}` : ''}
                  ${qualityBadgeHtml(selSwapId)}
                  <span class="badge">T${it.tier}</span>
                  ${bisInfo ? '<span class="badge loadout-bis-badge">★ BiS</span>' : ''}
                </div>
                <div class="loadout-swap-preview-sub">vs Equipped: ${deltaParts.join(' • ')} • Req ${isArt ? 'Art' : 'Gath'} Lv.${it.req || 1}</div>
              </div>
            </div>
            <button type="button" class="btn btn-xs btn-gold loadout-equip-btn" data-action="stash-equip-tool" data-id="${selSwapId}" ${!canUse ? 'disabled' : ''}>Equip</button>
          </div>
        `;
      } else {
        const es = DH.Combat.getItemEffectiveStats(selSwapId);
        const canWear = combatLvl >= (it.req || 1);
        const curEqId = eq && eq[it.slot];
        const curEs = curEqId && DH.Data.ITEMS[curEqId] ? DH.Combat.getItemEffectiveStats(curEqId) : { power: 0, armour: 0, hpBonus: 0 };
        const fmtD = (label, diff) => diff === 0 ? '' : `<span class="${diff > 0 ? 'text-pos' : 'text-neg'}">${label} ${diff > 0 ? '+' : ''}${diff}</span>`;
        const diffs = it.slot === 'ammo'
          ? [esc(it.guide || '')]
          : [fmtD('Pwr', es.power - curEs.power), fmtD('Arm', es.armour - curEs.armour), fmtD('HP', es.hpBonus - curEs.hpBonus)].filter(Boolean);
        const cmpLine = diffs.length > 0 ? diffs.join(' • ') : `Same stats (Pwr ${es.power} • Arm ${es.armour})`;
        const qualBadge = qualityBadgeHtml(selSwapId);
        swapCompareHtml = `
          <div class="loadout-swap-preview">
            <div class="loadout-swap-preview-left">
              <div class="loadout-swap-preview-ic">${itemIcon(selSwapId)}</div>
              <div class="loadout-swap-preview-meta">
                <div class="loadout-swap-preview-title">
                  ${esc(it.name)}${qty > 1 ? ` ×${qty}` : ''}
                  ${qualBadge}
                  <span class="badge">${it.slot.toUpperCase()}${it.tier ? ' T' + it.tier : ''}</span>
                  ${bisInfo ? '<span class="badge loadout-bis-badge">★ BiS</span>' : ''}
                </div>
                <div class="loadout-swap-preview-sub">vs Equipped: ${cmpLine} • Req Cbt Lv.${it.req || 1}</div>
              </div>
            </div>
            <button type="button" class="btn btn-xs btn-gold loadout-equip-btn" data-action="stash-equip" data-id="${selSwapId}" ${!canWear ? 'disabled' : ''}>Equip</button>
          </div>
        `;
      }
    }

    const swapGridHtml = displayIds.length > 0
      ? `<div class="loadout-swap-grid">${displayIds.map((id) => {
          const it = DH.Data.ITEMS[id];
          const qty = state.bank[id] || 0;
          const isSel = id === selSwapId;
          const bisInfo = isBisAny ? bisMap.get(id) : null;
          let canEquip = true;
          let isMw = false;
          if (it.toolType) {
            const ts = DH.State.getToolEffectiveStats(id);
            canEquip = (ts.kind === 'artisan' ? artLvl : gatherLvl) >= (it.req || 1);
            isMw = !!ts.isMasterwork;
          } else {
            const es = DH.Combat.getItemEffectiveStats(id);
            canEquip = combatLvl >= (it.req || 1);
            isMw = !!es.isMasterwork;
          }
          const tierLabel = it.tier ? `T${it.tier}` : '';
          const qLbl = qualityShortLabel(id);
          const qKey = qLbl ? DH.Data.getQualityKey(id) : '';
          const bottomStripHtml = qLbl
            ? `<span class="merchant-tile-price q-badge q-${qKey}">${qLbl}</span>`
            : `<span class="merchant-tile-price">${qty > 1 ? `×${qty > 999 ? Math.floor(qty / 1000) + 'k' : qty}` : (it.slot ? it.slot.slice(0, 5).toUpperCase() : '')}</span>`;
          return `
            <button type="button" class="merchant-buy-tile loadout-swap-tile ${isSel ? 'selected' : ''} ${isMw ? 'is-mw' : ''} ${!canEquip ? 'is-locked' : ''}" data-action="select-swap-item" data-id="${id}" title="${esc(it.name)}${qty > 1 ? ' (×' + qty + ')' : ''}">
              ${tierLabel ? `<span class="loadout-tile-tier ${isMw ? 'mw' : ''}">${tierLabel}</span>` : ''}
              ${bisInfo ? `<span class="loadout-tile-bis" title="${bisInfo.isUpg ? 'Best in Slot (Upgrade)' : 'Best in Slot'}">★</span>` : ''}
              <span class="merchant-tile-ic">${itemIcon(id)}</span>
              ${bottomStripHtml}
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">${swapMode === 'bis_slot' ? (isToolSel ? `No wearable ${slotLabel} in Strongbox.` : `No wearable ${bisStyle} ${slotLabel} in Strongbox.`) : 'No matching gear or tools in Strongbox. Craft at the Artificer or loot in the Dungeon!'}</div>`;

    const maxPresets = DH.State.getMaxLoadoutPresets ? DH.State.getMaxLoadoutPresets() : 6;
    const presetButtons = Array.from({ length: maxPresets }, (_, idx) => {
      const unlocked = DH.State.isLoadoutUnlocked(idx);
      const isActive = unlocked && state.activeLoadoutIndex === idx;
      const preset = state.loadouts && state.loadouts[idx];
      const rewardDef = DH.Data.MARMAROS_REWARDS.find((r) => r.id === `loadout_slot_${idx + 1}`);
      const autoIcon = preset
        ? (preset.style === 'ranged' ? '🏹' : preset.style === 'magic' ? '🪄' : '⚔️')
        : '📋';
      const styleIcon = (preset && preset.customIcon) ? preset.customIcon : autoIcon;

      if (!unlocked) {
        return `
          <button class="seg-btn" style="opacity:0.55" data-action="switch-preset" data-idx="${idx}" title="Unlock at Quartermaster Orin">
            <span>🔒 Loadout ${idx + 1}</span>
            <span class="seg-sub">🔮 ${rewardDef ? rewardDef.cost.toLocaleString() : '?'}</span>
          </button>
        `;
      }

      const label = (preset && preset.customName) ? esc(preset.name) : `Loadout ${idx + 1}`;
      return `
        <button class="seg-btn ${isActive ? 'active' : ''}" data-action="switch-preset" data-idx="${idx}">
          <span>${styleIcon} ${label}</span>
          <span class="seg-sub">${isActive ? '● Active' : 'Tap to Switch'}</span>
        </button>
      `;
    }).join('');

    const activeIdx = typeof state.activeLoadoutIndex === 'number' && DH.State.isLoadoutUnlocked(state.activeLoadoutIndex)
      ? state.activeLoadoutIndex
      : null;
    const activePreset = activeIdx !== null && state.loadouts ? state.loadouts[activeIdx] : null;
    const activeIcon = (activePreset && activePreset.customIcon) || styleMeta.icon;
    const activeLabel = activePreset
      ? ((activePreset.customName) ? esc(activePreset.name) : `Loadout ${activeIdx + 1}`)
      : null;
    const presetsExpanded = state.ui.presetsExpanded !== false;
    const unlockedPresetCount = Array.from({ length: maxPresets }, (_, i) => i).filter((i) => DH.State.isLoadoutUnlocked(i)).length;

    return `
      <div class="split-pane">
        <div class="split-left loadout-pane">
          <div class="card card-themed">
            <div class="card-header" style="margin-bottom:4px">
              <div class="card-title">${uiIcon('armour', '🛡️')} Loadout</div>
              <div style="display:flex;align-items:center;gap:4px">
                ${activeIdx !== null
                  ? `<button class="btn btn-xs" data-action="open-preset-icons" data-idx="${activeIdx}" title="Change Loadout Style Icon">${activeIcon}</button>
                     <button class="btn btn-xs" data-action="rename-preset" data-idx="${activeIdx}" title="Rename Loadout">✏️</button>`
                  : ''}
              </div>
            </div>
            <div class="loadout-split-row">
              <div class="loadout-stats-col">
                <div class="loadout-stat-row"><span>${uiIcon('atk', '⚔️')} Power</span><strong>${Math.round(totalPwr)}</strong></div>
                <div class="loadout-stat-row"><span>${uiIcon('armour', '🛡️')} Armour</span><strong>${Math.round(totalArm)}</strong></div>
                <div class="loadout-stat-row"><span>${uiIcon('con', '❤️')} Max HP</span><strong>${Math.round(totalHp)}</strong></div>
                <div class="loadout-stat-row"><span>${uiIcon('max_mp', '✨')} Max MP</span><strong>${b.maxMana}</strong></div>
                <button class="loadout-stat-row is-relic" data-action="open-monolith-relic" title="Open Monolith to upgrade your Eldervale Relics">
                  <span>${uiIcon('relics', '🔮')} Relics</span>
                  <strong>T${relicTotals.total}/${relicTotals.max} ›</strong>
                </button>
                <div class="loadout-stat-row ${synergy.count > 0 ? 'is-accent' : ''}" title="+4% accuracy & damage per armour piece matching your weapon style">
                  <span>${uiIcon('set_bonus', '🧩')} Set ${synergy.count}/${synergy.max}</span>
                  <strong>+${Math.round(synergy.pct * 100)}%</strong>
                </div>
                ${eq.weapon ? `<div class="loadout-stat-row" title="${twoH ? '2H: higher burst, no off-hand' : '1H: faster swing, pairs with off-hand'}"><span>${uiIcon('grip', '✋')} Grip</span><strong>${twoH ? '2H' : '1H'}</strong></div>` : ''}
              </div>
              <div class="loadout-pd-col">
                ${renderPaperdoll(eq, false)}
              </div>
            </div>
            <div class="card-sub" style="text-align:center;margin:4px 0 8px">${styleMeta.note}</div>
            <button type="button" class="preset-dropdown-head" data-action="toggle-presets-dropdown" aria-expanded="${presetsExpanded}">
              <span class="preset-dropdown-title">${uiIcon('loadout_presets', '📋')} Loadout Presets</span>
              <span class="preset-dropdown-meta">
                <span class="chip chip-accent">${activeLabel ? `${activeIcon} ${activeLabel}` : `${unlockedPresetCount}/${maxPresets} unlocked`}</span>
                <span class="card-sub" style="font-size:13px">${presetsExpanded ? '▴' : '▾'}</span>
              </span>
            </button>
            ${presetsExpanded ? `<div class="preset-grid-6" style="margin-top:6px">${presetButtons}</div>` : ''}
          </div>
          ${renderToolbeltCard(false)}
        </div>

        <div class="split-right">
          <div class="card loadout-swap-card">
            <div class="inline-inspect-bar loadout-inspect-card">
              <div class="loadout-inspect-head">
                <span class="loadout-inspect-title">🔍 Selected Slot: ${isToolSel ? ((DH.Data.TOOL_SLOTS.find((t) => t.key === selToolKey) || {}).name || selToolKey) : ((PD_META.find((m) => m.key === selSlot) || {}).label || selSlot)}</span>
                <span class="card-sub">Tap slot or tile</span>
              </div>
              ${renderSelectedSlotPanel(eq, false)}
              ${swapCompareHtml}
            </div>

            <div class="loadout-swap-header">
              <div class="card-title loadout-swap-title">🔄 Swap from Strongbox (${displayIds.length})</div>
              <select class="stash-sort-select loadout-swap-select" data-action="set-swap-mode" aria-label="Swap filter mode">
                <option value="slot" ${swapMode === 'slot' ? 'selected' : ''}>Only ${slotLabel}</option>
                <option value="bis_slot" ${swapMode === 'bis_slot' ? 'selected' : ''}>★ Best for ${slotLabel}</option>
                <option value="bis" ${swapMode === 'bis' ? 'selected' : ''}>★ Best Full Set</option>
                <option value="all" ${swapMode === 'all' ? 'selected' : ''}>All Gear</option>
              </select>
            </div>
            ${swapFilterBar}
            ${swapGridHtml}
          </div>
        </div>
      </div>
    `;
  }

  // --- MERCHANT SHELL (ALL TRADING: GOLD BUY/SELL + MARMAROS TOKEN TRADER) ---
  function renderMerchantShell(activeSub) {
    const state = DH.State.get();
    const dgLvl = DH.State.getSkillLevel('dungeoneering');

    if (activeSub === 'rewards') {
      const sortedRewards = DH.Data.MARMAROS_REWARDS.map((r, idx) => {
        const owned = !!state.rewards[r.id];
        const unlocked = dgLvl >= r.reqDg;
        const sortGroup = owned ? 2 : (unlocked ? 0 : 1);
        return { r, idx, owned, unlocked, sortGroup };
      }).sort((a, b) => (a.sortGroup - b.sortGroup) || (a.idx - b.idx));

      const selEntry = sortedRewards.find((e) => e.r.id === state.ui.selectedRewardId) || sortedRewards[0] || null;
      let qmInspectHtml = '';
      if (selEntry) {
        const { r, owned, unlocked } = selEntry;
        const canAfford = state.tokens >= r.cost;
        let actionBtnHtml = '';
        if (owned) {
          actionBtnHtml = `<button type="button" class="btn merchant-buy-cta qm-owned-cta" disabled>✓ Owned</button>`;
        } else if (!unlocked) {
          actionBtnHtml = `<button type="button" class="btn merchant-buy-cta qm-locked-cta" disabled>🔒 Requires Exp Lv.${r.reqDg}</button>`;
        } else {
          actionBtnHtml = `<button type="button" class="btn btn-gold merchant-buy-cta" data-action="buy-reward" data-id="${r.id}" ${!canAfford ? 'disabled' : ''}>BUY • 🔮 ${r.cost.toLocaleString()}</button>`;
        }
        qmInspectHtml = `
          <div class="inline-inspect-bar quartermaster-inspect-card">
            <div class="merchant-inspect-top">
              <div class="merchant-inspect-ic">${r.icon}</div>
              <div class="merchant-inspect-meta">
                <div class="merchant-inspect-head">
                  <span class="merchant-inspect-name">${esc(r.name)}</span>
                  <span class="badge merchant-stock-badge">Exp Lv.${r.reqDg}</span>
                </div>
                <div class="merchant-inspect-desc">${esc(r.desc || '')}</div>
              </div>
            </div>
            <div class="merchant-inspect-controls">
              ${actionBtnHtml}
            </div>
          </div>
        `;
      }

      const rewardTilesHtml = sortedRewards.map(({ r, owned, unlocked }) => {
        const isSel = selEntry && selEntry.r.id === r.id;
        const cantAfford = !owned && unlocked && state.tokens < r.cost;
        const stateClass = owned ? 'is-owned' : (!unlocked ? 'is-locked' : (cantAfford ? 'unaffordable' : ''));
        const cornerBadge = owned
          ? `<span class="qm-tile-badge qm-badge-owned" title="Owned">✓</span>`
          : (!unlocked ? `<span class="qm-tile-badge qm-badge-locked" title="Requires Exp Lv.${r.reqDg}">🔒</span>` : '');
        const bottomLabel = owned
          ? 'Owned'
          : (!unlocked ? `Lv.${r.reqDg}` : `${r.cost.toLocaleString()}`);
        return `
          <button type="button" class="merchant-buy-tile qm-reward-tile ${stateClass} ${isSel ? 'selected' : ''}" data-action="select-qm-reward" data-id="${r.id}" title="${esc(r.name)} (Exp Lv.${r.reqDg})">
            ${cornerBadge}
            <span class="merchant-tile-ic">${r.icon}</span>
            <span class="merchant-tile-price ${owned ? 'is-owned' : (!unlocked ? 'is-locked' : '')}">${bottomLabel}</span>
          </button>
        `;
      }).join('');

      const shQty = state.bank.soul_heart || 0;
      return `
        <div class="split-single">
          <div class="card card-themed qm-supplies-card">
            <div class="card-header merchant-buy-header">
              <div class="card-title">💜 Quartermaster Supplies</div>
            </div>
            <div class="qm-supply-row">
              <div class="qm-supply-left">
                <span class="qm-supply-ic">💜</span>
                <div class="qm-supply-text">
                  <div class="qm-supply-name">Soul Heart <span class="badge">×${shQty}</span></div>
                  <div class="qm-supply-meta">Revive on death (max 2/floor)</div>
                </div>
              </div>
              <div class="qm-supply-btns">
                <button type="button" class="btn btn-xs btn-primary" data-action="buy-qm-supply" data-id="soul_heart" data-qty="1" ${state.tokens < 2500 ? 'disabled' : ''}>1× (2,500)</button>
                <button type="button" class="btn btn-xs btn-gold" data-action="buy-qm-supply" data-id="soul_heart" data-qty="3" ${state.tokens < 6800 ? 'disabled' : ''}>3× (6,800)</button>
              </div>
            </div>
          </div>
          <div class="card card-themed qm-rewards-card">
            <div class="card-header merchant-buy-header">
              <div class="card-title">🧔 Quartermaster Orin — Token Rewards</div>
            </div>
            <div class="card-sub merchant-buy-sub">Permanent upgrades • Earn 20% of floor XP as Tokens</div>
            ${qmInspectHtml}
            <div class="merchant-buy-grid qm-reward-grid">${rewardTilesHtml}</div>
          </div>
        </div>
      `;
    }

    const merchStock = DH.State.getDynamicMerchantStock();
    const maxMatTier = DH.State.getMerchantMaxMatTier();
    const seenBuy = new Set();
    const uniqueBuyIds = [];
    for (const e of merchStock) {
      if (!e || !e.id || seenBuy.has(e.id) || !DH.Data.ITEMS[e.id]) continue;
      seenBuy.add(e.id);
      uniqueBuyIds.push(e.id);
    }

    const matchBuyFilter = (id, flt) => {
      if (!flt || flt === 'all') return true;
      const it = DH.Data.ITEMS[id];
      if (!it) return false;
      if (flt === 'potions') return it.category === 'potion';
      if (flt === 'food') return it.category === 'food';
      if (flt === 'materials') return it.category !== 'potion' && it.category !== 'food';
      return true;
    };

    const BUY_FILTERS = [
      { id: 'all', label: 'All', icon: uiIcon('filter_all', '') },
      { id: 'potions', label: 'Potions', icon: uiIcon('filter_potions', '') },
      { id: 'food', label: 'Food', icon: uiIcon('filter_food', '') },
      { id: 'materials', label: 'Materials', icon: uiIcon('filter_materials', '') },
    ];
    const buyFilter = state.ui.buyFilter || 'all';
    const buyQty = [1, 5, 10].includes(Number(state.ui.buyQty)) ? Number(state.ui.buyQty) : 1;
    const filteredBuyIds = uniqueBuyIds.filter((id) => matchBuyFilter(id, buyFilter));
    const selBuyId = (state.ui.selectedBuyId && filteredBuyIds.includes(state.ui.selectedBuyId))
      ? state.ui.selectedBuyId
      : (filteredBuyIds[0] || uniqueBuyIds[0] || null);

    let buyInspectHtml = '';
    if (selBuyId && DH.Data.ITEMS[selBuyId]) {
      const it = DH.Data.ITEMS[selBuyId];
      const ownedQty = state.bank[selBuyId] || 0;
      const totalCost = Math.round(it.price * buyQty);
      const canAfford = state.gold >= totalCost;
      buyInspectHtml = `
        <div class="inline-inspect-bar merchant-inspect-card">
          <div class="merchant-inspect-top">
            <div class="merchant-inspect-ic">${itemIcon(selBuyId)}</div>
            <div class="merchant-inspect-meta">
              <div class="merchant-inspect-head">
                <span class="merchant-inspect-name">${esc(it.name)}</span>
                ${qualityBadgeHtml(selBuyId)}
                <span class="badge merchant-stock-badge">In Strongbox: ${ownedQty}</span>
              </div>
              <div class="merchant-inspect-desc">${esc(it.guide || '')}</div>
            </div>
          </div>
          <div class="merchant-inspect-controls">
            <div class="merchant-qty-bar" role="group" aria-label="Buy quantity">
              ${[1, 5, 10].map((q) => `<button type="button" class="merchant-qty-pill ${buyQty === q ? 'active' : ''}" data-action="set-buy-qty" data-qty="${q}">${q}×</button>`).join('')}
            </div>
            <button type="button" class="btn btn-gold merchant-buy-cta" data-action="market-buy" data-id="${selBuyId}" data-qty="${buyQty}" ${!canAfford ? 'disabled' : ''}>BUY ${buyQty}× • 🪙 ${formatMoneyText(totalCost)}</button>
          </div>
        </div>
      `;
    }

    const buyFilterBar = `<div class="filter-strip is-scrollable merchant-filter-strip">${BUY_FILTERS.map((f) => {
      const cnt = uniqueBuyIds.filter((id) => matchBuyFilter(id, f.id)).length;
      if (f.id !== 'all' && cnt === 0) return '';
      return `<button type="button" class="filter-pill ${buyFilter === f.id ? 'active' : ''}" data-action="set-buy-filter" data-filter="${f.id}">${f.icon} ${f.label} (${cnt})</button>`;
    }).filter(Boolean).join('')}</div>`;

    const buyGridHtml = filteredBuyIds.length > 0
      ? `<div class="merchant-buy-grid">${filteredBuyIds.map((id) => {
          const it = DH.Data.ITEMS[id];
          const owned = state.bank[id] || 0;
          const cost = Math.round(it.price * buyQty);
          const isSel = id === selBuyId;
          const cantAfford = state.gold < cost;
          return `
            <button type="button" class="merchant-buy-tile ${isSel ? 'selected' : ''} ${cantAfford ? 'unaffordable' : ''}" data-action="select-buy-item" data-id="${id}" title="${esc(it.name)} — ${formatMoneyText(cost)} (${buyQty}×)">
              ${qualityBadgeHtml(id, 'merchant-tile-qual')}
              <span class="merchant-tile-stock">×${owned > 999 ? Math.floor(owned / 1000) + 'k' : owned}</span>
              <span class="merchant-tile-ic">${itemIcon(id)}</span>
              <span class="merchant-tile-price">${formatMoneyText(cost)}</span>
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">No supplies match this filter.</div>`;

    const allSellIds = Object.keys(state.bank).filter((id) => state.bank[id] > 0 && DH.Data.ITEMS[id]);
    const merchantTaggedSellIds = allSellIds.filter((id) => id !== 'soul_heart' && !DH.State.isTrashItem(id) && DH.State.getItemTag(id) === 'sell' && !DH.State.isManualSellOnly(id));
    const merchantTrashIds = allSellIds.filter((id) => id !== 'soul_heart' && DH.State.isTrashItem(id) && DH.State.getItemTag(id) !== 'keep');
    const sellFilter = state.ui.sellFilter || 'all';
    const sellIds = sellFilter === 'all' ? allSellIds : allSellIds.filter((id) => DH.Data.hasTag(id, sellFilter));
    const sellFilterBar = renderTagFilterStrip(allSellIds, sellFilter, 'set-sell-filter');

    const selSellId = (state.ui.selectedSellId && sellIds.includes(state.ui.selectedSellId))
      ? state.ui.selectedSellId
      : (sellIds[0] || null);
    let sellInspectHtml = '';
    if (selSellId) {
      const it = DH.Data.ITEMS[selSellId];
      const qty = state.bank[selSellId] || 0;
      const val = DH.Dungeon.getBankSellUnitPrice(selSellId);
      const sTag = DH.State.getItemTag(selSellId);
      const sKeep = sTag === 'keep';
      const sManual = DH.State.isManualSellOnly(selSellId);
      const sTrash = DH.State.isTrashItem(selSellId);
      const sBadge = `${sTrash ? ' <span class="badge badge-trash-tag">🗑️ Trash</span>' : ''}${sKeep
        ? ' <span class="badge">🔒 Keep</span>'
        : (sTag === 'sell' ? ' <span class="badge badge-sell-tag">🪙 Sell</span>' : '')}`;
      sellInspectHtml = `
        <div class="inline-inspect-bar merchant-sell-inspect-card">
          <div class="stash-info-top" style="margin-bottom:6px">
            <div class="stash-info-ic">${it.icon}</div>
            <div style="min-width:0;flex:1">
              <div class="item-title">${it.name} ${qualityBadgeHtml(selSellId)} <span class="badge">×${qty}</span>${sBadge}</div>
              <div class="item-meta">Sell value: ${formatMoney(val)} each${qty > 1 ? ` • Stack: ${formatMoney(val * qty)}` : ''}${sManual ? ' • Manual sell only' : ''}</div>
            </div>
          </div>
          <div class="stash-info-actions" style="margin-top:0">
            <button class="btn btn-xs" data-action="market-sell" data-id="${selSellId}" data-qty="1" ${sKeep ? 'disabled' : ''} title="${sKeep ? 'Clear Keep tag in Strongbox first' : 'Sell 1'}">Sell 1 (${formatMoneyText(val)})</button>
            ${qty >= 5 ? `<button class="btn btn-xs" data-action="market-sell" data-id="${selSellId}" data-qty="5" ${sKeep ? 'disabled' : ''}>Sell 5</button>` : ''}
            ${qty > 1 ? `<button class="btn btn-xs btn-gold" data-action="market-sell" data-id="${selSellId}" data-qty="${qty}" ${sKeep ? 'disabled' : ''}>Sell All (${formatMoneyText(val * qty)})</button>` : ''}
          </div>
        </div>
      `;
    }

    const sellGridHtml = sellIds.length > 0
      ? `<div class="stash-grid">${sellIds.map((id) => {
          const it = DH.Data.ITEMS[id];
          const qty = state.bank[id];
          const mw = DH.Data.isMasterworkId(id);
          const isSel = id === selSellId;
          const tag = DH.State.getItemTag(id);
          const isTrash = DH.State.isTrashItem(id);
          const topBadge = it.tier ? `T${it.tier}` : '';
          const tagCorner = tag === 'keep'
            ? `<span class="stash-tile-lock" title="Tagged Keep">🔒</span>`
            : (tag === 'sell'
                ? `<span class="stash-tile-sell" title="Tagged Sell">🪙</span>`
                : (isTrash ? `<span class="stash-tile-trash" title="Trash">🗑️</span>` : ''));
          return `
            <button class="stash-tile ${isSel ? 'selected' : ''} ${mw ? 'is-mw' : ''}" data-action="select-sell-item" data-id="${id}" title="${esc(it.name)} (×${qty})">
              ${tagCorner}
              ${topBadge ? `<span class="stash-tile-tier ${mw ? 'mw' : ''}">${topBadge}</span>` : ''}
              <span class="stash-tile-ic">${itemIcon(id)}</span>
              ${qualityBadgeHtml(id, 'stash-tile-qual')}
              <span class="stash-tile-qty">${qty > 999 ? Math.floor(qty / 1000) + 'k' : qty}</span>
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">${allSellIds.length > 0 ? 'No items match this filter.' : 'Nothing in Strongbox to sell.'}</div>`;

    return `
      <div class="split-pane">
        <div class="split-left">
          <div class="card card-themed merchant-buy-card">
            <div class="card-header merchant-buy-header">
              <div class="card-title">⚖️ Merchant — Buy Supplies</div>
            </div>
            <div class="card-sub merchant-buy-sub">Stock up to <strong>T${maxMatTier}</strong> • 100c = 1s • 10s = 1g</div>
            ${buyInspectHtml}
            ${buyFilterBar}
            ${buyGridHtml}
          </div>
        </div>
        <div class="split-right">
          <div class="card">
            <div class="card-header">
              <div class="card-title">💰 Sell Items from Strongbox (${sellIds.length}/${allSellIds.length})</div>
              <div class="stash-header-actions">
                ${merchantTrashIds.length > 0 ? `<button type="button" class="btn btn-xs btn-trash" data-action="stash-sell-trash-prompt">🗑️ Sell Trash (${merchantTrashIds.length})</button>` : ''}
                <button type="button" class="btn btn-xs btn-danger" data-action="stash-sell-tagged-prompt" ${merchantTaggedSellIds.length <= 0 ? 'disabled' : ''}>🪙 Sell Tagged (${merchantTaggedSellIds.length})</button>
              </div>
            </div>
            ${sellInspectHtml}
            ${sellFilterBar}
            ${sellGridHtml}
          </div>
        </div>
      </div>
    `;
  }

  // --- MONOLITH (CIRCULAR BLESSINGS + ELDERVALE RELIC RINGS) ---
  function renderTownAltar() {
    const state = DH.State.get();
    const RING_R = 34;
    const RING_CIRC = 2 * Math.PI * RING_R;

    const BLESS_COLORS = {
      valor: '#f43f5e',
      ward: '#10b981',
      fortune: '#f59e0b',
      craft: '#38bdf8',
    };
    const BLESS_SHORT = {
      valor: 'Valor',
      ward: 'Flow',
      fortune: 'Fortune',
      craft: 'Forge',
    };

    const selBlessId = state.ui.selectedBlessingId || state.altarBlessing || DH.Data.ALTAR_BLESSINGS[0].id;
    const selBless = DH.Data.ALTAR_BLESSINGS.find((bl) => bl.id === selBlessId) || DH.Data.ALTAR_BLESSINGS[0];
    const selBlessTier = DH.State.getBlessingTier(selBless.id);
    const selBlessMax = selBless.maxTier || 5;
    const selBlessActive = state.altarBlessing === selBless.id && selBlessTier > 0;
    const selBlessCost = DH.State.getBlessingUpgradeCost(selBless.id);
    const selBlessStats = DH.State.getBlessingBonus(selBless.id, true);

    const formatBlessingLive = (bl, st) => {
      if (st.tier <= 0) return bl.desc;
      if (bl.id === 'valor') return `Current (T${st.tier}): +${Math.round(st.dmgPct * 100)}% Damage, +${Math.round(st.cbtXpPct * 100)}% Combat XP & +${Math.round(st.ammoSavePct * 100)}% Ammo Saver / Rage Surge.`;
      if (bl.id === 'ward') return `Current (T${st.tier}): +${Math.round(st.hpPct * 100)}% Max HP, +${Math.round(st.resourceFlowPct * 100)}% Resource Flow (+${Math.round(st.focusFlowPct * 100)}% Focus, -${Math.round(st.rageDecayCutPct * 100)}% Rage decay) & -${st.triangleWard.toFixed(2)}× Triangle Ward.`;
      if (bl.id === 'fortune') return `Current (T${st.tier}): +${Math.round(st.rareDropPct * 100)}% Rare Drops & +${Math.round(st.gatherXpPct * 100)}% Gathering XP.`;
      return `Current (T${st.tier}): +${Math.round(st.craftPct * 100)}% Masterwork & 2× Consumables.`;
    };

    const blessInspectHtml = `
      <div class="inline-inspect-bar">
        <div class="stash-info-top" style="margin-bottom:6px">
          <div class="stash-info-ic">${selBless.icon}</div>
          <div style="min-width:0;flex:1">
            <div class="item-title">${selBless.name} <span class="badge">T${selBlessTier}/${selBlessMax}</span> ${selBlessActive ? '<span class="badge badge-clear">✨ Active</span>' : ''}</div>
            <div class="item-meta">${formatBlessingLive(selBless, selBlessStats)}</div>
          </div>
        </div>
        <div class="stash-info-actions" style="margin-top:0">
          ${selBlessTier > 0
            ? (selBlessActive
                ? `<span class="chip chip-pos">✨ Active Blessing</span>`
                : `<button class="btn btn-xs btn-primary" data-action="altar-bless" data-id="${selBless.id}">✨ Activate (Free)</button>`)
            : ''}
          ${selBlessTier < selBlessMax
            ? `<button class="btn btn-xs btn-gold" data-action="upgrade-blessing" data-id="${selBless.id}" ${state.gold < selBlessCost ? 'disabled' : ''}>🪙 ${selBlessTier === 0 ? 'Unlock T1' : `Upgrade T${selBlessTier + 1}`} (${formatMoneyText(selBlessCost)})</button>`
            : `<span class="badge badge-clear">★ MAX TIER</span>`}
        </div>
      </div>
    `;

    const blessingRings = DH.Data.ALTAR_BLESSINGS.map((bl) => {
      const tier = DH.State.getBlessingTier(bl.id);
      const maxTier = bl.maxTier || 5;
      const active = state.altarBlessing === bl.id && tier > 0;
      const selected = selBless.id === bl.id;
      const isMax = tier >= maxTier;
      const pct = Math.min(100, Math.max(0, (tier / Math.max(1, maxTier)) * 100));
      const accent = BLESS_COLORS[bl.id] || 'var(--accent)';
      const gradId = `bless-gold-${bl.id}`;
      const dashOffset = RING_CIRC * (1 - pct / 100);
      return `
        <button class="skill-badge ${isMax ? 'is-mastered' : ''} ${active ? 'is-active-ring' : ''} ${selected ? 'selected' : ''}"
                style="--skill-accent:${accent}"
                data-action="select-blessing" data-id="${bl.id}"
                title="${esc(bl.name)} T${tier}/${maxTier} — ${esc(bl.desc)}">
          <div class="skill-ring-wrap">
            ${active ? `<span class="monolith-star" aria-hidden="true">✨</span>` : ''}
            <svg class="skill-ring-svg" viewBox="0 0 80 80" aria-hidden="true">
              ${isMax ? `
                <defs>
                  <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#fde68a" />
                    <stop offset="50%" stop-color="#f59e0b" />
                    <stop offset="100%" stop-color="#d97706" />
                  </linearGradient>
                </defs>
              ` : ''}
              <circle class="skill-ring-track" cx="40" cy="40" r="${RING_R}" />
              <circle class="skill-ring-fill" cx="40" cy="40" r="${RING_R}"
                      transform="rotate(-90 40 40)"
                      stroke="${isMax ? `url(#${gradId})` : accent}"
                      stroke-dasharray="${RING_CIRC.toFixed(2)}"
                      stroke-dashoffset="${dashOffset.toFixed(2)}" />
            </svg>
            <span class="skill-ring-icon">${bl.icon}</span>
            <span class="skill-ring-lvl">T${tier}</span>
          </div>
          <span class="skill-ring-name">${BLESS_SHORT[bl.id] || bl.name}</span>
        </button>
      `;
    }).join('');

    const RELIC_COLORS = {
      berserker: '#f43f5e',
      sniper: '#10b981',
      blazer: '#f97316',
      tank: '#60a5fa',
      gatherer: '#22c55e',
      artisan: '#f59e0b',
      medic: '#ec4899',
    };

    const selRelicId = state.ui.selectedRelicId || DH.Data.RING_CLASSES[0].id;
    const selRelic = DH.Data.RING_CLASSES.find((c) => c.id === selRelicId) || DH.Data.RING_CLASSES[0];
    const selRelicTier = (state.ringTiers && state.ringTiers[selRelic.id]) || 0;
    const selRelicCost = DH.State.getRingUpgradeCost(selRelic.id);
    const selRelicEff = DH.State.getRingEffect(selRelic.id);

    const formatRelicLive = (cls, eff) => {
      if (eff.tier <= 0) return cls.desc;
      if (cls.id === 'berserker') return `Current (T${eff.tier}): +${eff.powerPct}% Melee dmg & +${Number(eff.startRage.toFixed(1))} starting combat Rage.`;
      if (cls.id === 'sniper') return `Current (T${eff.tier}): +${eff.powerPct}% Ranged dmg, +${eff.critPct}% Ranged crit & +${eff.focusRegenPct}% Focus regen.`;
      if (cls.id === 'blazer') return `Current (T${eff.tier}): +${eff.powerPct}% Magic dmg & -${Number((eff.manaCostCut * 100).toFixed(1))}% Mana cost.`;
      if (cls.id === 'tank') return `Current (T${eff.tier}): +${eff.drPct}% DR & +${eff.hpBonus} Max HP.`;
      if (cls.id === 'gatherer') return `Current (T${eff.tier}): +${eff.xpPct}% Gathering XP & +${eff.yieldPct}% extra yield (all 4 skills).`;
      if (cls.id === 'artisan') return `Current (T${eff.tier}): +${eff.saveMatPct}% Save Mats & +${eff.masterworkPct}% Masterwork.`;
      return `Current (T${eff.tier}): +${eff.healPct}% Healing/Rejuv pots & -${eff.autoEatCdCutSec.toFixed(2)}s Auto-Eat CD.`;
    };

    const relicInspectHtml = `
      <div class="inline-inspect-bar">
        <div class="stash-info-top" style="margin-bottom:6px">
          <div class="stash-info-ic">${selRelic.icon}</div>
          <div style="min-width:0;flex:1">
            <div class="item-title">${selRelic.name} <span class="badge">T${selRelicTier}/${selRelic.maxTier}</span> ${selRelicTier > 0 ? '<span class="badge badge-clear">✨ Passive 100%</span>' : ''}</div>
            <div class="item-meta">${formatRelicLive(selRelic, selRelicEff)}</div>
          </div>
        </div>
        <div class="stash-info-actions" style="margin-top:0">
          <span class="chip chip-pos">✨ Always Active (100%)</span>
          ${selRelicTier < selRelic.maxTier
            ? `<button class="btn btn-xs btn-gold" data-action="upgrade-ring" data-id="${selRelic.id}" ${state.tokens < selRelicCost ? 'disabled' : ''}>🔮 Upgrade (${selRelicCost.toLocaleString()})</button>`
            : `<span class="badge badge-clear">★ MAX TIER</span>`}
        </div>
      </div>
    `;

    const relicRings = DH.Data.RING_CLASSES.map((cls) => {
      const tier = (state.ringTiers && state.ringTiers[cls.id]) || 0;
      const isSelected = selRelic.id === cls.id;
      const isMax = tier >= cls.maxTier;
      const pct = Math.min(100, Math.max(0, (tier / Math.max(1, cls.maxTier)) * 100));
      const dashOffset = RING_CIRC * (1 - pct / 100);
      const accent = RELIC_COLORS[cls.id] || 'var(--accent)';
      const gradId = `relic-gold-${cls.id}`;
      const effBonus = DH.State.getRingBonus(cls.id);
      return `
        <button class="skill-badge ${isMax ? 'is-mastered' : ''} ${tier > 0 ? 'is-active-ring' : ''} ${isSelected ? 'selected' : ''}"
                style="--skill-accent:${accent}"
                data-action="select-relic" data-id="${cls.id}"
                title="${esc(cls.name)} T${tier}/${cls.maxTier} (+${effBonus}%) — ${esc(cls.desc)}">
          <div class="skill-ring-wrap">
            <svg class="skill-ring-svg" viewBox="0 0 80 80" aria-hidden="true">
              ${isMax ? `
                <defs>
                  <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#fde68a" />
                    <stop offset="50%" stop-color="#f59e0b" />
                    <stop offset="100%" stop-color="#d97706" />
                  </linearGradient>
                </defs>
              ` : ''}
              <circle class="skill-ring-track" cx="40" cy="40" r="${RING_R}" />
              <circle class="skill-ring-fill" cx="40" cy="40" r="${RING_R}"
                      transform="rotate(-90 40 40)"
                      stroke="${isMax ? `url(#${gradId})` : accent}"
                      stroke-dasharray="${RING_CIRC.toFixed(2)}"
                      stroke-dashoffset="${dashOffset.toFixed(2)}" />
            </svg>
            <span class="skill-ring-icon">${cls.icon}</span>
            <span class="skill-ring-lvl">T${tier}</span>
          </div>
          <span class="skill-ring-name">${cls.name}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="split-pane">
        <div class="split-left">
          <div class="card card-themed">
            <div class="card-header" style="margin-bottom:6px">
              <div class="card-title">🗿 Monolith — Blessings</div>
              <span class="chip chip-gold">🪙 ${formatMoney(state.gold)}</span>
            </div>
            ${blessInspectHtml}
            <div class="blessing-ring-grid">${blessingRings}</div>
          </div>
        </div>

        <div class="split-right">
          <div class="card" id="monolith-relic-card">
            <div class="card-header" style="margin-bottom:6px">
              <div class="card-title">🔮 Eldervale Relic</div>
              <span class="chip chip-token">🔮 ${state.tokens.toLocaleString()}</span>
            </div>
            ${relicInspectHtml}
            <div class="relic-ring-grid">${relicRings}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // THREE LEVEL SYSTEMS + 5 UNBOUNDED STATS + SAVE (SHARED TOWN & DUNGEON)
  // ==========================================================================
  function renderStatsAndSkillsView(inRun) {
    const state = DH.State.get();
    const b = DH.State.getStatBonuses();
    const pts = state.combat.statPoints || 0;
    const combatLvl = DH.State.getCombatLevel();
    const playerLvl = DH.State.getPlayerLevel();
    const gatherLvl = DH.State.getSkillLevel('gathering');
    const artisanLvl = DH.State.getSkillLevel('artisan');
    const dgLvl = DH.State.getSkillLevel('dungeoneering');

    const statDetails = {
      atk: [
        `⚔️ Combat: Hit ${pctStr(b.hitChance)} • Crit ${pctStr(b.critChance)}`,
        `⛏️ Gather: 2× Speed Crit ${pctStr(b.gatherCritChance)}`,
        `🔨 Artisan: Masterwork (+15% stats) ${pctStr(b.masterworkChance)}`,
      ],
      str: [
        `⚔️ Combat: +${b.meleeMaxHitBonus} Melee Max Hit (linear)`,
        `⛏️ Gather: Mine/Wood Speed +${pctStr(b.mineWoodSpeed)} • Bonus Ore/Log ${pctStr(b.bonusOreLogChance)}`,
        `🔨 Artisan: Smith/Wood Speed +${pctStr(b.smithWoodSpeed)} • +${b.craftGearPowerBonus} Gear Power`,
      ],
      con: [
        `⚔️ Combat: Base Max HP ${b.baseMaxHp} (100+CON×10) • +${b.defenceBonus} Def`,
        `⛏️ Gather: Dungeon Trap Reduction ${pctStr(b.trapReduction)}`,
        `🔨 Artisan: Food Heal +${pctStr(b.foodHealBonus)} • Potion Duration +${pctStr(b.potionDurationBonus)}`,
      ],
      int: [
        `⚔️ Combat: +${b.magicDmgBonus} Magic Dmg • Max Mana ${b.maxMana} (20+INT×5)`,
        `⛏️ Gather: Gathering XP +${pctStr(b.gatherXpBonus)}`,
        `🔨 Artisan: Cook/Alchemy Speed +${pctStr(b.cookAlchSpeed)} • Save Mats ${pctStr(b.saveMatChance)}`,
      ],
      per: [
        `⚔️ Combat: +${b.rangedDmgBonus} Ranged Dmg • Evasion Dodge ${pctStr(b.dodgeChance)}`,
        `⛏️ Gather: Fish/Forage Speed +${pctStr(b.fishForageSpeed)} • Rare Drop +${pctStr(b.rareDropBonus)}`,
        `🔨 Artisan: 2× Consumables (Food & Pots) ${pctStr(b.extraOutputChance)}`,
      ],
    };

    const expandedStatId = state.ui.expandedStatId || null;

    const attrIcons = {
      atk: uiIcon('atk', '🎯'),
      str: uiIcon('str', '💪'),
      con: uiIcon('con', '❤️'),
      int: uiIcon('int', '🔮'),
      per: uiIcon('per', '👁️'),
    };

    const statRows = DH.Data.STAT_DEFS.map((sd) => {
      const baseVal = state.stats[sd.id];
      const gearVal = b.effectiveStats.gear[sd.id] || 0;
      const totalVal = b.effectiveStats[sd.id];
      const isExp = expandedStatId === sd.id;
      return `
        <div class="stat-row ${isExp ? 'expanded' : ''}" data-action="toggle-stat-row" data-stat="${sd.id}">
          <div class="stat-top">
            <div class="attr-left">
              <span class="attr-ic">${attrIcons[sd.id] || uiIcon(sd.id, sd.icon)}</span>
              <span class="attr-name">${sd.name}</span>
              <span class="attr-val">${totalVal}</span>
              <span class="attr-breakdown">(${baseVal} + ${gearVal})</span>
            </div>
            <div class="attr-right">
              <span class="attr-chev" aria-hidden="true">▾</span>
              <button class="attr-plus-btn" data-action="alloc-stat" data-stat="${sd.id}" data-amt="1" ${pts < 1 ? 'disabled' : ''} title="Add +1 ${sd.name}">+</button>
            </div>
          </div>
          ${isExp ? `
            <div class="stat-bonuses">
              ${statDetails[sd.id].map((line) => `<div>${line}</div>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    const SKILL_COLORS = {
      combat: '#f43f5e',
      gathering: '#10b981',
      artisan: '#f59e0b',
      dungeoneering: '#38bdf8',
    };
    const RING_R = 34;
    const RING_CIRC = 2 * Math.PI * RING_R;
    const nowMs = Date.now();
    const selSkillId = state.ui.selectedSkillId || null;

    const ringDefs = [
      {
        id: 'combat',
        name: 'Combat',
        icon: '⚔️',
        maxLevel: null,
        desc: 'Raised by slaying Dungeon monsters & bosses. Awards +3 Stat Points every level-up.',
      },
      ...DH.Data.SKILLS,
    ];

    const getRingMetrics = (sk) => {
      if (sk.id === 'combat') {
        const baseLvl = combatLvl;
        const xp = state.combat.xp || 0;
        const curBase = DH.Data.combatXpForLevel(baseLvl);
        const nextBase = DH.Data.combatXpForLevel(baseLvl + 1);
        const isMastered = baseLvl >= 99;
        const xpInLevel = Math.max(0, xp - curBase);
        const xpNeeded = Math.max(1, nextBase - curBase);
        const progressPercent = isMastered ? 100 : Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100));
        return { baseLvl, effLvl: baseLvl, xp, curBase, nextBase, isMastered, isMax: false, progressPercent, remainingXp: Math.max(0, nextBase - xp) };
      }
      const baseLvl = DH.State.getSkillLevel(sk.id);
      const effLvl = inRun ? DH.State.getEffectiveSkillLevel(sk.id) : baseLvl;
      const xp = (state.skills[sk.id] && state.skills[sk.id].xp) || 0;
      const curBase = DH.Data.xpForLevel(baseLvl);
      const nextBase = baseLvl < sk.maxLevel ? DH.Data.xpForLevel(baseLvl + 1) : curBase;
      const isMastered = baseLvl >= 99;
      const isMax = baseLvl >= sk.maxLevel;
      const xpInLevel = Math.max(0, xp - curBase);
      const xpNeeded = Math.max(1, nextBase - curBase);
      const progressPercent = isMastered || isMax ? 100 : Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100));
      return { baseLvl, effLvl, xp, curBase, nextBase, isMastered, isMax, progressPercent, remainingXp: Math.max(0, nextBase - xp) };
    };

    const skillCards = ringDefs.map((sk) => {
      const m = getRingMetrics(sk);
      const dashOffset = RING_CIRC * (1 - m.progressPercent / 100);
      const accent = SKILL_COLORS[sk.id] || 'var(--accent)';
      const gradId = `skill-gold-${sk.id}`;

      if (lastSkillLevels[sk.id] != null && m.baseLvl > lastSkillLevels[sk.id]) {
        triggerSkillLevelUp(sk.id);
      }
      lastSkillLevels[sk.id] = m.baseLvl;
      const isLevelUp = !!(skillLevelUpUntil[sk.id] && skillLevelUpUntil[sk.id] > nowMs);
      const isSelected = selSkillId === sk.id;

      const lvlLabel = m.effLvl > m.baseLvl ? `${m.baseLvl}+${m.effLvl - m.baseLvl}` : `${m.baseLvl}`;
      const tooltipText = m.isMax || (m.isMastered && sk.id !== 'combat')
        ? `${sk.name} Lv.${m.baseLvl} — ${m.xp.toLocaleString()} Total XP (MAX)`
        : `${sk.name} Lv.${m.baseLvl} — ${m.xp.toLocaleString()} / ${m.nextBase.toLocaleString()} XP (${m.remainingXp.toLocaleString()} XP left • ${m.progressPercent.toFixed(1)}%)`;

      return `
        <button class="skill-badge ${m.isMastered ? 'is-mastered' : ''} ${isLevelUp ? 'is-levelup' : ''} ${isSelected ? 'selected' : ''}"
                style="--skill-accent:${accent}"
                data-action="select-skill" data-skill="${sk.id}"
                title="${esc(tooltipText)}">
          <div class="skill-ring-wrap">
            <svg class="skill-ring-svg node-progress-ring" viewBox="0 0 80 80" aria-hidden="true">
              ${m.isMastered ? `
                <defs>
                  <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#fde68a" />
                    <stop offset="50%" stop-color="#f59e0b" />
                    <stop offset="100%" stop-color="#d97706" />
                  </linearGradient>
                </defs>
              ` : ''}
              <circle class="skill-ring-track ring-track" cx="40" cy="40" r="${RING_R}" />
              <circle class="skill-ring-fill ring-fill" cx="40" cy="40" r="${RING_R}"
                      stroke="${m.isMastered ? `url(#${gradId})` : accent}"
                      stroke-dasharray="${RING_CIRC.toFixed(2)}"
                      stroke-dashoffset="${dashOffset.toFixed(2)}" />
            </svg>
            <span class="skill-ring-icon">${uiIcon(sk.id === 'dungeoneering' ? 'expedition' : sk.id, sk.icon)}</span>
            <span class="skill-ring-lvl">${lvlLabel}</span>
          </div>
          <span class="skill-ring-name">${sk.name}</span>
        </button>
      `;
    }).join('');

    let skillDetailHtml = '';
    const selSk = selSkillId ? ringDefs.find((s) => s.id === selSkillId) : null;
    if (selSk) {
      const m = getRingMetrics(selSk);
      const boostTxt = m.effLvl > m.baseLvl ? ` <span class="text-pos">(+${m.effLvl - m.baseLvl} boost)</span>` : '';
      const capTxt = selSk.maxLevel ? `/${selSk.maxLevel}` : '';
      const showMax = m.isMax || (m.isMastered && selSk.id !== 'combat');
      skillDetailHtml = `
        <div class="skill-xp-detail">
          <div class="skill-xp-detail-top">
            <span>${uiIcon(selSk.id === 'dungeoneering' ? 'expedition' : selSk.id, selSk.icon)} ${selSk.name} Lv.${m.baseLvl}${capTxt}${boostTxt}</span>
            <span style="color:${m.isMastered ? '#f59e0b' : 'var(--accent)'}">${showMax ? '★ MAX' : `${m.progressPercent.toFixed(1)}%`}</span>
          </div>
          <div class="item-meta">
            ${showMax
              ? `<strong>${m.xp.toLocaleString()}</strong> Total XP • <strong>MAX</strong>`
              : `<strong>${m.xp.toLocaleString()}</strong> / ${m.nextBase.toLocaleString()} XP • <strong>${m.remainingXp.toLocaleString()} XP</strong> to Lv.${m.baseLvl + 1}`}
          </div>
          <div class="card-sub" style="margin-top:3px">${selSk.desc}</div>
        </div>
      `;
    }

    const saveCard = !inRun
      ? `
        <div class="card">
          <div class="card-header"><div class="card-title">${uiIcon('career_trophy', '🏆')} Career Records</div></div>
          <div class="breakdown-table">
            <div class="breakdown-row"><span>Floors Cleared / Bosses</span><strong>${state.records.floorsCleared} / ${state.records.bossesDefeated}</strong></div>
            <div class="breakdown-row"><span>Monsters Slain / Puzzles</span><strong>${state.records.totalKills} / ${state.records.puzzlesSolved}</strong></div>
            <div class="breakdown-row"><span>Items Crafted / ★Masterwork</span><strong>${state.records.itemsCrafted} / ${state.records.masterworksForged}</strong></div>
          </div>
        </div>
      `
      : '';

    return `
      <div class="split-pane">
        <div class="split-left">
          <div class="card card-themed">
            <div class="card-header">
              <div class="card-title">${uiIcon('skills_chart', '📈')} Skills & Levels</div>
              <span class="card-sub">Tap ring for XP</span>
            </div>
            <div class="skill-grid">${skillCards}</div>
            ${skillDetailHtml}
          </div>

          ${saveCard}
        </div>

        <div class="split-right">
          <div class="card">
            <div class="card-header" style="margin-bottom:4px">
              <div class="card-title">${uiIcon('attributes_star', '⭐')} Attributes</div>
              <span class="chip ${pts > 0 ? 'chip-gold' : ''}">${pts} Pts</span>
            </div>
            <div class="attr-list">${statRows}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // GRID MINIMAP & ACTIVE DUNGEON VIEWS
  // ==========================================================================
  function fitMinimapOverview(mapVp) {
    if (!mapVp) return;
    const grid = mapVp.querySelector('.minimap-grid');
    if (!grid) return;
    const cols = Math.max(1, Number(grid.dataset.cols) || 4);
    const rows = Math.max(1, Number(grid.dataset.rows) || 4);
    const vpW = mapVp.clientWidth;
    const vpH = mapVp.clientHeight;
    if (!vpW || !vpH) return;
    // Reserve 36px top (clears top-right toggle button), 8px bottom, 8px each side
    const availW = Math.max(60, vpW - 16);
    const availH = Math.max(60, vpH - 44);
    const maxDim = Math.max(cols, rows);
    const gap = maxDim >= 8 ? (Math.min(availW, availH) < 200 ? 2 : 3) : 5;
    const cellW = Math.floor((availW - (cols - 1) * gap) / cols);
    const cellH = Math.floor((availH - (rows - 1) * gap) / rows);
    const cellPx = Math.max(10, Math.min(cellW, cellH, 62));
    const cellFont = Math.max(8, Math.round(cellPx * 0.44));
    grid.style.setProperty('--cell-px', `${cellPx}px`);
    grid.style.setProperty('--cell-font', `${cellFont}px`);
    grid.style.setProperty('--map-gap', `${gap}px`);
    mapVp.scrollLeft = 0;
    mapVp.scrollTop = 0;
  }

  function renderMinimap(run, compact = true) {
    const { cols, rows, rooms } = run.map;
    const uiState = DH.State.get().ui || {};
    const isOverview = !compact && uiState.minimapMode === 'overview';

    // Dynamic zoom: compute tight bounding box of visible (explored + adjacent) rooms
    let minX = cols, maxX = -1, minY = rows, maxY = -1;
    const visibleKeys = new Set();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = `${x},${y}`;
        const room = rooms[key];
        if (!room) continue;
        const adjExplored = Object.values(room.doors).some((d) => rooms[d.toKey] && rooms[d.toKey].explored);
        if (!room.explored && !adjExplored) continue;
        visibleKeys.add(key);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    // Fixed cell size in Local mode so tiles never jump; auto-fit in Overview mode
    const visCols = cols;
    const visRows = rows;
    const maxDim = Math.max(visCols, visRows);
    const gap = isOverview ? (maxDim >= 8 ? 3 : 5) : (compact ? 4 : 7);
    const cellPx = isOverview ? (maxDim >= 8 ? 30 : 54) : (compact ? 34 : 70);
    const cellFont = isOverview ? Math.max(9, Math.round(cellPx * 0.44)) : (compact ? 14 : 26);

    const cells = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = `${x},${y}`;
        const room = rooms[key];
        if (!room || !visibleKeys.has(key)) {
          cells.push(`<div class="map-cell void"></div>`);
          continue;
        }

        const isCurrent = run.currentKey === key;
        const classes = ['map-cell'];
        if (room.explored) {
          classes.push('explored');
          if (room.cleared) classes.push('cleared');
          if (room.isCritPath) classes.push('crit');
          if (room.kind === 'home') classes.push('home');
          if (room.kind === 'boss') classes.push('boss');
          if (room.kind === 'puzzle') classes.push('puzzle');
        } else {
          classes.push('unexplored');
        }
        if (isCurrent) classes.push('current');

        let lockedKeyDef = null;
        let lockedKeyHeld = false;
        if (!room.explored) {
          for (const d of Object.values(room.doors || {})) {
            if (rooms[d.toKey] && rooms[d.toKey].explored && d.ref && !d.ref.unlocked && d.ref.type === 'key' && d.ref.keyId) {
              lockedKeyDef = DH.Data.KEY_BY_ID[d.ref.keyId] || null;
              lockedKeyHeld = !!(lockedKeyDef && run.keys && run.keys.includes(d.ref.keyId));
              break;
            }
          }
          if (lockedKeyDef) {
            classes.push('key-gated');
            if (lockedKeyHeld) classes.push('key-ready');
          }
        }

        const hasKey = room.explored && room.loot && room.loot.some((l) => l.type === 'key');
        const hasAlive = room.explored && room.monsters && room.monsters.some((m) => m.hp > 0);
        const hasLoot = room.explored && !hasAlive && room.loot && room.loot.length > 0;
        const hasNodes = room.explored && room.nodes && room.nodes.some((n) => n.charges > 0);

        const keyIconSvg = lockedKeyDef
          ? `<svg class="map-key-svg" viewBox="0 0 24 24" fill="none" stroke="${lockedKeyDef.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4.5" fill="${lockedKeyDef.color}" fill-opacity="0.28"/><path d="M11.5 11.5L20 3"/><path d="M17 6l3 3"/><path d="M14.5 8.5l2.5 2.5"/></svg>`
          : '';

        let symbol = !room.explored
          ? (lockedKeyDef
              ? `<span class="map-key-req" title="${esc(lockedKeyDef.name)} (${lockedKeyHeld ? 'Held' : 'Needed'})">${keyIconSvg}<span class="map-key-tag" style="color:${lockedKeyDef.color}">${lockedKeyDef.shortName}${lockedKeyHeld ? ' 🔓' : ''}</span></span>`
              : '?')
          : room.kind === 'home' ? uiIcon('map_home', '🏠')
          : room.kind === 'boss' ? (run.bossDefeated ? uiIcon('map_trophy', '🏆') : uiIcon('map_boss_skull', '💀'))
          : room.kind === 'puzzle' ? (room.puzzle && room.puzzle.solved ? (hasLoot ? uiIcon('drops_chest', '✨') : hasNodes ? uiIcon('pickaxe', '⛏️') : '✓') : uiIcon('map_puzzle', '🧩'))
          : hasKey ? uiIcon('map_key', '🔑')
          : hasAlive ? uiIcon('combat', '⚔️')
          : hasLoot ? uiIcon('drops_chest', '✨')
          : hasNodes ? uiIcon('pickaxe', '⛏️')
          : '·';

        let pips = '';
        if (room.explored) {
          for (const dirKey of Object.keys(room.doors)) {
            const dRef = room.doors[dirKey].ref;
            const kStyle = (!dRef.unlocked && dRef.type === 'key' && dRef.keyId && DH.Data.KEY_BY_ID[dRef.keyId])
              ? ` style="background:${DH.Data.KEY_BY_ID[dRef.keyId].color};box-shadow:0 0 6px ${DH.Data.KEY_BY_ID[dRef.keyId].color}"`
              : '';
            pips += `<span class="door-pip ${dirKey} ${dRef.unlocked ? 'open' : dRef.type}"${kStyle}></span>`;
          }
        }

        const pgsPin = run.pgsKey === key ? `<span class="gs-pin pgs">W</span>` : '';

        cells.push(`
          <div class="${classes.join(' ')}">
            ${symbol}${pips}${pgsPin}
          </div>
        `);
      }
    }

    return `
      <div class="minimap-wrap ${isOverview ? 'is-overview' : ''}">
        ${!compact ? `
          <button
            type="button"
            class="minimap-mode-btn ${isOverview ? 'is-active' : ''}"
            data-action="toggle-minimap-mode"
            aria-pressed="${isOverview ? 'true' : 'false'}"
            title="${isOverview ? 'Switch to Local zoomed minimap' : 'Switch to Full-Floor Overview'}"
          >
            <svg class="minimap-mode-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              ${isOverview
                ? '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>'
                : '<path d="M2 6V2h4M14 10v4h-4M10 2h4v4M6 14H2v-4"/>'}
            </svg>
            <span>${isOverview ? 'Overview' : 'Local'}</span>
          </button>
        ` : ''}
        <div class="minimap-viewport">
          <div class="minimap-pad-stage">
            <div class="minimap-grid" data-cols="${visCols}" data-rows="${visRows}" style="grid-template-columns: repeat(${visCols}, auto);--cell-px:${cellPx}px;--cell-font:${cellFont}px;--map-gap:${gap}px;">
              ${cells.join('')}
            </div>
          </div>
        </div>
        <div class="map-legend">
          <span>${uiIcon('map_home', '🏠')} Home</span><span>${uiIcon('map_boss_skull', '💀')} Boss</span><span>${uiIcon('map_puzzle', '🧩')} Puzzle</span><span>${uiIcon('map_key', '🔑')} Key</span><span>${uiIcon('drops_chest', '✨')} Loot</span><span>${uiIcon('pickaxe', '⛏️')} Node</span>
          <span class="map-legend-dot is-guard">■ Guard</span><span class="map-legend-dot is-key">■ Key</span><span class="map-legend-dot is-skill">■ Skill</span>
        </div>
      </div>
    `;
  }

  function renderRun() {
    const state = DH.State.get();
    const run = state.run;
    const tab = state.ui.runTab;

    if (tab === 'map') return renderRunMapTab(run);
    if (tab === 'bag') return renderRunBagTab(run);
    if (tab === 'stats') return renderStatsAndSkillsView(true);
    if (tab === 'info') return renderRunInfoTab(run);
    return renderRunRoomTab(run);
  }

  function renderRunRoomTab(run) {
    const room = run.map.rooms[run.currentKey];

    const badges = [];
    if (room.kind === 'home') badges.push(`<span class="badge badge-crit">${uiIcon('map_home', '🏠')} Home Base</span>`);
    else if (room.kind === 'boss') badges.push(`<span class="badge badge-boss">${uiIcon('map_boss_skull', '💀')} Boss Chamber</span>`);
    else if (room.kind === 'puzzle') badges.push(`<span class="badge badge-puzzle">${uiIcon('map_puzzle', '🧩')} Puzzle Room</span>`);
    else badges.push(`<span class="badge">🪨 Chamber</span>`);

    const isCompleted = DH.Dungeon.isRoomCompleted(run, room);
    if (isCompleted && room.kind !== 'home') badges.push(`<span class="badge badge-clear">✓ Cleared</span>`);
    if (run.pgsKey === room.key) badges.push(`<span class="badge" style="color:#38bdf8">${uiIcon('map_waystone', '🌀')} Waystone</span>`);

    const aliveCount = room.monsters ? room.monsters.filter((m) => m.hp > 0).length : 0;
    const hasUnsolvedPuzzle = !!(room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved);
    const hasBossMech = !!(room.monsters && room.monsters.some((m) => m.isBoss && m.hp > 0 && m.mechanicActive));
    const lootCount = (!aliveCount && !hasUnsolvedPuzzle && room.loot) ? room.loot.length : 0;
    const nodeCount = room.nodes ? room.nodes.filter((n) => n.charges > 0).length : 0;
    const isFreshLoot = !!(lootCount > 0 && room.lootRevealAt && (Date.now() - room.lootRevealAt) < 1600);

    let bodyHtml = '';
    let lootHtml = '';
    if (room.kind === 'home') bodyHtml = renderHomeRoomBody(run);
    else if (room.kind === 'puzzle') {
      bodyHtml = renderPuzzleBody(room, { run });
      lootHtml = renderRoomLoot(room);
    } else {
      bodyHtml = renderCombatBody(run, room);
      lootHtml = renderRoomLoot(room);
    }

    const gatherCardHtml = renderRoomGatheringCard(run, room);

    let bossCompleteHtml = '';
    if (room.kind === 'boss' && run.bossDefeated && !aliveCount && lootCount === 0 && nodeCount === 0 && !run.activeGather) {
      bossCompleteHtml = `
        <div class="chamber-cleared-stage boss-vanquished-stage">
          <div class="chamber-cleared-emblem is-victory">${uiIcon('map_trophy', '🏆')}</div>
          <div class="chamber-cleared-title" style="color:#E8C068">Floor ${run.floor} Boss Vanquished!</div>
          <div class="card-sub" style="text-align:center;max-width:300px">Store your gathered materials &amp; rare reagents, claim Expedition XP &amp; 20% Tokens, or trade with the Peddler.</div>
          <div style="display:flex;gap:8px;width:100%;margin-top:6px">
            <button class="btn btn-sm" data-action="open-smuggler-sheet" style="flex:1">${uiIcon('quartermaster', '🧔')} Peddler</button>
            <button class="btn btn-success" data-action="finish-floor" style="flex:1.6">✨ Finish &amp; Strongbox Loot</button>
          </div>
        </div>
      `;
    }

    let tickerRightHtml = `<span class="room-ticker-pill is-safe">✓ Safe</span>`;
    if (hasBossMech) {
      tickerRightHtml = `<span class="room-ticker-pill is-danger">${uiIcon('warning_counter', '🚨')} Counter!</span>`;
    } else if (aliveCount > 0) {
      tickerRightHtml = `<span class="room-ticker-pill is-combat">⚔️ ${aliveCount} ${aliveCount === 1 ? 'Enemy' : 'Enemies'}</span>`;
    } else if (nodeCount > 0) {
      tickerRightHtml = `<span class="room-ticker-pill is-node">⛏️ ${nodeCount}</span>`;
    } else if (room.kind === 'home') {
      tickerRightHtml = `<span class="room-ticker-pill is-safe">${uiIcon('map_home', '🏠')} Rested</span>`;
    }

    const stageCardHtml = (bodyHtml || bossCompleteHtml)
      ? `<div class="card card-themed room-stage">
           <div class="splat-layer" id="live-splats">${renderSplatsHtml()}</div>
           ${bodyHtml}
           ${bossCompleteHtml}
         </div>`
      : '';

    return `
      <div class="room-combat-shell">
        <div class="room-top-ticker">
          <div class="room-ticker-left">
            <div class="room-badges">${badges.join('')}</div>
            <span class="room-coords">(${room.x},${room.y})</span>
          </div>
          <div class="room-ticker-right">${tickerRightHtml}</div>
        </div>

        <div class="room-center-scroll">
          ${stageCardHtml}
          ${gatherCardHtml}
          ${lootHtml}
        </div>

        <div class="room-bottom-dock">
          ${renderRunUnifiedDock(run)}
        </div>
      </div>
    `;
  }

  function spawnSplat(text, kind) {
    const state = DH.State.get();
    if (state.settings && state.settings.showSplats === false) return;
    const layer = document.getElementById('live-splats');
    if (!layer) return;
    const node = document.createElement('span');
    node.className = `splat splat-${kind}`;
    node.textContent = text;
    node.style.left = `${(22 + Math.random() * 56).toFixed(1)}%`;
    node.style.top = `${(14 + Math.random() * 34).toFixed(1)}%`;
    layer.appendChild(node);
    while (layer.children.length > 12) layer.firstChild.remove();
    setTimeout(() => node.remove(), 920);
  }

  function renderSplatsHtml() {
    return '';
  }

  function getCombatStructKey(room) {
    if (!room || !room.monsters) return '';
    return room.monsters.map((m) => `${m.uid}:${m.hp > 0 ? 1 : 0}:${m.mechanicActive ? 1 : 0}:${m.stunTimer > 0 ? 1 : 0}:${m.vulnerableTimer > 0 ? 1 : 0}`).join('|');
  }

  const MONSTER_TOKEN_IDS = new Set([
    // Zone 1: Glacial Depths
    'ice_warrior', 'frost_spider', 'icefiend', 'thrower_troll', 'forgotten_warrior', 'gluttonous_behemoth', 'tokash',
    // Zone 2: Sunken Ruins
    'zombie', 'forgotten_ranger', 'forgotten_mage', 'giant_skeleton', 'shade', 'stomp', 'luminescent_icefiend',
    // Zone 3: Gilded Halls
    'anim_book', 'merc_adventurer', 'pyrefiend', 'hobgoblin', 'hellhound', 'night_gazer', 'skeletal_horde',
    // Zone 4: Blighted Catacombs
    'shadow_spider', 'brute', 'necromancer', 'flesh_spoiler', 'mystic_guard', 'cursebearer', 'shadow_forger',
    // Zone 5: Eldritch Sanctum
    'lesser_demon', 'bloodveld', 'infernal_mage', 'soulgazer', 'reborn_mage', 'necrolord', 'yklagor',
    // Zone 6: Rift Abyss
    'edimmu', 'kalgerion', 'warped_gulega', 'frost_dragon', 'primal_guard', 'kalger', 'blink',
  ]);

  const BOSS_TOKEN_FILES = {
    gluttonous_behemoth: 'gluttonous_behemoth',
    tokash: 'icy_bones',
    stomp: 'stomp',
    luminescent_icefiend: 'luminescent_icefiend',
    night_gazer: 'warped_gulega',
    skeletal_horde: 'lexicus_runewright',
    shadow_forger: 'shadow_forger',
    cursebearer: 'gravecreeper',
    necrolord: 'necrolord',
    yklagor: 'yklagor',
    blink: 'blink',
    kalger: 'har_lakk',
  };

  const ELITE_MONSTER_TOKEN_IDS = new Set([
    'forgotten_ranger', 'frost_dragon', 'lesser_demon', 'ice_warrior', 'frost_spider',
    'icefiend', 'thrower_troll', 'forgotten_warrior', 'zombie', 'forgotten_mage',
    'giant_skeleton', 'shade', 'anim_book',
    'merc_adventurer', 'pyrefiend', 'hobgoblin', 'hellhound', 'shadow_spider',
    'brute', 'necromancer', 'flesh_spoiler', 'mystic_guard',
    'bloodveld', 'infernal_mage', 'soulgazer', 'reborn_mage',
    'edimmu', 'kalgerion', 'warped_gulega', 'primal_guard',
  ]);

  function renderMonsterAvatar(m) {
    const tid = m && m.templateId;
    if (m && m.isBoss && tid && BOSS_TOKEN_FILES[tid]) {
      return `<div class="melvor-avatar is-token"><img class="melvor-token-img" src="assets/icons/bosses/${BOSS_TOKEN_FILES[tid]}.png" alt="${esc(m.name || '')}" /></div>`;
    }
    if (m && m.isElite && tid && ELITE_MONSTER_TOKEN_IDS.has(tid)) {
      return `<div class="melvor-avatar is-token"><img class="melvor-token-img" src="assets/monsters/elite/${tid}.png" alt="${esc(m.name || '')}" /></div>`;
    }
    if (tid && MONSTER_TOKEN_IDS.has(tid)) {
      return `<div class="melvor-avatar is-token"><img class="melvor-token-img" src="assets/monsters/${tid}.png" alt="${esc(m.name || '')}" /></div>`;
    }
    return `<div class="melvor-avatar"><span class="melvor-avatar-ring" aria-hidden="true"></span>${m ? m.icon : '💀'}</div>`;
  }

  function renderCombatBody(run, room) {
    const alive = room.monsters.filter((m) => m.hp > 0);
    if (alive.length === 0) {
      if (room.kind === 'boss') return '';
      const lootCnt = (room.loot && room.loot.length) || 0;
      const nodeCnt = (room.nodes && room.nodes.filter((n) => n.charges > 0).length) || 0;
      // Layering: show Resources & Loot first; only show Chamber Cleared once both are collected!
      if (lootCnt > 0 || nodeCnt > 0 || run.activeGather) return '';
      const theme = DH.Data.getThemeForFloor(run.floor);
      const openDoors = Object.values(room.doors || {}).filter((d) => d.ref && d.ref.unlocked).length;
      return `
        <div class="chamber-cleared-stage">
          <div class="chamber-cleared-emblem">${theme.icon}</div>
          <div class="chamber-cleared-title">✓ Room Cleared</div>
          <div class="card-sub" style="text-align:center">${room.autoMapDone ? 'Returning to Map...' : 'All clear! Open the Map to advance to the next room.'}</div>
          <div class="chamber-cleared-pills">
            <span class="badge">${uiIcon('enter_door', '🚪')} ${openDoors} Open</span>
          </div>
        </div>
      `;
    }
    const m = DH.Combat.getActiveTarget(run) || alive[0];
    const pStats = DH.Combat.getPlayerStats(run);
    const styleIcons = { melee: uiIcon('atk', '⚔️'), ranged: uiIcon('ranged_bow', '🏹'), magic: uiIcon('magic_wand', '🪄') };

    const totalCount = room.monsters.length;
    const defeatedCount = totalCount - alive.length;
    const totalMaxHp = room.monsters.reduce((sum, x) => sum + (x.maxHp || 1), 0);
    const totalCurHp = room.monsters.reduce((sum, x) => sum + Math.max(0, x.hp || 0), 0);
    const roomPct = Math.max(0, Math.min(100, ((totalMaxHp - totalCurHp) / Math.max(1, totalMaxHp)) * 100));

    const hpPct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
    const maxCd = m.attackMaxCd || (m.isBoss ? DH.Balance.combat.bossAttackIntervalSec : DH.Balance.combat.mobAttackIntervalSec);
    const foeSwingPct = m.stunTimer > 0 ? 0 : Math.max(0, Math.min(100, (1 - (m.attackCd || 0) / Math.max(0.1, maxCd)) * 100));
    const foeTri = DH.Combat.styleMultiplier(pStats.style, m.style);
    const styleLabel = m.style ? m.style.charAt(0).toUpperCase() + m.style.slice(1) : 'Melee';
    const styleBadge = `<span class="badge monster-style-badge">${styleIcons[m.style] || '⚔️'} ${styleLabel}</span>`;
    const triBadge = foeTri > 1
      ? `<span class="badge badge-clear">▲ Strong vs</span>`
      : foeTri < 1
        ? `<span class="badge badge-boss">▼ Weak vs</span>`
        : `<span class="badge">= Neutral</span>`;

    const traitBadges = [];
    if (m.stunTimer > 0) traitBadges.push(`<span class="badge">${uiIcon('status_stun_vuln', '💫')} Stunned</span>`);
    if (m.vulnerableTimer > 0) traitBadges.push(`<span class="badge badge-clear">${uiIcon('status_stun_vuln', '🎯')} +40% Vuln (${Math.ceil(m.vulnerableTimer)}s)</span>`);
    if (m.isBoss && m.mechanicName && !m.mechanicActive) {
      traitBadges.push(`<span class="badge badge-boss">${uiIcon('boss_crown', '👑')} ${esc(m.mechanicName)}</span>`);
    }

    const enemyRawMaxHit = Math.max(1, Math.round(m.maxHit || 12));
    const enemyMitMaxHit = Math.max(1, Math.round(enemyRawMaxHit * (1 - (pStats.dmgReduction || 0))));
    const enemyDef = Math.round(m.defence || 0);
    const enemyXp = Math.round(m.combatXp || 0);
    const enemyCoins = Math.round(m.coins || 0);

    const mechMaxWin = (DH.Balance && DH.Balance.combat && DH.Balance.combat.bossMechWindowSec) || 6.0;
    const mechPct = m.isBoss && m.mechanicActive
      ? Math.max(0, Math.min(100, (m.mechanicWindow / Math.max(0.1, mechMaxWin)) * 100))
      : 0;
    const mechAlert = m.isBoss && m.mechanicActive
      ? `<div class="boss-mechanic-alert is-overlay" role="alertdialog" aria-label="${esc(m.mechanicName)}">
           <div class="boss-mech-head">
             <span class="boss-mech-title">${uiIcon('warning_counter', '🚨')} ${esc(m.mechanicName)}</span>
             <span class="boss-mech-timer"><span id="live-mech-win">${m.mechanicWindow.toFixed(1)}</span>s</span>
           </div>
           <div class="boss-mech-desc">${esc(m.mechanicPrompt)}</div>
           <div class="bar-track boss-mech-track">
             <div id="live-mech-fill" class="bar-fill bar-boss" style="width:${mechPct.toFixed(1)}%"></div>
           </div>
           <button type="button" class="btn btn-gold boss-mech-btn" data-action="counter-boss">${esc(m.mechanicAction)}</button>
         </div>`
      : '';

    const footerLabel = m.isBoss && totalCount === 1
      ? `${uiIcon('boss_crown', '👑')} Boss Encounter`
      : `Enemy ${defeatedCount + 1} of ${totalCount}`;

    const singleCard = `
      <div class="melvor-enemy-box ${m.isBoss ? 'is-boss' : ''} ${m.isBoss && m.mechanicActive ? 'has-mech-alert' : ''}" data-action="target-enemy" data-uid="${m.uid}">
        <div class="monster-box-main">
          <div class="monster-box-info">
            <div class="monster-box-head">
              <span class="monster-box-name">${m.isBoss ? '👑 ' : ''}${esc(m.name)}</span>
              <span class="monster-box-lvl">Lv.${m.level}</span>
            </div>

            <div class="monster-box-badges">
              ${styleBadge}
              ${triBadge}
              ${traitBadges.join('')}
            </div>

            <div class="monster-bar-group">
              <div class="monster-bar-meta">
                <span>${uiIcon('con', '❤️')} HP</span>
                <strong id="enemy-hp-txt-${m.uid}">${Math.ceil(m.hp)} / ${m.maxHp}</strong>
              </div>
              <div class="bar-track monster-bar-track">
                <div id="enemy-hp-fill-${m.uid}" class="bar-fill ${m.isBoss ? 'bar-boss' : 'bar-enemy'}" style="width:${hpPct.toFixed(1)}%"></div>
              </div>
            </div>

            <div class="monster-bar-group">
              <div class="monster-bar-meta">
                <span>${uiIcon('timer_clock', '⏱')} Attack</span>
                <strong>${maxCd.toFixed(1)}s</strong>
              </div>
              <div class="bar-track monster-bar-track">
                <div id="enemy-atk-fill-${m.uid}" class="bar-fill bar-enemy-swing" style="width:${foeSwingPct.toFixed(1)}%"></div>
              </div>
            </div>

            <div class="monster-stat-strip">
              <span class="monster-stat-pill">${uiIcon('atk', '⚔️')} ATK <strong>${enemyRawMaxHit}</strong></span>
              <span class="monster-stat-pill">${uiIcon('armour', '🛡️')} DEF <strong>${enemyDef}</strong></span>
              <span class="monster-stat-pill">💥 Max <strong class="text-neg">${enemyMitMaxHit}</strong></span>
              <span class="monster-stat-pill">✨ XP <strong>${enemyXp}</strong></span>
              <span class="monster-stat-pill">${uiIcon('coin_gold', '🪙')} <strong>${enemyCoins}</strong></span>
            </div>
          </div>

          <div class="monster-box-token${m.isBoss ? '' : ' monster-token-frame--octagonal'}" data-floor-theme="${esc(((DH.Data && typeof DH.Data.getThemeForFloor === 'function' && run && run.floor != null && DH.Data.getThemeForFloor(run.floor)) || {}).id || (document.body && document.body.getAttribute('data-theme')) || 'frozen')}">
            ${renderMonsterAvatar(m)}
            ${m.isBoss ? '' : '<svg class="monster-token-oct-overlay" viewBox="0 0 100 100" aria-hidden="true"><polygon class="oct-outer" points="29,2.5 71,2.5 97.5,29 97.5,71 71,97.5 29,97.5 2.5,71 2.5,29" /><polygon class="oct-inner" points="31.5,7 68.5,7 93,31.5 93,68.5 68.5,93 31.5,93 7,68.5 7,31.5" /></svg>'}
          </div>
        </div>

        ${mechAlert}

        <div class="monster-box-footer">
          <div class="monster-footer-progress">
            <div class="monster-footer-meta">
              <span>${footerLabel}</span>
              ${totalCount > 1 ? `<span id="live-room-prog-txt">${Math.round(roomPct)}%</span>` : ''}
            </div>
            <div class="bar-track monster-footer-track">
              <div id="live-room-prog-fill" class="bar-fill bar-xp" style="width:${(totalCount > 1 ? roomPct : (100 - hpPct)).toFixed(1)}%"></div>
            </div>
          </div>
          <button type="button" class="btn btn-xs monster-drops-pill" data-action="view-enemy-drops" data-uid="${m.uid}">
            ${uiIcon('drops_chest', '🎁')} View Drops
          </button>
        </div>
      </div>
    `;

    return `<div class="entity-list" id="live-enemies" data-struct="${esc(getCombatStructKey(room))}">${singleCard}</div>`;
  }

  function renderRoomLoot(room) {
    // Strict 4-layer sequence: hide Room Loot while any monster is alive or puzzle is unsolved
    const hasAlive = !!(room.monsters && room.monsters.some((m) => m.hp > 0));
    const hasUnsolvedPuzzle = !!(room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved);
    if (hasAlive || hasUnsolvedPuzzle || !room.loot || room.loot.length === 0) return '';

    const isFreshReveal = !!(room.lootRevealAt && (Date.now() - room.lootRevealAt) < 1600);
    const lootBtns = room.loot.map((l) => {
      if (l.type === 'key') {
        return `<button class="node-btn key-loot" data-action="pickup-loot" data-uid="${l.uid}"><span class="node-icon" style="color:${l.color}">${l.glyph}</span><div><div class="node-title">${esc(l.name)}</div><div class="node-sub">Tap to collect key</div></div></button>`;
      }
      if (l.type === 'coins') {
        return `<button class="node-btn" data-action="pickup-loot" data-uid="${l.uid}"><span class="node-icon">🪙</span><div><div class="node-title">${formatMoney(l.amount)}</div><div class="node-sub">Spend or stash coins</div></div></button>`;
      }
      const it = DH.Data.ITEMS[l.itemId];
      return `<button class="node-btn ${it && it.category === 'dungeon_mat' ? 'key-loot' : ''}" data-action="pickup-loot" data-uid="${l.uid}"><span class="node-icon">${it ? itemIcon(l.itemId) : '📦'}</span><div><div class="node-title">${l.qty > 1 ? l.qty + '× ' : ''}${it ? esc(it.name) : l.itemId}</div><div class="node-sub">${it && it.category === 'dungeon_mat' ? 'Rare Craft Mat!' : 'Loot'}</div></div></button>`;
    }).join('');

    return `
      <div class="room-loot-wrap ${isFreshReveal ? 'loot-beam-reveal' : ''}" id="room-loot-section">
        ${isFreshReveal ? '<div class="loot-beam-fx" aria-hidden="true"></div>' : ''}
        <div class="card-header" style="margin-bottom:4px">
          <span class="card-title">✨ Room Loot</span>
          <button class="btn btn-xs btn-gold" data-action="loot-all">Loot All</button>
        </div>
        <div class="node-grid">${lootBtns}</div>
      </div>
    `;
  }

  function renderRoomGatheringCard(run, room) {
    // Strict 4-layer sequence: Monsters/Puzzle -> Loot -> Resources -> Room Cleared
    const hasAlive = !!(room && room.monsters && room.monsters.some((m) => m.hp > 0));
    if (hasAlive) return '';
    const hasUnsolvedPuzzle = !!(room && room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved);
    if (hasUnsolvedPuzzle) return '';
    const hasLoot = !!(room && room.loot && room.loot.length > 0);
    if (hasLoot) return '';
    const nodes = room && room.nodes ? room.nodes.filter((n) => (n.charges || 0) > 0) : [];
    if (nodes.length === 0) return '';

    const effGath = DH.State.getEffectiveSkillLevel('gathering');

    const tokenBtns = nodes.map((n) => {
      const canGather = effGath >= n.req;
      const isActive = !!(run.activeGather && run.activeGather.uid === n.uid);
      const medallionHtml = DH.Icons && DH.Icons.node
        ? DH.Icons.node(n, { fallback: n.icon })
        : n.icon;
      const medallionStateCls = isActive ? 'is-active' : 'is-ready';
      return `
        <button type="button" class="room-node-token-btn ${isActive ? 'is-active' : ''} ${canGather ? '' : 'is-locked'}" data-action="open-gather-modal" data-uid="${n.uid}" aria-label="${esc(n.name)}">
          <span class="room-node-medallion ${medallionStateCls}">${medallionHtml}</span>
          <span class="room-node-token-name">${esc(n.name)}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="card" id="room-gathering-card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">${uiIcon('herb_sickle', '🌿')} Room Gathering</div>
          <button type="button" class="room-gather-skip-btn" data-action="skip-gathering-to-map">Skip / Leave Room</button>
        </div>
        <div class="room-node-token-grid">${tokenBtns}</div>
      </div>
    `;
  }

  function ensureGatherOverlay() {
    const app = document.getElementById('app');
    if (!app) return;
    if (!gatherModalEl) {
      gatherModalEl = document.createElement('div');
      gatherModalEl.id = 'gather-modal-backdrop';
      gatherModalEl.className = 'gather-modal-backdrop hidden';
      gatherModalEl.addEventListener('click', (e) => {
        if (e.target === gatherModalEl) {
          if (DH.Dungeon && DH.Dungeon.cancelGather) DH.Dungeon.cancelGather();
          gatherModalUid = null;
          syncGatherModal();
          render();
        }
      });
      app.appendChild(gatherModalEl);
    }
    if (!gatherFloatStageEl) {
      gatherFloatStageEl = document.createElement('div');
      gatherFloatStageEl.id = 'gather-float-stage';
      gatherFloatStageEl.className = 'gather-float-stage';
      gatherFloatStageEl.setAttribute('aria-hidden', 'true');
      app.appendChild(gatherFloatStageEl);
    }
  }

  function syncGatherModal() {
    const state = DH.State.get();
    const run = state && state.run;
    const room = run && run.map && run.map.rooms[run.currentKey];

    // If a gather is actively running in this room, keep the modal synced to it
    if (run && run.activeGather && state.ui.runTab === 'room' && !gatherModalUid) {
      gatherModalUid = run.activeGather.uid;
    }

    const node = (run && state.ui.runTab === 'room' && room && room.nodes && gatherModalUid)
      ? room.nodes.find((n) => n.uid === gatherModalUid && (n.charges || 0) > 0)
      : null;

    const hasBlocker = !room
      || (room.monsters && room.monsters.some((m) => m.hp > 0))
      || (room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved)
      || (room.loot && room.loot.length > 0);

    if (!node || hasBlocker) {
      gatherModalUid = null;
      if (gatherModalEl) {
        gatherModalEl.classList.add('hidden');
        gatherModalEl.dataset.renderKey = '';
      }
      return;
    }

    ensureGatherOverlay();
    if (!gatherModalEl) return;

    const effGath = DH.State.getEffectiveSkillLevel('gathering');
    const dm = GATHER_DISC_META[node.discipline] || { label: 'Gathering', action: '⛏️ Gather' };
    const tool = DH.State.getActiveToolForDiscipline(node.discipline);
    const toolName = tool && tool.item ? tool.item.name : 'Bare Hands';
    const canGather = effGath >= node.req;
    const isActive = !!(run.activeGather && run.activeGather.uid === node.uid);
    const pct = isActive
      ? Math.max(0, Math.min(1, run.activeGather.progress / Math.max(0.1, run.activeGather.duration)))
      : 0;
    const dashOffset = (GATHER_RING_CIRC * (1 - pct)).toFixed(2);
    const renderKey = `${room.key}:${node.uid}:${isActive ? 1 : 0}:${canGather ? 1 : 0}:${toolName}`;

    if (gatherModalEl.dataset.renderKey !== renderKey) {
      const medallionHtml = DH.Icons && DH.Icons.node
        ? DH.Icons.node(node, { className: 'node-token-img', fallback: node.icon })
        : `<span style="font-size:64px">${node.icon}</span>`;

      const actionBtnHtml = isActive
        ? `<button type="button" class="btn btn-primary gather-modal-action-btn is-gathering" disabled>Gathering...</button>`
        : !canGather
          ? `<button type="button" class="btn gather-modal-action-btn" disabled>Requires ${dm.label} Lv.${node.req}</button>`
          : `<button type="button" class="btn btn-success gather-modal-action-btn" data-action="gather-node" data-uid="${node.uid}">${dm.action}</button>`;

      gatherModalEl.innerHTML = `
        <div class="gather-modal-card" role="dialog" aria-modal="true" aria-label="${esc(node.name)}">
          <button type="button" class="gather-modal-close" data-action="close-gather-modal" aria-label="Close">✕</button>
          <div class="node-gather-stage ${isActive ? 'is-active' : ''}" id="live-gather-stage">
            ${medallionHtml}
            <svg class="node-progress-ring" viewBox="0 0 100 100" aria-hidden="true">
              <defs>
                <linearGradient id="gatherRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#C89B54" />
                  <stop offset="55%" stop-color="#F5B942" />
                  <stop offset="100%" stop-color="#FFE08A" />
                </linearGradient>
              </defs>
              <circle class="ring-track" cx="50" cy="50" r="${GATHER_RING_RADIUS}" />
              <circle id="live-gather-ring" class="ring-fill" cx="50" cy="50" r="${GATHER_RING_RADIUS}" stroke-dasharray="${GATHER_RING_CIRC.toFixed(2)}" stroke-dashoffset="${dashOffset}" />
            </svg>
            <div class="node-float-layer" id="live-gather-float-layer"></div>
          </div>
          <div class="gather-modal-title">${esc(node.name)}</div>
          <div class="gather-modal-sub">
            <span class="${canGather ? '' : 'text-neg'}">${dm.label} Lv.${node.req}</span> • ${esc(toolName)}
          </div>
          ${actionBtnHtml}
        </div>
      `;
      gatherModalEl.dataset.renderKey = renderKey;
    } else {
      const ringEl = document.getElementById('live-gather-ring');
      if (ringEl) ringEl.style.strokeDashoffset = dashOffset;
    }

    gatherModalEl.classList.remove('hidden');
  }

  let gatherTickFlashTimer = null;

  function spawnGatherFloat(drops, isDepleted) {
    if (!Array.isArray(drops) || drops.length === 0) return;
    ensureGatherOverlay();

    const stage = document.getElementById('live-gather-stage');
    if (stage) {
      stage.classList.remove('is-tick');
      void stage.offsetWidth;
      stage.classList.add('is-tick');
      if (gatherTickFlashTimer) clearTimeout(gatherTickFlashTimer);
      gatherTickFlashTimer = setTimeout(() => {
        const curStage = document.getElementById('live-gather-stage');
        if (curStage) curStage.classList.remove('is-tick');
        gatherTickFlashTimer = null;
      }, 240);
    }

    const floatLayer = !isDepleted ? document.getElementById('live-gather-float-layer') : null;
    const targetHost = floatLayer || gatherFloatStageEl;
    if (!targetHost) return;

    const group = document.createElement('div');
    group.className = 'gather-float-group';
    if (floatLayer) {
      group.style.left = '50%';
      group.style.top = '12%';
    } else {
      let cx = 180;
      let cy = 220;
      const app = document.getElementById('app');
      if (app) {
        cx = app.clientWidth * 0.5;
        cy = app.clientHeight * 0.36;
        if (stage) {
          const appRect = app.getBoundingClientRect();
          const stageRect = stage.getBoundingClientRect();
          if (stageRect.width > 0 && stageRect.height > 0) {
            cx = (stageRect.left - appRect.left) + stageRect.width * 0.5;
            cy = (stageRect.top - appRect.top) + stageRect.height * 0.12;
          }
        }
      }
      group.style.left = `${cx.toFixed(1)}px`;
      group.style.top = `${cy.toFixed(1)}px`;
    }

    drops.forEach((drop) => {
      const item = document.createElement('span');
      item.className = `gather-float-item is-${drop.kind || 'item'}`;
      item.textContent = drop.text;
      group.appendChild(item);
    });

    targetHost.appendChild(group);
    setTimeout(() => group.remove(), 980);
  }

  function renderDoorsPad(run, room) {
    const dirMeta = [
      { key: 'n', short: 'N', label: 'North', chev: '▲', posCls: 'rose-n' },
      { key: 'w', short: 'W', label: 'West',  chev: '◀', posCls: 'rose-w' },
      { key: 'e', short: 'E', label: 'East',  chev: '▶', posCls: 'rose-e' },
      { key: 's', short: 'S', label: 'South', chev: '▼', posCls: 'rose-s' },
    ];

    const cells = dirMeta.map((dm) => {
      const entry = room.doors[dm.key];
      if (!entry) {
        return `<button class="rose-btn wall ${dm.posCls}" disabled aria-label="No ${dm.label} door"><span class="rose-dir">${dm.short}</span><span class="rose-req">Wall</span></button>`;
      }

      const dRef = entry.ref;
      const dest = run.map.rooms[entry.toKey];

      let cls = `rose-btn is-open ${dm.posCls}`;
      let reqTitle = dest.explored
        ? (dest.kind === 'home' ? 'Home' : dest.kind === 'boss' ? 'Boss' : 'Open')
        : 'New';
      let reqHtml = `<span class="rose-req">${dest.explored
        ? (dest.kind === 'home' ? `${uiIcon('map_home', '🏠')} Home` : dest.kind === 'boss' ? `${uiIcon('map_boss_skull', '💀')} Boss` : 'Open')
        : 'New'}</span>`;
      if (dest.kind === 'boss' && dest.explored) cls += ' leads-boss';

      if (!dRef.unlocked) {
        cls = cls.replace(' is-open', '');
        if (dRef.type === 'guardian') {
          cls += ' locked-guardian';
          reqTitle = 'Guarded';
          reqHtml = `<span class="rose-pill rose-pill-guard">${uiIcon('combat', '⚔️')} Guard</span>`;
        } else if (dRef.type === 'key') {
          const kDef = DH.Data.KEY_BY_ID[dRef.keyId];
          const hasKey = run.keys.includes(dRef.keyId);
          cls += hasKey ? ' locked-key have-key' : ' locked-key';
          reqTitle = `${hasKey ? 'Unlock' : 'Locked'}: ${kDef.shortName}`;
          reqHtml = `<span class="rose-pill ${hasKey ? 'rose-pill-have-key' : 'rose-pill-key'}">${uiIcon('map_key', '🔑')} ${kDef.shortName}</span>`;
        } else if (dRef.type === 'skill') {
          const eff = DH.State.getEffectiveSkillLevel(dRef.skill);
          cls += ' locked-skill';
          reqTitle = `Lv.${dRef.req} (${eff})`;
          reqHtml = `<span class="rose-pill rose-pill-skill">${dRef.icon} Lv.${dRef.req}</span>`;
        }
      }

      return `
        <button class="${cls}" data-action="move-dir" data-dir="${dm.key}" title="${dm.label}: ${esc(reqTitle)}">
          <span class="rose-dir">${dm.chev} ${dm.short}</span>
          ${reqHtml}
        </button>
      `;
    });

    const hubIcon = room.kind === 'home' ? uiIcon('map_home', '🏠')
      : room.kind === 'boss' ? (run.bossDefeated ? uiIcon('map_trophy', '🏆') : uiIcon('map_boss_skull', '💀'))
      : room.kind === 'puzzle' ? uiIcon('map_puzzle', '🧩')
      : uiIcon('expedition', '🧭');

    const roseSvg = `
      <svg class="compass-rose-svg" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <radialGradient id="roseBg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#1E2834" stop-opacity="0.96"/>
            <stop offset="72%" stop-color="#161E27" stop-opacity="0.97"/>
            <stop offset="100%" stop-color="#0D131A" stop-opacity="0.99"/>
          </radialGradient>
          <linearGradient id="roseBronze" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E8D8B8"/>
            <stop offset="48%" stop-color="#C89B54"/>
            <stop offset="100%" stop-color="#6B5028"/>
          </linearGradient>
        </defs>
        <!-- Outer forged bezel -->
        <circle cx="120" cy="120" r="115" fill="url(#roseBg)" stroke="url(#roseBronze)" stroke-width="2"/>
        <circle cx="120" cy="120" r="106" fill="none" stroke="rgba(200,155,84,0.22)" stroke-width="1" stroke-dasharray="3 5"/>
        <!-- Minor diagonal rose points (NE, SE, SW, NW) -->
        <g opacity="0.65">
          <polygon points="120,120 182,58 134,120" fill="#8C6B3B"/>
          <polygon points="120,120 182,58 120,106" fill="#2A3644"/>
          <polygon points="120,120 182,182 120,134" fill="#8C6B3B"/>
          <polygon points="120,120 182,182 134,120" fill="#2A3644"/>
          <polygon points="120,120 58,182 106,120" fill="#8C6B3B"/>
          <polygon points="120,120 58,182 120,134" fill="#2A3644"/>
          <polygon points="120,120 58,58 120,106" fill="#8C6B3B"/>
          <polygon points="120,120 58,58 106,120" fill="#2A3644"/>
        </g>
        <!-- Major cardinal rose needles behind buttons -->
        <g opacity="0.52">
          <polygon points="120,12 132,120 120,120" fill="#E8D8B8"/>
          <polygon points="120,12 108,120 120,120" fill="#4A3A24"/>
          <polygon points="228,120 120,132 120,120" fill="#C89B54"/>
          <polygon points="228,120 120,108 120,120" fill="#4A3A24"/>
          <polygon points="120,228 108,120 120,120" fill="#C89B54"/>
          <polygon points="120,228 132,120 120,120" fill="#4A3A24"/>
          <polygon points="12,120 120,108 120,120" fill="#C89B54"/>
          <polygon points="12,120 120,132 120,120" fill="#4A3A24"/>
        </g>
        <!-- Subtle intercardinal labels -->
        <g fill="#9AA8B6" font-size="8" font-weight="700" text-anchor="middle" opacity="0.6">
          <text x="188" y="55">NE</text>
          <text x="188" y="191">SE</text>
          <text x="52" y="191">SW</text>
          <text x="52" y="55">NW</text>
        </g>
        <!-- Inner ring -->
        <circle cx="120" cy="120" r="38" fill="none" stroke="url(#roseBronze)" stroke-width="1.5" opacity="0.85"/>
      </svg>
    `;

    const state = DH.State.get();
    const tpCharges = run.teleportCharges || 0;
    const maxTp = DH.State.getMaxTeleportCharges();
    const dropFree = !run.freePgsUsed || !!state.rewards.gatestone_pouch;
    const canDropWs = dropFree || tpCharges >= 1;
    const canTpWs = !!(run.pgsKey && run.pgsKey !== run.currentKey && tpCharges >= 1);
    const atHome = run.currentKey === run.map.homeKey;

    return `
      <div>
        <div class="card-header" style="margin-bottom:5px">
          <div class="card-title">${uiIcon('expedition', '🧭')} Navigation Rose</div>
          <span class="chip chip-accent">${uiIcon('map_waystone', '🌀')} ${tpCharges}/${maxTp} Charges</span>
        </div>
        <div class="compass-rose-stage">
          <button class="rose-corner rc-nw ${canDropWs ? 'is-ready' : ''}" data-action="pgs-drop" ${!canDropWs ? 'disabled' : ''} title="Drop Waystone in this room">
            <span class="rc-ic">${uiIcon('map_waystone', '🌀')}</span>
            <span class="rc-lbl">Drop WS</span>
            <span class="rc-sub">${dropFree ? 'Free' : '1 chg'}</span>
          </button>
          <button class="rose-corner rc-ne ${canTpWs ? 'is-ready' : ''}" data-action="pgs" ${!canTpWs ? 'disabled' : ''} title="Teleport to Waystone">
            <span class="rc-ic">${uiIcon('lightning_speed', '⚡')}</span>
            <span class="rc-lbl">TP WS</span>
            <span class="rc-sub">${run.pgsKey ? '1 chg' : 'None'}</span>
          </button>
          <button class="rose-corner rc-sw ${!atHome ? 'is-ready' : ''}" data-action="home-tp" ${atHome ? 'disabled' : ''} title="Free Teleport to Home Room">
            <span class="rc-ic">${uiIcon('map_home', '🏠')}</span>
            <span class="rc-lbl">Home TP</span>
            <span class="rc-sub">Free</span>
          </button>
          <button class="rose-corner rc-se is-ready" data-action="open-keys" title="View Dungeon Key Pouch">
            <span class="rc-ic">${uiIcon('map_key', '🔑')}</span>
            <span class="rc-lbl">Keys</span>
            <span class="rc-sub">${run.keys.length} held</span>
          </button>
          <div class="compass-rose-wrap">
            ${roseSvg}
            ${cells[0]}
            ${cells[1]}
            <div class="rose-hub" aria-hidden="true">
              <span class="rose-hub-ring" aria-hidden="true"></span>
              <span class="rose-hub-ic">${hubIcon}</span>
              <span class="rose-hub-coord">(${room.x},${room.y})</span>
            </div>
            ${cells[2]}
            ${cells[3]}
          </div>
        </div>
      </div>
    `;
  }

  function renderHomeRoomBody(run) {
    const state = DH.State.get();
    const compDef = DH.Data.COMPLEXITIES.find((c) => c.level === run.complexity) || DH.Data.COMPLEXITIES[5];
    const rawSub = state.ui.homeSubTab || '';
    const sub = rawSub === 'craft' ? 'craft_anvil' : rawSub;

    const bannerHtml = `
      <div class="home-room-banner">
        <div class="home-banner-icon">${uiIcon('blazer', '🔥')}</div>
        <div class="home-banner-copy">
          <div class="home-banner-title">Home Room • Floor ${run.floor}</div>
          <div class="home-banner-sub">Campfire warmth restores HP, Mana &amp; Focus rapidly.</div>
        </div>
      </div>
      ${!run.starterTableClaimed
        ? `<button class="btn btn-gold btn-block home-starter-cta" data-action="claim-table">📦 Claim Starter Table Supplies</button>`
        : `<div class="home-starter-done">✓ Starter Table Supplies Claimed</div>`}
    `;

    const utilityRowHtml = `
      <div class="home-util-grid">
        <button class="home-card-btn ${sub === 'smuggler' ? 'active' : ''}" data-action="home-subtab" data-sub="smuggler" ${!compDef.hasSmuggler ? 'disabled' : ''}>
          <span class="home-card-ic">${uiIcon('quartermaster', '🧔')}</span>
          <span class="home-card-copy">
            <span class="home-card-title">Peddler</span>
            <span class="home-card-sub">Trade • 🪙 ${formatMoney(run.coins)}</span>
          </span>
        </button>
        <button class="home-card-btn" data-action="run-tab" data-tab="bag">
          <span class="home-card-ic">${uiIcon('drops_chest', '📦')}</span>
          <span class="home-card-copy">
            <span class="home-card-title">Camp Chest</span>
            <span class="home-card-sub">Stash &amp; Pack</span>
          </span>
        </button>
      </div>
    `;

    const craftRowHtml = `
      <div class="home-craft-grid">
        <button class="home-craft-btn ${sub === 'craft_anvil' ? 'active' : ''}" data-action="home-subtab" data-sub="craft_anvil" ${!compDef.hasCrafting ? 'disabled' : ''}>
          <span class="home-craft-ic">${uiIcon('smithing_hammer', '🔨')}</span>
          <span class="home-craft-title">Anvil</span>
          <span class="home-craft-sub">Forge</span>
        </button>
        <button class="home-craft-btn ${sub === 'craft_cauldron' ? 'active' : ''}" data-action="home-subtab" data-sub="craft_cauldron" ${!compDef.hasCrafting ? 'disabled' : ''}>
          <span class="home-craft-ic">${uiIcon('heal_vial', '🧪')}</span>
          <span class="home-craft-title">Cauldron</span>
          <span class="home-craft-sub">Brew &amp; Cook</span>
        </button>
        <button class="home-craft-btn ${sub === 'craft_obelisk' ? 'active' : ''}" data-action="home-subtab" data-sub="craft_obelisk" ${!compDef.hasCrafting && !compDef.hasSummoning ? 'disabled' : ''}>
          <span class="home-craft-ic">${uiIcon('relic_token', '🔮')}</span>
          <span class="home-craft-title">Obelisk</span>
          <span class="home-craft-sub">Runes &amp; Infusion</span>
        </button>
      </div>
    `;

    let subpanelHtml = '';
    if (sub === 'smuggler' && compDef.hasSmuggler) {
      subpanelHtml = `<div class="home-subpanel">${renderSmugglerInner(run)}</div>`;
    } else if (sub === 'craft_anvil' || sub === 'craft_cauldron' || sub === 'craft_obelisk') {
      subpanelHtml = `<div class="home-subpanel">${renderHomeCraftingInner(run, compDef, sub)}</div>`;
    }

    return `<div class="home-room-shell">${bannerHtml}${utilityRowHtml}${craftRowHtml}${subpanelHtml}</div>`;
  }

  function renderSmugglerInner(run) {
    const stock = DH.Dungeon.getSmugglerStock(run);
    const restockCost = DH.Dungeon.getSmugglerRestockCost(run);
    const canRestock = run.coins >= restockCost;
    return `
      <div class="peddler-head-row">
        <div class="card-sub">Coins: <strong>🪙 ${formatMoney(run.coins)}</strong> • Tap tile to buy</div>
        <button type="button" class="peddler-restock-btn" data-action="smuggler-restock" ${!canRestock ? 'disabled' : ''} title="Pay ${formatMoneyText(restockCost)} to refresh Peddler stock">🔄 Restock • ${formatMoneyText(restockCost)}</button>
      </div>
      <div class="merchant-buy-grid peddler-buy-grid">
        ${stock.map((entry) => {
          const it = DH.Data.ITEMS[entry.id];
          if (!it) return '';
          const cost = Math.round(it.price * entry.qty);
          const rem = typeof entry.remaining === 'number' ? entry.remaining : null;
          const soldOut = rem !== null && rem <= 0;
          const cantAfford = run.coins < cost;
          const stockLbl = soldOut ? 'Sold' : (rem !== null ? `${rem} left` : (entry.qty > 1 ? `×${entry.qty}` : `×${run.bag[entry.id] || 0}`));
          return `
            <button type="button" class="merchant-buy-tile peddler-buy-tile ${cantAfford ? 'unaffordable' : ''} ${soldOut ? 'is-sold-out' : ''}" data-action="smuggler-buy" data-id="${entry.id}" data-qty="${entry.qty}" ${cantAfford || soldOut ? 'disabled' : ''} title="${esc(entry.qty > 1 ? entry.qty + '× ' + it.name : it.name)} — ${formatMoneyText(cost)}${it.guide ? ' • ' + esc(it.guide) : ''}">
              <span class="merchant-tile-stock">${stockLbl}</span>
              <span class="merchant-tile-ic">${itemIcon(entry.id)}</span>
              <span class="merchant-tile-price">${soldOut ? 'Sold' : formatMoneyText(cost)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderHomeCraftingInner(run, compDef, station) {
    const rows = [];
    const artLvl = DH.State.getEffectiveSkillLevel('artisan');
    const mode = station || 'all';

    if (mode === 'all' || mode === 'craft_cauldron') {
      const cauldronIconKey = {
        pot_gatherer: 'boost_gather_low',
        pot_artisan: 'boost_artisan_low',
        pot_combat: 'boost_combat_low',
        pot_gatherer_high: 'boost_gather_high',
        pot_artisan_high: 'boost_artisan_high',
        pot_combat_high: 'boost_combat_high',
        pot_rejuv: 'heal_vial',
      };
      for (let t = 1; t <= DH.Data.TIERS.length; t++) {
        const td = DH.Data.TIERS[t - 1];
        const raw = run.bag[`raw_fish_t${t}`] || 0;
        if (raw > 0) {
          const canCook = artLvl >= td.req;
          rows.push(`<div class="item-row"><div class="item-left"><div class="item-ic">${uiIcon('meal_meat', '🔥')}</div><div><div class="item-title">Cook ${td.fish} (${raw})</div><div class="item-meta">Artisan Lv.${td.req}</div></div></div><button class="btn btn-xs btn-success" data-action="craft" data-recipe="cook" data-arg="${t}" ${!canCook ? 'disabled' : ''}>Cook</button></div>`);
        }
      }
      const vials = run.bag.empty_vial || 0;
      const h1 = run.bag.herb_t1 || 0;
      const canHealPot = vials >= 1 && h1 >= 1 && artLvl >= 1;
      rows.push(`<div class="item-row"><div class="item-left"><div class="item-ic">${uiIcon('heal_vial', '🧪')}</div><div><div class="item-title">Minor Healing Potion (${vials} vials)</div><div class="item-meta">Artisan Lv.1 • 1 Vial + 1 Silverleaf (${h1})</div></div></div><div class="item-actions"><button class="btn btn-xs btn-success" data-action="craft" data-recipe="brew_pot" data-arg="heal_pot_1" ${!canHealPot ? 'disabled' : ''}>Brew</button></div></div>`);

      const cauldronPots = DH.Data.POTIONS.filter((p) => p.dungeonOnly && p.station === 'cauldron');
      for (const p of cauldronPots) {
        const hId = `herb_t${p.herbTier || 1}`;
        const cId = p.cropTier ? `crop_t${p.cropTier}` : null;
        const hQty = run.bag[hId] || 0;
        const cQty = cId ? (run.bag[cId] || 0) : 1;
        const hName = DH.Data.ITEMS[hId] ? DH.Data.ITEMS[hId].name : hId;
        const cName = cId && DH.Data.ITEMS[cId] ? DH.Data.ITEMS[cId].name : '';
        const locked = artLvl < (p.artisanReq || 1);
        const canBrew = !locked && vials >= 1 && hQty >= 1 && (!cId || cQty >= 1);
        const matTxt = `1 Vial (${vials}) + 1 ${hName} (${hQty})${cId ? ` + 1 ${cName} (${cQty})` : ''}`;
        const potIc = cauldronIconKey[p.id] ? uiIcon(cauldronIconKey[p.id], p.icon) : p.icon;
        rows.push(`<div class="item-row ${locked ? 'is-locked' : ''}"><div class="item-left"><div class="item-ic">${potIc}</div><div><div class="item-title">${p.name}</div><div class="item-meta">${locked ? `${uiIcon('lock_padlock', '🔒')} Artisan Lv.${p.artisanReq}` : `Artisan Lv.${p.artisanReq}`} • ${matTxt}</div></div></div><div class="item-actions"><button class="btn btn-xs ${locked ? '' : 'btn-primary'}" data-action="craft" data-recipe="brew_pot" data-arg="${p.id}" ${!canBrew ? 'disabled' : ''}>${locked ? 'Locked' : 'Brew'}</button></div></div>`);
      }
    }

    if (mode === 'all' || mode === 'craft_anvil') {
      for (let t = 1; t <= DH.Data.TIERS.length; t++) {
        const td = DH.Data.TIERS[t - 1];
        const ore = run.bag[`ore_t${t}`] || 0;
        if (ore > 0) {
          const rareHave = td.rareReq ? (run.bag[td.rareReq] || 0) : 1;
          const rareName = td.rareReq && DH.Data.ITEMS[td.rareReq] ? DH.Data.ITEMS[td.rareReq].name : '';
          const rareTxt = td.rareReq ? ` + 1 ${rareName}` : '';
          const canWep = artLvl >= td.req && ore >= 2 && rareHave >= 1;
          const canArm = artLvl >= td.req && ore >= 3 && rareHave >= 1;
          rows.push(`<div class="item-row"><div class="item-left"><div class="item-ic">${uiIcon('smithing_hammer', '🔨')}</div><div><div class="item-title">${td.metal} Furnace (${ore} ore)</div><div class="item-meta">Lv.${td.req} • 2/3 Ore${rareTxt} → T${t} Sword/Plate</div></div></div><div class="item-actions"><button class="btn btn-xs btn-primary" data-action="craft" data-recipe="smith_wep" data-arg="${t}" ${!canWep ? 'disabled' : ''}>Sword</button><button class="btn btn-xs" data-action="craft" data-recipe="smith_arm" data-arg="${t}" ${!canArm ? 'disabled' : ''}>Plate</button></div></div>`);
        }
        const log = run.bag[`log_t${t}`] || 0;
        if (log > 0) {
          const rareHave = td.rareReq ? (run.bag[td.rareReq] || 0) : 1;
          const rareName = td.rareReq && DH.Data.ITEMS[td.rareReq] ? DH.Data.ITEMS[td.rareReq].name : '';
          const rareTxt = td.rareReq ? ` + 1 ${rareName}` : '';
          const canWood = artLvl >= td.req && log >= 2 && rareHave >= 1;
          rows.push(`<div class="item-row"><div class="item-left"><div class="item-ic">${uiIcon('ranged_bow', '🧵')}</div><div><div class="item-title">${td.wood} Bench (${log} logs)</div><div class="item-meta">Lv.${td.req} • 2 Logs${rareTxt} → T${t} Bow/Staff</div></div></div><div class="item-actions"><button class="btn btn-xs btn-primary" data-action="craft" data-recipe="fletch_bow" data-arg="${t}" ${!canWood ? 'disabled' : ''}>Bow</button><button class="btn btn-xs" data-action="craft" data-recipe="craft_staff" data-arg="${t}" ${!canWood ? 'disabled' : ''}>Staff</button></div></div>`);
        }
      }
      if (mode === 'craft_anvil' && rows.length === 0) {
        rows.push(`<div class="card-sub" style="padding:4px 2px">Mine ore or chop logs in dungeon rooms to forge weapons, armour, bows, or staves at the Anvil.</div>`);
      }
    }

    if (mode === 'all' || mode === 'craft_obelisk') {
      if (compDef.hasSummoning) {
        rows.push(`<div class="item-row" style="border-color:rgba(200,155,84,0.45)"><div class="item-left"><div class="item-ic">${uiIcon('relic_token', '🐺')}</div><div><div class="item-title">Summoning Obelisk ${run.familiar ? '(' + (run.familiar === 'bloodrager' ? 'Ember Wolf' : 'Stone Golem') + ')' : ''}</div><div class="item-meta">${formatMoneyText(150)} → Ember Wolf / Stone Golem</div></div></div><div class="item-actions"><button class="btn btn-xs btn-gold" data-action="craft" data-recipe="summon" data-arg="bloodrager" ${run.coins < 150 ? 'disabled' : ''}>Dmg</button><button class="btn btn-xs" data-action="craft" data-recipe="summon" data-arg="titan" ${run.coins < 150 ? 'disabled' : ''}>Tank</button></div></div>`);
      } else if (mode === 'craft_obelisk') {
        rows.push(`<div class="card-sub" style="padding:4px 2px">Summoning &amp; rune infusion unlock at higher Floor Complexity.</div>`);
      }
    }

    return `<div class="list-stack">${rows.join('')}</div>`;
  }

  function formatPuzzleMetaText(p) {
    const parts = [`T${p.tier || 1}`];
    if (p.mistakeLimit) parts.push(`❌ ${p.mistakes || 0}/${p.mistakeLimit}`);
    if (p.moveLimit) parts.push(`👣 ${Math.max(0, p.moveLimit - (p.moves || 0))}/${p.moveLimit}`);
    if (typeof p.timeLeft === 'number' && p.timerSec) parts.push(`⏱️ ${Math.ceil(p.timeLeft)}s`);
    return parts.join(' • ');
  }

  function syncPuzzleLiveDom(room, isPractice) {
    const p = room && room.puzzle;
    if (!p || p.solved) return false;
    if (p._needsRender) {
      p._needsRender = false;
      return false;
    }
    const idPrefix = isPractice ? 'practice-puzzle' : 'live-puzzle';
    const metaEl = document.getElementById(`${idPrefix}-meta`);
    if (metaEl) {
      const nextMeta = formatPuzzleMetaText(p);
      if (metaEl.textContent !== nextMeta) metaEl.textContent = nextMeta;
    }

    if (p.type === 'seeker_sentinel') {
      const eyeEl = document.getElementById(`${idPrefix}-sentinel-eye`);
      const stepsEl = document.getElementById(`${idPrefix}-sentinel-steps`);
      const btnEl = document.getElementById(`${idPrefix}-sentinel-btn`);
      if (eyeEl && stepsEl && btnEl) {
        const eyeText = p.eyeState === 'watch'
          ? '👁️🔴 WATCHING!'
          : p.eyeState === 'warn'
            ? '⚠️🟡 TURNING...'
            : '😌🟢 SAFE';
        if (eyeEl.textContent !== eyeText) eyeEl.textContent = eyeText;
        const stepsText = `${Array.from({ length: p.goal }, (_, i) => (i < p.progress ? '🟢' : '⚪')).join(' ')} (${p.progress}/${p.goal})`;
        if (stepsEl.textContent !== stepsText) stepsEl.textContent = stepsText;
        const waitingNext = p.eyeState !== 'watch' && p.steppedThisWindow;
        const btnCls = `btn ${p.eyeState === 'watch' ? 'btn-danger' : waitingNext ? '' : p.eyeState === 'warn' ? 'btn-gold' : 'btn-success'} btn-block`;
        if (btnEl.className !== btnCls) btnEl.className = btnCls;
        const btnText = p.eyeState === 'watch'
          ? '⚠️ Wait for Green...'
          : waitingNext
            ? '⏳ Step Taken — Wait for Next Green'
            : p.eyeState === 'warn'
              ? '⚡ Turning! Sneak Now!'
              : '💨 Sneak Step!';
        if (btnEl.textContent !== btnText) btnEl.textContent = btnText;
        return true;
      }
      return false;
    }

    if (p.type === 'unhappy_ghost') {
      const statusEl = document.getElementById(`${idPrefix}-ghost-status`);
      const flashId = p.showing ? p.sequence[p.flashPos] : -1;
      if (statusEl) {
        const stText = p.showing
          ? `👁️ Watch the Spirit (${p.flashPos + 1}/${p.sequence.length})...`
          : `🕯️ Repeat the Rites (${p.step}/${p.sequence.length})`;
        if (statusEl.textContent !== stText) statusEl.textContent = stText;
      }
      let patchedAny = !!statusEl;
      for (const b of (p.buttons || [])) {
        const bEl = document.getElementById(`${idPrefix}-rite-${b.id}`);
        if (!bEl) continue;
        patchedAny = true;
        const done = !p.showing && p.sequence.slice(0, p.step).includes(b.id);
        const lit = p.showing && b.id === flashId;
        const cls = `btn btn-sm ${lit ? 'btn-gold' : done ? 'btn-success' : ''}`;
        if (bEl.className !== cls) bEl.className = cls;
        bEl.disabled = !!(p.showing || done);
      }
      return patchedAny;
    }

    return !!metaEl;
  }

  function renderPuzzleBody(room, opts = {}) {
    const p = room.puzzle;
    if (!p) return '';
    const isPractice = !!opts.isPractice;
    const act = isPractice ? 'practice-puzzle-act' : 'puzzle-act';
    const idPrefix = isPractice ? 'practice-puzzle' : 'live-puzzle';
    if (p.solved) {
      if (isPractice) {
        return `<div class="puzzle-box"><div class="card-title text-pos">✅ ${p.icon} ${p.title} Solved! (Practice Mode)</div><div class="card-sub" style="margin-top:4px">No XP, HP, or save data was modified. Tap Reset Puzzle to replay.</div></div>`;
      }
      const lootCnt = (room.loot && room.loot.length) || 0;
      const nodeCnt = (room.nodes && room.nodes.filter((n) => n.charges > 0).length) || 0;
      if (lootCnt > 0 || nodeCnt > 0 || (opts.run && opts.run.activeGather)) return '';
      return `<div class="puzzle-box"><div class="card-title text-pos">✅ ${p.icon} ${p.title} Solved!</div></div>`;
    }

    let boardHtml = '';
    if (p.type === 'sliding_tiles') {
      const g = p.gridSize || 3;
      const gridStyle = g > 3 ? ` style="grid-template-columns:repeat(${g},1fr)"` : '';
      boardHtml = `<div class="puzzle-grid-3"${gridStyle}>${p.board.map((val, i) => `<button class="puzzle-tile ${val === 0 ? 'empty' : (!p.hideCorrectHighlight && val === i + 1 ? 'correct' : '')}" data-action="${act}" data-pact="tap_tile" data-payload="${i}">${val === 0 ? '' : val}</button>`).join('')}</div>`;
    } else if (p.type === 'sliding_statues') {
      const g = p.gridSize || 3;
      const total = g * g;
      const gridStyle = g > 3 ? ` style="grid-template-columns:repeat(${g},1fr)"` : '';
      const walls = p.walls || [];
      boardHtml = `<div class="puzzle-grid-3"${gridStyle}>${Array.from({ length: total }, (_, i) => {
        const isWall = walls.includes(i);
        const sIdx = p.statues.indexOf(i);
        const isTarget = p.targets.includes(i);
        if (isWall) return `<button class="puzzle-tile empty" disabled>🧱</button>`;
        return `<button class="puzzle-tile ${sIdx !== -1 && isTarget ? 'correct' : isTarget ? 'goal' : ''} ${sIdx !== -1 && p.selectedStatue === sIdx ? 'selected' : ''}" data-action="${act}" data-pact="tap_cell" data-payload="${i}">${sIdx !== -1 ? '🗿' : (isTarget ? '💠' : '')}</button>`;
      }).join('')}</div>`;
    } else if (p.type === 'sleeping_brutes') {
      const g = p.gridSize || 3;
      const gridStyle = g > 3 ? ` style="grid-template-columns:repeat(${g},1fr)"` : '';
      boardHtml = `<div class="puzzle-grid-3"${gridStyle}>${p.cells.map((kind, i) => {
        const rev = !!(p.revealed && p.revealed[i]);
        const done = p.activated.includes(i);
        const adj = (p.adjBrutes && p.adjBrutes[i]) || 0;
        let label = '❓';
        let cls = '';
        if (done) {
          label = adj > 0 ? `✅${adj}` : '✅';
          cls = 'correct';
        } else if (rev) {
          if (kind === 'brute') {
            label = '😴';
            cls = 'danger';
          } else {
            label = adj > 0 ? `${adj}` : '·';
          }
        }
        return `<button class="puzzle-tile ${cls}" data-action="${act}" data-pact="tap_cell" data-payload="${i}">${label}</button>`;
      }).join('')}</div>`;
    } else if (p.type === 'seeker_sentinel') {
      const steps = Array.from({ length: p.goal }, (_, i) => (i < p.progress ? '🟢' : '⚪')).join(' ');
      const eyeText = p.eyeState === 'watch' ? '👁️🔴 WATCHING!' : p.eyeState === 'warn' ? '⚠️🟡 TURNING...' : '😌🟢 SAFE';
      const waitingNext = p.eyeState !== 'watch' && p.steppedThisWindow;
      const btnCls = p.eyeState === 'watch' ? 'btn-danger' : waitingNext ? '' : p.eyeState === 'warn' ? 'btn-gold' : 'btn-success';
      const btnText = p.eyeState === 'watch' ? '⚠️ Wait for Green...' : waitingNext ? '⏳ Step Taken — Wait for Next Green' : p.eyeState === 'warn' ? '⚡ Turning! Sneak Now!' : '💨 Sneak Step!';
      boardHtml = `<div style="text-align:center;margin:10px 0"><div id="${idPrefix}-sentinel-eye" style="font-size:26px;margin-bottom:4px">${eyeText}</div><div id="${idPrefix}-sentinel-steps" style="font-size:15px;margin-bottom:10px">${steps} (${p.progress}/${p.goal})</div><button id="${idPrefix}-sentinel-btn" class="btn ${btnCls} btn-block" data-action="${act}" data-pact="sneak" data-payload="1">${btnText}</button></div>`;
    } else if (p.type === 'unhappy_ghost') {
      const flashId = p.showing ? p.sequence[p.flashPos] : -1;
      const stText = p.showing ? `👁️ Watch the Spirit (${p.flashPos + 1}/${p.sequence.length})...` : `🕯️ Repeat the Rites (${p.step}/${p.sequence.length})`;
      boardHtml = `<div id="${idPrefix}-ghost-status" class="card-sub" style="margin-top:6px;font-weight:700">${stText}</div><div class="list-stack" style="margin-top:6px">${(p.buttons || []).map((b) => {
        const done = !p.showing && p.sequence.slice(0, p.step).includes(b.id);
        const lit = p.showing && b.id === flashId;
        return `<button id="${idPrefix}-rite-${b.id}" class="btn btn-sm ${lit ? 'btn-gold' : done ? 'btn-success' : ''}" data-action="${act}" data-pact="rite" data-payload="${b.id}" ${p.showing || done ? 'disabled' : ''}>${done ? '✓ ' : ''}${b.label}</button>`;
      }).join('')}</div>`;
    } else {
      const cols = p.gridCols || (p.tiles.length <= 6 ? 3 : 4);
      const gridStyle = cols > 3 ? ` style="grid-template-columns:repeat(${cols},1fr)"` : '';
      boardHtml = `<div class="puzzle-grid-3"${gridStyle}>${p.tiles.map((t, i) => `<button class="puzzle-tile ${t.matched ? 'correct' : ''}" data-action="${act}" data-pact="tap_flower" data-payload="${i}" ${p.locked && !t.matched && !t.revealed ? 'disabled' : ''}>${t.matched || t.revealed ? t.sym : '🌿'}</button>`).join('')}</div>`;
    }

    return `<div class="puzzle-box"><div class="card-header" style="margin-bottom:4px"><div class="card-title">${p.icon} ${p.title}</div><span class="badge badge-puzzle">${isPractice ? 'Practice' : `+${p.xpReward} XP`}</span></div><div id="${idPrefix}-meta" class="card-sub" style="margin-bottom:4px;font-weight:600">${formatPuzzleMetaText(p)}</div><div class="card-sub">${p.hint}</div>${boardHtml}</div>`;
  }

  function openPuzzlePickerSheet() {
    const types = (DH.Puzzles && Array.isArray(DH.Puzzles.TYPES)) ? DH.Puzzles.TYPES : [];
    const rows = types.map((type) => {
      const sample = DH.Puzzles.create(type, 1);
      return `
        <div class="item-row">
          <div class="item-left">
            <div class="item-ic">${sample.icon || '🧩'}</div>
            <div style="min-width:0">
              <div class="item-title">${esc(sample.title)} <span class="badge">${esc(sample.skill || 'puzzle')}</span></div>
              <div class="item-meta">${esc(sample.type)} • C5+ Puzzle Room</div>
            </div>
          </div>
          <button class="btn btn-xs btn-primary" data-action="practice-launch" data-ptype="${esc(type)}">▶ Play / Test</button>
        </div>
      `;
    }).join('');
    openSheet(`🧩 Puzzle Practice (${types.length})`, `
      <div class="card-sub" style="margin-bottom:8px">🧪 <strong>Sandbox Mode:</strong> Test any dungeon puzzle safely. No HP, XP, gold, keys, items, or save data will be altered.</div>
      <div class="list-stack" style="margin-bottom:10px">${rows}</div>
      <button class="btn btn-sm btn-block" data-action="open-settings">← Back to Settings</button>
    `);
  }

  function renderPracticePuzzle() {
    if (!practiceRoom || !practiceRoom.puzzle) return;
    const p = practiceRoom.puzzle;
    openSheet(`🧪 Practice: ${p.title}`, `
      <div class="chip chip-accent" style="margin-bottom:8px;display:inline-flex">🧪 Practice Sandbox — No HP, XP, or save changes</div>
      ${renderPuzzleBody(practiceRoom, { isPractice: true })}
      <div style="display:flex;gap:6px;margin-top:10px">
        <button class="btn btn-sm btn-gold" style="flex:1" data-action="practice-reset">🔄 Reset Puzzle</button>
        <button class="btn btn-sm" style="flex:1" data-action="open-puzzle-practice">← All Puzzles</button>
        <button class="btn btn-sm" data-action="close-sheet">Close</button>
      </div>
    `);
  }

  function tickPractice(dt) {
    if (!practiceRoom || !practiceRoom.puzzle || practiceRoom.puzzle.solved) return;
    if (!DH.Puzzles.tick(practiceRoom, dt)) return;
    if (!syncPuzzleLiveDom(practiceRoom, true)) {
      renderPracticePuzzle();
    }
  }

  function renderRunMapTab(run) {
    const room = run.map.rooms[run.currentKey];
    const explored = Object.values(run.map.rooms).filter((r) => r.explored).length;
    return `
      <div class="map-tab-shell">
        <div class="card map-grid-card">
          <div class="card-header" style="margin-bottom:6px">
            <div class="card-title">${uiIcon('expedition', '🗺️')} Floor ${run.floor} Grid (${run.map.cols}×${run.map.rows})</div>
            <span class="chip chip-accent">${explored}/${run.map.roomCount}</span>
          </div>
          ${renderMinimap(run, false)}
        </div>
        <div class="card map-rose-card">
          ${renderDoorsPad(run, room)}
        </div>
      </div>
    `;
  }

  function renderRunBagTab(run) {
    const state = DH.State.get();
    const pStats = DH.Combat.getPlayerStats(run);
    const combatLvl = DH.State.getCombatLevel();
    const gatherLvl = DH.State.getSkillLevel('gathering');
    const artLvl = DH.State.getSkillLevel('artisan');
    const wepNow = run.equipment && run.equipment.weapon ? DH.Data.ITEMS[run.equipment.weapon] : null;
    const activeStyle = wepNow ? wepNow.style : 'melee';
    const SLOT_ORDER = { weapon: 1, shield: 2, head: 3, body: 4, legs: 5, gloves: 6, boots: 7, cape: 8, neck: 9, ring: 10, ammo: 11 };

    const allBagIds = Object.keys(run.bag).filter((id) => run.bag[id] > 0 && DH.Data.ITEMS[id]);
    const bagFilter = state.ui.bagFilter || 'all';
    const bagGearStyle = state.ui.bagGearStyle || 'all';
    const bagSort = state.ui.bagSort || 'upgrades';
    const bagSearch = state.ui.bagSearch || '';
    const q = bagSearch.trim().toLowerCase();

    let bagIds = bagFilter === 'all' ? allBagIds : allBagIds.filter((id) => DH.Data.hasTag(id, bagFilter));
    if (bagFilter === 'equipment' && bagGearStyle !== 'all') {
      bagIds = bagIds.filter((id) => DH.Data.hasTag(id, bagGearStyle));
    }
    if (q) {
      bagIds = bagIds.filter((id) => (DH.Data.ITEMS[id].name || '').toLowerCase().includes(q));
    }
    bagIds = bagIds.slice().sort((a, b) => {
      const ia = DH.Data.ITEMS[a];
      const ib = DH.Data.ITEMS[b];
      if (bagSort === 'upgrades') {
        const ua = isGearUpgrade(a, run.equipment, state.toolbelt) ? 1 : 0;
        const ub = isGearUpgrade(b, run.equipment, state.toolbelt) ? 1 : 0;
        if (ub !== ua) return ub - ua;
        return (ib.tier || 0) - (ia.tier || 0) || (ia.name || '').localeCompare(ib.name || '');
      }
      if (bagSort === 'name') return (ia.name || '').localeCompare(ib.name || '');
      if (bagSort === 'qty') return (run.bag[b] || 0) - (run.bag[a] || 0) || (ia.name || '').localeCompare(ib.name || '');
      if (bagSort === 'slot') {
        const sa = ia.slot ? (SLOT_ORDER[ia.slot] || 20) : (ia.toolType ? 25 : 40);
        const sb = ib.slot ? (SLOT_ORDER[ib.slot] || 20) : (ib.toolType ? 25 : 40);
        return sa - sb || (ib.tier || 0) - (ia.tier || 0) || (ia.name || '').localeCompare(ib.name || '');
      }
      return (ib.tier || 0) - (ia.tier || 0) || (ia.name || '').localeCompare(ib.name || '');
    });

    const isEligibleRunUpgrade = (id) => {
      const it = DH.Data.ITEMS[id];
      if (!it || !isGearUpgrade(id, run.equipment, state.toolbelt)) return false;
      if (it.toolType) {
        const ts = DH.State.getToolEffectiveStats(id);
        return (ts.kind === 'artisan' ? artLvl : gatherLvl) >= (it.req || 1);
      }
      if (it.slot && it.slot !== 'ammo') {
        if (combatLvl < (it.req || 1)) return false;
        const isNeutral = !it.style || it.style === 'neutral' || it.style === 'all';
        return isNeutral || it.style === activeStyle || DH.Data.hasTag(id, activeStyle);
      }
      return false;
    };
    const runUpgradeIds = allBagIds.filter(isEligibleRunUpgrade);

    const bagFilterBar = allBagIds.length > 0 ? renderTagFilterStrip(allBagIds, bagFilter, 'set-bag-filter') : '';
    const bagGearSubBar = bagFilter === 'equipment'
      ? `<div class="stash-subfilter-strip">${[
          { id: 'all', label: 'All Gear', icon: '📦' },
          { id: 'melee', label: 'Melee', icon: '⚔️' },
          { id: 'ranged', label: 'Ranged', icon: '🏹' },
          { id: 'magic', label: 'Magic', icon: '🪄' },
        ].map((s) => `<button class="filter-pill ${bagGearStyle === s.id ? 'active' : ''}" data-action="set-bag-gear-style" data-style="${s.id}">${s.icon} ${s.label}</button>`).join('')}</div>`
      : '';
    const bagToolbarHtml = allBagIds.length > 0
      ? `<div class="stash-toolbar">
          <input id="bag-search-input" class="stash-search-input" type="search" value="${esc(bagSearch)}" placeholder="Search pack…" aria-label="Search Dungeon Pack" autocomplete="off" />
          <select class="stash-sort-select" data-action="set-bag-sort" aria-label="Sort Dungeon Pack">
            <option value="upgrades" ${bagSort === 'upgrades' ? 'selected' : ''}>Upgrades ↑</option>
            <option value="tier" ${bagSort === 'tier' ? 'selected' : ''}>Tier ↓</option>
            <option value="slot" ${bagSort === 'slot' ? 'selected' : ''}>Slot</option>
            <option value="name" ${bagSort === 'name' ? 'selected' : ''}>Name A–Z</option>
            <option value="qty" ${bagSort === 'qty' ? 'selected' : ''}>Qty ↓</option>
          </select>
        </div>`
      : '';

    const selBagId = (state.ui.selectedBagId && bagIds.includes(state.ui.selectedBagId))
      ? state.ui.selectedBagId
      : (bagIds[0] || null);
    const canPeddlerSell = run.currentKey === run.map.homeKey || (run.currentKey === run.map.bossKey && run.bossDefeated);

    let bagInspectHtml = '';
    if (selBagId) {
      const it = DH.Data.ITEMS[selBagId];
      const qty = run.bag[selBagId] || 0;
      const locked = DH.State.isItemLocked(selBagId);
      const actions = [];
      if (it.toolType) actions.push(`<button class="btn btn-xs btn-success" data-action="run-equip-tool" data-id="${selBagId}">${uiIcon('toolbelt', '🧰')} Toolbelt</button>`);
      if (it.slot) actions.push(`<button class="btn btn-xs btn-primary" data-action="equip-item" data-id="${selBagId}">${it.slot === 'ammo' ? '➶ Set Ammo' : '🛡️ Equip'}</button>`);
      if (it.category === 'food') actions.push(`<button class="btn btn-xs btn-success" data-action="eat-item" data-id="${selBagId}">🍖 Eat</button>`);
      if (it.category === 'potion') actions.push(`<button class="btn btn-xs btn-success" data-action="drink-item" data-id="${selBagId}">🧪 Drink</button>`);
      actions.push(`<button class="btn btn-xs ${locked ? 'btn-gold' : ''}" data-action="stash-toggle-lock" data-id="${selBagId}">${locked ? '🔓 Unlock' : '🔒 Lock'}</button>`);
      if (canPeddlerSell) actions.push(`<button class="btn btn-xs btn-gold" data-action="smuggler-sell" data-id="${selBagId}" ${locked ? 'disabled' : ''}>💰 Sell</button>`);

      const bagCompareHtml = renderItemCompareGrid(selBagId, run.equipment, state.toolbelt);
      bagInspectHtml = `
        <div class="inline-inspect-bar" style="margin-bottom:10px">
          <div class="stash-info-top" style="margin-bottom:${(actions.length > 0 || bagCompareHtml) ? '6px' : '0'}">
            <div class="stash-info-ic">${itemIcon(selBagId)}</div>
            <div style="min-width:0;flex:1">
              <div class="item-title">${it.name} ${qualityBadgeHtml(selBagId)}${qty > 1 ? ` <span class="badge">×${qty}</span>` : ''}${locked ? ' <span class="badge">🔒 Locked</span>' : ''}</div>
              <div class="item-meta">${it.guide || ''}</div>
            </div>
          </div>
          ${bagCompareHtml}
          ${actions.length > 0 ? `<div class="stash-info-actions" style="margin-top:8px">${actions.join('')}</div>` : ''}
        </div>
      `;
    }

    const bagGridHtml = bagIds.length > 0
      ? `<div class="stash-grid">${bagIds.map((id) => {
          const it = DH.Data.ITEMS[id];
          const qty = run.bag[id];
          const mw = DH.Data.isMasterworkId(id);
          const isSel = id === selBagId;
          const isLocked = DH.State.isItemLocked(id);
          const isUpg = isGearUpgrade(id, run.equipment, state.toolbelt);
          const topBadge = it.tier ? `T${it.tier}` : '';
          return `
            <button class="stash-tile ${isSel ? 'selected' : ''} ${mw ? 'is-mw' : ''}" data-action="select-bag-item" data-id="${id}" title="${esc(it.name)} (×${qty})">
              ${isLocked ? `<span class="stash-tile-lock" title="Locked">🔒</span>` : ''}
              ${topBadge ? `<span class="stash-tile-tier ${mw ? 'mw' : ''}">${topBadge}</span>` : ''}
              ${isUpg ? `<span class="stash-tile-upg" title="Upgrade over equipped">↑</span>` : ''}
              <span class="stash-tile-ic">${itemIcon(id)}</span>
              ${qualityBadgeHtml(id, 'stash-tile-qual')}
              <span class="stash-tile-qty">${qty > 999 ? Math.floor(qty / 1000) + 'k' : qty}</span>
            </button>
          `;
        }).join('')}</div>`
      : `<div class="empty-state">${allBagIds.length > 0 ? 'No items match this filter.' : 'Dungeon pack is empty.'}</div>`;

    const relicTotals = DH.State.getTotalRelicTiers();
    const synergy = pStats.synergy || DH.State.getSetSynergy(run.equipment);
    const twoH = DH.State.isTwoHanded(run.equipment.weapon);

    return `
      <div class="split-pane">
        <div class="split-left loadout-pane">
          <div class="card card-themed">
            <div class="card-header" style="margin-bottom:4px">
              <div class="card-title">${uiIcon('armour', '🛡️')} Loadout</div>
            </div>
            <div class="loadout-split-row">
              <div class="loadout-stats-col">
                <div class="loadout-stat-row"><span>${uiIcon('atk', '⚔️')} Power</span><strong>${pStats.power}</strong></div>
                <div class="loadout-stat-row"><span>${uiIcon('armour', '🛡️')} Armour</span><strong>${pStats.armour}</strong></div>
                <div class="loadout-stat-row"><span>${uiIcon('con', '❤️')} Max HP</span><strong>${pStats.maxHp}</strong></div>
                <div class="loadout-stat-row"><span>${uiIcon('max_mp', '✨')} Max MP</span><strong>${pStats.maxMana}</strong></div>
                <div class="loadout-stat-row is-relic" style="cursor:default" title="All 7 Eldervale Relics active at 100%">
                  <span>${uiIcon('relics', '🔮')} Relics</span>
                  <strong>T${relicTotals.total}/${relicTotals.max}</strong>
                </div>
                <div class="loadout-stat-row ${synergy.count > 0 ? 'is-accent' : ''}" title="+4% accuracy & damage per armour piece matching your weapon style">
                  <span>${uiIcon('set_bonus', '🧩')} Set ${synergy.count}/${synergy.max}</span>
                  <strong>+${Math.round(synergy.pct * 100)}%</strong>
                </div>
                ${run.equipment.weapon ? `<div class="loadout-stat-row"><span>${uiIcon('grip', '✋')} Grip</span><strong>${twoH ? '2H' : '1H'}</strong></div>` : ''}
                <button class="loadout-stat-row" style="cursor:pointer" data-action="open-settings" title="Change Auto-Heal HP threshold">
                  <span>${uiIcon('heal_vial', '🧪')} Auto-Heal</span>
                  <strong>${(() => { const p = Math.round(DH.State.getEffectiveAutoEatThreshold() * 100); const c = DH.State.getAutoEatConfig(); return c.step <= 0 ? 'Locked ›' : (p > 0 ? p + '% ›' : 'Off ›'); })()}</strong>
                </button>
              </div>
              <div class="loadout-pd-col">
                ${renderPaperdoll(run.equipment, true)}
              </div>
            </div>
            <div style="margin-top:8px">${renderSelectedSlotPanel(run.equipment, true)}</div>
          </div>
          ${renderToolbeltCard(true)}
        </div>
        <div class="split-right">
          <div class="card">
            <div class="card-header">
              <div class="card-title">${uiIcon('pack_bag', '🎒')} Dungeon Pack (${bagIds.length}/${allBagIds.length})</div>
              ${runUpgradeIds.length > 0
                ? `<button type="button" class="btn btn-xs btn-success" data-action="run-equip-upgrades">${uiIcon('lightning_speed', '⚡')} Equip Upgrades (${runUpgradeIds.length})</button>`
                : `<span class="card-sub">Tap tile to use</span>`}
            </div>
            ${bagFilterBar}
            ${bagGearSubBar}
            ${bagToolbarHtml}
            ${bagInspectHtml}
            ${bagGridHtml}
          </div>
        </div>
      </div>
    `;
  }

  function renderRunInfoTab(run) {
    const est = DH.Dungeon.calculateFloorRewards(run);
    const guideRows = (DH.Data.SMUGGLER_GUIDE || []).map((g) => `
      <div class="item-row floor-guide-row">
        <div class="item-title">${uiIcon('quartermaster', '🧔')} ${g.title}</div>
        <div class="item-meta">${g.body}</div>
      </div>
    `).join('');
    return `
      <div class="card card-themed">
        <div class="card-header"><div class="card-title">${uiIcon('scroll_projection', '📜')} Floor Projection</div><span class="chip chip-token">${uiIcon('relic_token', '🔮')} ~${est.tokens.toLocaleString()}</span></div>
        ${renderBreakdownHtml(est)}
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${uiIcon('blazer', '🔥')} Return to Campfire</div></div>
        <div class="card-sub" style="margin-bottom:8px">Returning early extracts your gathered materials, rare Dungeon reagents, and 60% of Rusty Coins as Gold straight into your Strongbox!</div>
        <button class="btn btn-danger btn-block" data-action="abandon-floor">${uiIcon('blazer', '🔥')} Return to Campfire & Strongbox Loot</button>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">${uiIcon('scroll_projection', '📜')} Floor Guide</div><span class="chip">Floor ${run.floor}</span></div>
        <div class="list-stack">${guideRows}</div>
      </div>
    `;
  }

  function renderBreakdownHtml(r) {
    return `
      <div class="breakdown-table">
        <div class="breakdown-row"><span>Floor ${r.floor} (${r.themeName} • DLv.${r.dungeonLevel})</span><strong>${r.baseXp.toLocaleString()} XP</strong></div>
        <div class="breakdown-row"><span>Size (${r.sizeName})</span><span class="text-pos">+${r.sizeMultPct}%</span></div>
        <div class="breakdown-row"><span>Complexity (C${r.complexity})</span><span class="${r.compModPct < 0 ? 'text-neg' : 'text-pos'}">${r.compModPct}%</span></div>
        <div class="breakdown-row"><span>Bonus Rooms (${r.bonusExplored}/${r.bonusTotal})</span><span class="text-pos">+${r.bonusRoomsPct}%</span></div>
        <div class="breakdown-row"><span>Monsters Cleared (${r.kills}/${r.totalMonsters})</span><span class="text-pos">+${r.levelModPct}%</span></div>
        <div class="breakdown-row"><span>Safe Deaths (${r.deaths})</span><span class="${r.deathPenaltyPct < 0 ? 'text-neg' : ''}">${r.deathPenaltyPct}%</span></div>
        <div class="breakdown-row total"><span>Expedition XP</span><span class="text-pos">+${r.finalXp.toLocaleString()} XP</span></div>
        <div class="breakdown-row total"><span>Expedition Tokens (20%)</span><span class="text-token">+${r.tokens.toLocaleString()} 🔮</span></div>
        ${r.bankedCount !== undefined ? `<div class="breakdown-row"><span>Extracted to Strongbox</span><span>${r.bankedCount} items • +${formatMoney(r.goldGained)}</span></div>` : ''}
        ${r.unlockedComplexity ? `<div class="breakdown-row"><span>🔓 New Complexity Unlocked!</span><span class="text-pos">${r.unlockedComplexity.name}</span></div>` : ''}
      </div>
    `;
  }

  function openFloorCompleteSheet(summary) {
    openSheet(`🏆 Floor ${summary.floor} Complete!`, `
      <div class="card-sub">The Dungeon Peddler extracted your Tokens, Gold, and Dungeon materials to your Strongbox!</div>
      ${renderBreakdownHtml(summary)}
      <div style="display:flex;gap:8px;margin-top:6px">
        <button class="btn btn-block" data-action="exit-to-town">${uiIcon('blazer', '🔥')} Return to Campfire</button>
        <button class="btn btn-primary btn-block" data-action="quick-next-floor">${uiIcon('combat', '⚔️')} Next Floor</button>
      </div>
    `);
  }

  const HERO_CRESTS = [
    { icon: '🛡️', label: 'Knight' },
    { icon: '🏹', label: 'Ranger' },
    { icon: '🔮', label: 'Mage' },
    { icon: '🪓', label: 'Warden' },
    { icon: '🧪', label: 'Alchemist' },
    { icon: '🗡️', label: 'Rogue' },
  ];

  const HERO_CLASSES = [
    {
      id: 'vanguard',
      icon: '⚔️',
      name: 'Vanguard',
      role: 'Melee Fighter',
      stats: '+2 STR • +1 CON',
      gear: 'Copper Greatsword & Cuirass',
    },
    {
      id: 'pathfinder',
      icon: '🏹',
      name: 'Pathfinder',
      role: 'Ranged Scout',
      stats: '+2 PER • +1 ATK',
      gear: 'Ashwood Longbow, Tunic & 60 Arrows',
    },
    {
      id: 'arcanist',
      icon: '🪄',
      name: 'Arcanist',
      role: 'Arcane Caster',
      stats: '+2 INT • +1 ATK',
      gear: 'Linen Staff, Vestments & 60 Runes',
    },
  ];

  let heroDraft = { name: '', crest: '🛡️', classId: 'vanguard' };

  function renderHeroCreation() {
    const crestBtns = HERO_CRESTS.map((c) => `
      <button type="button" class="hero-crest-btn ${heroDraft.crest === c.icon ? 'active' : ''}" data-action="hero-pick-crest" data-crest="${c.icon}" title="${c.label}">
        <span class="hero-crest-ic">${c.icon}</span>
        <span class="hero-crest-lbl">${c.label}</span>
      </button>
    `).join('');

    const classCards = HERO_CLASSES.map((cl) => `
      <button type="button" class="hero-class-card ${heroDraft.classId === cl.id ? 'active' : ''}" data-action="hero-pick-class" data-class="${cl.id}">
        <span class="hero-class-ic">${cl.icon}</span>
        <div class="hero-class-body">
          <div class="hero-class-head">
            <span class="hero-class-name">${cl.name}</span>
            <span class="badge">${cl.stats}</span>
          </div>
          <div class="card-sub">${cl.role} • ${cl.gear}</div>
        </div>
      </button>
    `).join('');

    return `
      <div class="hero-create-wrap">
        <div class="card card-themed hero-create-card">
          <div class="hero-create-banner">
            <div class="hero-banner-crest">${heroDraft.crest}</div>
            <div>
              <div class="card-title" style="font-size:17px">Create Your Hero</div>
              <div class="card-sub">Forge your identity before entering Eldervale</div>
            </div>
          </div>

          <div class="hero-field">
            <label class="hero-label" for="hero-name-input">Hero Name</label>
            <input id="hero-name-input" class="hero-input" type="text" maxlength="18" placeholder="Enter your name (e.g. Kaelen)…" value="${esc(heroDraft.name)}" autocomplete="off" />
          </div>

          <div class="hero-field">
            <div class="hero-label">Choose Crest</div>
            <div class="hero-crest-grid">${crestBtns}</div>
          </div>

          <div class="hero-field">
            <div class="hero-label">Starting Path</div>
            <div class="hero-class-list">${classCards}</div>
          </div>

          <button type="button" class="btn btn-primary btn-block hero-start-btn" data-action="hero-confirm-create">
            ⚔️ Begin Expedition
          </button>
        </div>
      </div>
    `;
  }

  function renderSettingsInner() {
    const state = DH.State.get();
    const cfg = state.settings || { themeMode: 'night', soundVolume: 60, musicVolume: 40, muted: false, showSplats: true };
    const combatLvl = DH.State.getCombatLevel();
    const dungeonLvl = DH.State.getDungeonLevel();
    const completedCount = DH.State.getCompletedFloorCount();
    const inRun = !!state.run;
    const autoEatPct = Math.round((typeof state.autoEatThreshold === 'number' ? state.autoEatThreshold : 0.35) * 100);
    const curHero = state.hero || { name: 'Eldervale Hero', crest: '🔥' };

    return `
      <div class="card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">👤 Hero Profile</div>
          <span class="chip">${curHero.crest || '🔥'} ${esc(curHero.name || 'Adventurer')}</span>
        </div>
        <div class="hero-edit-row">
          <input id="settings-hero-name" class="hero-input" type="text" maxlength="18" value="${esc(curHero.name || '')}" placeholder="Hero name…" />
          <button class="btn btn-xs btn-primary" data-action="hero-save-profile">Save</button>
        </div>
        <div class="hero-crest-grid is-compact" style="margin-top:6px">
          ${HERO_CRESTS.map((c) => `
            <button type="button" class="hero-crest-btn ${(curHero.crest || '🔥') === c.icon ? 'active' : ''}" data-action="hero-set-crest" data-crest="${c.icon}" title="${c.label}">
              <span class="hero-crest-ic">${c.icon}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">🌓 Display & Interface</div>
        </div>
        <div class="seg-row" style="margin-bottom:8px">
          <button class="seg-btn ${cfg.themeMode !== 'day' ? 'active' : ''}" data-action="set-theme-mode" data-mode="night">
            <span>🌙 Night Mode</span>
            <span class="seg-sub">Dark Fantasy</span>
          </button>
          <button class="seg-btn ${cfg.themeMode === 'day' ? 'active' : ''}" data-action="set-theme-mode" data-mode="day">
            <span>☀️ Day Mode</span>
            <span class="seg-sub">Bright Theme</span>
          </button>
        </div>
        <div class="item-row">
          <div>
            <div class="item-title">💥 Floating Hit Splats</div>
            <div class="item-meta">Show damage, crit & heal numbers during combat</div>
          </div>
          <button class="btn btn-xs ${cfg.showSplats !== false ? 'btn-primary' : ''}" data-action="toggle-splats">${cfg.showSplats !== false ? 'On' : 'Off'}</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">🔊 Audio</div>
          <button class="btn btn-xs ${cfg.muted ? 'btn-danger' : ''}" data-action="toggle-mute">${cfg.muted ? '🔇 Muted' : '🔊 Sound On'}</button>
        </div>
        <div class="settings-slider-row">
          <div class="bar-meta"><span>⚔️ Sound Effects (SFX)</span><span id="set-sound-val">${cfg.soundVolume}%</span></div>
          <input class="settings-slider" type="range" min="0" max="100" value="${cfg.soundVolume}" data-range="sound" ${cfg.muted ? 'disabled' : ''} />
        </div>
        <div class="settings-slider-row">
          <div class="bar-meta"><span>🎵 Music Volume</span><span id="set-music-val">${cfg.musicVolume}%</span></div>
          <input class="settings-slider" type="range" min="0" max="100" value="${cfg.musicVolume}" data-range="music" ${cfg.muted ? 'disabled' : ''} />
        </div>
      </div>

      <div class="card">
        ${(() => {
          const aeCfg = DH.State.getAutoEatConfig();
          const effPct = Math.round(DH.State.getEffectiveAutoEatThreshold() * 100);
          if (aeCfg.step <= 0) {
            return `
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">🍖 Auto-Eat</div>
          <span class="chip">Locked · Rank ${aeCfg.nextUnlockRank || 2}</span>
        </div>
        <div class="card-sub">Unlocks at <strong>Guild Rank ${aeCfg.nextUnlockRank || 2}</strong> (Auto-Eat I · up to 20% HP · 4.0s CD · 75% heal). Complete Guild Contracts to rank up; manual healing stays 100%.</div>`;
          }
          const cdSec = (aeCfg.effectiveCooldownMs / 1000).toFixed(1);
          const effHealPct = Math.round(aeCfg.healEff * 100);
          const nextHint = aeCfg.nextUnlockRank
            ? ` Next: ${aeCfg.nextName} at Guild Rank ${aeCfg.nextUnlockRank}.`
            : ' Max tier unlocked!';
          return `
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">🍖 ${aeCfg.name}</div>
          <span class="chip ${effPct > 0 ? 'chip-accent' : ''}">${effPct > 0 ? `${aeCfg.name} · ${aeCfg.maxThresholdPct}% · ${cdSec}s · ${effHealPct}%` : 'Off'}</span>
        </div>
        <div class="settings-slider-row">
          <div class="bar-meta"><span>Auto-heal below (max ${aeCfg.maxThresholdPct}%)</span><span id="set-autoeat-val">${effPct > 0 ? effPct + '% HP' : 'Off'}</span></div>
          <input class="settings-slider" type="range" min="0" max="${aeCfg.maxThresholdPct}" step="5" value="${effPct}" data-range="autoeat" />
        </div>
        <div class="card-sub">Set to 0 to turn Auto-Eat off. Only triggers in Dungeon combat (manual heals stay 100%).${nextHint}</div>`;
        })()}
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">⚔️ Dungeon Scaling (Safe Farm)</div>
          <span class="chip chip-gold">Dungeon Lv.${dungeonLvl}</span>
        </div>
        <div class="card-sub" style="margin-bottom:8px">
          Mobs: <strong>Lv.${Math.max(1, dungeonLvl - 2)}–${dungeonLvl + 1}</strong> •
          Boss: <strong>Lv.${dungeonLvl + 2}–${dungeonLvl + 4}</strong> •
          Lower to safely farm earlier tiers.
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <button class="btn btn-xs" data-action="safefarm-dec" ${dungeonLvl <= 1 || inRun ? 'disabled' : ''}>−1 Lv</button>
          <button class="btn btn-xs ${state.setup.safeFarmLevel === null ? 'btn-primary' : ''}" data-action="safefarm-auto" style="flex:1" ${inRun ? 'disabled' : ''}>
            Auto = Combat Lv.${combatLvl}
          </button>
          <button class="btn btn-xs" data-action="safefarm-inc" ${dungeonLvl >= combatLvl || inRun ? 'disabled' : ''}>+1 Lv</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">🔄 Prestige Reset</div>
          <span class="chip chip-token">${completedCount}/60 • Prestige ${state.prestige}</span>
        </div>
        <div class="card-sub" style="margin-bottom:8px">Reset completed floors after a full cycle to raise your permanent Prestige XP multiplier.</div>
        <button class="btn btn-sm btn-block" data-action="reset-prestige" ${completedCount < 1 || inRun ? 'disabled' : ''}>
          ✨ Reset Floors & Raise Prestige to ${Math.max(state.prestige, completedCount)}
        </button>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:6px">
          <div class="card-title">💬 Feedback &amp; Updates</div>
          <span class="chip chip-accent">🏷️ ${DH.Data.APP_VERSION || 'v0.7.0'}</span>
        </div>
        <div class="card-sub" style="margin-bottom:8px">Spot a bug, balance issue, or feature idea? Send feedback straight to GitHub with your current level &amp; version pre-filled.</div>
        <div style="display:flex;gap:6px">
          <a class="btn btn-sm btn-primary" style="flex:1;text-decoration:none;text-align:center" target="_blank" rel="noopener noreferrer" href="https://github.com/caioroswell/eldervale-expedition/issues/new?title=${encodeURIComponent('[Feedback] ')}&body=${encodeURIComponent(`**Version:** ${DH.Data.APP_VERSION || 'v0.7.0'}\n**Hero:** ${(state.hero && state.hero.name) || 'Adventurer'} (Combat Lv.${combatLvl} • Gath Lv.${DH.State.getSkillLevel('gathering')} • Art Lv.${DH.State.getSkillLevel('artisan')})\n**Progress:** Floor ${state.highestFloorUnlocked || 1} • Prestige ${state.prestige || 0}\n**Screen:** ${window.innerWidth}x${window.innerHeight}\n\n### What happened / Suggestion:\n`)}">
            💬 Send Feedback
          </a>
          <button class="btn btn-sm" data-action="check-update">🔄 Check Update</button>
        </div>
        <button class="btn btn-sm btn-gold btn-block" style="margin-top:6px" data-action="open-puzzle-practice">🧩 Puzzle Practice (Test)</button>
      </div>

      ${isDevToolsEnabled() ? `
        <div class="card">
          <div class="card-header" style="margin-bottom:6px">
            <div class="card-title">🛠️ Dev Tools</div>
            <span class="badge">Local / Test</span>
          </div>
          <button class="btn btn-sm btn-gold btn-block" data-action="dev-max-all">⚡ Max Skills &amp; Stats (TEST)</button>
        </div>
      ` : ''}

      ${!inRun ? `
        <div class="card">
          <div class="card-header" style="margin-bottom:6px">
            <div class="card-title">💾 Save & Data</div>
            <span class="card-sub">${state.lastSavedAt ? `Last saved: ${new Date(state.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Not saved yet'}</span>
          </div>
          <div class="seg-row" style="margin-bottom:6px">
            <button class="btn btn-xs" data-action="export-save">📋 Copy Save</button>
            <button class="btn btn-xs" data-action="import-save">📥 Import Save</button>
            <button class="btn btn-xs btn-gold" data-action="save-checkpoint">💾 Checkpoint</button>
            <button class="btn btn-xs btn-primary" data-action="open-save-history">📜 History (${DH.State.getSaveHistory ? DH.State.getSaveHistory().length : 0})</button>
          </div>
          <div class="seg-row" style="margin-bottom:6px">
            <button class="btn btn-xs" data-action="reset-guides">❓ Guides</button>
            ${(DH.DEBUG === true || (typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('debug') === '1')) ? `<button class="btn btn-xs btn-gold" data-action="grant-test-kit">🧪 Test Kit</button>` : ''}
            <button class="btn btn-xs btn-danger" data-action="hard-reset">🗑️ Reset</button>
          </div>
          <div class="card-sub" style="font-size:10.5px;line-height:1.35">Switching between Safari/Web and a Home Screen App? Copy your Save String first — mobile browsers can separate Web vs. App storage.</div>
        </div>
      ` : ''}
    `;
  }

  function openSaveHistorySheet() {
    const history = DH.State.getSaveHistory ? DH.State.getSaveHistory() : [];
    const rows = history.length > 0
      ? history.map((h) => {
          const dt = new Date(h.savedAt || Date.now());
          const stamp = `${dt.toLocaleDateString([], { month: 'short', day: 'numeric' })} • ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
          return `
            <div class="item-row" style="flex-direction:column;align-items:stretch;gap:6px">
              <div class="item-left" style="justify-content:space-between;width:100%">
                <div style="min-width:0">
                  <div class="item-title">${esc(h.heroName || 'Adventurer')} <span class="badge">Cbt Lv.${h.combatLvl || 1} • F${h.highestFloor || 1}</span></div>
                  <div class="item-meta">${esc(h.reason || 'Checkpoint')} • ${stamp}</div>
                </div>
                <span class="chip chip-gold">🪙 ${formatMoneyText(h.gold || 0)}</span>
              </div>
              <div style="display:flex;gap:6px">
                <button class="btn btn-xs btn-primary" style="flex:1" data-action="restore-snapshot-prompt" data-id="${h.id}">⏪ Restore</button>
                <button class="btn btn-xs" style="flex:1" data-action="copy-snapshot" data-id="${h.id}">📋 Copy</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="empty-state">No save checkpoints yet. Tap <strong>💾 Checkpoint</strong> in Settings or clear a Dungeon floor to create automatic snapshots.</div>`;

    openSheet(`📜 Save History (${history.length}/12)`, `
      <div class="card-sub" style="margin-bottom:8px">Up to 12 rolling local snapshots (kept in both browser storage &amp; IndexedDB backup, even across resets).</div>
      <div class="list-stack">${rows}</div>
    `);
  }

  function openSettingsSheet() {
    openSheet(`⚙️ Settings • ${DH.Data.APP_VERSION || 'v0.7.0'}`, renderSettingsInner());
  }

  function openKeysSheet() {
    const run = DH.State.get().run;
    if (!run) return;
    const html = run.keys.length > 0
      ? `<div class="key-pouch-grid">${run.keys.map((id) => {
          const k = DH.Data.KEY_BY_ID[id];
          return `<span class="key-chip"><span class="key-swatch" style="background:${k.color}"></span>${k.glyph} ${k.name}</span>`;
        }).join('')}</div>`
      : `<div class="empty-state">Shared Key Pouch is empty.</div>`;
    openSheet(`🔑 Shared Key Pouch (${run.keys.length})`, html);
  }

  // ==========================================================================
  // FULL & LIVE RENDERERS
  // ==========================================================================
  let lastViewKey = '';

  function render() {
    const state = DH.State.get();
    const theme = state.run ? DH.Data.getThemeForFloor(state.run.floor) : DH.Data.getThemeForFloor(state.setup.floor);
    document.body.setAttribute('data-theme', theme.id);
    document.body.setAttribute('data-mode', (state.settings && state.settings.themeMode) || 'night');
    document.body.classList.toggle('in-dungeon', !!state.run);

    // First-launch Create Your Hero flow (brand-new saves only)
    if (!state.hero || !state.hero.created) {
      el.hud.innerHTML = '';
      el.hud.classList.add('hidden');
      el.nav.innerHTML = '';
      el.nav.classList.add('hidden');
      if (el.subbar) {
        el.subbar.innerHTML = '';
        el.subbar.classList.add('hidden');
      }
      el.dock.classList.add('hidden');
      el.main.classList.remove('is-split', 'has-subbar');
      el.main.innerHTML = renderHeroCreation();
      return;
    }
    el.hud.classList.remove('hidden');
    el.nav.classList.remove('hidden');

    const viewKey = state.run
      ? `run:${state.ui.runTab}:${state.run.currentKey}`
      : `town:${state.ui.townTab}`;
    const sameView = viewKey === lastViewKey;
    const prevScroll = sameView ? el.main.scrollTop : 0;
    const prevLeftEl = sameView ? el.main.querySelector('.split-left') : null;
    const prevRightEl = sameView ? el.main.querySelector('.split-right') : null;
    const prevSingleEl = sameView ? el.main.querySelector('.split-single') : null;
    const prevRoomCenterEl = sameView ? el.main.querySelector('.room-center-scroll') : null;
    const prevLeftScroll = prevLeftEl ? prevLeftEl.scrollTop : 0;
    const prevRightScroll = prevRightEl ? prevRightEl.scrollTop : 0;
    const prevSingleScroll = prevSingleEl ? prevSingleEl.scrollTop : 0;
    const prevRoomCenterScroll = prevRoomCenterEl ? prevRoomCenterEl.scrollTop : 0;
    lastViewKey = viewKey;

    const isSplit = Boolean(
      !state.run ||
      (state.run && (state.ui.runTab === 'room' || state.ui.runTab === 'map' || state.ui.runTab === 'bag' || state.ui.runTab === 'stats'))
    );
    el.main.classList.toggle('is-split', isSplit);

    renderHud();
    el.main.innerHTML = state.run ? renderRun() : renderTown();
    renderActionDock();
    renderBottomSubbar();
    renderBottomNav();
    renderContextGuide();

    // Auto-center minimap viewport on the player's current room (Local) or fit whole grid (Overview)
    const mapWrap = el.main.querySelector('.minimap-wrap');
    const mapVp = mapWrap ? mapWrap.querySelector('.minimap-viewport') : null;
    if (mapVp && mapWrap.classList.contains('is-overview')) {
      fitMinimapOverview(mapVp);
    } else if (mapVp) {
      const curCell = mapVp.querySelector('.map-cell.current');
      if (curCell) {
        const vpRect = mapVp.getBoundingClientRect();
        const cRect = curCell.getBoundingClientRect();
        mapVp.scrollLeft += (cRect.left + cRect.width / 2) - (vpRect.left + vpRect.width / 2);
        mapVp.scrollTop += (cRect.top + cRect.height / 2) - (vpRect.top + vpRect.height / 2);
      }
    }

    el.main.scrollTop = prevScroll;
    if (sameView) {
      const rc = el.main.querySelector('.room-center-scroll');
      if (rc) rc.scrollTop = prevRoomCenterScroll;
    }
    if (isSplit && sameView) {
      const l = el.main.querySelector('.split-left');
      const r = el.main.querySelector('.split-right');
      const s = el.main.querySelector('.split-single');
      if (l) l.scrollTop = prevLeftScroll;
      if (r) r.scrollTop = prevRightScroll;
      if (s) s.scrollTop = prevSingleScroll;
    }

    syncGatherModal();
  }

  function renderLive() {
    const state = DH.State.get();
    const run = state.run;

    if (!run) {
      if (state.townAction) {
        const fill = document.getElementById('live-town-fill');
        if (fill) {
          fill.style.width = `${Math.min(100, (state.townAction.progress / Math.max(0.1, state.townAction.duration)) * 100).toFixed(1)}%`;
        } else {
          render();
        }
      } else if (document.getElementById('live-town-action')) {
        render();
      }
      if (state.ui.townTab === 'garden' && state.garden) {
        const now = Date.now();
        let needRender = false;
        const syncPlot = (p, key) => {
          if (!p) return;
          const txt = document.getElementById(`live-garden-txt-${key}`);
          const fill = document.getElementById(`live-garden-fill-${key}`);
          if (!txt || !fill) return;
          const rem = Math.max(0, p.readyAt - now);
          const total = Math.max(1000, p.readyAt - p.plantedAt);
          const pct = Math.min(100, ((total - rem) / total) * 100);
          fill.style.width = `${pct.toFixed(1)}%`;
          if (key === 'tree' || key === 'tree2') {
            const ring = document.getElementById(`live-garden-ring-${key}`);
            if (ring) {
              const circ = 2 * Math.PI * 72;
              ring.style.strokeDashoffset = (circ * (1 - pct / 100)).toFixed(2);
            }
          }
          if (rem <= 0 && txt.textContent !== 'Ready!') {
            needRender = true;
          } else if (rem > 0) {
            txt.textContent = formatRemainSec(rem);
          }
        };
        for (let i = 0; i < (state.garden.unlockedPlots || 1); i++) syncPlot(state.garden.plots[i], i);
        if (state.garden.treeUnlocked) syncPlot(state.garden.treePlot, 'tree');
        if (state.garden.tree2Unlocked) syncPlot(state.garden.tree2Plot, 'tree2');
        if (needRender) render();
      }
      return;
    }

    const hpTxt = document.getElementById('live-hp-txt');
    const hpFill = document.getElementById('live-hp-fill');
    const manaTxt = document.getElementById('live-mana-txt');
    const manaFill = document.getElementById('live-mana-fill');
    const healBtn = document.getElementById('live-heal-btn');

    const nowLive = Date.now();
    const syncQuadCd = (btnId, fillId, count, cdUntil, cdTotal) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const remMs = cdUntil ? Math.max(0, cdUntil - nowLive) : 0;
      const onCd = remMs > 0;
      btn.disabled = count <= 0 || onCd;
      btn.classList.toggle('is-ready', count > 0 && !onCd);
      const cntEl = btn.querySelector('.act-cnt');
      if (cntEl) cntEl.textContent = onCd ? `${(remMs / 1000).toFixed(1)}s` : String(count);
      const fill = document.getElementById(fillId);
      if (fill) {
        if (onCd) {
          const pct = Math.max(0, Math.min(1, 1 - remMs / Math.max(1, cdTotal || 3000)));
          fill.style.width = `${(pct * 100).toFixed(1)}%`;
          fill.style.background = pct < 0.45 ? '#ef4444' : pct < 0.85 ? '#eab308' : '#22c55e';
          fill.style.opacity = '1';
        } else {
          fill.style.width = '0%';
          fill.style.opacity = '0';
        }
      }
    };

    if (healBtn) {
      let healCount = 0;
      let mealCount = 0;
      let manaCount = 0;
      for (const id of Object.keys(run.bag || {})) {
        const it = DH.Data.ITEMS[id];
        if (!it) continue;
        if (it.effect === 'heal' || it.effect === 'rejuv') healCount += run.bag[id];
        if (it.category === 'food') mealCount += run.bag[id];
        if (it.effect === 'mana') manaCount += run.bag[id];
      }
      syncQuadCd('live-heal-btn', 'live-heal-cd-fill', healCount, run.healCdUntil, run.healCdTotal);
      syncQuadCd('live-meal-btn', 'live-meal-cd-fill', mealCount, run.mealCdUntil, run.mealCdTotal);
      syncQuadCd('live-mana-btn', 'live-mana-cd-fill', manaCount, run.manaCdUntil, run.manaCdTotal);
    }
    const specBtn = document.getElementById('live-special-btn');
    const res = DH.Combat.getResourceInfo(run);
    if (specBtn) {
      const curR = run.map && run.map.rooms[run.currentKey];
      const hasAlive = !!(curR && curR.monsters && curR.monsters.some((m) => m.hp > 0));
      const ps = DH.Balance.combat.powerStrike;
      const nowMs = Date.now();
      const remMs = run.specialCdUntil ? Math.max(0, run.specialCdUntil - nowMs) : 0;
      const cdTotal = run.specialCdTotal || ps.cooldownMs;
      const cdReady = remMs <= 0;
      const canUse = hasAlive && res.current >= res.psCost && cdReady;
      specBtn.disabled = !canUse;
      specBtn.classList.toggle('is-charged', canUse);

      const ring = document.getElementById('live-special-ring');
      const costEl = document.getElementById('live-special-cost');
      if (ring) {
        const circ = 226.19;
        if (!cdReady) {
          const pct = Math.max(0, Math.min(1, 1 - remMs / cdTotal));
          ring.style.strokeDashoffset = (circ * (1 - pct)).toFixed(2);
          // Smooth Red (0%) -> Yellow (50%) -> Green (100%)
          ring.style.stroke = pct < 0.45 ? '#ef4444' : pct < 0.85 ? '#eab308' : '#22c55e';
          ring.style.opacity = '1';
        } else if (canUse) {
          ring.style.strokeDashoffset = '0';
          ring.style.stroke = '#22c55e';
          ring.style.opacity = '0.9';
        } else {
          ring.style.strokeDashoffset = circ.toFixed(2);
          ring.style.opacity = '0';
        }
      }
      if (costEl) {
        costEl.textContent = !cdReady ? `${(remMs / 1000).toFixed(1)}s` : `${res.psCost} ${res.shortLabel}`;
      }
    }

    if (hpTxt && hpFill) {
      hpTxt.textContent = `${Math.ceil(run.hp)}/${run.maxHp}`;
      hpFill.style.width = `${Math.max(0, Math.min(100, (run.hp / Math.max(1, run.maxHp)) * 100)).toFixed(1)}%`;
    }
    const resLbl = document.getElementById('live-res-lbl');
    if (resLbl) {
      const lblTxt = `${res.icon} ${res.label}`;
      if (resLbl.textContent !== lblTxt) resLbl.textContent = lblTxt;
    }
    if (manaTxt && manaFill) {
      manaTxt.textContent = `${Math.ceil(res.current)}/${res.max}`;
      manaFill.style.width = `${res.pct.toFixed(1)}%`;
      const fillCls = `bar-fill bar-${res.key}${res.key === 'rage' && res.canFinisher ? ' is-ready' : ''}`;
      if (manaFill.className !== fillCls) manaFill.className = fillCls;
    }
    const ammoBadge = document.getElementById('live-ammo-badge');
    if (ammoBadge && res.usesAmmo) {
      const badgeCls = `res-ammo-badge${res.noAmmo ? ' is-empty' : ''}`;
      const badgeTxt = res.noAmmo ? `${res.ammoSymbol} 0 · ${res.emptyAmmoLabel}` : `${res.ammoSymbol} ${res.ammoQty}`;
      if (ammoBadge.className !== badgeCls) ammoBadge.className = badgeCls;
      if (ammoBadge.textContent !== badgeTxt) ammoBadge.textContent = badgeTxt;
    }

    const gatherRing = document.getElementById('live-gather-ring');
    if (run.activeGather && gatherRing && gatherModalUid === run.activeGather.uid) {
      const pct = Math.max(0, Math.min(1, run.activeGather.progress / Math.max(0.1, run.activeGather.duration)));
      gatherRing.style.strokeDashoffset = (GATHER_RING_CIRC * (1 - pct)).toFixed(2);
    } else if (run.activeGather && state.ui.runTab === 'room') {
      syncGatherModal();
    } else if (!run.activeGather && gatherModalEl && !gatherModalEl.classList.contains('hidden')) {
      const stage = document.getElementById('live-gather-stage');
      if (stage && stage.classList.contains('is-active')) {
        syncGatherModal();
      }
    }

    if (state.ui.runTab === 'room') {
      const room = run.map.rooms[run.currentKey];
      const enemiesEl = document.getElementById('live-enemies');
      if (room && room.kind === 'puzzle' && room.puzzle && !room.puzzle.solved) {
        if (syncPuzzleLiveDom(room, false)) return;
        render();
        return;
      }

      if (enemiesEl && room) {
        const alive = room.monsters.filter((m) => m.hp > 0);
        const curStruct = getCombatStructKey(room);
        if (alive.length === 0 || enemiesEl.dataset.struct !== curStruct) {
          // Only full-render when an enemy dies, spawns, or boss mechanic state flips!
          render();
          return;
        }

        // Pure 60fps in-place DOM patching (zero innerHTML/outerHTML thrashing!)
        const pStats = DH.Combat.getPlayerStats(run);
        const pSwing = document.getElementById('live-player-swing');
        if (pSwing) {
          const sp = Math.max(0, Math.min(100, (1 - (run.attackTimer || 0) / Math.max(0.1, pStats.attackInterval)) * 100));
          pSwing.style.width = `${sp.toFixed(1)}%`;
        }
        const ammoChip = document.getElementById('live-ammo-chip');
        if (ammoChip && res.usesAmmo) {
          if (res.noAmmo) {
            ammoChip.className = 'chip chip-danger';
            ammoChip.textContent = `${res.ammoSymbol} 0 · ${res.emptyAmmoLabel}`;
          } else {
            ammoChip.className = 'chip chip-gold';
            ammoChip.textContent = `${res.ammoSymbol} ${res.ammoQty}`;
          }
        }
        const rpFill = document.getElementById('live-room-prog-fill');
        const rpTxt = document.getElementById('live-room-prog-txt');
        if (rpFill && room.monsters.length > 0) {
          const totalMaxHp = room.monsters.reduce((sum, x) => sum + (x.maxHp || 1), 0);
          const totalCurHp = room.monsters.reduce((sum, x) => sum + Math.max(0, x.hp || 0), 0);
          const rPct = Math.max(0, Math.min(100, ((totalMaxHp - totalCurHp) / Math.max(1, totalMaxHp)) * 100));
          rpFill.style.width = `${rPct.toFixed(1)}%`;
          if (rpTxt) rpTxt.textContent = `${Math.round(rPct)}%`;
        }
        for (const m of alive) {
          const hpF = document.getElementById(`enemy-hp-fill-${m.uid}`);
          const hpT = document.getElementById(`enemy-hp-txt-${m.uid}`);
          const atkF = document.getElementById(`enemy-atk-fill-${m.uid}`);
          if (hpF) hpF.style.width = `${Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100)).toFixed(1)}%`;
          if (hpT) hpT.textContent = `${Math.ceil(m.hp)} / ${m.maxHp}`;
          if (atkF) {
            const maxCd = m.attackMaxCd || (m.isBoss ? DH.Balance.combat.bossAttackIntervalSec : DH.Balance.combat.mobAttackIntervalSec);
            const fp = m.stunTimer > 0 ? 0 : Math.max(0, Math.min(100, (1 - (m.attackCd || 0) / Math.max(0.1, maxCd)) * 100));
            atkF.style.width = `${fp.toFixed(1)}%`;
          }
          if (m.isBoss && m.mechanicActive) {
            const mw = document.getElementById('live-mech-win');
            if (mw) mw.textContent = m.mechanicWindow.toFixed(1);
            const mf = document.getElementById('live-mech-fill');
            if (mf) {
              const mechMax = (DH.Balance && DH.Balance.combat && DH.Balance.combat.bossMechWindowSec) || 6.0;
              mf.style.width = `${Math.max(0, Math.min(100, (m.mechanicWindow / Math.max(0.1, mechMax)) * 100)).toFixed(1)}%`;
            }
          }
        }
      }
    }
  }

  // ==========================================================================
  // DELEGATED ACTION ROUTER
  // ==========================================================================
  function handleActionClick(e) {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const state = DH.State.get();

    if (DH.Audio && !target.disabled) {
      const ACT_SFX = {
        'eat-best': 'eat',
        'use-item': 'eat',
        'market-buy': 'coin',
        'market-sell': 'coin',
        'buy-reward': 'coin',
        'buy-qm-supply': 'coin',
        'quick-buy-mat': 'coin',
        'buy-and-craft': 'craft',
        'craft-town': 'craft',
        'craft-item': 'craft',
        'garden-harvest': 'harvest',
        'garden-harvest-all': 'harvest',
        'garden-plant': 'harvest',
        'contract-claim': 'coin',
        'contract-refresh': 'click',
        'garden-unlock-plot': 'coin',
        'garden-unlock-tree': 'coin',
        'garden-upgrade-well': 'coin',
        'garden-upgrade-scarecrow': 'coin',
        'upgrade-blessing': 'levelUp',
        'upgrade-ring': 'levelUp',
        'loot-all': 'loot',
        'pickup-loot': 'loot',
        'move': 'step',
        'flee-room': 'step',
      };
      if (ACT_SFX[action]) DH.Audio.play(ACT_SFX[action]);
    }

    switch (action) {
      case 'town-tab':
        state.ui.townTab = target.dataset.tab;
        render();
        break;
      case 'open-monolith-blessing':
        state.ui.townTab = 'altar';
        render();
        break;
      case 'open-monolith-relic':
        state.ui.townTab = 'altar';
        render();
        setTimeout(() => {
          const card = document.getElementById('monolith-relic-card');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 30);
        break;
      case 'run-tab':
        state.ui.runTab = target.dataset.tab;
        render();
        break;
      case 'jump-stats':
        if (state.run) state.ui.runTab = 'stats';
        else state.ui.townTab = 'stats';
        render();
        break;
      case 'craft-cat':
        state.ui.craftCategory = target.dataset.cat;
        state.ui.craftFilter = 'all';
        render();
        break;
      case 'apoth-cat':
        state.ui.apothecaryCategory = target.dataset.cat;
        state.ui.craftFilter = 'all';
        render();
        break;
      case 'home-subtab': {
        const nextSub = target.dataset.sub || null;
        state.ui.homeSubTab = state.ui.homeSubTab === nextSub ? null : nextSub;
        render();
        break;
      }
      case 'alloc-stat':
        if (DH.State.allocateStat(target.dataset.stat, Number(target.dataset.amt || 1))) {
          render();
        }
        break;
      case 'open-settings':
        openSettingsSheet();
        break;
      case 'hero-pick-crest': {
        const inp = document.getElementById('hero-name-input');
        if (inp) heroDraft.name = inp.value;
        heroDraft.crest = target.dataset.crest || '🛡️';
        render();
        break;
      }
      case 'hero-pick-class': {
        const inp = document.getElementById('hero-name-input');
        if (inp) heroDraft.name = inp.value;
        heroDraft.classId = target.dataset.class || 'vanguard';
        render();
        break;
      }
      case 'hero-confirm-create': {
        const inp = document.getElementById('hero-name-input');
        const nameVal = (inp ? inp.value : heroDraft.name).trim();
        heroDraft.name = nameVal;
        const hero = DH.State.createHero({
          name: nameVal || 'Adventurer',
          crest: heroDraft.crest,
          classId: heroDraft.classId,
        });
        if (DH.Audio) DH.Audio.play('levelUp');
        toast(`⚔️ Welcome to Eldervale, ${hero.name}!`, 'gold');
        render();
        break;
      }
      case 'hero-save-profile': {
        const inp = document.getElementById('settings-hero-name');
        const nameVal = inp ? inp.value.trim() : '';
        if (!nameVal) {
          toast('Enter a Hero Name first.', 'danger');
          break;
        }
        DH.State.updateHeroProfile({ name: nameVal });
        toast(`👤 Hero renamed to ${nameVal}!`, 'success');
        render();
        openSettingsSheet();
        break;
      }
      case 'hero-set-crest': {
        const inp = document.getElementById('settings-hero-name');
        DH.State.updateHeroProfile({ name: inp ? inp.value.trim() : undefined, crest: target.dataset.crest });
        render();
        openSettingsSheet();
        break;
      }
      case 'set-theme-mode':
        if (!state.settings) state.settings = { themeMode: 'night', soundVolume: 60, musicVolume: 40, muted: false, showSplats: true };
        state.settings.themeMode = target.dataset.mode === 'day' ? 'day' : 'night';
        DH.State.save();
        render();
        openSettingsSheet();
        break;
      case 'toggle-mute':
        if (!state.settings) state.settings = { themeMode: 'night', soundVolume: 60, musicVolume: 40, muted: false, showSplats: true };
        state.settings.muted = !state.settings.muted;
        DH.State.save();
        if (DH.Audio) DH.Audio.syncMusic();
        openSettingsSheet();
        break;
      case 'toggle-splats':
        if (!state.settings) state.settings = { themeMode: 'night', soundVolume: 60, musicVolume: 40, muted: false, showSplats: true };
        state.settings.showSplats = state.settings.showSplats === false;
        DH.State.save();
        openSettingsSheet();
        break;
      case 'safefarm-dec': {
        const cur = DH.State.getDungeonLevel();
        state.setup.safeFarmLevel = Math.max(1, cur - 1);
        DH.State.save();
        render();
        if (!el.sheetBackdrop.classList.contains('hidden')) openSettingsSheet();
        break;
      }
      case 'safefarm-inc': {
        const cur = DH.State.getDungeonLevel();
        const cLvl = DH.State.getCombatLevel();
        state.setup.safeFarmLevel = cur + 1 >= cLvl ? null : cur + 1;
        DH.State.save();
        render();
        if (!el.sheetBackdrop.classList.contains('hidden')) openSettingsSheet();
        break;
      }
      case 'safefarm-auto':
        state.setup.safeFarmLevel = null;
        DH.State.save();
        render();
        if (!el.sheetBackdrop.classList.contains('hidden')) openSettingsSheet();
        break;
      case 'select-theme': {
        const tId = target.dataset.theme;
        const theme = DH.Data.THEMES.find((t) => t.id === tId);
        if (theme) {
          state.setup.selectedTheme = tId;
          if (DH.State.isFloorUnlocked(theme.minFloor)) state.setup.floor = theme.minFloor;
          DH.State.save();
          render();
        }
        break;
      }
      case 'select-floor':
        state.setup.floor = Number(target.dataset.floor);
        state.setup.selectedTheme = DH.Data.getThemeForFloor(state.setup.floor).id;
        DH.State.save();
        render();
        break;
      case 'select-size':
        state.setup.size = target.dataset.size;
        DH.State.save();
        render();
        break;
      case 'select-complexity': {
        const lv = Number(target.dataset.level);
        if (DH.State.isComplexityUnlocked(lv)) {
          state.setup.complexity = lv;
          DH.State.save();
          render();
        }
        break;
      }
      case 'start-floor':
        if (DH.Dungeon.startFloor()) render();
        break;
      case 'reset-prestige':
        if (DH.State.resetPrestige()) {
          toast(`✨ Prestige increased to ${state.prestige}!`, 'gold');
          render();
          if (!el.sheetBackdrop.classList.contains('hidden')) openSettingsSheet();
        }
        break;

      // Town Crafter, Apothecary, Bank, Market & Altar
      case 'select-recipe':
        state.ui.selectedCraftRecipeId = target.dataset.id;
        render();
        break;
      case 'start-craft':
        state.ui.selectedCraftRecipeId = target.dataset.id;
        DH.Dungeon.startTownCraft(target.dataset.id, false);
        render();
        break;
      case 'start-craft-all':
        state.ui.selectedCraftRecipeId = target.dataset.id;
        DH.Dungeon.startTownCraft(target.dataset.id, true);
        render();
        break;
      case 'buy-missing-mat':
        DH.Dungeon.buyMissingMaterial(target.dataset.id, Number(target.dataset.qty || 1));
        render();
        break;
      case 'buy-and-craft':
        state.ui.selectedCraftRecipeId = target.dataset.id;
        DH.Dungeon.buyMissingAndCraft(target.dataset.id);
        render();
        break;
      case 'cancel-craft':
        DH.Dungeon.cancelTownCraft();
        render();
        break;
      case 'switch-preset':
        if (DH.Dungeon.switchLoadoutPreset(Number(target.dataset.idx))) render();
        break;
      case 'save-preset':
        if (DH.Dungeon.saveLoadoutPreset(Number(target.dataset.idx))) render();
        break;
      case 'load-preset':
        if (DH.Dungeon.applyLoadoutPreset(Number(target.dataset.idx))) render();
        break;
      case 'open-preset-icons': {
        const idx = Number(target.dataset.idx);
        const choices = [
          { icon: '⚔️', label: 'Melee' },
          { icon: '🏹', label: 'Ranged' },
          { icon: '🪄', label: 'Magic' },
          { icon: '🛡️', label: 'Tank' },
          { icon: '⛏️', label: 'Gatherer' },
          { icon: '💀', label: 'Bossing' },
        ];
        const html = `
          <div class="card-sub">Choose an icon for <strong>Loadout ${idx + 1}</strong> to reflect its combat style or role:</div>
          <div class="theme-pills">
            ${choices.map((c) => `
              <button class="btn" data-action="pick-preset-icon" data-idx="${idx}" data-icon="${c.icon}">
                <span style="font-size:18px">${c.icon}</span> ${c.label}
              </button>
            `).join('')}
          </div>
          <button class="btn btn-sm btn-block" data-action="pick-preset-icon" data-idx="${idx}" data-icon="">✨ Auto (Match Equipped Weapon)</button>
        `;
        openSheet(`Choose Loadout ${idx + 1} Icon`, html);
        break;
      }
      case 'pick-preset-icon': {
        const idx = Number(target.dataset.idx);
        const ic = target.dataset.icon || null;
        DH.Dungeon.setLoadoutPresetIcon(idx, ic);
        closeSheet();
        toast(ic ? `${ic} Updated Loadout ${idx + 1} icon!` : `✨ Loadout ${idx + 1} icon set to Auto`, 'success');
        render();
        break;
      }
      case 'rename-preset': {
        const idx = Number(target.dataset.idx);
        const cur = state.loadouts && state.loadouts[idx] ? state.loadouts[idx].name : `Preset ${idx + 1}`;
        const next = prompt('Rename Loadout Preset:', cur);
        if (next) {
          DH.Dungeon.renameLoadoutPreset(idx, next);
          render();
        }
        break;
      }
      case 'select-slot':
        state.ui.selectedEquipSlot = target.dataset.slot;
        render();
        break;
      case 'charge-teleporter': {
        const added = DH.State.chargeTeleporter(Number(target.dataset.qty) || 1);
        if (added > 0) {
          if (DH.Audio) DH.Audio.play('craft');
          toast(`🌀 Charged Teleporter +${added} (${state.teleportCharges}/${DH.State.getMaxTeleportCharges()})!`, 'success');
        } else {
          toast('Teleporter is full (10/10) or you have no Teleport Runes in Strongbox!', 'info');
        }
        render();
        break;
      }
      case 'toggle-toolbelt':
        state.ui.toolbeltOpen = !state.ui.toolbeltOpen;
        render();
        break;
      case 'toggle-exp-map':
        state.ui.expMapOpen = !state.ui.expMapOpen;
        render();
        break;
      case 'toggle-size-comp':
        state.ui.sizeCompOpen = !state.ui.sizeCompOpen;
        render();
        break;
      case 'toggle-scaling':
        state.ui.scalingOpen = !state.ui.scalingOpen;
        render();
        break;
      case 'toggle-all-gear':
        state.ui.showAllSwapGear = !state.ui.showAllSwapGear;
        state.ui.swapMode = state.ui.showAllSwapGear ? 'all' : 'slot';
        render();
        break;
      case 'set-bis-style':
        state.ui.bisStyle = target.dataset.style || 'melee';
        render();
        break;
      case 'set-stash-filter':
        state.ui.stashFilter = target.dataset.filter || 'all';
        if (state.ui.stashFilter !== 'equipment') state.ui.stashGearStyle = 'all';
        render();
        break;
      case 'set-stash-gear-style':
        state.ui.stashGearStyle = target.dataset.style || 'all';
        render();
        break;
      case 'stash-toggle-lock': {
        const nowLocked = DH.State.toggleItemLock(target.dataset.id);
        toast(nowLocked ? '🔒 Tagged Keep (protected from selling).' : '🔓 Keep tag cleared.', 'info');
        render();
        break;
      }
      case 'stash-set-tag': {
        const id = target.dataset.id;
        const reqTag = target.dataset.tag || null;
        if (reqTag === 'sell' && DH.State.isManualSellOnly(id)) {
          toast('Manual sell only — Crafting & Gardening resources cannot be bulk-sold.', 'info');
          break;
        }
        const nextTag = DH.State.setItemTag(id, reqTag);
        if (nextTag === 'keep') toast('🔒 Tagged Keep (protected from selling).', 'info');
        else if (nextTag === 'sell') toast('🪙 Tagged Sell (queued for bulk sell).', 'info');
        else toast('Tag cleared.', 'info');
        render();
        break;
      }
      case 'stash-quick-sell':
        DH.Dungeon.sellFromBank(target.dataset.id, Number(target.dataset.qty || 1));
        render();
        break;
      case 'stash-sell-unlocked-prompt':
      case 'stash-sell-tagged-prompt': {
        const tagged = Object.keys(state.bank).filter((id) => (
          state.bank[id] > 0 &&
          DH.Data.ITEMS[id] &&
          id !== 'soul_heart' &&
          !DH.State.isTrashItem(id) &&
          DH.State.getItemTag(id) === 'sell' &&
          !DH.State.isManualSellOnly(id)
        ));
        const totalQty = tagged.reduce((sum, id) => sum + (state.bank[id] || 0), 0);
        const totalGold = tagged.reduce((sum, id) => sum + DH.Dungeon.getBankSellUnitPrice(id) * (state.bank[id] || 0), 0);
        if (tagged.length === 0) {
          toast('No items tagged "Sell".', 'info');
          break;
        }
        state.ui._pendingSellIds = tagged;
        openSheet('🪙 Sell Tagged Items', `
          <div class="card-sub" style="margin-bottom:10px">
            Sell all <strong>${totalQty}</strong> item${totalQty === 1 ? '' : 's'} tagged 'Sell' (${tagged.length} stack${tagged.length === 1 ? '' : 's'}) for <strong>${formatMoneyText(totalGold)}</strong>?
          </div>
          <div class="card-sub" style="margin-bottom:12px">🔒 Keep items, untagged items, Trash items, Soul Hearts, and all Crafting/Gardening resources are untouched.</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-danger" style="flex:1" data-action="stash-sell-tagged-confirm">Confirm Sell</button>
            <button class="btn" style="flex:1" data-action="close-sheet">Cancel</button>
          </div>
        `);
        break;
      }
      case 'stash-sell-unlocked-confirm':
      case 'stash-sell-tagged-confirm': {
        const ids = Array.isArray(state.ui._pendingSellIds) ? state.ui._pendingSellIds : [];
        delete state.ui._pendingSellIds;
        closeSheet();
        DH.Dungeon.sellAllTaggedFromBank(ids);
        render();
        break;
      }
      case 'stash-sell-trash-prompt': {
        const trashIds = Object.keys(state.bank).filter((id) => (
          state.bank[id] > 0 &&
          DH.Data.ITEMS[id] &&
          id !== 'soul_heart' &&
          DH.State.isTrashItem(id) &&
          DH.State.getItemTag(id) !== 'keep' &&
          !DH.State.isManualSellOnly(id)
        ));
        const totalQty = trashIds.reduce((sum, id) => sum + (state.bank[id] || 0), 0);
        const totalGold = trashIds.reduce((sum, id) => sum + DH.Dungeon.getBankSellUnitPrice(id) * (state.bank[id] || 0), 0);
        if (trashIds.length === 0) {
          toast('No Trash items to sell.', 'info');
          break;
        }
        openSheet('Sell All Trash?', `
          <div class="card-sub" style="margin-bottom:10px">
            Are you sure you want to sell all <strong>${totalQty}</strong> Trash item${totalQty === 1 ? '' : 's'} for <strong>${formatMoneyText(totalGold)}</strong>? This cannot be reversed.
          </div>
          <div class="card-sub" style="margin-bottom:12px">🔒 Trash items tagged Keep and all non-Trash items are untouched.</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-danger" style="flex:1" data-action="stash-sell-trash-confirm">Sell Trash</button>
            <button class="btn" style="flex:1" data-action="close-sheet">Cancel</button>
          </div>
        `);
        break;
      }
      case 'stash-sell-trash-confirm': {
        closeSheet();
        DH.Dungeon.sellAllTrashFromBank();
        render();
        break;
      }
      case 'close-sheet':
        closeSheet();
        break;
      case 'refill-pack':
        e.stopPropagation();
        DH.Dungeon.refillDungeonPack();
        render();
        break;
      case 'open-pack-slot-sheet':
        openPackSlotSheet(Number(target.dataset.slot || 0), target.dataset.id || '');
        break;
      case 'pack-slot-add': {
        const slotIdx = Number(target.dataset.slot || 0);
        const id = target.dataset.id;
        DH.Dungeon.packFromBank(id, Number(target.dataset.qty || 1));
        render();
        openPackSlotSheet(slotIdx, id);
        break;
      }
      case 'pack-slot-return': {
        const slotIdx = Number(target.dataset.slot || 0);
        const id = target.dataset.id;
        DH.Dungeon.unpackToBank(id, Number(target.dataset.qty || 1));
        render();
        openPackSlotSheet(slotIdx, '');
        break;
      }
      case 'pack-slot-swap': {
        const slotIdx = Number(target.dataset.slot || 0);
        const oldId = target.dataset.oldId;
        const newId = target.dataset.id;
        const oldQty = (state.dungeonPack && state.dungeonPack[oldId]) || 0;
        if (oldId && oldQty > 0) DH.Dungeon.unpackToBank(oldId, oldQty);
        if (newId) DH.Dungeon.packFromBank(newId, Number(target.dataset.qty || 1));
        render();
        openPackSlotSheet(slotIdx, newId);
        break;
      }
      case 'toggle-presets-dropdown':
        state.ui.presetsExpanded = state.ui.presetsExpanded === false;
        DH.State.save();
        render();
        break;
      case 'toggle-pack-dropdown':
        state.ui.packExpanded = !state.ui.packExpanded;
        render();
        break;
      case 'select-stash-item':
        state.ui.selectedStashId = target.dataset.id;
        render();
        break;
      case 'set-swap-filter':
        state.ui.swapFilter = target.dataset.filter || 'all';
        render();
        break;
      case 'select-swap-item':
        state.ui.selectedSwapId = target.dataset.id;
        render();
        break;
      case 'set-buy-filter':
        state.ui.buyFilter = target.dataset.filter || 'all';
        render();
        break;
      case 'select-buy-item':
        state.ui.selectedBuyId = target.dataset.id;
        render();
        break;
      case 'set-buy-qty':
        state.ui.buyQty = Number(target.dataset.qty || 1);
        render();
        break;
      case 'select-qm-reward':
        state.ui.selectedRewardId = target.dataset.id;
        render();
        break;
      case 'set-sell-filter':
        state.ui.sellFilter = target.dataset.filter || 'all';
        render();
        break;
      case 'select-sell-item':
        state.ui.selectedSellId = target.dataset.id;
        render();
        break;
      case 'set-bag-filter':
        state.ui.bagFilter = target.dataset.filter || 'all';
        if (state.ui.bagFilter !== 'equipment') state.ui.bagGearStyle = 'all';
        render();
        break;
      case 'set-bag-gear-style':
        state.ui.bagGearStyle = target.dataset.style || 'all';
        render();
        break;
      case 'run-equip-upgrades': {
        if (!state.run || !state.run.bag) break;
        const cLvl = DH.State.getCombatLevel();
        const gLvl = DH.State.getSkillLevel('gathering');
        const aLvl = DH.State.getSkillLevel('artisan');
        let equippedCount = 0;
        const ids = Object.keys(state.run.bag).filter((id) => state.run.bag[id] > 0 && DH.Data.ITEMS[id]);
        // Pick highest-scoring wearable upgrade per slot (and highest-tier wearable tool per type)
        const bestByKey = new Map();
        const curWep = state.run.equipment && state.run.equipment.weapon ? DH.Data.ITEMS[state.run.equipment.weapon] : null;
        const styleNow = curWep ? curWep.style : 'melee';
        for (const id of ids) {
          const it = DH.Data.ITEMS[id];
          if (!isGearUpgrade(id, state.run.equipment, state.toolbelt)) continue;
          if (it.toolType) {
            const ts = DH.State.getToolEffectiveStats(id);
            if ((ts.kind === 'artisan' ? aLvl : gLvl) < (it.req || 1)) continue;
            const key = `tool:${it.toolType}`;
            const prev = bestByKey.get(key);
            if (!prev || (it.tier || 0) > prev.score) bestByKey.set(key, { id, kind: 'tool', score: it.tier || 0 });
          } else if (it.slot && it.slot !== 'ammo') {
            if (cLvl < (it.req || 1)) continue;
            const isNeutral = !it.style || it.style === 'neutral' || it.style === 'all';
            if (!isNeutral && it.style !== styleNow && !DH.Data.hasTag(id, styleNow)) continue;
            const es = DH.Combat.getItemEffectiveStats(id);
            const sb = it.statBonus || {};
            const sbSum = Object.values(sb).reduce((acc, v) => acc + (Number(v) || 0), 0);
            const score = (es.power || 0) + (es.armour || 0) + (es.hpBonus || 0) * 0.25 + sbSum * 2;
            const key = `slot:${it.slot}`;
            const prev = bestByKey.get(key);
            if (!prev || score > prev.score) bestByKey.set(key, { id, kind: 'gear', score });
          }
        }
        for (const entry of bestByKey.values()) {
          if (entry.kind === 'tool') {
            if (DH.Dungeon.equipToolFromRun(entry.id)) equippedCount += 1;
          } else {
            DH.Dungeon.equipItem(entry.id);
            equippedCount += 1;
          }
        }
        toast(equippedCount > 0 ? `⚡ Equipped ${equippedCount} upgrade${equippedCount === 1 ? '' : 's'}!` : 'No wearable upgrades in pack.', equippedCount > 0 ? 'success' : 'info');
        render();
        break;
      }
      case 'select-bag-item':
        state.ui.selectedBagId = target.dataset.id;
        render();
        break;
      case 'set-craft-filter':
        state.ui.craftFilter = target.dataset.filter || 'all';
        render();
        break;
      case 'select-skill':
        state.ui.selectedSkillId = state.ui.selectedSkillId === target.dataset.skill ? null : target.dataset.skill;
        render();
        break;
      case 'toggle-stat-row':
        state.ui.expandedStatId = state.ui.expandedStatId === target.dataset.stat ? null : target.dataset.stat;
        render();
        break;
      case 'select-blessing':
        state.ui.selectedBlessingId = target.dataset.id;
        render();
        break;
      case 'select-relic':
        state.ui.selectedRelicId = target.dataset.id;
        render();
        break;
      case 'garden-unlock-plot':
        if (DH.Dungeon.unlockGardenPlot()) render();
        break;
      case 'garden-tab':
        state.ui.gardenTab = target.dataset.tab === 'courtyard2' ? 'courtyard2' : 'courtyard1';
        render();
        break;
      case 'garden-unlock-tree':
        if (DH.Dungeon.unlockTreePatch(target.dataset.plot || 'tree')) render();
        break;
      case 'garden-open-compost':
        openGardenCompostSheet(target.dataset.plot);
        break;
      case 'garden-apply-compost':
        if (DH.Dungeon.applyCompostToPlot(target.dataset.plot, target.dataset.id)) {
          closeSheet();
          render();
        }
        break;
      case 'garden-make-compost':
        if (DH.Dungeon.makeCompost(target.dataset.id)) {
          render();
          openGardenCompostSheet();
        }
        break;
      case 'garden-upgrade-well':
        if (DH.Dungeon.upgradeGardenWell()) render();
        break;
      case 'garden-upgrade-scarecrow':
        if (DH.Dungeon.upgradeGardenScarecrow()) render();
        break;
      case 'garden-open-plant':
        openGardenPlantSheet(target.dataset.plot);
        break;
      case 'garden-select-compost':
        if (state.garden) {
          state.garden.selectedCompost = target.dataset.id || 'none';
          DH.State.save();
        }
        openGardenPlantSheet(target.dataset.plot);
        break;
      case 'garden-select-seed':
        state.ui.selectedPlantSeedId = target.dataset.seed;
        openGardenPlantSheet(target.dataset.plot);
        break;
      case 'garden-plant':
        if (DH.Dungeon.plantGardenSeed(target.dataset.plot, target.dataset.seed)) {
          closeSheet();
          render();
        }
        break;
      case 'garden-harvest':
        if (DH.Dungeon.harvestGardenPlot(target.dataset.plot)) render();
        break;
      case 'garden-harvest-all':
        if (DH.Dungeon.harvestAllGarden()) render();
        break;
      case 'contract-accept':
        if (DH.Dungeon.acceptContract(target.dataset.uid)) render();
        break;
      case 'contract-cancel':
        if (DH.Dungeon.cancelContract(target.dataset.uid)) render();
        break;
      case 'contract-claim':
        if (DH.Dungeon.claimContract(target.dataset.uid)) render();
        break;
      case 'contract-refresh':
        if (DH.Dungeon.refreshContractBoard()) render();
        break;
      case 'contract-rank-perks-toggle': {
        const prevScroll = el.main ? el.main.scrollTop : 0;
        contractRankPerksOpen = !contractRankPerksOpen;
        render();
        if (el.main) el.main.scrollTop = prevScroll;
        break;
      }
      case 'stash-equip':
        if (DH.Dungeon.equipFromStash(target.dataset.id)) render();
        break;
      case 'stash-unequip':
        if (DH.Dungeon.unequipToStash(target.dataset.slot)) render();
        break;
      case 'stash-equip-tool':
        if (DH.Dungeon.equipToolFromStash(target.dataset.id)) render();
        break;
      case 'stash-unequip-tool':
        if (DH.Dungeon.unequipToolToStash(target.dataset.slot)) render();
        break;
      case 'run-equip-tool':
        if (DH.Dungeon.equipToolFromRun(target.dataset.id)) render();
        break;
      case 'run-unequip':
        if (DH.Dungeon.unequipRunSlot(target.dataset.slot)) render();
        break;
      case 'open-orin-shop':
        state.ui.townTab = 'market';
        state.ui.merchantSub = 'rewards';
        render();
        break;
      case 'pack-item':
        DH.Dungeon.packFromBank(target.dataset.id, Number(target.dataset.qty || 1));
        render();
        break;
      case 'unpack-item':
        DH.Dungeon.unpackToBank(target.dataset.id, Number(target.dataset.qty || 1));
        render();
        break;
      case 'market-buy':
        DH.Dungeon.buyFromMarket(target.dataset.id, Number(target.dataset.qty || 1));
        render();
        break;
      case 'market-sell':
        DH.Dungeon.sellFromBank(target.dataset.id, Number(target.dataset.qty || 1));
        render();
        break;
      case 'altar-bless':
        DH.Dungeon.activateAltarBlessing(target.dataset.id);
        render();
        break;
      case 'upgrade-blessing':
        DH.Dungeon.upgradeAltarBlessing(target.dataset.id);
        render();
        break;
      case 'upgrade-ring':
        DH.Dungeon.upgradeRingClass(target.dataset.id);
        render();
        break;
      case 'buy-reward':
        DH.Dungeon.buyMarmarosReward(target.dataset.id);
        render();
        break;
      case 'buy-qm-supply':
        DH.Dungeon.buyQuartermasterSupply(target.dataset.id, Number(target.dataset.qty) || 1);
        render();
        break;

      // Active Dungeon Actions
      case 'toggle-minimap':
        state.ui.mapExpanded = !state.ui.mapExpanded;
        render();
        break;
      case 'toggle-minimap-mode':
        e.stopPropagation();
        state.ui.minimapMode = (state.ui.minimapMode === 'overview') ? 'local' : 'overview';
        DH.State.save();
        render();
        break;
      case 'open-keys':
        openKeysSheet();
        break;
      case 'claim-table':
        DH.Dungeon.claimStarterTable();
        render();
        break;
      case 'move-dir': {
        const dir = target.dataset.dir;
        const curRoom = state.run && state.run.map ? state.run.map.rooms[state.run.currentKey] : null;
        const entry = curRoom && curRoom.doors ? curRoom.doors[dir] : null;
        const dest = entry && state.run.map.rooms[entry.toKey];
        const shouldOpenRoom = !!(dest && (
          !dest.explored ||
          (dest.monsters && dest.monsters.some((m) => m.hp > 0)) ||
          (dest.loot && dest.loot.length > 0) ||
          (dest.kind === 'puzzle' && dest.puzzle && !dest.puzzle.solved)
        ));
        if (DH.Dungeon.moveDirection(dir)) {
          if (shouldOpenRoom) state.ui.runTab = 'room';
          render();
        }
        break;
      }
      case 'target-enemy':
        DH.Combat.selectTarget(target.dataset.uid);
        render();
        break;
      case 'view-enemy-drops': {
        const runNow = DH.State.get().run;
        const roomNow = runNow && runNow.map && runNow.map.rooms[runNow.currentKey];
        const mob = roomNow && roomNow.monsters && roomNow.monsters.find((x) => x.uid === target.dataset.uid);
        if (mob) {
          const tier = DH.Generator.getTierForLevel(mob.level, roomNow.isCritPath);
          const dt = DH.Combat.getMonsterDropTable(mob, tier);
          const rareItem = dt.rareMat ? DH.Data.ITEMS[dt.rareMat] : null;
          const rarityBadge = (rKey, rLbl) => `<span class="rarity-pill is-${rKey}">${rLbl}</span>`;
          const rawRows = [];
          if (rareItem) {
            const rKey = dt.rareRarity || 'rare';
            rawRows.push({
              order: rKey === 'always' ? 0 : 3,
              pct: Math.round(dt.rareChance * 100),
              html: `<div class="breakdown-row"><span>${rareItem.icon} ${rareItem.name} (${dt.rareQtyText})</span><span style="display:flex;align-items:center;gap:6px">${rarityBadge(rKey, rKey === 'always' ? 'Always' : 'Rare')}<strong>${Math.round(dt.rareChance * 100)}%</strong></span></div>`,
            });
          }
          for (const entry of dt.entries) {
            rawRows.push({
              order: entry.rarityOrder ?? 1,
              pct: entry.effectivePct,
              html: `<div class="breakdown-row"><span>${entry.icon} ${entry.label}</span><span style="display:flex;align-items:center;gap:6px">${rarityBadge(entry.rarity, entry.rarityLabel)}<strong>~${entry.effectivePct}%</strong></span></div>`,
            });
          }
          if (mob.isBoss) {
            rawRows.push({
              order: 0,
              pct: 100,
              html: `<div class="breakdown-row"><span>🏆 Floor Clear Chest &amp; Tokens</span><span style="display:flex;align-items:center;gap:6px">${rarityBadge('always', 'Always')}<strong class="text-pos">100%</strong></span></div>`,
            });
          }
          rawRows.sort((a, b) => a.order - b.order || b.pct - a.pct);
          const rows = rawRows.map((r) => r.html);
          const archLabel = mob.isBoss ? '👑 Boss Drop Table' : `${mob.style.toUpperCase()} Drop Table`;
          openSheet(`🎁 ${mob.name} — Drops`, `
            <div class="card-sub" style="margin-bottom:8px"><strong>${archLabel}</strong> • Lv.${mob.level} • ${mob.combatXp} Combat XP • Includes PER drop bonus.</div>
            <div class="breakdown-table">${rows.join('')}</div>
          `);
        }
        break;
      }
      case 'counter-boss':
        DH.Combat.counterBossMechanic();
        render();
        break;
      case 'eat-best':
        if (DH.Dungeon.eatBestFood()) {
          renderLive();
          renderActionDock();
        }
        break;
      case 'cast-special':
        if (DH.Combat.castPowerStrike()) {
          renderLive();
          render();
        }
        break;
      case 'eat-best-meal':
        if (DH.Dungeon.eatBestMeal()) {
          renderLive();
          render();
        }
        break;
      case 'drink-pot-eff': {
        const eff = target.dataset.eff;
        const list = eff === 'skill' ? ['skill_boost', 'artisan_boost'] : [eff];
        if (DH.Dungeon.drinkBestPotionByEffect(list)) {
          renderLive();
          render();
        }
        break;
      }
      case 'set-action-tray':
        state.ui.actionTray = target.dataset.tray === 'travel' ? 'travel' : 'potions';
        render();
        break;
      case 'set-combat-stance': {
        const s = target.dataset.stance;
        if (['defence', 'balanced', 'strike'].includes(s)) {
          state.combatStance = s;
          const pStats = state.run ? DH.Combat.getPlayerStats(state.run) : null;
          const activeStyle = pStats ? pStats.style : 'melee';
          const stSet = (DH.Data.STYLE_STANCES && DH.Data.STYLE_STANCES[activeStyle]) || DH.Data.STYLE_STANCES.melee;
          const stObj = stSet[s];
          DH.State.save();
          if (stObj) toast(`${stObj.icon} ${stObj.name} (${stObj.desc})`, 'info');
          render();
        }
        break;
      }
      case 'pgs': {
        const prevKey = state.run ? state.run.currentKey : null;
        DH.Dungeon.usePersonalGatestone(false);
        if (state.run && state.run.currentKey !== prevKey) state.ui.runTab = 'map';
        render();
        break;
      }
      case 'pgs-drop':
        DH.Dungeon.usePersonalGatestone(true);
        render();
        break;
      case 'ggs':
        DH.Dungeon.useGroupGatestone(false);
        render();
        break;
      case 'ggs-drop':
        DH.Dungeon.useGroupGatestone(true);
        render();
        break;
      case 'home-tp':
        DH.Dungeon.teleportHome();
        state.ui.runTab = 'room';
        render();
        break;
      case 'flee-room':
        if (DH.Dungeon.fleeToSafeRoom()) {
          state.ui.runTab = 'map';
          render();
        }
        break;
      case 'pickup-loot':
        DH.Dungeon.pickupLoot(target.dataset.uid);
        render();
        break;
      case 'loot-all':
        DH.Dungeon.lootAllInRoom();
        render();
        break;
      case 'open-gather-modal':
        gatherModalUid = target.dataset.uid || null;
        syncGatherModal();
        break;
      case 'close-gather-modal':
        if (DH.Dungeon && DH.Dungeon.cancelGather) DH.Dungeon.cancelGather();
        gatherModalUid = null;
        syncGatherModal();
        render();
        break;
      case 'gather-node':
        gatherModalUid = target.dataset.uid || gatherModalUid;
        DH.Dungeon.gatherNode(target.dataset.uid);
        render();
        break;
      case 'skip-gathering-to-map':
        if (DH.Dungeon && DH.Dungeon.cancelGather) DH.Dungeon.cancelGather();
        gatherModalUid = null;
        state.ui.runTab = 'map';
        render();
        break;
      case 'open-puzzle-practice':
        practiceRoom = null;
        openPuzzlePickerSheet();
        break;
      case 'practice-launch': {
        const ptype = target.dataset.ptype;
        if (!ptype || !DH.Puzzles) break;
        practiceRoom = {
          isPractice: true,
          kind: 'puzzle',
          cleared: false,
          monsters: [],
          puzzle: DH.Puzzles.create(ptype, DH.State.getDungeonLevel()),
        };
        renderPracticePuzzle();
        break;
      }
      case 'practice-reset':
        if (practiceRoom && practiceRoom.puzzle) {
          practiceRoom.puzzle = DH.Puzzles.create(practiceRoom.puzzle.type, DH.State.getDungeonLevel());
          practiceRoom.cleared = false;
          renderPracticePuzzle();
        }
        break;
      case 'practice-puzzle-act':
        if (practiceRoom && practiceRoom.puzzle) {
          DH.Puzzles.interact(practiceRoom, target.dataset.pact, Number(target.dataset.payload));
          renderPracticePuzzle();
        }
        break;
      case 'puzzle-act': {
        const run = state.run;
        if (!run) break;
        const room = run.map.rooms[run.currentKey];
        DH.Puzzles.interact(room, target.dataset.pact, Number(target.dataset.payload));
        DH.Dungeon.checkRoomAutoMap(run);
        render();
        break;
      }
      case 'smuggler-buy':
        DH.Dungeon.buyFromSmuggler(target.dataset.id, Number(target.dataset.qty || 1));
        if (!el.sheetBackdrop.classList.contains('hidden')) {
          openSheet('🧔 Dungeon Peddler (Boss Room)', renderSmugglerInner(state.run));
        }
        render();
        break;
      case 'smuggler-restock':
        DH.Dungeon.restockSmuggler();
        if (!el.sheetBackdrop.classList.contains('hidden')) {
          openSheet('🧔 Dungeon Peddler (Boss Room)', renderSmugglerInner(state.run));
        }
        render();
        break;
      case 'smuggler-sell':
        DH.Dungeon.sellToSmuggler(target.dataset.id);
        render();
        break;
      case 'open-smuggler-sheet':
        openSheet('🧔 Dungeon Peddler (Boss Room)', renderSmugglerInner(state.run));
        break;
      case 'craft':
        DH.Dungeon.craftAtHome(
          target.dataset.recipe,
          isNaN(Number(target.dataset.arg)) ? target.dataset.arg : Number(target.dataset.arg)
        );
        render();
        break;
      case 'equip-item':
        DH.Dungeon.equipItem(target.dataset.id);
        render();
        break;
      case 'eat-item':
        DH.Dungeon.eatFood(target.dataset.id);
        render();
        break;
      case 'drink-item':
        DH.Dungeon.drinkPotion(target.dataset.id);
        render();
        break;
      case 'finish-floor': {
        const summary = DH.Dungeon.finishFloor();
        if (summary) {
          render();
          openFloorCompleteSheet(summary);
        }
        break;
      }
      case 'exit-to-town':
        closeSheet();
        DH.Dungeon.exitToTown(false);
        render();
        break;
      case 'quick-next-floor':
        closeSheet();
        DH.Dungeon.exitToTown(false);
        DH.Dungeon.startFloor();
        render();
        break;
      case 'close-death-prompt':
        closeSheet();
        render();
        break;
      case 'abandon-floor':
        closeSheet();
        DH.Dungeon.exitToTown(true);
        render();
        break;
      case 'grant-test-kit':
        if (DH.DEBUG !== true && !(typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('debug') === '1')) break;
        closeSheet();
        DH.Dungeon.grantTestStash();
        state.ui.townTab = 'loadout';
        render();
        break;
      case 'dev-max-all':
        if (!isDevToolsEnabled()) break;
        if (!confirm('Set all skills & stats to Lv.99? (Overwrites current progress)')) break;
        DH.State.devMaxAllSkillsAndStats();
        closeSheet();
        toast('DEV: All skills & stats set to Lv.99', 'gold');
        render();
        break;
      case 'save-checkpoint': {
        const snap = DH.State.recordSaveSnapshot ? DH.State.recordSaveSnapshot('Manual Checkpoint', true) : null;
        if (snap) toast('💾 Checkpoint saved to History!', 'gold');
        openSettingsSheet();
        break;
      }
      case 'open-save-history':
        openSaveHistorySheet();
        break;
      case 'copy-snapshot': {
        try {
          const code = DH.State.exportSnapshotBase64(target.dataset.id);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => {
              toast('📋 Snapshot save copied to clipboard!', 'success');
            }).catch(() => {
              openSheet('📋 Copy Snapshot Save', `<textarea style="width:100%;height:140px;background:#090d16;color:#fff;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:11px">${code}</textarea>`);
            });
          } else {
            openSheet('📋 Copy Snapshot Save', `<textarea style="width:100%;height:140px;background:#090d16;color:#fff;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:11px">${code}</textarea>`);
          }
        } catch (err) {
          toast(`Copy failed: ${err.message}`, 'danger');
        }
        break;
      }
      case 'restore-snapshot-prompt': {
        const id = target.dataset.id;
        const entry = (DH.State.getSaveHistory ? DH.State.getSaveHistory() : []).find((h) => h.id === id);
        if (!entry) {
          toast('Snapshot not found.', 'danger');
          break;
        }
        const dt = new Date(entry.savedAt || Date.now());
        openSheet('⏪ Restore Snapshot?', `
          <div class="card-sub" style="margin-bottom:8px">
            Restore <strong>${esc(entry.heroName)}</strong> (Cbt Lv.${entry.combatLvl} • Floor ${entry.highestFloor}) from <strong>${dt.toLocaleString()}</strong> (<em>${esc(entry.reason)}</em>)?
          </div>
          <div class="card-sub" style="margin-bottom:12px">Your current progress will be saved automatically as a <strong>Pre-Restore Backup</strong> first.</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-primary" style="flex:1" data-action="restore-snapshot-confirm" data-id="${entry.id}">✅ Confirm Restore</button>
            <button class="btn" style="flex:1" data-action="open-save-history">Cancel</button>
          </div>
        `);
        break;
      }
      case 'restore-snapshot-confirm': {
        try {
          const entry = DH.State.restoreSnapshot(target.dataset.id);
          closeSheet();
          render();
          toast(`💾 Restored "${entry.heroName}" (Lv.${entry.combatLvl} • F${entry.highestFloor})!`, 'gold');
        } catch (err) {
          toast(`Restore failed: ${err.message}`, 'danger');
        }
        break;
      }
      case 'export-save': {
        const code = DH.State.exportSave();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(() => {
            const orig = target.textContent;
            target.textContent = '✓ Copied!';
            setTimeout(() => { if (target) target.textContent = orig; }, 1600);
            toast('📋 Save string copied!', 'success');
          }).catch(() => {
            openSheet('📋 Copy Save String', `<textarea readonly style="width:100%;height:120px;background:#090d16;color:#fff;border:1px solid var(--border);border-radius:8px;padding:8px" onclick="this.select()">${code}</textarea>`);
          });
        } else {
          openSheet('📋 Copy Save String', `<textarea readonly style="width:100%;height:120px;background:#090d16;color:#fff;border:1px solid var(--border);border-radius:8px;padding:8px" onclick="this.select()">${code}</textarea>`);
        }
        break;
      }
      case 'import-save': {
        openSheet('📥 Import Save String', `
          <div class="card-sub" style="margin-bottom:8px">Paste your Base64 save string below to validate and preview before overwriting your current save.</div>
          <textarea id="import-save-input" style="width:100%;height:110px;background:#090d16;color:#fff;border:1px solid var(--border);border-radius:8px;padding:8px;font-size:11px" placeholder="Paste Base64 save string…"></textarea>
          <div id="import-save-preview" style="margin:8px 0"></div>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button class="btn btn-sm" data-action="preview-import-save">🔍 Validate</button>
            <button id="confirm-import-btn" class="btn btn-sm btn-primary" data-action="confirm-import-save" disabled>✅ Overwrite & Load</button>
          </div>
        `);
        break;
      }
      case 'preview-import-save': {
        const inp = document.getElementById('import-save-input');
        const box = document.getElementById('import-save-preview');
        const btn = document.getElementById('confirm-import-btn');
        if (!inp || !box || !btn) break;
        try {
          const p = DH.State.previewImportSave(inp.value);
          const ts = p.lastSavedAt ? new Date(p.lastSavedAt).toLocaleString() : 'Unknown';
          box.innerHTML = `<div class="breakdown-table"><div class="breakdown-row"><span>Hero</span><strong>${esc(p.heroName)} (Cbt Lv.${p.combatLvl})</strong></div><div class="breakdown-row"><span>Progress</span><strong>Floor ${p.highestFloor} • Prestige ${p.prestige}</strong></div><div class="breakdown-row"><span>Saved</span><span>${esc(ts)}</span></div></div>`;
          btn.disabled = false;
        } catch (err) {
          box.innerHTML = `<div class="card-sub text-neg">⚠️ ${esc(err.message || 'Invalid save string.')}</div>`;
          btn.disabled = true;
        }
        break;
      }
      case 'confirm-import-save': {
        const inp = document.getElementById('import-save-input');
        if (!inp) break;
        try {
          DH.State.importSave(inp.value);
          closeSheet();
          toast('✅ Save imported!', 'success');
          render();
        } catch (err) {
          toast('Invalid save string — current save kept.', 'danger');
        }
        break;
      }
      case 'reset-guides':
        state.tutorialsDone = { floor1: false, camp: false };
        state.tutorialStep = { floor1: 0, camp: 0 };
        DH.State.save();
        closeSheet();
        toast('❓ Mini-guides reset!', 'info');
        render();
        break;
      case 'skip-guide': {
        const gk = target.dataset.guide;
        if (gk && state.tutorialsDone) {
          state.tutorialsDone[gk] = true;
          DH.State.save();
          renderContextGuide();
        }
        break;
      }
      case 'next-guide': {
        const gk = target.dataset.guide;
        if (gk && state.tutorialStep && state.tutorialsDone) {
          const next = (state.tutorialStep[gk] || 0) + 1;
          if (next >= 4) state.tutorialsDone[gk] = true;
          else state.tutorialStep[gk] = next;
          DH.State.save();
          renderContextGuide();
        }
        break;
      }
      case 'check-update': {
        DH.State.save();
        if (window.__eldervaleSwReg && window.__eldervaleSwReg.update) {
          toast('🔄 Checking GitHub for latest version…', 'info');
          window.__eldervaleSwReg.update().then((reg) => {
            if (reg && (reg.installing || reg.waiting)) {
              toast('✨ Update found — reloading…', 'gold');
            } else {
              toast('✓ Already on the latest version!', 'success');
            }
          }).catch(() => toast('Offline — using cached version.', 'info'));
        } else {
          window.location.reload();
        }
        break;
      }
      case 'hard-reset':
        if (confirm('Reset ALL progress?')) {
          DH.State.hardReset();
          closeSheet();
          heroDraft = { name: '', crest: '🛡️', classId: 'vanguard' };
          toast('Progress reset.', 'info');
          render();
        }
        break;
    }
  }

  DH.UI = {
    initDom,
    render,
    renderLive,
    renderPracticePuzzle,
    tickPractice,
    spawnSplat,
    spawnGatherFloat,
    triggerSkillLevelUp,
    formatMoney,
    formatMoneyText,
    toast,
    showDeathPrompt,
    openSheet,
    closeSheet,
  };
})(window.Eldervale);
