// Tiny sounds, synthesized with the Web Audio API: no files, no network.
// The context is created on the first user gesture; everything is a short
// oscillator blip, and the mute toggle silences all of it.
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') {
      context.resume().catch(() => {});
    }
    return context;
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ac.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    click() {
      blip(660, 0.07, 'triangle', 0.12);
    },
    coin() {
      blip(988, 0.09, 'sine', 0.14);
      blip(1319, 0.14, 'sine', 0.12, 0.07);
    },
    build() {
      blip(392, 0.1, 'triangle', 0.16);
      blip(523, 0.1, 'triangle', 0.16, 0.08);
      blip(659, 0.16, 'triangle', 0.16, 0.16);
    },
    denied() {
      blip(180, 0.12, 'square', 0.08);
    },
    dayEnd() {
      blip(523, 0.12, 'triangle', 0.15);
      blip(659, 0.12, 'triangle', 0.15, 0.1);
      blip(784, 0.22, 'triangle', 0.15, 0.2);
    },
  };
}
