// Áudio do jogo. Por padrão todos os sons são sintetizados (WebAudio) — não dependem de arquivos.
// Para usar gravações reais, coloque arquivos em public/assets/sounds/ e registre-os em AUDIO_FILES:
//   ex.: AUDIO_FILES.horn = 'sounds/buzina.ogg'  -> o arquivo substitui o som sintetizado.
import { Settings } from '../systems/Settings.js';

export const AUDIO_FILES = {
  // step: 'sounds/passo.ogg',
  // horn: 'sounds/buzina.ogg',
  // music_world: 'sounds/musica.ogg',
};

let ctx = null, master = null, sfxBus = null, musicBus = null, ambBus = null, noiseBuf = null;
let game = null;
let musicTimer = null, ambTimer = null, ambNode = null;

function noiseBuffer() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3; }
  return noiseBuf;
}

function env(g, t, a, peak, dur) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
}

function tone(freq, dur, type = 'sine', vol = 0.3, bus = sfxBus, when = 0, attack = 0.005) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  const g = ctx.createGain(); env(g, t, attack, vol, dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + attack + dur + 0.05);
  return o;
}

function noise(dur, vol = 0.3, filterType = 'lowpass', freq = 800, when = 0, q = 0.7, bus = sfxBus) {
  const t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(); s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, 0.004, vol, dur);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.1);
}

const SYNTH = {
  click() { tone(880, 0.05, 'square', 0.06); },
  hover() { tone(1320, 0.03, 'sine', 0.03); },
  step() { noise(0.06, 0.07, 'bandpass', 300 + Math.random() * 200, 0, 1.2); },
  door() { noise(0.12, 0.25, 'lowpass', 220); tone(90, 0.12, 'sine', 0.2, sfxBus, 0.02); },
  car_door() { noise(0.08, 0.3, 'lowpass', 400); tone(70, 0.1, 'sine', 0.25); },
  punch() { noise(0.09, 0.35, 'lowpass', 600); tone(110, 0.08, 'sine', 0.25); },
  hurt() { tone(300, 0.15, 'sawtooth', 0.06); },
  crash() { noise(0.35, 0.5, 'lowpass', 1200); noise(0.5, 0.25, 'bandpass', 3000, 0.05, 2); tone(60, 0.25, 'sine', 0.35); },
  bump() { noise(0.12, 0.25, 'lowpass', 500); },
  horn() { tone(392, 0.35, 'square', 0.07, sfxBus, 0, 0.01); tone(494, 0.35, 'square', 0.06, sfxBus, 0, 0.01); },
  horn_far() { tone(415, 0.25, 'square', 0.025, sfxBus, 0, 0.01); tone(523, 0.25, 'square', 0.02, sfxBus, 0, 0.01); },
  buy() { tone(988, 0.08, 'triangle', 0.12); tone(1318, 0.14, 'triangle', 0.12, sfxBus, 0.08); },
  error() { tone(180, 0.18, 'square', 0.07); },
  mission() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, sfxBus, i * 0.11)); },
  mission_fail() { [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, sfxBus, i * 0.15)); },
  fuel() { noise(0.6, 0.08, 'bandpass', 900, 0, 3); },
  engine_start() { noise(0.5, 0.2, 'lowpass', 300); tone(45, 0.5, 'sawtooth', 0.15); },
  repair() { for (let i = 0; i < 4; i++) noise(0.05, 0.25, 'highpass', 3000, i * 0.12); },
  notify() { tone(784, 0.08, 'sine', 0.1); tone(1046, 0.12, 'sine', 0.1, sfxBus, 0.07); },
  eat() { for (let i = 0; i < 3; i++) noise(0.05, 0.12, 'bandpass', 1500, i * 0.1, 2); },
};

