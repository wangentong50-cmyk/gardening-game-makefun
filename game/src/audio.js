// Small synthesised sounds, made with the Web Audio API: no audio files, no
// network. A plip for planting, a splash for watering, a chime for picking,
// a ding for coins, a soft chord when the day ends.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ac.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur);
  }

  function noise(dur, gain, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const amp = ac.createGain();
    amp.gain.value = gain;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    src.start(ac.currentTime + when);
  }

  return {
    plant() { tone(320, 0.12, 'sine', 0.15); tone(210, 0.15, 'sine', 0.12, 0.05); },
    water() { noise(0.35, 0.2); tone(520, 0.2, 'sine', 0.05, 0.1); },
    harvest() { tone(660, 0.12, 'triangle', 0.15); tone(880, 0.18, 'triangle', 0.15, 0.08); },
    coin() { tone(990, 0.1, 'sine', 0.12); tone(1320, 0.22, 'sine', 0.12, 0.07); },
    denied() { tone(140, 0.16, 'square', 0.06); },
    day() { tone(392, 0.2, 'sine', 0.1); tone(523, 0.2, 'sine', 0.1, 0.12); tone(659, 0.3, 'sine', 0.1, 0.24); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, i * 0.13)); },
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
