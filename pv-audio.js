/* PV Game V10 — áudio local e independente da economia e da sessão. */
(() => {
  'use strict';
  const game = document.getElementById('game');
  const modal = document.getElementById('modal');
  if (!game || !modal || typeof Audio !== 'function') return;
  const storageKey = 'pv-game-audio-v1';
  const tracks = {vila:'./audio/vila.mp3?v=25.4', cafe:'./audio/vila.mp3?v=25.4', escola:'./audio/escola.mp3', fliperama:'./audio/fliperama.mp3'};
  let volume = 50, muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Number.isFinite(saved.volume)) volume = Math.max(0, Math.min(100, Math.round(saved.volume / 10) * 10));
    if (saved && typeof saved.muted === 'boolean') muted = saved.muted;
  } catch {}
  const music = new Audio();
  const reward = new Audio('./audio/merith-coins.mp3');
  music.loop = true;
  music.preload = 'none';
  reward.preload = 'auto';
  music.id = 'pv-background-audio';
  reward.id = 'pv-reward-audio';
  music.hidden = reward.hidden = true;
  document.body.append(music, reward);
  let scene = 'vila', loadedScene = null, generation = 0, sourceGeneration = 0, pending = false, blocked = false;
  let graph = null, graphAttempted = false, userInteracted = false;
  const positions = Object.create(null);
  const controls = [];
  const audible = () => !muted && volume > 0 && !game.hidden && !document.hidden;
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify({volume, muted})); } catch {}
  }
  function refreshControls() {
    for (const {down, up, value, toggle} of controls) {
      down.disabled = volume <= 0;
      up.disabled = volume >= 100;
      value.textContent = volume + '%';
      const off = muted || volume === 0;
      toggle.textContent = off ? '🔇' : blocked ? '🔈' : '🔊';
      const label = off ? 'Ativar som' : 'Silenciar som';
      toggle.title = label;
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('aria-pressed', String(off));
    }
  }
  function levels(fadeIn = false) {
    const v = muted ? 0 : volume / 100;
    // V25.4: the Village track's MP3 gain was raised by 18 dB without re-encoding.
    // Keep quieter café ambience and more audible school/arcade music.
    const musicLevel=scene==='vila'?1:scene==='cafe'?.40:.90;
    if (graph) {
      const now = graph.context.currentTime;
      const gain = graph.musicGain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(fadeIn ? 0 : gain.value, now);
      gain.linearRampToValueAtTime(v * musicLevel, now + (fadeIn ? .28 : .06));
      graph.rewardGain.gain.setValueAtTime(v, now);
    } else {
      music.volume = v * musicLevel;
      reward.volume = v;
    }
  }
  // Web Audio keeps real software volume control on mobile browsers that ignore
  // the HTMLMediaElement.volume setter. Native audio remains the fallback.
  function unlockGraph() {
    if (!graphAttempted) {
      graphAttempted = true;
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context) {
        try {
          const context = new Context();
          const musicGain = context.createGain(), rewardGain = context.createGain();
          musicGain.gain.value = 0;
          rewardGain.gain.value = 0;
          musicGain.connect(context.destination);
          rewardGain.connect(context.destination);
          context.createMediaElementSource(music).connect(musicGain);
          context.createMediaElementSource(reward).connect(rewardGain);
          graph = {context, musicGain, rewardGain};
          music.volume = reward.volume = 1;
          levels();
        } catch { /* The game remains usable even without Web Audio. */ }
      }
    }
    if (graph && graph.context.state !== 'running') {
      try { Promise.resolve(graph.context.resume()).catch(() => {}); } catch {}
    }
  }
  function stopReward() {
    reward.pause();
    try { reward.currentTime = 0; } catch {}
  }
  function pauseAll() {
    generation++;
    pending = false;
    music.pause();
    stopReward();
  }
  function loadScene() {
    if (loadedScene === scene) return;
    if (loadedScene && Number.isFinite(music.currentTime)) positions[loadedScene] = music.currentTime;
    generation++;
    pending = false;
    music.pause();
    const token = ++sourceGeneration;
    const target = scene;
    loadedScene = target;
    music.src = tracks[target];
    const position = positions[target] || 0;
    if (position > 0) {
      music.addEventListener('loadedmetadata', () => {
        if (sourceGeneration === token && loadedScene === target && music.src.endsWith(tracks[target].slice(1)) && Number.isFinite(music.duration)) {
          try { music.currentTime = Math.min(position, Math.max(0, music.duration - .1)); } catch {}
        }
      }, {once:true});
    }
    // Cancel any earlier play promise before the new source begins.
    levels(true);
  }
  function start() {
    if (!audible()) { pauseAll(); return; }
    if (!userInteracted) return;
    loadScene();
    if (pending || !music.paused) return;
    const token = ++generation;
    pending = true;
    levels(true);
    try {
      Promise.resolve(music.play()).then(() => {
        if (token !== generation) return;
        pending = false;
        blocked = false;
        refreshControls();
        if (!audible()) pauseAll();
      }).catch(() => {
        if (token !== generation) return;
        pending = false;
        blocked = true;
        refreshControls();
      });
    } catch {
      pending = false;
      blocked = true;
      refreshControls();
    }
  }
  function interact() {
    userInteracted = true;
    unlockGraph();
    start();
  }
  function setScene(next) {
    const target = Object.hasOwn(tracks, next) ? next : 'vila';
    if (target !== scene) {
      if (scene === 'escola') stopReward();
      scene = target;
      // One background music element: no simultaneous ambient tracks.
      if (!game.hidden && userInteracted) loadScene();
    }
    start();
  }
  function coin() {
    if (!audible() || !userInteracted) return;
    stopReward();
    try { Promise.resolve(reward.play()).catch(() => {}); } catch {}
  }
  function change(delta) {
    volume = Math.max(0, Math.min(100, volume + delta));
    if (delta > 0) muted = false;
    save(); levels(); refreshControls(); interact();
  }
  function toggle() {
    if (muted || volume === 0) {
      muted = false;
      if (volume === 0) volume = 50;
    } else {
      muted = true;
    }
    save(); levels(); refreshControls(); interact();
  }
  function makeControls(parent, placement) {
    if (!parent) return;
    const box = document.createElement('div');
    box.className = 'pv-audio-controls pv-audio-' + placement;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Som do PV Game');
    const button = (text, label, action) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; b.title = label;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', event => { event.stopPropagation(); action(); });
      return b;
    };
    const down = button('−', 'Diminuir volume', () => change(-10));
    const up = button('+', 'Aumentar volume', () => change(10));
    const value = document.createElement('span');
    value.className = 'pv-audio-value';
    value.setAttribute('role','status');
    value.setAttribute('aria-label','Volume');
    const mute = button('🔊', 'Silenciar som', toggle);
    // Avoid moving the avatar or game while adjusting audio.
    box.addEventListener('pointerdown', event => event.stopPropagation());
    box.addEventListener('keydown', event => event.stopPropagation());
    box.append(down, value, up, mute);
    parent.append(box);
    controls.push({down, up, value, toggle:mute});
  }
  // V25.3: one shared volume control, exclusively in the Village menu.
  makeControls(document.getElementById('pvMenuSound'), 'menu');
  levels();
  refreshControls();
  // Audio playback begins only after interaction and entry into the game.
  // A gesture after a rejected play request automatically retries.
  for (const event of ['pointerup','click','keydown']) {
    document.addEventListener(event, e => {
      if (e.isTrusted && !e.target.closest?.('.pv-audio-controls') && !muted && volume > 0 && (!userInteracted || blocked || (graph && graph.context.state !== 'running') || (!game.hidden && music.paused))) interact();
    }, {capture:true, passive:true});
  }
  new MutationObserver(() => {
    if (game.hidden) pauseAll();
    else start();
  }).observe(game, {attributes:true, attributeFilter:['hidden']});
  // Also handles native Esc and all existing close buttons. A close followed
  // immediately by opening another establishment must not reset its track.
  new MutationObserver(() => {
    if (!modal.open) setScene('vila');
  }).observe(modal, {attributes:true, attributeFilter:['open']});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseAll(); else start();
  });
  window.addEventListener('pagehide', pauseAll);
  window.addEventListener('pageshow', start);
  // A media failure must never interrupt navigation or a confirmed answer.
  const safe = action => (...args) => { try { action(...args); } catch {} };
  window.pvAudio = Object.freeze({setScene:safe(setScene), coin:safe(coin)});
})();
