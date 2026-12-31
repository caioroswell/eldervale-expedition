// ============================================================================
// Eldervale Expedition — 6 Interactive Dungeon Puzzle Mini-Games
// (Shared T1-T8 Scaling, Mistake/Timer Penalties & Hardened Mechanics)
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  const TYPES = [
    'sliding_tiles',
    'sliding_statues',
    'sleeping_brutes',
    'seeker_sentinel',
    'unhappy_ghost',
    'vines_flower',
  ];

  const GHOST_RITES = [
    { id: 0, label: '🔨 Repair Coffin Lid' },
    { id: 1, label: '🕯️ Light Ritual Candles' },
    { id: 2, label: '💍 Return Lost Ring' },
    { id: 3, label: '✨ Bless the Spirit' },
    { id: 4, label: '🔔 Ring Funeral Bell' },
    { id: 5, label: '🌿 Burn Sage Bundle' },
    { id: 6, label: '📜 Recite Final Vow' },
    { id: 7, label: '⚱️ Seal Ash Urn' },
  ];

  const FLOWER_SYMBOLS = ['🌸', '🌺', '🌼', '🌻', '🌷', '🪷', '🌹', '🪻'];

  // Verified ice-slide templates (statues slide until hitting edge, wall, or statue)
  const STATUE_TEMPLATES_3 = [
    { gridSize: 3, walls: [1], statues: [0, 6], targets: [4, 8] },
    { gridSize: 3, walls: [5], statues: [2, 0], targets: [4, 6] },
    { gridSize: 3, walls: [7], statues: [8, 2], targets: [4, 0] },
    { gridSize: 3, walls: [3], statues: [0, 2, 8], targets: [1, 4, 6] },
  ];

  const STATUE_TEMPLATES_4 = [
    { gridSize: 4, walls: [2, 11], statues: [0, 12, 15], targets: [9, 10, 13] },
    { gridSize: 4, walls: [11, 13], statues: [3, 0, 12], targets: [5, 9, 4] },
    { gridSize: 4, walls: [13, 4], statues: [15, 3, 0], targets: [6, 5, 2] },
  ];

  function shuffleArr(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function inferTier(dungeonLevel, tier) {
    if (tier != null && !Number.isNaN(Number(tier))) {
      return Math.max(1, Math.min(8, Math.round(Number(tier))));
    }
    return Math.max(1, Math.min(8, Math.ceil((dungeonLevel || 1) / 12)));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function sentinelPhaseDur(state, windowSec, tier) {
    if (state === 'warn') return +Math.max(0.24, 0.40 - (tier - 1) * 0.02).toFixed(2);
    if (state === 'safe') return +randRange(windowSec * 0.80, windowSec * 1.25).toFixed(2);
    return +randRange(windowSec * 0.75, windowSec * 1.30).toFixed(2);
  }

  function create(type, dungeonLevel, tier) {
    const bp = DH.Balance.puzzles;
    const dlv = dungeonLevel || 1;
    const effTier = inferTier(dlv, tier);
    const diff = bp.getPuzzleDifficulty ? bp.getPuzzleDifficulty(effTier) : {
      tier: effTier,
      gridSize: effTier >= 6 ? 4 : 3,
      sequenceLen: Math.min(8, 4 + Math.floor((effTier - 1) / 2)),
      pairCount: Math.min(8, 3 + Math.floor(effTier / 2)),
      shuffleSteps: 14 + (effTier - 1) * 5,
      moveLimit: Math.max(10, 22 - (effTier - 1)),
      timerSec: Math.max(18, 45 - (effTier - 1) * 3),
      windowSec: +(Math.max(0.65, 1.45 - (effTier - 1) * 0.11)).toFixed(2),
      mistakeLimit: Math.max(2, 5 - Math.floor((effTier - 1) / 2)),
      trapDmgPct: +(0.10 + (effTier - 1) * 0.02).toFixed(2),
    };
    const xpReward = Math.round(bp.baseXp + dlv * bp.xpPerDungeonLv);
    const base = {
      type,
      tier: diff.tier,
      dungeonLevel: dlv,
      xpReward,
      solved: false,
      mistakes: 0,
      mistakeLimit: diff.mistakeLimit,
      trapDmgPct: diff.trapDmgPct,
      moves: 0,
      moveLimit: null,
      timerSec: null,
      timeLeft: null,
      _timerCeil: null,
    };

    switch (type) {
      case 'sliding_tiles': {
        const g = diff.gridSize;
        const total = g * g;
        const board = Array.from({ length: total }, (_, i) => (i === total - 1 ? 0 : i + 1));
        const moveLimit = diff.moveLimit;
        const actualShuffles = Math.min(diff.shuffleSteps, Math.max(8, moveLimit - 2));
        let emptyIdx = total - 1;
        let lastIdx = -1;
        for (let step = 0; step < actualShuffles; step++) {
          const r = Math.floor(emptyIdx / g);
          const c = emptyIdx % g;
          const neighbors = [];
          if (r > 0) neighbors.push((r - 1) * g + c);
          if (r < g - 1) neighbors.push((r + 1) * g + c);
          if (c > 0) neighbors.push(r * g + (c - 1));
          if (c < g - 1) neighbors.push(r * g + (c + 1));
          const filtered = neighbors.filter((n) => n !== lastIdx);
          const next = filtered[Math.floor(Math.random() * filtered.length)];
          [board[emptyIdx], board[next]] = [board[next], board[emptyIdx]];
          lastIdx = emptyIdx;
          emptyIdx = next;
        }
        return {
          ...base,
          title: 'Sliding Tiles',
          icon: '🧩',
          skill: 'artisan',
          hint: `Order runes 1–${total - 1} within ${moveLimit} moves.${diff.tier >= 4 ? ' (Position hints disabled at T4+)' : ''}`,
          gridSize: g,
          board,
          initialBoard: board.slice(),
          moveLimit,
          hideCorrectHighlight: diff.tier >= 4,
        };
      }

      case 'sliding_statues': {
        const pool = diff.gridSize === 4
          ? STATUE_TEMPLATES_4
          : (diff.tier >= 3 ? STATUE_TEMPLATES_3 : STATUE_TEMPLATES_3.slice(0, 3));
        const tpl = pool[Math.floor(Math.random() * pool.length)];
        const moveLimit = Math.min(diff.moveLimit, tpl.gridSize === 4 ? 14 : 11);
        return {
          ...base,
          title: 'Sliding Statues',
          icon: '🗿',
          skill: 'artisan',
          hint: `Select a Statue (🗿) and tap a direction to ice-slide it until blocked onto all Rune Pads (💠) within ${moveLimit} moves.`,
          gridSize: tpl.gridSize,
          walls: tpl.walls.slice(),
          targets: tpl.targets.slice(),
          statues: tpl.statues.slice(),
          initialStatues: tpl.statues.slice(),
          selectedStatue: null,
          moveLimit,
        };
      }

      case 'sleeping_brutes': {
        const g = diff.gridSize;
        const total = g * g;
        const bruteCount = g === 4 ? (diff.tier >= 7 ? 5 : 4) : (diff.tier >= 3 ? 3 : 2);
        const switchGoal = g === 4 ? 6 : 4;
        const cells = Array(total).fill('stone');
        const indices = shuffleArr(Array.from({ length: total }, (_, i) => i));
        for (const b of indices.slice(0, bruteCount)) cells[b] = 'brute';
        for (const s of indices.slice(bruteCount, bruteCount + switchGoal)) cells[s] = 'switch';

        const adjBrutes = Array(total).fill(0);
        for (let i = 0; i < total; i++) {
          const r = Math.floor(i / g);
          const c = i % g;
          let cnt = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < g && nc >= 0 && nc < g && cells[nr * g + nc] === 'brute') cnt++;
            }
          }
          adjBrutes[i] = cnt;
        }

        const revealed = Array(total).fill(false);
        const safeStones = indices.slice(bruteCount + switchGoal);
        if (safeStones.length > 0) {
          const starter = safeStones.find((idx) => adjBrutes[idx] > 0) ?? safeStones[0];
          revealed[starter] = true;
        }

        return {
          ...base,
          title: 'Sleeping Brutes',
          icon: '😴',
          skill: 'gathering',
          hint: `Uncover all ${switchGoal} hidden Quiet Switches (🔔). Numbers show adjacent Sleeping Brutes (😴) — waking one resets switches!`,
          gridSize: g,
          cells,
          adjBrutes,
          revealed,
          switchGoal,
          bruteCount,
          activated: [],
          noise: 0,
        };
      }

      case 'seeker_sentinel': {
        const goal = diff.sequenceLen;
        const phaseDur = sentinelPhaseDur('safe', diff.windowSec, diff.tier);
        return {
          ...base,
          title: 'Seeker Sentinel',
          icon: '👁️',
          skill: 'gathering',
          hint: `Take 1 sneak step per 🟢 Safe window (watch for 🟡 Warning)! Reach ${goal} steps without being spotted.`,
          progress: 0,
          goal,
          windowSec: diff.windowSec,
          eyeState: 'safe',
          eyeWatching: false,
          phase: 0,
          phaseDur,
          steppedThisWindow: false,
        };
      }

      case 'unhappy_ghost': {
        const len = diff.sequenceLen;
        const chosen = shuffleArr(GHOST_RITES).slice(0, len);
        const sequence = chosen.map((r) => r.id);
        const buttons = shuffleArr(chosen);
        const flashDur = +Math.max(0.42, 0.85 - (diff.tier - 1) * 0.06).toFixed(2);
        return {
          ...base,
          title: 'Unhappy Ghost',
          icon: '👻',
          skill: 'artisan',
          hint: `Watch the spirit's ${len} flashed burial rites, then repeat them in exact order.`,
          step: 0,
          sequence,
          buttons,
          showing: true,
          flashPos: 0,
          flashTimer: 0,
          flashDur,
        };
      }

      case 'vines_flower':
      default: {
        const pairs = diff.pairCount;
        const chosen = shuffleArr(FLOWER_SYMBOLS).slice(0, pairs);
        const symbols = shuffleArr([...chosen, ...chosen]);
        return {
          ...base,
          type: 'vines_flower',
          title: 'Vines & Flower',
          icon: '🌺',
          skill: 'gathering',
          hint: `Match all ${pairs} flower pairs before time runs out! Mismatches deal thorn damage${diff.tier >= 6 ? ' & re-shuffle unmatched vines' : ''}.`,
          pairCount: pairs,
          gridCols: symbols.length <= 6 ? 3 : 4,
          tiles: symbols.map((sym) => ({ sym, revealed: false, matched: false })),
          firstIdx: null,
          locked: false,
          timerSec: diff.timerSec,
          timeLeft: diff.timerSec,
          _timerCeil: Math.ceil(diff.timerSec),
        };
      }
    }
  }

  function applyTrapDamage(run, basePct, label) {
    const trapRed = DH.State.getStatBonuses().trapReduction;
    const raw = Math.max(8, Math.round(run.maxHp * basePct));
    const dmg = Math.max(DH.Balance.puzzles.trapMinDmg, Math.round(raw * (1 - trapRed)));
    run.hp = Math.max(1, run.hp - dmg);
    DH.UI.toast(`💥 ${label} Took ${dmg} trap dmg (CON mitigated ${Math.round(trapRed * 100)}%)!`, 'danger');
  }

  function softResetPuzzle(p) {
    const fresh = create(p.type, p.dungeonLevel, p.tier);
    for (const k of Object.keys(p)) delete p[k];
    Object.assign(p, fresh);
    p._needsRender = true;
  }

  function penalizeMistake(room, reason, opts = {}) {
    const p = room && room.puzzle;
    if (!p || p.solved) return false;
    p.mistakes = (p.mistakes || 0) + 1;
    const pct = opts.dmgPct != null ? opts.dmgPct : (p.trapDmgPct || 0.12);

    if (room.isPractice) {
      DH.UI.toast(`❌ ${reason} (Mistake ${p.mistakes}/${p.mistakeLimit} — Practice Mode)`, 'danger');
    } else {
      const run = DH.State.get().run;
      if (run) applyTrapDamage(run, pct, `${reason} (${p.mistakes}/${p.mistakeLimit})`);
    }

    if (opts.forceReset || p.mistakes >= p.mistakeLimit) {
      softResetPuzzle(p);
      DH.UI.toast(`🔄 ${p.title} reset! Too many mistakes.`, 'danger');
      return true;
    }
    return false;
  }

  function completePuzzle(room) {
    const p = room.puzzle;
    if (!p || p.solved) return;
    p.solved = true;
    room.cleared = true;
    if (room.isPractice) {
      DH.UI.toast(`✅ ${p.title} Solved! (Practice Mode)`, 'success');
      return;
    }
    const state = DH.State.get();
    state.records.puzzlesSolved += 1;
    if (state.run) state.run.puzzlesSolved += 1;
    DH.State.addSkillXp(p.skill || 'gathering', p.xpReward);
    DH.State.addSkillXp('dungeoneering', Math.round(p.xpReward * DH.Balance.puzzles.dungeonXpRatio));
    DH.UI.toast(`✨ Puzzle Solved: ${p.title}! Doors unlocked (+${p.xpReward} ${p.skill} XP)`, 'success');
    DH.State.save();
  }

  function slideStatueDir(p, sIdx, dr, dc) {
    const g = p.gridSize || 3;
    const cur = p.statues[sIdx];
    let r = Math.floor(cur / g);
    let c = cur % g;
    while (true) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= g || nc < 0 || nc >= g) break;
      const nIdx = nr * g + nc;
      if (p.walls && p.walls.includes(nIdx)) break;
      if (p.statues.includes(nIdx)) break;
      r = nr;
      c = nc;
    }
    return r * g + c;
  }

  function interact(room, action, payload) {
    const p = room.puzzle;
    if (!p || p.solved) return;

    if (p.type === 'sliding_tiles' && action === 'tap_tile') {
      const idx = payload;
      const g = p.gridSize || 3;
      const total = g * g;
      const emptyIdx = p.board.indexOf(0);
      const r1 = Math.floor(idx / g), c1 = idx % g;
      const r2 = Math.floor(emptyIdx / g), c2 = emptyIdx % g;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1) {
        [p.board[idx], p.board[emptyIdx]] = [p.board[emptyIdx], p.board[idx]];
        p.moves += 1;
        if (p.board.every((val, i) => (i === total - 1 ? val === 0 : val === i + 1))) {
          completePuzzle(room);
        } else if (p.moveLimit && p.moves >= p.moveLimit) {
          const didReset = penalizeMistake(room, 'Out of moves!');
          if (!didReset && p.initialBoard) {
            p.board = p.initialBoard.slice();
            p.moves = 0;
          }
        }
      }
    } else if (p.type === 'sliding_statues' && action === 'tap_cell') {
      const idx = payload;
      const g = p.gridSize || 3;
      const sIdx = p.statues.indexOf(idx);
      if (sIdx !== -1) {
        p.selectedStatue = p.selectedStatue === sIdx ? null : sIdx;
      } else if (p.selectedStatue !== null) {
        const cur = p.statues[p.selectedStatue];
        const r1 = Math.floor(cur / g), c1 = cur % g;
        const r2 = Math.floor(idx / g), c2 = idx % g;
        if (r1 !== r2 && c1 !== c2) return;
        const dr = Math.sign(r2 - r1);
        const dc = Math.sign(c2 - c1);
        const dest = slideStatueDir(p, p.selectedStatue, dr, dc);
        if (dest !== cur) {
          p.statues[p.selectedStatue] = dest;
          p.selectedStatue = null;
          p.moves += 1;
          if (p.targets.every((t) => p.statues.includes(t))) {
            completePuzzle(room);
          } else if (p.moveLimit && p.moves >= p.moveLimit) {
            const didReset = penalizeMistake(room, 'Out of moves!');
            if (!didReset && p.initialStatues) {
              p.statues = p.initialStatues.slice();
              p.moves = 0;
              p.selectedStatue = null;
            }
          }
        }
      }
    } else if (p.type === 'sleeping_brutes' && action === 'tap_cell') {
      const idx = payload;
      if (p.revealed[idx] && p.cells[idx] !== 'brute') return;
      const kind = p.cells[idx];
      p.revealed[idx] = true;
      if (kind === 'switch') {
        if (!p.activated.includes(idx)) {
          p.activated.push(idx);
          if (p.activated.length >= p.switchGoal) completePuzzle(room);
        }
      } else if (kind === 'brute') {
        p.noise += 1;
        // Reset activated switches on waking a brute
        for (const sIdx of p.activated) p.revealed[sIdx] = false;
        p.activated = [];
        penalizeMistake(room, 'Woke a Sleeping Brute! Switches reset');
      }
    } else if (p.type === 'seeker_sentinel' && action === 'sneak') {
      if (p.eyeState === 'watch') {
        const drop = p.tier >= 6 ? 2 : 1;
        p.progress = Math.max(0, p.progress - drop);
        penalizeMistake(room, `Spotted by Sentinel! (-${drop} step${drop > 1 ? 's' : ''})`);
      } else if (p.steppedThisWindow) {
        DH.UI.toast('⏳ Only 1 step per safe window — wait for next green cycle!', 'warn');
      } else {
        p.progress += 1;
        p.steppedThisWindow = true;
        if (p.progress >= p.goal) completePuzzle(room);
      }
    } else if (p.type === 'unhappy_ghost' && action === 'rite') {
      if (p.showing) return;
      const expectedId = p.sequence[p.step];
      if (payload === expectedId) {
        p.step += 1;
        if (p.step >= p.sequence.length) completePuzzle(room);
      } else {
        p.step = 0;
        const didReset = penalizeMistake(room, 'Wrong burial rite! Sequence reset');
        if (!didReset) {
          p.showing = true;
          p.flashPos = 0;
          p.flashTimer = 0;
        }
      }
    } else if (p.type === 'vines_flower' && action === 'tap_flower') {
      if (p.locked) return;
      const idx = payload;
      const tile = p.tiles[idx];
      if (!tile || tile.matched || tile.revealed) return;
      tile.revealed = true;

      if (p.firstIdx === null) {
        p.firstIdx = idx;
      } else {
        const first = p.tiles[p.firstIdx];
        if (first.sym === tile.sym) {
          first.matched = true;
          tile.matched = true;
          p.firstIdx = null;
          if (p.tiles.every((t) => t.matched)) completePuzzle(room);
        } else {
          const prevIdx = p.firstIdx;
          p.firstIdx = null;
          p.locked = true;
          const didReset = penalizeMistake(room, 'Thorny mismatch!');
          if (didReset) return;
          const snapTiles = p.tiles;
          setTimeout(() => {
            if (p.tiles !== snapTiles || p.solved) return;
            if (p.tiles[prevIdx] && !p.tiles[prevIdx].matched) p.tiles[prevIdx].revealed = false;
            if (p.tiles[idx] && !p.tiles[idx].matched) p.tiles[idx].revealed = false;
            if (p.tier >= 6) {
              const unmatchedIdx = [];
              const unmatchedSyms = [];
              p.tiles.forEach((t, ti) => {
                if (!t.matched) {
                  unmatchedIdx.push(ti);
                  unmatchedSyms.push(t.sym);
                }
              });
              const mixed = shuffleArr(unmatchedSyms);
              unmatchedIdx.forEach((ti, mi) => {
                p.tiles[ti].sym = mixed[mi];
                p.tiles[ti].revealed = false;
              });
            }
            p.locked = false;
            if (room.isPractice) {
              if (DH.UI && DH.UI.renderPracticePuzzle) DH.UI.renderPracticePuzzle();
            } else if (DH.UI && DH.UI.render) {
              DH.UI.render();
            }
          }, 550);
        }
      }
    }
  }

  function tick(room, dt) {
    if (!room || !room.puzzle || room.puzzle.solved) return false;
    const p = room.puzzle;
    let dirty = false;

    // Shared countdown timer for timed puzzles
    if (typeof p.timeLeft === 'number' && p.timerSec) {
      p.timeLeft = Math.max(0, p.timeLeft - dt);
      const nextCeil = Math.ceil(p.timeLeft);
      if (nextCeil !== p._timerCeil) {
        p._timerCeil = nextCeil;
        dirty = true;
      }
      if (p.timeLeft <= 0) {
        const didReset = penalizeMistake(room, 'Time expired!');
        if (!didReset) {
          p.timeLeft = p.timerSec;
          p._timerCeil = Math.ceil(p.timerSec);
        }
        return true;
      }
    }

    if (p.type === 'seeker_sentinel') {
      p.phase += dt;
      if (p.phase >= (p.phaseDur || 1.2)) {
        p.phase = 0;
        if (p.eyeState === 'safe') {
          p.eyeState = 'warn';
          p.eyeWatching = false;
        } else if (p.eyeState === 'warn') {
          p.eyeState = 'watch';
          p.eyeWatching = true;
        } else {
          p.eyeState = 'safe';
          p.eyeWatching = false;
          p.steppedThisWindow = false;
        }
        p.phaseDur = sentinelPhaseDur(p.eyeState, p.windowSec || 1.2, p.tier || 1);
        dirty = true;
      }
    } else if (p.type === 'unhappy_ghost' && p.showing) {
      p.flashTimer += dt;
      if (p.flashTimer >= (p.flashDur || 0.7)) {
        p.flashTimer = 0;
        p.flashPos += 1;
        if (p.flashPos >= p.sequence.length) {
          p.showing = false;
          p.flashPos = -1;
        }
        dirty = true;
      }
    }

    return dirty;
  }

  DH.Puzzles = {
    TYPES,
    create,
    interact,
    tick,
    penalizeMistake,
  };
})(window.Eldervale);
