import type { FoodId } from '../config';
import type { TalkTurn } from '../save/schema';

// Связь с сервером Пушка. Адрес и код доступа вводят родители в панели взрослых.

/** start — новый разговор, back — вернулись через несколько минут (без длинного приветствия). */
export type TalkEvent = 'start' | 'back' | 'warn' | 'end';
/** Эмоции Пушка: модель ставит пометку, игра показывает. */
export type Emotion = 'joy' | 'laugh' | 'surprise' | 'sad' | 'think' | 'love' | 'sleepy';
/** Действия в домике по просьбе ребенка. */
export type Action = 'slide' | 'trampoline' | 'climber' | 'rope' | 'bath' | 'toilet' | 'table' | 'kitchen' | 'guitar' | 'sing' | 'nap';
/** Где сейчас Пушок: от этого зависит, что он может сделать. */
export type Place = 'talk' | 'home' | 'music' | 'dream';
/** Волшебство дома мечты по просьбе: щелчок, прыскалка, три хлопка. */
export type Magic = 'snap' | 'spray' | 'clap';

/** Что сейчас в игре: Пушок знает это в разговоре (где он, что надето, что недавно было). */
export interface GameState {
  /** Где стоит в домике: 'slide', 'bed'… или null. */
  spot: string | null;
  night: boolean;
  sleeping: boolean;
  mood: 'full' | 'hungry' | 'veryHungry';
  coins: number;
  butterflies: number;
  stars: number;
  /** Недавние события, сначала свежие: сколько минут назад, что, сколько раз. */
  journal: { ago: number; text: string; n: number }[];
  /** В доме мечты: какая комната и что с ней («ванная, пришли мама или папа (вещи над ними шутят), все красное»). */
  dream?: string;
}

export interface TalkReply {
  heard: string;
  /** Пустой ответ: фраза оказалась шумом, Пушок молча слушает дальше. */
  reply: string;
  audio: string[];
  emotion?: Emotion | null;
  /** Первое действие (так отвечает и старый сервер). */
  action?: Action | null;
  /** Действия по порядку: «скатись с горки и попрыгай» — два. */
  actions?: Action[] | null;
  /** Продукты для настоящей готовки (при action = 'kitchen'). */
  cook?: FoodId[] | null;
  /** Волшебство дома мечты («щелкни!»). */
  magic?: Magic | null;
  /** Пометки в виде текста — для истории (модель видит, что показывала). */
  tags?: string;
}

export class TalkError extends Error {
  readonly kind: 'config' | 'auth' | 'budget' | 'network' | 'server';
  constructor(kind: TalkError['kind'], message: string = kind) {
    super(message);
    this.kind = kind;
  }
}

export interface ServerConf {
  serverUrl: string;
  code: string;
}

async function call<T>(conf: ServerConf, path: string, body?: unknown, timeoutMs = 30000): Promise<T> {
  if (!conf.serverUrl || !conf.code) throw new TalkError('config');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  // срок — на весь ответ, вместе с телом: оборвавшаяся связь не должна оставить Пушка «думать» вечно
  try {
    try {
      res = await fetch(`${conf.serverUrl.replace(/\/$/, '')}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'X-Access-Code': conf.code, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch {
      throw new TalkError('network');
    }
    if (res.status === 401) throw new TalkError('auth');
    if (res.status === 429) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new TalkError(data.error === 'budget' ? 'budget' : 'server');
    }
    if (!res.ok) throw new TalkError('server', `HTTP ${res.status}`);
    try {
      return (await res.json()) as T;
    } catch {
      throw new TalkError('network');
    }
  } finally {
    clearTimeout(timer);
  }
}

const toServer = (h: TalkTurn[]) => h.map(({ role, text, tags }) => ({ role, text: tags ? `${tags} ${text}` : text }));

export const api = {
  talk: (
    c: ServerConf,
    req: { audio?: string; event?: TalkEvent; history: TalkTurn[]; notebook: unknown; outfit: string; place: Place; quiet?: boolean; basket: Partial<Record<FoodId, number>>; dishes: string[]; game: GameState; diag?: string[] },
  ) => call<TalkReply>(c, '/talk', { ...req, history: toServer(req.history.slice(-24)) }),
  /** fresh — сколько последних реплик новые (те, что раньше, секретарь уже учел). */
  notebook: (c: ServerConf, notebook: unknown, history: TalkTurn[], fresh: number) =>
    call<{ notebook: unknown; changed: boolean; error?: string }>(c, '/notebook', { notebook, history: history.map(({ role, text }) => ({ role, text })), fresh }, 60000),
  seed: (c: ServerConf) => call<{ notebook: unknown }>(c, '/seed'),
  health: (c: ServerConf) =>
    call<{ ok: boolean; model?: string; provider?: string; budget?: { llmUsd: number; voiceRub: number; limits: { dailyLlmUsd: number; dailyVoiceRub: number } } }>(
      c,
      '/health',
    ),
};
