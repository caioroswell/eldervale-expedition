// ============================================================================
// Eldervale Expedition — Main Loop (Ticks Dungeon Combat/Gathering & Camp Crafting)
// ============================================================================
(function (DH) {
  let lastFrame = performance.now();
  let liveUiAccum = 0;
  let saveAccum = 0;

  function loop(now) {
    const dt = Math.min(0.25, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    const state = DH.State.get();
    const dirty = DH.Combat.tick(dt);
    if (DH.UI && DH.UI.tickPractice) DH.UI.tickPractice(dt);
    liveUiAccum += dt;
    const inLiveTownTab = !state.run && (state.ui.townTab === 'garden' || state.ui.townTab === 'contracts');
    if (dirty || (state.run && liveUiAccum >= 0.05) || (state.townAction && liveUiAccum >= 0.05) || (inLiveTownTab && liveUiAccum >= 0.25)) {
      liveUiAccum = 0;
      DH.UI.renderLive();
    }

    saveAccum += dt;
    if (saveAccum >= 12) {
      saveAccum = 0;
      DH.State.save();
    }

    requestAnimationFrame(loop);
  }

  function bindShortcuts() {
    window.addEventListener('keydown', (e) => {
      const state = DH.State.get();
      if (!state.run) return;
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

      if (e.key === 'w' || e.key === 'ArrowUp') {
        if (DH.Dungeon.moveDirection('n')) DH.UI.render();
      } else if (e.key === 'd' || e.key === 'ArrowRight') {
        if (DH.Dungeon.moveDirection('e')) DH.UI.render();
      } else if (e.key === 's' || e.key === 'ArrowDown') {
        if (DH.Dungeon.moveDirection('s')) DH.UI.render();
      } else if (e.key === 'a' || e.key === 'ArrowLeft') {
        if (DH.Dungeon.moveDirection('w')) DH.UI.render();
      } else if (e.key === 'f' || e.key === ' ') {
        e.preventDefault();
        if (DH.Dungeon.eatBestFood()) DH.UI.renderLive();
      } else if (e.key === 'g') {
        DH.Dungeon.usePersonalGatestone(false);
        DH.UI.render();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    DH.State.load();
    DH.UI.initDom();
    bindShortcuts();
    DH.UI.render();
    DH.State.restoreFromIndexedDb().then((restored) => {
      if (restored) {
        DH.UI.render();
        DH.UI.toast('💾 Save restored from local backup', 'gold');
      }
    });
    window.addEventListener('storage', (e) => {
      if (e.key === 'eldervale_expedition_save_v3' && e.newValue && DH.State.syncFromStorageEvent) {
        if (DH.State.syncFromStorageEvent(e.newValue)) {
          DH.UI.render();
          DH.UI.toast('🔄 Synced save from another tab', 'info');
        }
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') DH.State.save();
    });
    window.addEventListener('pagehide', () => {
      DH.State.save();
    });
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  });
})(window.Eldervale);
