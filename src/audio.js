// ============================================================================
// Eldervale Expedition — Zero-Dependency Web Audio SFX & Medieval Ambient Loop
// ============================================================================
window.Eldervale = window.Eldervale || {};

(function (DH) {
  let ctx = null;
  let musicTimer = null;
  let musicStep = 0;
  let unlocked = false;

  function getSettings() {
    const s = DH.State && DH.State.get && DH.State.get().settings;
    return s || { soundVolume: 60, musicVolume: 40, muted: false };
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function sfxGain() {
    const s = getSettings();
    if (s.muted) return 0;
    const v = Math.max(0, Math.min(100, Number(s.soundVolume ?? 60))) / 100;
    return v * 0.28;
  }

  function musicGain() {
    const s = getSettings();
    if (s.muted) return 0;
    const v = Math.max(0, Math.min(100, Number(s.musicVolume ?? 40))) / 100;
    return v * 0.09;
  }

  function tone(freq, dur, type, vol, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c || vol <= 0.001) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, vol, delay = 0, highpass = 800) {
    const c = ensureCtx();
    if (!c || vol <= 0.001) return;
    const now = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);

    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);

    const g = c.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function play(name) {
    if (!unlocked) return;
    const v = sfxGain();
    if (v <= 0.001) return;

    switch (name) {
      case 'hit':
        noiseBurst(0.07, v * 0.55, 0, 1200);
        tone(175, 0.09, 'triangle', v * 0.85, 0, 72);
        break;
      case 'crit':
        noiseBurst(0.08, v * 0.65, 0, 1600);
        tone(220, 0.11, 'sawtooth', v * 0.55, 0, 110);
        tone(660, 0.16, 'triangle', v * 0.75, 0.03, 880);
        break;
      case 'miss':
        noiseBurst(0.08, v * 0.30, 0, 500);
        tone(210, 0.08, 'sine', v * 0.25, 0, 120);
        break;
      case 'eat':
      case 'heal':
        tone(440, 0.14, 'sine', v * 0.65, 0);
        tone(587.33, 0.18, 'sine', v * 0.70, 0.07);
        tone(659.25, 0.22, 'triangle', v * 0.55, 0.14);
        break;
      case 'loot':
        tone(587.33, 0.16, 'triangle', v * 0.60, 0);
        tone(880, 0.20, 'triangle', v * 0.70, 0.08);
        tone(1174.66, 0.30, 'sine', v * 0.65, 0.16);
        break;
      case 'levelUp':
        tone(293.66, 0.18, 'triangle', v * 0.75, 0);
        tone(369.99, 0.18, 'triangle', v * 0.75, 0.11);
        tone(440.00, 0.22, 'triangle', v * 0.80, 0.22);
        tone(587.33, 0.42, 'triangle', v * 0.90, 0.34);
        break;
      case 'craft':
        tone(980, 0.09, 'triangle', v * 0.65, 0, 740);
        tone(1240, 0.13, 'triangle', v * 0.55, 0.11, 920);
        break;
      case 'coin':
        tone(1318.5, 0.09, 'sine', v * 0.55, 0);
        tone(1760.0, 0.15, 'sine', v * 0.60, 0.06);
        break;
      case 'step':
        noiseBurst(0.04, v * 0.22, 0, 400);
        tone(110, 0.05, 'sine', v * 0.32, 0, 65);
        break;
      case 'harvest':
        tone(392.0, 0.12, 'triangle', v * 0.55, 0);
        tone(523.25, 0.18, 'sine', v * 0.60, 0.08);
        break;
      case 'bossWarn':
        tone(110, 0.38, 'sawtooth', v * 0.60, 0, 92);
        tone(164.81, 0.38, 'triangle', v * 0.50, 0.05, 146.83);
        break;
      case 'bossCounter':
        tone(523.25, 0.12, 'triangle', v * 0.75, 0);
        tone(783.99, 0.22, 'triangle', v * 0.85, 0.07);
        break;
      case 'death':
        tone(293.66, 0.24, 'triangle', v * 0.70, 0);
        tone(261.63, 0.26, 'triangle', v * 0.65, 0.18);
        tone(220.00, 0.45, 'sine', v * 0.70, 0.36, 196.0);
        break;
      default:
        break;
    }
  }

  // Gentle procedural D-Dorian medieval harp/lute ambient loop
  const CAMP_PROG = [
    [146.83, 220.00, 293.66, 349.23], // Dm (warm hearth)
    [130.81, 196.00, 261.63, 329.63], // C
    [116.54, 174.61, 220.00, 293.66], // Bbmaj7
    [130.81, 196.00, 220.00, 293.66], // C6/A
  ];
  const DUNGEON_PROG = [
    [110.00, 164.81, 220.00, 261.63], // Am (deep dungeon)
    [98.00,  146.83, 196.00, 246.94], // G
    [87.31,  130.81, 174.61, 220.00], // F
    [110.00, 146.83, 196.00, 220.00], // Asus4
  ];

  function playMusicPulse() {
    if (!unlocked || document.hidden) return;
    const mg = musicGain();
    if (mg <= 0.001) return;
    const inRun = !!(DH.State && DH.State.get && DH.State.get().run);
    const prog = inRun ? DUNGEON_PROG : CAMP_PROG;
    const chord = prog[musicStep % prog.length];
    musicStep += 1;

    // Gentle arpeggiated lute pluck
    tone(chord[0], 1.6, 'sine', mg * 0.85, 0);
    tone(chord[1], 1.2, 'triangle', mg * 0.55, 0.28);
    tone(chord[2], 1.1, 'triangle', mg * 0.50, 0.62);
    tone(chord[3], 1.3, 'sine', mg * 0.42, 1.05);
  }

  function syncMusic() {
    const mg = musicGain();
    if (!unlocked || mg <= 0.001 || document.hidden) {
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
      return;
    }
    if (!musicTimer) {
      playMusicPulse();
      musicTimer = setInterval(playMusicPulse, 2600);
    }
  }

  function unlock() {
    if (unlocked) {
      ensureCtx();
      syncMusic();
      return;
    }
    unlocked = true;
    ensureCtx();
    syncMusic();
  }

  // Unlock Web Audio cleanly on first user gesture (required by mobile browsers)
  ['pointerdown', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, unlock, { passive: true });
  });
  document.addEventListener('visibilitychange', syncMusic);

  DH.Audio = {
    play,
    syncMusic,
    unlock,
  };
})(window.Eldervale);
