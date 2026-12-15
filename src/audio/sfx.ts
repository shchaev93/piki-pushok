// Короткие мягкие звуки, синтезированные Web Audio. Файлов и сети не нужно.
// На iOS звук можно включить только из обработчика касания: см. unlock().

export type SoundId =
  | 'tap'
  | 'hop'
  | 'boing'
  | 'splash'
  | 'whee'
  | 'climb'
  | 'chew'
  | 'lullaby'
  | 'rope'
  | 'sniff'
  | 'wiggle'
  | 'joy'
  | 'flush'
  | 'catch'
  | 'fanfare'
  | 'coin'
  | 'stir'
  | 'pop'
  | 'nope'
  | 'hold'
  // дом мечты
  | 'magic'
  | 'creak'
  | 'snap'
  | 'spray'
  | 'clap'
  | 'growl'
  | 'bonk'
  | 'swoosh'
  | 'laser'
  | 'wave'
  | 'poof'
  // кафе Алмазика и мини-мир
  | 'squeak'
  | 'hiss';

type Ctx = AudioContext;

export class Sfx {
  enabled = true;
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  /**
   * Режим «как у плеера»: на iPhone звук играет и в бесшумном режиме
   * (Safari 17+). Громкость кнопками сбоку, выключение в панели взрослых.
   */
  static usePlaybackSession() {
    Sfx.useSession('playback');
  }

  /**
   * Режим звука iPhone. 'playback' — только воспроизведение: микрофон в нем дает тишину.
   * 'play-and-record' — для комнаты разговора: и запись, и голос Пушка (тоже играет в бесшумном режиме).
   */
  static useSession(type: 'playback' | 'play-and-record') {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    try {
      // тот же режим заново не ставим: перенастройка звука на iPhone может заглушить микрофон
      if (nav.audioSession && nav.audioSession.type !== type) nav.audioSession.type = type;
    } catch {
      /* старый Safari: звук подчиняется бесшумному режиму */
    }
  }

  /** Текущий режим звука (для проверки микрофона в панели взрослых). */
  static sessionType(): string {
    return (navigator as Navigator & { audioSession?: { type: string } }).audioSession?.type ?? 'нет';
  }

  /**
   * Вызывать из обработчиков касания (и при нажатии, и при отпускании:
   * iOS разрешает звук не на всех событиях). Создает и будит AudioContext.
   */
  unlock() {
    if (this.ctx && this.ctx.state === 'running') return;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    // Старый прием для iOS: беззвучный буфер внутри жеста окончательно «будит» звук.
    const silent = this.ctx.createBufferSource();
    silent.buffer = this.ctx.createBuffer(1, 1, 22050);
    silent.connect(this.ctx.destination);
    silent.start(0);
    // suspended или interrupted (после сворачивания на iOS)
    void this.ctx.resume().catch(() => {});
  }

