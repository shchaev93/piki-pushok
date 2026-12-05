import { Sfx } from '../audio/sfx';
import { CONFIG, type FoodId } from '../config';
import type { Save, TalkTurn } from '../save/schema';
import type { Game } from '../scenes/scene';
import { isNight, moodOf, satietyNow } from '../game/rules';
import { api, TalkError, type Action, type Emotion, type GameState, type Magic, type Place, type TalkEvent } from './api';
import { dreamStateText } from '../game/dream';
import { VoicePlayer } from './player';
import { Recorder, toBase64 } from './recorder';

// Разговор с Пушком живет поверх комнат: начинается в комнате «Разговор» и продолжается
// в домике (там Пушок еще и делает то, что просят). В других комнатах — пауза.
// Пушок слушает сам, как голосовой режим Claude: заговорила — записал, замолчала — ответил.
// Пока Пушок говорит, микрофон не слушается (нет эха). 20 минут в день;
// за 3 минуты Пушок зевает, в конце прощается до завтра.

export type TalkPhase = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'idle' | 'sleeping' | 'offline';
export type Why = 'time' | 'budget' | 'config' | 'auth' | 'network' | 'mic' | null;
export interface Cue {
  emotion: Emotion | null;
  /** Действия по порядку: одно или два («скатись с горки и попрыгай на батуте»). */
  actions: Action[];
  /** Продукты из корзинки для настоящей готовки (действие 'kitchen'). */
  cook: FoodId[] | null;
  /** Волшебство дома мечты (щелчок, прыскалка, хлопки) — только там. */
  magic?: Magic | null;
}

/** Сколько действий подряд Пушок делает по одной просьбе. */
export const MAX_ACTIONS = 2;

const T = CONFIG.talk;

const OUTFIT: Record<string, Record<string, string>> = {
  hat: {
    crown: 'корона', star: 'звездочка', bow: 'бантик', flower: 'цветочек', wreath: 'веночек', cap: 'кепка',
    pompom: 'шапка с помпоном', bunny: 'ушки зайчика', cherry: 'шляпка с вишенкой', party: 'праздничный колпачок',
    heart: 'ободок с сердечком', rainbow: 'радужная шляпка',
  },
  sweater: {
    heart: 'розовая кофточка с сердечком', stripes: 'голубая кофточка в полоску', dots: 'желтая кофточка в горошек',
    star: 'зеленая кофточка со звездочкой', zigzag: 'сиреневая кофточка с зигзагом', rainbow: 'радужная кофточка',
  },
  guitar: {
    pink: 'розовая гитара', green: 'зеленая гитара', blue: 'голубая гитара', lilac: 'сиреневая гитара',
    gold: 'золотая гитара', rainbow: 'радужная гитара',
  },
};

/** Название вещи по-русски: «корона», «розовая гитара». */
export const wearName = (kind: 'hat' | 'sweater' | 'guitar', id: string) => OUTFIT[kind][id] ?? 'обновка';

/** Сводка игры для Пушка: где он, день или ночь, сытость, денежки, недавние события. */
export function gameState(s: Readonly<Save>, place: Place, now = Date.now()): GameState {
  return {
    spot: place === 'home' ? s.home.pushokAt : null,
    night: isNight(s, now),
    sleeping: s.home.sleeping,
    mood: moodOf(satietyNow(s.satiety, now)),
    coins: s.coins,
    butterflies: s.butterfliesTotal,
    stars: s.stars.count,
    journal: s.journal
      .slice(-10)
      .reverse()
      .map((e) => ({ ago: Math.max(0, Math.round((now - e.at) / 60_000)), text: e.text, n: e.n })),
    ...(place === 'dream' ? { dream: dreamStateText(s.dream.room) } : {}),
  };
}

export function outfitText(s: Readonly<Save>): string {
  const e = s.equipped;
  return [OUTFIT.hat[e.hat ?? ''], OUTFIT.sweater[e.sweater ?? ''], OUTFIT.guitar[e.guitar ?? '']].filter(Boolean).join(', ');
}

