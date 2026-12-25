// Tiny WebAudio helpers: no assets, everything is synthesised on demand.
let ctx = null;
function audio() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Short two-tone car horn.
export function playHorn(volume = 0.7) {
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.22 * volume, t + 0.02);
  gain.gain.setValueAtTime(0.22 * volume, t + 0.3);
  gain.gain.linearRampToValueAtTime(0, t + 0.42);
  gain.connect(ac.destination);
  for (const f of [392, 494]) {
    const o = ac.createOscillator();
    o.type = 'square'; o.frequency.value = f;
    o.connect(gain); o.start(t); o.stop(t + 0.45);
  }
}
