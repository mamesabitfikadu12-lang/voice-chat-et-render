// ----------------------------------------------------
// AUDIO SYNTHESIZER ENGINE (Web Audio API)
// ----------------------------------------------------
class WebSynthAudioEngine {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
  }

  initCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  playClick() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.12);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(500, now);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.13);
  }

  playBetChange() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Dual pleasant cosmic chime tones
    [600, 900].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + idx * 0.04 + 0.1);

      gain.gain.setValueAtTime(0.24, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.16);
    });
  }

  playTumble() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // Synthesize a retro-futuristic mechanical dice tumble / sci-fi servo bleep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    // Quick low-to-high sweep to sound like spinning cubes turning
    osc.type = Math.random() > 0.5 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(120 + Math.random() * 80, now);
    osc.frequency.exponentialRampToValueAtTime(450 + Math.random() * 150, now + 0.08);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(350, now);
    filter.Q.setValueAtTime(8, now);

    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.09);

    // Add a subtle cosmic static pop for texture
    const noiseOsc = this.ctx.createOscillator();
    const noiseGain = this.ctx.createGain();
    const noiseFilter = this.ctx.createBiquadFilter();

    noiseOsc.type = 'sawtooth';
    noiseOsc.frequency.setValueAtTime(80, now);

    noiseFilter.type = 'highpass';
    noiseFilter.frequency.setValueAtTime(1500, now);

    noiseGain.gain.setValueAtTime(0.15, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    noiseOsc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);

    noiseOsc.start(now);
    noiseOsc.stop(now + 0.05);
  }

  playWinLine() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Space celestial high-resonance sparkling chime arpeggio
    // Pentatonic scale corresponding to sparkling stars: G5 -> A5 -> C6 -> E6
    const notes = [783.99, 880.00, 1046.50, 1318.51]; 

    notes.forEach((freq, idx) => {
      const oscMain = this.ctx.createOscillator();
      const oscSub = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filterNode = this.ctx.createBiquadFilter();

      // Slightly detuned oscillators for rich lush chorus cosmic texture
      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, now + idx * 0.08);

      oscSub.type = 'triangle';
      oscSub.frequency.setValueAtTime(freq * 1.006, now + idx * 0.08);

      // Filter sweep to create a resonant metallic bell sweep
      filterNode.type = 'lowpass';
      filterNode.frequency.setValueAtTime(3000, now + idx * 0.08);
      filterNode.frequency.exponentialRampToValueAtTime(800, now + idx * 0.08 + 0.3);
      filterNode.Q.setValueAtTime(4, now + idx * 0.08);

      gainNode.gain.setValueAtTime(0.0, now);
      gainNode.gain.setValueAtTime(0.32, now + idx * 0.08);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);

      oscMain.connect(filterNode);
      oscSub.connect(filterNode);
      filterNode.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      oscMain.start(now + idx * 0.08);
      oscSub.start(now + idx * 0.08);

      oscMain.stop(now + idx * 0.08 + 0.55);
      oscSub.stop(now + idx * 0.08 + 0.55);
    });
  }

  playJackpot() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Stellar major cosmic crescendo
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98, 2093.00];

    // 1. Play ascending futuristic space synth lasers
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filterNode = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      // Quick laser pitch sweep down
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + idx * 0.07 + 0.4);

      filterNode.type = 'lowpass';
      filterNode.frequency.setValueAtTime(6000, now + idx * 0.07);
      filterNode.frequency.exponentialRampToValueAtTime(1200, now + idx * 0.07 + 0.4);

      gainNode.gain.setValueAtTime(0.0, now);
      gainNode.gain.setValueAtTime(0.25, now + idx * 0.07);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.5);

      osc.connect(filterNode);
      filterNode.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.55);
    });

    // 2. Play a fat rich foundational galactic chord underneath
    const chord = [261.63, 329.63, 392.00, 523.25]; // Fat C major chord
    chord.forEach((freq) => {
      const oscChord = this.ctx.createOscillator();
      const gainChord = this.ctx.createGain();
      const filterChord = this.ctx.createBiquadFilter();

      oscChord.type = 'triangle';
      oscChord.frequency.setValueAtTime(freq, now);
      
      // Subtle pitch vibrato
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      vib.frequency.setValueAtTime(6, now); // 6 Hz modulation
      vibGain.gain.setValueAtTime(3, now);  // 3 Hz pitch deviation
      vib.connect(vibGain);
      vibGain.connect(oscChord.frequency);

      filterChord.type = 'lowpass';
      filterChord.frequency.setValueAtTime(1000, now);
      filterChord.frequency.linearRampToValueAtTime(2500, now + 1.2);

      gainChord.gain.setValueAtTime(0.0, now);
      gainChord.gain.linearRampToValueAtTime(0.35, now + 0.15);
      gainChord.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

      oscChord.connect(filterChord);
      filterChord.connect(gainChord);
      gainChord.connect(this.ctx.destination);

      vib.start(now);
      oscChord.start(now);

      vib.stop(now + 1.6);
      oscChord.stop(now + 1.6);
    });
  }

  playNoWin() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Soft power-down space probe bleep (descending cute tone)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.35);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, now);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.39);
  }
}

// Global active audio engine instance
window.AudioEngine = new WebSynthAudioEngine();
