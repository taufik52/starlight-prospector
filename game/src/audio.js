// STARLIGHT PROSPECTOR — synthesized sound effects.
// No audio files: every sound is a small WebAudio oscillator burst, made
// when the game needs it. Audio starts only after a user gesture (the
// browser's rule); in headless runs there is no context and every call is
// a silent no-op.
let context = null;
let muted = false;
let thrustNodes = null;

export function setMuted(value) {
  muted = value;
  if (thrustNodes) thrustNodes.gain.gain.value = 0;
}

/** Create (or resume) the audio context. Call from a user gesture. */
export function unlockAudio() {
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
  } catch {
    context = null;
  }
}

function tone(freq, seconds, type = 'sine', volume = 0.12, slideTo = null) {
  if (!context || muted) return;
  try {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Audio is decoration; a failure never stops the game.
  }
}

/** A short ping, sliding up — the survey scan going out. */
export function playScan() {
  tone(660, 0.5, 'sine', 0.1, 1320);
}

/** Two-note chime when a scan names something new. */
export function playDiscover() {
  tone(880, 0.18, 'triangle', 0.12);
  setTimeout(() => tone(1318, 0.3, 'triangle', 0.12), 110);
}

/** A low clunk for docking. */
export function playDock() {
  tone(180, 0.16, 'square', 0.08, 90);
}

/** A soft tick for each harvested unit. */
export function playHarvest() {
  tone(520, 0.09, 'triangle', 0.09, 780);
}

/** A rising arpeggio for a finished contract. */
export function playContract() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 90));
}

/** A dull thud for a hull scrape. */
export function playHit() {
  tone(120, 0.2, 'sawtooth', 0.1, 60);
}

/** A short coin sound for credits arriving. */
export function playRefuel() {
  tone(440, 0.12, 'sine', 0.08, 660);
}

/** Win fanfare: a longer rising line. */
export function playWin() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.12), i * 120));
}

/** Low descending line for a failed mission. */
export function playLose() {
  [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.1), i * 160));
}

/** Start or stop the quiet thrust hum while the ship burns fuel. */
export function setThrusting(on) {
  if (!context || muted) {
    if (thrustNodes) thrustNodes.gain.gain.value = 0;
    return;
  }
  try {
    if (on && !thrustNodes) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0.0;
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      thrustNodes = { osc, gain };
    }
    if (thrustNodes) {
      thrustNodes.gain.gain.setTargetAtTime(on ? 0.045 : 0, context.currentTime, 0.08);
    }
  } catch {
    thrustNodes = null;
  }
}
