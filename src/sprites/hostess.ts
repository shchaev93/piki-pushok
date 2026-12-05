import { CharCanvas, type SpriteDef } from './grid';

// Хозяйка дома мечты: русые волосы до плеч, карие глаза (так попросили).
// Платье и ободок — из ее записки («есть платья и ободки»), цвета — дома мечты.
// Рисуется от нижнего центра, как Пушок; кадры одного размера 19×28.
export const HOSTESS_PALETTE = {
  O: '#5A4650', // контур
  W: '#FFFFFF', // блик в глазах
  H: '#B58E62', // русые волосы
  h: '#8E6A45', // волосы в тени
  k: '#F8D7BF', // кожа
  E: '#6B3F22', // карие глаза
  P: '#F4A0A8', // щечки
  u: '#9466D6', // платье
  x: '#5E3B96', // поясок и туфельки
  Y: '#F5C542', // золотой ободок
} as const;

export const HOSTESS_W = 19;
export const HOSTESS_H = 28;

// голова и платье без рук (руки дорисовывает поза); по 2 пустых столбца с боков — для рук
const BODY = [
  '......OOOOOOO......',
  '....OOYYYYYYYOO....',
  '...OHYHHHHHHHYHO...',
  '...OHHHHHHHHHHHO...',
  '..OHHHHhHHHhHHHHO..',
  '..OHHhkkkkkkkhHHO..',
  '..OHHkkkkkkkkkHHO..',
  '..OHkkWEkkkWEkkHO..',
  '..OHkkEEkkkEEkkHO..',
  '..OHkkEEkkkEEkkHO..',
  '..OHkPkkkkkkkPkHO..',
  '..OHHkkkOOOkkkHHO..',
  '..OHHOkkkkkkkOHHO..',
  '..OHHHOOkkkOOHHHO..',
  '..OHHOuuuuuuuOHHO..',
  '..OHHOuuuuuuuOHHO..',
  '...OOuuuuuuuuuOO...',
  '....OuuuuuuuuuO....',
  '....OuuuuuuuuuO....',
  '....OxxxxxxxxxO....',
  '...OuuuuuuuuuuuO...',
  '...OuuuuuuuuuuuO...',
  '..OuuuuuuuuuuuuuO..',
  '..OOOOOOOOOOOOOOO..',
  '......OkO.OkO......',
  '......OkO.OkO......',
  '.....OxxO.OxxO.....',
  '.....OOOO.OOOO.....',
];

/** Ноги в шаге: одна чуть приподнята. */
const LEGS_STEP: [string[], string[]] = [
  ['......OkO.OkO......', '......OkO.OxxO.....', '.....OxxO.OOOO.....', '.....OOOO..........'],
  ['......OkO.OkO......', '.....OxxO.OkO......', '.....OOOO.OxxO.....', '..........OOOO.....'],
];

// руки — кусочки сетки, левая рука; правая — зеркально
/** Рука опущена вдоль платья. */
const ARM_DOWN = ['OuO', 'OuO', 'OuO', 'OkO', 'OkO', 'OkO', '.O.'];
/** Рука поднята вверх (щелчок пальцами, ура). */
const ARM_UP = ['.O.', 'OkO', 'OkO', 'OuO', 'OuO', 'Ouu', '.OO'];
/** Ладошка у груди (хлопок). */
const ARM_IN = ['OuO....', 'OuuOOO.', 'OOuuukk', '.OOOOkk', '.....OO'];
/** Рука вытянута вбок (брызгает прыскалкой). */
const ARM_OUT = ['OOOO.', 'uuukO', 'OOOkO', '...O.'];

const mirror = (rows: readonly string[]) => rows.map((r) => [...r].reverse().join(''));

type Arm = 'down' | 'up' | 'in' | 'out';

function figure(left: Arm, right: Arm, legs?: string[]): string[] {
  const c = new CharCanvas(HOSTESS_W, HOSTESS_H);
  c.blit(BODY, 0, 0);
  if (legs) {
    c.rect(0, 24, HOSTESS_W, 4, '.');
    c.blit(legs, 0, 24);
  }
  // плечи платья: x=5 слева, x=13 справа
  const place = (arm: Arm, side: 'l' | 'r') => {
    const piece = { down: ARM_DOWN, up: ARM_UP, in: ARM_IN, out: ARM_OUT }[arm];
    const rows = side === 'l' ? piece : mirror(piece);
    const w = rows[0].length;
    const y = arm === 'up' ? 9 : 14;
    if (arm === 'out') return c.blit(rows, side === 'l' ? 2 : HOSTESS_W - 2 - w, 14);
    if (arm === 'in') return c.blit(rows, side === 'l' ? 3 : HOSTESS_W - 3 - w, 14);
    if (arm === 'up') return c.blit(rows, side === 'l' ? 1 : HOSTESS_W - 1 - w, y);
    return c.blit(rows, side === 'l' ? 3 : HOSTESS_W - 3 - w, y);
  };
  place(left, 'l');
  place(right, 'r');
  return c.rows();
}

const def = (rows: string[]): SpriteDef => ({ rows, palette: HOSTESS_PALETTE });

const BASE = figure('down', 'down');

export const HOSTESS_FRAMES = {
  base: def(BASE),
  /** Моргнула. */
  blink: def(BASE.map((r, y) => (y >= 7 && y <= 9 ? r.replace(/[EW]/g, y === 9 ? 'O' : 'k') : r))),
  walk1: def(figure('down', 'down', LEGS_STEP[0])),
  walk2: def(figure('down', 'down', LEGS_STEP[1])),
  /** Щелчок пальцами: правая рука вверх. */
  snap: def(figure('down', 'up')),
  /** Ура: обе руки вверх. */
  joy: def(figure('up', 'up')),
  /** Хлопок: ладошки вместе у груди. */
  clap: def(figure('in', 'in')),
  /** Брызгает прыскалкой: рука вбок. */
  spray: def(figure('down', 'out')),
} satisfies Record<string, SpriteDef>;

export type HostessFrame = keyof typeof HOSTESS_FRAMES;

/** Иконки выбора у двери «кто пришел»: я (она сама), мама или папа, гость. */
export const WHO_ICONS = {
  /** Я — ее лицо: русые волосы, карие глаза, золотой ободок. */
  me: def(BODY.slice(0, 14).map((r) => r.slice(2, 17))),
  /** Мама или папа: два больших силуэта-значка (не портреты). */
  parents: def(silhouettes(2)),
  /** Гость: один силуэт-значок с вопросиком. */
  guest: def(silhouettes(1)),
} satisfies Record<string, SpriteDef>;

function silhouettes(n: 1 | 2): string[] {
  const c = new CharCanvas(16, 15);
  const one = (x: number) => {
    c.disc(x + 3.5, 3.5, 3.5, 3.5, 'x');
    c.disc(x + 3.5, 13, 5, 6, 'x');
  };
  if (n === 2) {
    one(1);
    one(8);
  } else {
    one(2);
    // вопросик
    c.blit(['.OOO.', 'O...O', '...O.', '..O..', '.....', '..O..'], 11, 1);
  }
  return c.rows();
}