  /** При сворачивании приложения звук усыпляем, чтобы не тратить батарею. */
  suspend() {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  play(id: SoundId) {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.01;
    switch (id) {
      case 'tap':
        this.tone(660, t, 0.08, 'sine', 0.5, 880);
        break;
      case 'hop':
        this.tone(420, t, 0.06, 'sine', 0.18, 560);
        break;
      case 'boing':
        this.tone(220, t, 0.28, 'sine', 0.6, 520);
        break;
      case 'splash':
        this.hiss(t, 0.35, 1800, 0.5);
        this.tone(520, t + 0.05, 0.1, 'sine', 0.25, 760);
        break;
      case 'whee':
        this.tone(400, t, 0.6, 'triangle', 0.4, 1000);
        break;
      case 'climb':
        [523, 587, 659].forEach((f, i) => this.tone(f, t + i * 0.12, 0.08, 'triangle', 0.35));
        break;
      case 'chew':
        this.hiss(t, 0.06, 900, 0.35);
        break;
      case 'lullaby':
        [392, 330, 349, 294].forEach((f, i) => this.tone(f, t + i * 0.42, 0.38, 'sine', 0.3));
        break;
      case 'rope':
        this.hiss(t, 0.12, 2600, 0.25);
        break;
      case 'sniff':
        this.hiss(t, 0.05, 3000, 0.25);
        this.hiss(t + 0.12, 0.05, 3000, 0.25);
        break;
      case 'wiggle':
        this.tone(500, t, 0.07, 'sine', 0.35, 450);
        this.tone(500, t + 0.09, 0.07, 'sine', 0.35, 450);
        break;
      case 'joy':
        [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.08, 0.12, 'sine', 0.4));
        break;
      case 'flush':
        this.hiss(t, 0.9, 700, 0.45);
        this.tone(700, t, 0.7, 'sine', 0.25, 180);
        break;
      case 'catch':
        this.tone(1047, t, 0.12, 'sine', 0.35);
        this.tone(1319, t + 0.07, 0.18, 'sine', 0.3);
        break;
      case 'fanfare':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.11, i === 3 ? 0.4 : 0.14, 'triangle', 0.4));
        break;
      case 'coin':
        this.tone(988, t, 0.07, 'square', 0.12);
        this.tone(1319, t + 0.07, 0.16, 'square', 0.12);
        break;
      case 'stir':
        this.hiss(t, 0.18, 500, 0.25);
        this.tone(300, t, 0.1, 'sine', 0.15, 360);
        break;
      case 'pop':
        this.tone(600, t, 0.08, 'sine', 0.4, 300);
        break;
      case 'nope':
        // мягкое «м-м» без огорчения
        this.tone(392, t, 0.12, 'sine', 0.25);
        this.tone(330, t + 0.13, 0.16, 'sine', 0.25);
        break;
      case 'hold':
        this.tone(330, t, 0.05, 'sine', 0.15);
        break;
      case 'magic':
        // дверь сама открывается: звонкая лесенка вверх
        [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, t + i * 0.07, 0.25, 'sine', 0.28));
        break;
      case 'creak':
        // дверь открыли мама, папа или гость: скрип и хитрое «хи-хи»
        this.tone(180, t, 0.45, 'sawtooth', 0.12, 260);
        [660, 880, 660, 880].forEach((f, i) => this.tone(f, t + 0.5 + i * 0.09, 0.07, 'square', 0.1));
        break;
      case 'snap':
        this.hiss(t, 0.04, 3500, 0.6);
        this.tone(1400, t, 0.05, 'square', 0.15, 900);
        break;
      case 'spray':
        this.hiss(t, 0.5, 4500, 0.35);
        this.hiss(t + 0.15, 0.5, 5500, 0.25);
        break;
      case 'clap':
        this.hiss(t, 0.07, 1800, 0.7);
        this.tone(220, t, 0.05, 'sine', 0.25);
        break;
      case 'growl':
        // полотенце ворчит «зашибу и укушу»
        this.tone(95, t, 0.5, 'sawtooth', 0.22, 75);
        this.tone(140, t + 0.05, 0.45, 'square', 0.08, 110);
        break;
      case 'bonk':
        // стук по стеклу экрана
        this.tone(160, t, 0.18, 'sine', 0.6, 70);
        this.hiss(t, 0.05, 1200, 0.4);
        break;
      case 'swoosh':
        this.hiss(t, 0.3, 1500, 0.35);
        this.tone(300, t, 0.3, 'sine', 0.12, 900);
        break;
      case 'laser':
        // лазер из глаз: «пиу-пиу»
        this.tone(1600, t, 0.12, 'square', 0.08, 500);
        this.tone(1300, t + 0.1, 0.12, 'square', 0.06, 400);
        break;
      case 'wave':
        // волна после лазера и телепорт
        this.tone(200, t, 0.5, 'sine', 0.3, 800);
        [1175, 1568].forEach((f, i) => this.tone(f, t + 0.35 + i * 0.08, 0.2, 'sine', 0.2));
        break;
      case 'squeak':
        // писк Алмазика: тоненькое «пи-и»
        this.tone(1760, t, 0.09, 'sine', 0.3, 2300);
        this.tone(2100, t + 0.1, 0.12, 'sine', 0.25, 2600);
        break;
      case 'hiss':
        // змейка Шипелка: «ш-ш-ш»
        this.hiss(t, 0.5, 5000, 0.3);
        break;
      case 'poof':
        // превращение: пуф и искорки
        this.hiss(t, 0.18, 2500, 0.4);
        [988, 1319, 1760].forEach((f, i) => this.tone(f, t + 0.08 + i * 0.06, 0.15, 'triangle', 0.18));
        break;
    }
  }

  /** Пианино: нота частотой freq, мягкий удар и затухание. */
  piano(freq: number) {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime + 0.005;
    this.tone(freq, t, 0.9, 'triangle', 0.45);
    this.tone(freq * 2, t, 0.35, 'sine', 0.12);
  }

  /** Барабан: низкий «бум» с шорохом. */
  drum() {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime + 0.005;
    this.tone(150, t, 0.35, 'sine', 0.9, 55);
    this.hiss(t, 0.08, 1200, 0.35);
  }

  /** Тарелка: звонкий шум. */
  cymbal() {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime + 0.005;
    this.hiss(t, 0.7, 7000, 0.35);
    this.hiss(t, 0.25, 4000, 0.2);
  }

  /**
   * Пушок поет тонким голоском: пила через фильтры гласной «а», с вибрато.
   * notes = частоты, каждая длится step секунд. Возвращает длительность песни в мс.
   */
  sing(notes: readonly number[], step = 0.32): number {
    if (!this.ready()) return notes.length * step * 1000;
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + 0.03;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 6;
    vibGain.gain.value = 9;
    vib.connect(vibGain).connect(osc.frequency);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    // форманты «а», сдвинутые вверх: голос маленького зверька
    for (const [f, q, g] of [
      [1100, 6, 1],
      [1700, 8, 0.6],
      [3200, 10, 0.25],
    ] as const) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const gg = ctx.createGain();
      gg.gain.value = g;
      osc.connect(bp).connect(gg).connect(out);
    }
    out.connect(this.master!);
    notes.forEach((f, i) => {
      const t = t0 + i * step;
      osc.frequency.setValueAtTime(f, t);
      // каждый слог «ля»: мягкая атака и спад
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.5, t + 0.04);
      out.gain.exponentialRampToValueAtTime(0.18, t + step * 0.8);
      out.gain.exponentialRampToValueAtTime(0.0001, t + step * 0.98);
    });
    const end = t0 + notes.length * step + 0.05;
    osc.start(t0);
    vib.start(t0);
    osc.stop(end);
    vib.stop(end);
    return notes.length * step * 1000;
  }

  private ready() {
    return this.enabled && !!this.ctx && !!this.master && this.ctx.state === 'running';
  }

  /** Короткая мелодия гитары: у каждой гитары своя. */
  melody(id: string) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.02;
    const songs: Record<string, number[]> = {
      pink: [523, 659, 784, 659, 523, 587, 659, 523],
      blue: [392, 494, 587, 494, 440, 392, 330, 392],
      gold: [523, 784, 659, 1047, 988, 784, 880, 1047],
      green: [440, 523, 587, 523, 440, 392, 440, 523],
      lilac: [659, 587, 523, 587, 659, 659, 659, 523],
      rainbow: [523, 587, 659, 698, 784, 880, 988, 1047],
    };
    (songs[id] ?? songs.pink).forEach((f, i) => {
      this.tone(f, t + i * 0.17, 0.3, 'triangle', 0.35);
      this.tone(f / 2, t + i * 0.17, 0.25, 'sine', 0.12);
    });
  }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private hiss(t: number, dur: number, freq: number, vol: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}
