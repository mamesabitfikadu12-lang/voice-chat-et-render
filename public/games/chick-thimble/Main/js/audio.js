
class SoundEngine {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  createGain(startTime, duration, startVolume = 0.5) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(startVolume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    return gain;
  }

  playClick() {
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.createGain(t, 0.1, 0.3);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(400, t + 0.1);
    
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playShuffle() {
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.createGain(t, 0.05, 0.1);
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.linearRampToValueAtTime(50, t + 0.05);
    
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playCrack() {
    this.init();
    const t = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.1;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2000, t);

    const gain = this.createGain(t, 0.1, 0.4);
    
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(t);
  }

  playWin() { // Chic sound
    this.init();
    const t = this.ctx.currentTime;
    
    const playChirp = (delay) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const st = t + delay;
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2500, st);
      osc.frequency.exponentialRampToValueAtTime(4500, st + 0.05);
      
      gain.gain.setValueAtTime(0, st);
      gain.gain.linearRampToValueAtTime(0.2, st + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, st + 0.15);
      
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.15);
    };

    playChirp(0);
    playChirp(0.2);
    playChirp(0.4);
  }

  playMiss() { // Blast sound
    this.init();
    const t = this.ctx.currentTime;
    
    // Low thump
    const osc = this.ctx.createOscillator();
    const gain = this.createGain(t, 0.8, 0.6);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.5);
    
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.8);

    // Noise burst
    const bufferSize = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = this.createGain(t, 0.4, 0.2);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, t);
    
    noise.connect(filter).connect(noiseGain).connect(this.ctx.destination);
    noise.start(t);
  }
}

export const soundEngine = new SoundEngine();