export const AudioManager = {
  preloadOptional(scene) {
    for (const [k, path] of Object.entries(AUDIO_FILES)) scene.load.audio('snd_' + k, path);
  },
  init(g) {
    game = g;
    ctx = g.sound && g.sound.context ? g.sound.context : null;
    if (!ctx) return;
    master = ctx.createGain(); master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(master);
    ambBus = ctx.createGain(); ambBus.connect(master);
    this.applyVolumes();
    Settings.onChange(() => this.applyVolumes());
  },
  get ready() { return !!ctx && ctx.state === 'running'; },
  applyVolumes() {
    if (!ctx) return;
    const m = Settings.get('master');
    master.gain.value = m;
    sfxBus.gain.value = Settings.get('sfx');
    musicBus.gain.value = Settings.get('music') * 0.5;
    ambBus.gain.value = Settings.get('sfx') * 0.6;
    if (game) game.sound.volume = m;
  },
  play(name, opts = {}) {
    if (game && game.cache.audio.exists('snd_' + name)) { game.sound.play('snd_' + name, { volume: (opts.volume ?? 1) * Settings.get('sfx') }); return; }
    if (!this.ready || !SYNTH[name]) return;
    SYNTH[name](opts);
  },
  // Motor contínuo: retorna controle com setRpm(0..1) e stop()
  engine(kind = 'car') {
    if (!this.ready) return { setRpm() {}, setVolume() {}, stop() {} };
    const base = kind === 'truck' ? 32 : 46;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
    const o2 = ctx.createOscillator(); o2.type = 'square';
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g).connect(sfxBus);
    o1.start(); o2.start();
    let vol = 0.07;
    g.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.3);
    return {
      setRpm(r) {
        const t = ctx.currentTime;
        o1.frequency.setTargetAtTime(base + r * base * 2.6, t, 0.08);
        o2.frequency.setTargetAtTime((base + r * base * 2.6) * 0.5, t, 0.08);
        f.frequency.setTargetAtTime(380 + r * 1300, t, 0.1);
      },
      setVolume(v) { vol = v; g.gain.setTargetAtTime(v, ctx.currentTime, 0.1); },
      stop() { const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.08); o1.stop(t + 0.5); o2.stop(t + 0.5); },
    };
  },
  // Ambiente urbano: ruído grave contínuo + eventos aleatórios (pássaros, buzinas distantes)
  startAmbience() {
    if (!this.ready || ambNode) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuffer(); s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = ctx.createGain(); g.gain.value = 0.05;
    s.connect(f).connect(g).connect(ambBus); s.start();
    ambNode = { s, g };
    ambTimer = setInterval(() => {
      if (!this.ready) return;
      const r = Math.random();
      if (r < 0.35) { const f0 = 2200 + Math.random() * 1500; for (let i = 0; i < 3; i++) tone(f0 + i * 120, 0.06, 'sine', 0.025, ambBus, i * 0.09); }
      else if (r < 0.5) SYNTH.horn_far();
    }, 2600);
  },
  stopAmbience() {
    if (ambNode) { ambNode.s.stop(); ambNode = null; }
    clearInterval(ambTimer); ambTimer = null;
  },
  // Música ambiente generativa (progressão estilo bossa: Am7 - D7 - Gmaj7 - Cmaj7)
  startMusic(mood = 'world') {
    if (!ctx) return;
    this.stopMusic();
    if (game && game.cache.audio.exists('snd_music_' + mood)) { game.sound.play('snd_music_' + mood, { loop: true, volume: Settings.get('music') }); return; }
    const chords = mood === 'menu'
      ? [[57, 60, 64, 67], [50, 54, 57, 60], [55, 59, 62, 66], [48, 52, 55, 59]]
      : [[57, 60, 64, 67], [52, 55, 59, 62], [50, 53, 57, 60], [55, 59, 62, 65]];
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const beat = 0.42;
    let step = 0;
    const tick = () => {
      if (!this.ready) return;
      const bar = Math.floor(step / 8) % chords.length;
      const c = chords[bar];
      const pos = step % 8;
      if (pos === 0) c.forEach((n, i) => tone(mtof(n + 12), beat * 7, 'triangle', 0.025, musicBus, i * 0.02, 0.15));
      if (pos === 0 || pos === 3 || pos === 4 || pos === 7) tone(mtof(c[0] - 12 + (pos === 3 || pos === 7 ? 7 : 0)), beat * 0.9, 'sine', 0.09, musicBus);
      if (pos % 2 === 1 || pos === 2) noise(0.03, 0.03, 'highpass', 5000, 0, 0.7, musicBus);
      if (mood === 'menu' && (pos === 2 || pos === 5) && Math.random() < 0.6) tone(mtof(c[Math.floor(Math.random() * 4)] + 24), beat, 'sine', 0.03, musicBus);
      step++;
    };
    musicTimer = setInterval(tick, beat * 1000);
  },
  stopMusic() {
    clearInterval(musicTimer); musicTimer = null;
    if (game) for (const s of game.sound.getAll ? game.sound.getAll() : []) if (s.key.startsWith('snd_music')) s.stop();
  },
};