export const localDay = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Сколько минут разговора осталось сегодня (в мс). */
export function talkLeftMs(s: Readonly<Save>, day = localDay()): number {
  const t = s.talk;
  if (t.day !== day) return T.minutesPerDay * 60_000;
  return T.minutesPerDay * 60_000 + t.extraMs - t.usedMs;
}

const EVENT_TEXT: Record<TalkEvent, string> = {
  start: '[Событие: начало разговора]',
  back: '[Событие: вернулись к разговору]',
  warn: '[Событие: осталось 3 минуты]',
  end: '[Событие: время вышло]',
};

export class TalkSession {
  private _phase: TalkPhase = 'idle';
  get phase(): TalkPhase {
    return this._phase;
  }
  set phase(p: TalkPhase) {
    if (p !== this._phase) this.note(`фаза ${p}`);
    this._phase = p;
  }
  /**
   * Дневник шагов разговора: фазы, длины фраз, состояние звука, ошибки — только служебные
   * пометки и числа, без слов. Уходит на сервер с очередной фразой: по нему видно, где завис.
   */
  readonly diary: string[] = [];
  private unsent: string[] = [];
  note(s: string) {
    const d = new Date();
    const line = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} ${s}`;
    this.diary.push(line);
    if (this.diary.length > 100) this.diary.shift();
    this.unsent.push(line);
    if (this.unsent.length > 60) this.unsent.shift();
  }
  why: Why = null;
  /** Разговор начат в комнате «Разговор» и еще не закончился. */
  on = false;
  place: Place = 'talk';
  /** Текущая комната подписывается на эмоции и действия из ответов. */
  onCue: ((c: Cue) => void) | null = null;
  /** Действие, которое попросили в комнате разговора: его сделает домик. */
  pendingCue: Cue | null = null;
  /**
   * До этого момента Пушок делает действие (горка, батут…): слушать начнет после, иначе услышит
   * свои «вжух» и «буммм». Это срок, а не флаг: если действие прервали, он истечет сам.
   */
  actionUntil = 0;

  /** Действие началось (на ms) или закончилось (0). */
  setAction(ms: number) {
    this.actionUntil = ms > 0 ? performance.now() + Math.min(ms, 12_000) : 0;
  }
  readonly rec = new Recorder();
  readonly voice = new VoicePlayer();
  /** Поколение: после паузы или ухода старые ответы и записи никуда не идут. */
  private gen = 0;
  private unsavedMs = 0;
  private pendingEvent: TalkEvent | null = null;
  private endDue = false;
  private turnsSinceNotebook = 0;
  private notebookBusy = false;
  private failures = 0;
  /** Сколько раз подряд микрофон чинили сами, без касания (после удачной фразы — заново). */
  private micRepairs = 0;
  /** Сколько раз за разговор микрофон замолкал (для проверки в панели взрослых). */
  micDeaths = 0;

  constructor(private g: Game) {
    this.rec.note = (s) => this.note(s);
    this.voice.note = (s) => this.note(s);
  }

  private get conf() {
    const t = this.g.store.data.talk;
    return { serverUrl: t.serverUrl, code: t.code };
  }

  get leftMs() {
    return talkLeftMs(this.g.store.data) - this.unsavedMs;
  }

  /** Пушок слышит речь прямо сейчас. */
  get hearing() {
    return this.phase === 'listening' && this.rec.hearing;
  }

  /** Любое касание во время разговора будит звук и микрофон (iPhone мог их усыпить). */
  wakeAudio() {
    if (this.on) this.prime();
  }

  /** Вызывать из касания: на iOS звук и микрофон можно будить только так. */
  prime() {
    Sfx.useSession('play-and-record');
    this.voice.unlock();
    this.rec.prepare();
  }

  /** Вход в комнату «Разговор» (из касания). */
  enterRoom() {
    this.place = 'talk';
    this.setAction(0); // действие из прошлой комнаты больше не идет
    this.prime();
    if (this.on) {
      if (this.phase === 'idle') this.resume();
      return;
    }
    const day = localDay();
    if (this.g.store.data.talk.day !== day) {
      this.g.store.update((s) => {
        s.talk.day = day;
        s.talk.usedMs = 0;
        s.talk.extraMs = 0;
        s.talk.warned = false;
      });
    }
    this.why = null;
    this.failures = 0;
    this.endDue = false;
    const gen = ++this.gen;
    void this.begin(gen);
  }

  /** Вход в домик, музыкальную комнату или дом мечты: если разговор идет — продолжается, после паузы — снова слушает. */
  enterPlace(place: 'home' | 'music' | 'dream') {
    this.place = place;
    this.setAction(0); // действие из прошлой комнаты больше не идет (новая комната задаст свое)
    if (!this.on) {
      Sfx.usePlaybackSession();
      return;
    }
    this.prime();
    if (this.phase === 'idle') this.resume();
  }

  /** Другие комнаты (облачко, магазин, кухня…): микрофон и голос выключаются, разговор на паузе. */
  suspend() {
    this.setAction(0);
    if (this.on) {
      this.gen++;
      this.rec.close();
      this.voice.stop();
      this.flushTime();
      void this.saveNotebook();
      this.phase = 'idle';
    }
    Sfx.usePlaybackSession();
  }

  /** Снова слушать после паузы или дремы. */
  resume() {
    if (!this.on || this.phase === 'sleeping' || this.phase === 'offline') return;
    this.prime();
    const gen = ++this.gen;
    void this.loop(gen);
  }

  /**
   * Перезапуск разговора кнопкой (на случай, если что-то зависло): микрофон и голос
   * открываются заново прямо в этом касании, разговор продолжается с того же места.
   */
  restart() {
    if (this.phase === 'sleeping') return this.g.sfx.play('nope'); // минуты или деньги на сегодня кончились
    this.gen++;
    this.rec.close();
    this.voice.reset();
    this.setAction(0);
    this.micRepairs = 0;
    this.failures = 0;
    this.why = null;
    if (!this.on) return this.enterRoom();
    this.phase = 'idle';
    this.resume();
  }

  /** Касание кнопки-микрофона. */
  tapMic() {
    this.prime();
    switch (this.phase) {
      case 'listening':
        // микрофон замолчал (iPhone отдает тишину) — касание открывает его заново, а не шлет тишину
        if (!this.rec.healthy) this.restart();
        else this.rec.finish(); // «я договорила»
        break;
      case 'speaking':
        this.voice.stop(); // перебить Пушка можно
        break;
      case 'idle':
        if (this.on) this.resume();
        else this.enterRoom();
        break;
      case 'offline':
        if (this.why === 'network' || this.why === 'mic') this.enterRoom();
        else this.g.sfx.play('nope');
        break;
      default:
        this.g.sfx.play('nope');
    }
  }

  /** Действие для домика (если просили в комнате разговора). */
  takeCue(): Cue | null {
    const c = this.pendingCue;
    this.pendingCue = null;
    return c;
  }

  private async begin(gen: number) {
    if (!this.conf.serverUrl || !this.conf.code) return this.goOffline('config');
    if (talkLeftMs(this.g.store.data) <= 0) return this.goSleep('time');
    this.on = true;
    this.phase = 'connecting';
    // микрофон открываем сразу, пока идет касание (iOS); разрешение спросят один раз
    const mic = this.rec.open().then(
      () => true,
      () => false,
    );
    try {
      if (!this.g.store.data.talk.notebook) {
        const { notebook } = await api.seed(this.conf);
        if (gen !== this.gen) return;
        this.g.store.update((s) => (s.talk.notebook = notebook));
      }
      // недавно уже говорили (минут 15) — без длинного приветствия и пересказа сказки
      const last = this.g.store.data.talk.history.at(-1);
      const recent = !!last && Date.now() - last.at < 15 * 60_000;
      await this.exchange({ event: recent ? 'back' : 'start' }, gen);
    } catch (e) {
      return this.onError(e, gen);
    }
    if (gen !== this.gen) return;
    if (!(await mic)) return this.goOffline('mic');
    if (gen === this.gen) void this.loop(gen);
  }

  /** Слушать и отвечать, пока разговор идет. */
  private async loop(gen: number) {
    try {
      await this.rec.open();
    } catch {
      if (gen === this.gen) this.goOffline('mic');
      return;
    }
    while (gen === this.gen) {
      if (this.endDue) {
        this.endDue = false;
        try {
          await this.exchange({ event: 'end' }, gen);
        } catch (e) {
          this.onError(e, gen);
          if (gen === this.gen) this.goSleep('time');
        }
        return;
      }
      // пока катается или прыгает — не слушаем (его звуки попали бы в микрофон)
      if (performance.now() < this.actionUntil) this.note(`ждем действие ${Math.round(this.actionUntil - performance.now())} мс`);
      while (performance.now() < this.actionUntil && gen === this.gen) {
        await new Promise((res) => setTimeout(res, 100));
      }
      if (gen !== this.gen) return;
      this.phase = 'listening';
      const rec = await this.rec.listen(T.idleAfterMs);
      if (gen !== this.gen) return;
      if (!rec && this.rec.dead) {
        // iPhone перестал давать звук: закрываем микрофон и открываем заново (один раз сами,
        // дальше — по касанию: без касания iOS может не разрешить)
        this.micDeaths++;
        this.rec.close();
        if (this.micRepairs < 1) {
          this.micRepairs++;
          try {
            await this.rec.open();
            continue;
          } catch {
            /* не открылся — ждем касания */
          }
        }
        if (gen !== this.gen) return;
        this.flushTime();
        this.phase = 'idle'; // кнопка-микрофон пульсирует: любое касание снова откроет микрофон
        return;
      }
      if (!rec) {
        if (this.endDue) continue;
        // долго молчат: Пушок дремлет, микрофон выключен, минуты не идут
        this.flushTime();
        this.rec.close();
        this.phase = 'idle';
        return;
      }
      this.note(`фраза ${rec.seconds.toFixed(1)} с, речь ${Math.round(rec.voicedMs)} мс${rec.manual ? ', касание' : ''}`);
      if (rec.hadSpeech) this.micRepairs = 0; // микрофон живой
      if (rec.seconds < 0.4) continue;
      try {
        // сама нажала «готово» или явно говорила (больше секунды) — Пушок ответит в любом случае,
        // хотя бы «не расслышал»; короткий стук или вскрик без слов — молча слушает дальше
        await this.exchange({ audio: toBase64(rec.pcm), quiet: !rec.manual && rec.voicedMs < 1000 }, gen);
      } catch (e) {
        this.onError(e, gen);
        // уснул или потерял связь — stop() уже сменил поколение, цикл закончится сам
      }
    }
  }

  /** Один обмен репликами: отправить звук и/или событие, озвучить ответ. */
  private async exchange(req: { audio?: string; event?: TalkEvent; quiet?: boolean }, gen: number) {
    this.phase = 'thinking';
    const event = req.event ?? this.pendingEvent ?? undefined;
    this.pendingEvent = null;
    const s = this.g.store.data;
    const r = await api.talk(this.conf, {
      audio: req.audio,
      event,
      history: s.talk.history,
      notebook: s.talk.notebook,
      outfit: outfitText(s),
      place: this.place,
      quiet: !!req.quiet && !event,
      basket: s.basket,
      dishes: s.dishes.map((d) => d.dish),
      game: gameState(s, this.place),
      diag: this.unsent.splice(0),
    });
    if (gen !== this.gen) return;
    this.failures = 0;
    this.note(`ответ ${r.reply.length} симв., голос ${r.audio?.length ?? 0} кусков${r.actions?.length ? `, действия ${r.actions.join('+')}` : r.action ? `, действие ${r.action}` : ''}`);
    if (!r.reply) return; // шум без слов: молча слушаем дальше
    const now = Date.now();
    const turns: TalkTurn[] = [];
    if (event) turns.push({ at: now, role: 'event', text: EVENT_TEXT[event] });
    if (r.heard) turns.push({ at: now, role: 'kira', text: r.heard });
    turns.push({ at: now, role: 'pushok', text: r.reply, ...(r.tags ? { tags: r.tags } : {}) });
    this.g.store.update((d) => {
      d.talk.history.push(...turns);
      if (d.talk.history.length > 400) d.talk.history.splice(0, d.talk.history.length - 400);
    });
    if (r.heard) this.turnsSinceNotebook++;
    // старый сервер присылает одно действие (action), новый — список (actions)
    const actions = (r.actions?.length ? r.actions : r.action ? [r.action] : []).slice(0, MAX_ACTIONS);
    const magic = r.magic === 'snap' || r.magic === 'spray' || r.magic === 'clap' ? r.magic : null;
    if (r.emotion || actions.length || magic) this.onCue?.({ emotion: r.emotion ?? null, actions, cook: r.cook ?? null, magic });
    if (gen !== this.gen) return;
    this.phase = 'speaking';
    await this.voice.play(r.audio);
    if (gen !== this.gen) return;
    if (event === 'end') {
      this.goSleep('time');
      void this.saveNotebook();
      return;
    }
    // записка для родителей или пора обновить тетрадку
    if (this.turnsSinceNotebook >= T.notebookEveryTurns || /запиш|для пап|для мам|секрет|список/i.test(r.heard)) void this.saveNotebook();
    // хвост собственного голоса не должен попасть в микрофон
    await new Promise((res) => setTimeout(res, 300));
  }

  /**
   * Секретарь дописывает тетрадку: отправляем новые реплики (с которых он еще не писал)
   * и несколько прошлых для понимания. Не получилось — эти реплики уйдут в следующий раз.
   */
  private async saveNotebook() {
    if (this.notebookBusy) return;
    const s = this.g.store.data;
    const h = s.talk.history;
    let first = h.findIndex((t) => t.at > s.talk.notebookAt);
    if (first < 0 || !h.slice(first).some((t) => t.role === 'kira')) return;
    first = Math.max(first, h.length - 34); // долго не получалось — хватит самого свежего
    const chunk = h.slice(Math.max(0, first - 6));
    const upto = h[h.length - 1].at;
    this.turnsSinceNotebook = 0;
    this.notebookBusy = true;
    try {
      const r = await api.notebook(this.conf, s.talk.notebook, chunk, h.length - first);
      this.g.store.update((d) => {
        if (r.changed) d.talk.notebook = r.notebook;
        // секретарь не справился (испорченный ответ) — эти реплики отправим еще раз
        if (!r.error) d.talk.notebookAt = Math.max(d.talk.notebookAt, upto);
      });
    } catch {
      /* тетрадка обновится в следующий раз */
    } finally {
      this.notebookBusy = false;
    }
  }

  private onError(e: unknown, gen: number) {
    if (gen !== this.gen) return;
    const kind = e instanceof TalkError ? e.kind : 'network';
    this.note(`ошибка ${kind}${e instanceof Error && e.message !== kind ? ` ${e.message.slice(0, 40)}` : ''}`);
    if (kind === 'budget') return this.goSleep('budget');
    if (kind === 'auth' || kind === 'config') return this.goOffline(kind);
    this.failures++;
    this.g.sfx.play('nope');
    if (this.failures >= 2) return this.goOffline('network');
    if (this.phase === 'connecting' || this.phase === 'thinking') this.phase = 'idle';
  }

  private stop(phase: 'sleeping' | 'offline', why: Why) {
    this.gen++;
    this.flushTime();
    this.rec.close();
    this.on = false;
    this.phase = phase;
    this.why = why;
  }

  private goSleep(why: Why) {
    this.stop('sleeping', why);
  }

  private goOffline(why: Why) {
    this.stop('offline', why);
  }

  private flushTime() {
    if (this.unsavedMs <= 0) return;
    const ms = this.unsavedMs;
    this.unsavedMs = 0;
    this.g.store.update((s) => (s.talk.usedMs += ms));
  }

  /** Каждый кадр, в любой комнате: время разговора, зевок за 3 минуты, конец. */
  update(dt: number) {
    this.voice.tick();
    if (!this.on) return;
    if (this.phase !== 'listening' && this.phase !== 'thinking' && this.phase !== 'speaking') return;
    this.unsavedMs += dt;
    if (this.unsavedMs > 5000) this.flushTime();
    const left = this.leftMs;
    if (left <= T.warnMinutesLeft * 60_000 && !this.g.store.data.talk.warned) {
      this.g.store.update((s) => (s.talk.warned = true));
      this.pendingEvent = 'warn';
    }
    if (left <= 0 && !this.endDue) {
      this.endDue = true;
      if (this.phase === 'listening') this.rec.cancel();
    }
  }
}
