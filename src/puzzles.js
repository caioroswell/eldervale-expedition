// ============================================================================
// Eldervale Expedition — 6 Interactive Dungeon Puzzle Mini-Games
// (CON Trap Reduction + Unified Gathering / Artisan XP Rewards)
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

  function create(type, dungeonLevel) {
    const bp = DH.Balance.puzzles;
    const xpReward = Math.round(bp.baseXp + dungeonLevel * bp.xpPerDungeonLv);

    switch (type) {
      case 'sliding_tiles': {
        const board = [1, 2, 3, 4, 5, 6, 7, 8, 0];
        let emptyIdx = 8;
        let lastIdx = -1;
        for (let step = 0; step < 14; step++) {
          const r = Math.floor(emptyIdx / 3);
          const c = emptyIdx % 3;
          const neighbors = [];
          if (r > 0) neighbors.push((r - 1) * 3 + c);
          if (r < 2) neighbors.push((r + 1) * 3 + c);
          if (c > 0) neighbors.push(r * 3 + (c - 1));
          if (c < 2) neighbors.push(r * 3 + (c + 1));
          const filtered = neighbors.filter((n) => n !== lastIdx);
          const next = filtered[Math.floor(Math.random() * filtered.length)];
          [board[emptyIdx], board[next]] = [board[next], board[emptyIdx]];
          lastIdx = emptyIdx;
          emptyIdx = next;
        }
        return {
          type,
          title: 'Sliding Tiles',
          icon: '🧩',
          skill: 'artisan',
          xpReward,
          solved: false,
          hint: 'Tap tiles next to the blank space to order runes 1–8.',
          board,
        };
      }

      case 'sliding_statues': {
        return {
          type,
          title: 'Sliding Statues',
          icon: '🗿',
          skill: 'artisan',
          xpReward,
          solved: false,
          hint: 'Tap a Statue (🗿), then tap an adjacent square to slide it onto a glowing Rune Pad (💠).',
          targets: [0, 4, 8],
          statues: [2, 3, 7],
          selectedStatue: null,
        };
      }

      case 'sleeping_brutes': {
        const cells = Array(9).fill('stone');
        const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5);
        for (const b of indices.slice(0, 2)) cells[b] = 'brute';
        for (const s of indices.slice(2, 6)) cells[s] = 'switch';
        return {
          type,
          title: 'Sleeping Brutes',
          icon: '😴',
          skill: 'gathering',
          xpReward,
          solved: false,
          hint: 'Tap all 4 Quiet Switches (🔔) to unlock the room. Avoid waking the Sleeping Brutes (😴)! (CON reduces trap damage)',
          cells,
          activated: [],
          noise: 0,
        };
      }

      case 'seeker_sentinel': {
        return {
          type,
          title: 'Seeker Sentinel',
          icon: '👁️',
          skill: 'gathering',
          xpReward,
          solved: false,
          hint: 'Tap "Sneak Step" ONLY while the Sentinel Eye is looking away (🟢 Safe)! Reach step 4.',
          progress: 0,
          goal: 4,
          phase: 0,
          eyeWatching: false,
        };
      }

      case 'unhappy_ghost': {
        return {
          type,
          title: 'Unhappy Ghost',
          icon: '👻',
          skill: 'artisan',
          xpReward,
          solved: false,
          hint: 'Put the restless spirit to peace by completing the 4 burial rites in order.',
          step: 0,
          steps: [
            { label: '🔨 Repair Coffin Lid' },
            { label: '🕯️ Light Ritual Candles' },
            { label: '💍 Return Lost Ring' },
            { label: '✨ Bless the Spirit' },
          ],
        };
      }

      case 'vines_flower':
      default: {
        const symbols = ['🌸', '🌸', '🌺', '🌺', '🌼', '🌼'].sort(() => Math.random() - 0.5);
        return {
          type: 'vines_flower',
          title: 'Vines & Flower',
          icon: '🌺',
          skill: 'gathering',
          xpReward,
          solved: false,
          hint: 'Slash vines to reveal glowing cavern flowers and match all 3 pairs!',
          tiles: symbols.map((sym) => ({ sym, revealed: false, matched: false })),
          firstIdx: null,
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

  function interact(room, action, payload) {
    const p = room.puzzle;
    if (!p || p.solved) return;

    if (p.type === 'sliding_tiles' && action === 'tap_tile') {
      const idx = payload;
      const emptyIdx = p.board.indexOf(0);
      const r1 = Math.floor(idx / 3), c1 = idx % 3;
      const r2 = Math.floor(emptyIdx / 3), c2 = emptyIdx % 3;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1) {
        [p.board[idx], p.board[emptyIdx]] = [p.board[emptyIdx], p.board[idx]];
        if (p.board.every((val, i) => (i === 8 ? val === 0 : val === i + 1))) {
          completePuzzle(room);
        }
      }
    } else if (p.type === 'sliding_statues' && action === 'tap_cell') {
      const idx = payload;
      const sIdx = p.statues.indexOf(idx);
      if (sIdx !== -1) {
        p.selectedStatue = p.selectedStatue === sIdx ? null : sIdx;
      } else if (p.selectedStatue !== null) {
        const cur = p.statues[p.selectedStatue];
        const r1 = Math.floor(cur / 3), c1 = cur % 3;
        const r2 = Math.floor(idx / 3), c2 = idx % 3;
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1 && !p.statues.includes(idx)) {
          p.statues[p.selectedStatue] = idx;
          p.selectedStatue = null;
          if (p.targets.every((t) => p.statues.includes(t))) completePuzzle(room);
        }
      }
    } else if (p.type === 'sleeping_brutes' && action === 'tap_cell') {
      const idx = payload;
      const kind = p.cells[idx];
      if (kind === 'switch' && !p.activated.includes(idx)) {
        p.activated.push(idx);
        if (p.activated.length >= 4) completePuzzle(room);
      } else if (kind === 'brute') {
        p.noise += 1;
        if (room.isPractice) {
          DH.UI.toast('❌ Woke a Sleeping Brute! (Practice Mode — no HP lost)', 'danger');
        } else {
          const run = DH.State.get().run;
          if (run) applyTrapDamage(run, 0.13, 'Woke a Sleeping Brute!');
        }
      }
    } else if (p.type === 'seeker_sentinel' && action === 'sneak') {
      if (p.eyeWatching) {
        p.progress = Math.max(0, p.progress - 1);
        if (room.isPractice) {
          DH.UI.toast('❌ Spotted by Sentinel! Step -1 (Practice Mode — no HP lost)', 'danger');
        } else {
          const run = DH.State.get().run;
          if (run) applyTrapDamage(run, 0.15, 'Spotted by Sentinel!');
        }
      } else {
        p.progress += 1;
        if (p.progress >= p.goal) completePuzzle(room);
      }
    } else if (p.type === 'unhappy_ghost' && action === 'rite') {
      if (payload === p.step) {
        p.step += 1;
        if (p.step >= p.steps.length) completePuzzle(room);
      } else {
        DH.UI.toast('👻 Follow the burial rites in order from top to bottom!', 'danger');
      }
    } else if (p.type === 'vines_flower' && action === 'tap_flower') {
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
          setTimeout(() => {
            if (p.tiles[prevIdx] && !p.tiles[prevIdx].matched) p.tiles[prevIdx].revealed = false;
            if (p.tiles[idx] && !p.tiles[idx].matched) p.tiles[idx].revealed = false;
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
    if (p.type === 'seeker_sentinel') {
      p.phase += dt;
      if (p.phase >= 1.55) {
        p.phase = 0;
        p.eyeWatching = !p.eyeWatching;
        return true;
      }
    }
    return false;
  }

  DH.Puzzles = {
    TYPES,
    create,
    interact,
    tick,
  };
})(window.Eldervale);
