import { CharCanvas, type SpriteDef } from './grid';

// Хозяйка дома мечты: русые волосы до плеч, карие глаза (так попросили).
// Платье и ободок — из ее записки («есть платья и ободки»), цвета — дома мечты.
// Костюм вампирши — по ее описанию: белые клыки; плащ снаружи черный, внутри красный,
// уголки торчат наружу; юбка фиолетово-красная с пышными светлыми ниточками;
// крылья летучей мышки черно-фиолетовые; туфли фиолетово-черные.
// Рисуется от нижнего центра, как Пушок; кадры одного размера 23×28.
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
  b: '#2E2236', // черный: плащ, крылья
  r: '#D63A4F', // красный: плащ внутри, юбка
} as const;

export const HOSTESS_W = 23;
/** BODY нарисован шириной 19: в кадре он сдвинут на 2 (место для крыльев и плаща). */
const PAD = 2;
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

/** Крыло летучей мышки за спиной (левое; правое — зеркально). */
const WING = ['O....', 'bO...', 'xbO..', 'xxbO.', 'xxxbO', 'xOxxO', 'O.OO.'];
/** Уголок воротника плаща: снаружи черный, внутри красный (левый). */
const COLLAR = ['O..', 'bO.', 'brO', 'brr'];

/** Платье → костюм: верх темно-фиолетовый, юбка фиолетово-красная с ниточками, без ободка. */
function costumeBody(): string[] {
  return BODY.map((row, y) => {
    let r = row;
    if (y <= 2) r = r.replace(/Y/g, 'H');
    if (y >= 14 && y <= 18) r = r.replace(/u/g, 'x');
    if (y === 19) r = r.replace(/x/g, 'b');
    if (y >= 20 && y <= 22) r = r.replace(/u/g, (_, i: number) => (i % 2 ? 'u' : 'r'));
    if (y === 22) r = r.replace(/[ur]/g, (ch, i: number) => (i % 3 === 0 ? 'W' : ch));
    if (y === 23) r = r.replace(/O/g, (_, i: number) => (i % 2 ? 'O' : 'W'));
    if (y === 12) r = r.slice(0, 8) + 'W' + r.slice(9, 10) + 'W' + r.slice(11); // клыки
    return r;
  });
}

/** Платье → костюм ведьмы: черное платье с фиолетовым пояском, кармашек с летучей мышкой-котом.
 *  Ободка нет: сверху шляпа ведьмы (рисуется отдельно, WITCH_ITEMS.hat). */
function witchBody(): string[] {
  return BODY.map((row, y) => {
    let r = row;
    if (y <= 2) r = r.replace(/Y/g, 'H');
    if (y >= 14 && y <= 23) r = r.replace(/u/g, 'b');
    if (y === 19) r = r.replace(/x/g, 'u');
    const put = (x: number, ch: string) => (r = r.slice(0, x) + ch + r.slice(x + 1));
    // кармашек справа, из него выглядывает летучая мышка-кот: ушки, золотые глазки
    if (y === 20) (put(11, 'x'), put(14, 'x'));
    if (y === 21) [...'xYxY'].forEach((ch, i) => put(11 + i, ch));
    if (y === 22) [...'uuuu'].forEach((ch, i) => put(11 + i, ch));
    return r;
  });
}

type Look = 'plain' | 'vampire' | 'witch';

function figure(left: Arm, right: Arm, legs?: string[], look: Look = 'plain'): string[] {
  const costume = look === 'vampire';
  const dark = look !== 'plain';
  const c = new CharCanvas(HOSTESS_W, HOSTESS_H);
  if (costume) {
    // за спиной: крылья, потом плащ (черный, по краю — красная подкладка)
    c.blit(WING, 0, 10).blit(mirror(WING), HOSTESS_W - 5, 10);
    for (let y = 13; y <= 24; y++) {
      const spread = y < 17 ? 0 : 1;
      c.rect(3 - spread, y, HOSTESS_W - 6 + 2 * spread, 1, 'b');
      c.set(2 - spread, y, 'O').set(HOSTESS_W - 3 + spread, y, 'O');
      c.set(4, y, 'r').set(HOSTESS_W - 5, y, 'r');
    }
    c.rect(1, 25, HOSTESS_W - 2, 1, 'O');
    c.blit(COLLAR, 3, 10).blit(mirror(COLLAR), HOSTESS_W - 6, 10);
  }
  const body = look === 'vampire' ? costumeBody() : look === 'witch' ? witchBody() : BODY;
  c.blit(body, PAD, 0);
  if (legs) {
    c.rect(PAD + 3, 24, 13, 4, '.');
    c.blit(legs, PAD, 24);
  }
  // руки; в костюме рукава черные (из-под плаща)
  const place = (arm: Arm, side: 'l' | 'r') => {
    const piece = { down: ARM_DOWN, up: ARM_UP, in: ARM_IN, out: ARM_OUT }[arm].map((r) => (dark ? r.replace(/u/g, 'b') : r));
    const rows = side === 'l' ? piece : mirror(piece);
    const w = rows[0].length;
    const W = HOSTESS_W - 2 * PAD;
    const at = (dx: number, y: number) => c.blit(rows, PAD + (side === 'l' ? dx : W - dx - w), y);
    if (arm === 'out') return at(2, 14);
    if (arm === 'in') return at(3, 14);
    if (arm === 'up') return at(1, 9);
    return at(3, 14);
  };
  place(left, 'l');
  place(right, 'r');
  return c.rows();
}

const def = (rows: string[]): SpriteDef => ({ rows, palette: HOSTESS_PALETTE });

function frames(costume: Look) {
  const base = figure('down', 'down', undefined, costume);
  return {
    base: def(base),
    /** Моргнула. */
    blink: def(base.map((r, y) => (y >= 7 && y <= 9 ? r.replace(/[EW]/g, y === 9 ? 'O' : 'k') : r))),
    walk1: def(figure('down', 'down', LEGS_STEP[0], costume)),
    walk2: def(figure('down', 'down', LEGS_STEP[1], costume)),
    /** Щелчок пальцами: правая рука вверх. */
    snap: def(figure('down', 'up', undefined, costume)),
    /** Ура: обе руки вверх. */
    joy: def(figure('up', 'up', undefined, costume)),
    /** Хлопок: ладошки вместе у груди. */
    clap: def(figure('in', 'in', undefined, costume)),
    /** Брызгает прыскалкой: рука вбок. */
    spray: def(figure('down', 'out', undefined, costume)),
    /** Лазеры из глаз: глаза светятся фиолетово-черным. */
    laser: def(base.map((r, y) => (y >= 7 && y <= 9 ? r.replace(/E/g, y === 8 ? 'u' : 'x').replace(/W/g, 'u') : r))),
  };
}

export const HOSTESS_FRAMES = frames('plain') satisfies Record<string, SpriteDef>;
/** В костюме вампирши. */
export const HOSTESS_COSTUME = frames('vampire') satisfies Record<string, SpriteDef>;
/** В костюме ведьмы (Кира, 28.12.2026: "все как у ведьмы"). */
export const HOSTESS_WITCH = frames('witch') satisfies Record<string, SpriteDef>;

/** Шляпа ведьмы и летающая метелка (держалка золотая, метелочка фиолетовая). */
export const WITCH_ITEMS = {
  hat: def([
    '........O........',
    '.......ObO.......',
    '.......ObbO......',
    '......ObbbO......',
    '......ObbbbO.....',
    '.....ObbbbbO.....',
    '.....OuuYuuuO....',
    '....OuuuuuuuO....',
    '.OOOObbbbbbbOOOO.',
    'ObbbbbbbbbbbbbbbO',
    '.OOOOOOOOOOOOOOO.',
  ]),
  broom: def([
    '.............OOOO.....',
    '............OuuxuOO...',
    'OOOOOOOOOOOOOxuuxuuOO.',
    'OYYYYYYYYYYYYuuxuuxuuO',
    'OOOOOOOOOOOOOxuuxuuOO.',
    '............OuuxuOO...',
    '.............OOOO.....',
  ]),
} satisfies Record<string, SpriteDef>;

export type HostessFrame = keyof typeof HOSTESS_FRAMES;

// ---------- превращения (в костюме): летучая мышь, котик-вампир, зайчик-вампир ----------
// Как именно они выглядят, в записке нет: цвета — костюма (черный, фиолетовый, клыки белые).

/** Маленькая рисовалка с автоконтуром: залить фигуры, потом обвести все по краю. */
class Shape {
  private g: string[][];
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.g = Array.from({ length: h }, () => new Array<string>(w).fill('.'));
  }
  private put(x: number, y: number, ch: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = ch;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, ch: string) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) if (Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) <= 1) this.put(x, y, ch);
    return this;
  }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, ch: string) {
    const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const d1 = s(px, py, ax, ay, bx, by);
        const d2 = s(px, py, bx, by, cx, cy);
        const d3 = s(px, py, cx, cy, ax, ay);
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) this.put(x, y, ch);
      }
    return this;
  }
  rect(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, ch);
    return this;
  }
  /** Обвести: пустые клетки рядом с залитыми становятся контуром. */
  outline() {
    const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < this.w && y < this.h && this.g[y][x] !== '.' && this.g[y][x] !== '#';
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (this.g[y][x] === '.' && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) this.g[y][x] = '#';
    for (const row of this.g) for (let x = 0; x < this.w; x++) if (row[x] === '#') row[x] = 'O';
    return this;
  }
  set(x: number, y: number, ch: string) {
    this.put(x, y, ch);
    return this;
  }
  rows() {
    return this.g.map((r) => r.join(''));
  }
}

/** Крылья летучей мышки по бокам от точки плеча (sx, sy): вверх или вниз. */
function wings(s: Shape, sx: number, sy: number, span: number, up: boolean, ch: string) {
  const cx = s.w / 2;
  for (const dir of [-1, 1]) {
    const x0 = cx + dir * sx;
    const tipX = cx + dir * (sx + span);
    if (up) s.tri(x0, sy, tipX, sy - 4, tipX - dir * 1, sy + 3, ch).tri(x0, sy + 2, tipX - dir * 2, sy + 3, x0 + dir * 2, sy + 4, ch);
    else s.tri(x0, sy, tipX, sy + 5, tipX - dir * 3, sy + 6, ch).tri(x0, sy, tipX, sy + 1, tipX, sy + 5, ch);
  }
}

function bat(up: boolean): string[] {
  const s = new Shape(21, 13);
  wings(s, 2.5, 6, 7, up, 'x');
  s.ellipse(10.5, 7, 3.4, 3.6, 'b');
  s.tri(7.5, 1.5, 7.5, 5.5, 10, 4.5, 'b').tri(13.5, 1.5, 13.5, 5.5, 11, 4.5, 'b');
  s.outline();
  return s.set(9, 6, 'W').set(12, 6, 'W').set(10, 9, 'W').set(11, 9, 'W').rows();
}

function vampireCat(up: boolean): string[] {
  const s = new Shape(23, 17);
  wings(s, 3, 9, 7, up, 'x');
  s.ellipse(11.5, 12.5, 4, 3, 'b'); // тельце
  s.ellipse(11.5, 7.5, 4.6, 3.8, 'b'); // голова
  s.tri(7, 1.5, 7.2, 6, 10.5, 4.5, 'b').tri(16, 1.5, 15.8, 6, 12.5, 4.5, 'b'); // ушки
  s.outline();
  s.set(8, 3, 'u').set(15, 3, 'u'); // ушки внутри
  return s.set(9, 7, 'W').set(14, 7, 'W').set(9, 8, 'u').set(14, 8, 'u').set(11, 10, 'W').set(12, 10, 'W').rows();
}

function vampireBunny(wingsOn: boolean, up: boolean): string[] {
  const s = new Shape(23, 21);
  if (wingsOn) wings(s, 3, 13, 7, up, 'x');
  s.ellipse(11.5, 16.5, 4, 3, 'b'); // тельце
  s.ellipse(11.5, 11.5, 4.4, 3.8, 'b'); // голова
  s.ellipse(9.5, 4.5, 1.4, 4.6, 'b').ellipse(13.5, 4.5, 1.4, 4.6, 'b'); // длинные ушки
  s.outline();
  s.rect(9, 2, 1, 5, 'u').rect(13, 2, 1, 5, 'u');
  return s.set(9, 11, 'W').set(14, 11, 'W').set(9, 12, 'u').set(14, 12, 'u').set(11, 14, 'W').set(12, 14, 'W').rows();
}

export const FORM_SPRITES = {
  bat1: def(bat(true)),
  bat2: def(bat(false)),
  cat1: def(vampireCat(true)),
  cat2: def(vampireCat(false)),
  /** Зайчик-вампир сначала прыгает (без крыльев), потом летит. */
  bunnyJump: def(vampireBunny(false, false)),
  bunny1: def(vampireBunny(true, true)),
  bunny2: def(vampireBunny(true, false)),
} satisfies Record<string, SpriteDef>;
export type FormSprite = keyof typeof FORM_SPRITES;

/** Иконки выбора у двери «кто пришел»: я (она сама), мама или папа, гость. */
export const WHO_ICONS = {
  /** Я — ее лицо: русые волосы, карие глаза, золотой ободок. */
  me: def(BODY.slice(0, 14).map((r) => r.slice(2, 17))),
  /** Костюм вампирши: плащ, черный снаружи и красный внутри. */
  costume: def(capeIcon()),
  /** Костюм ведьмы: шляпа (кнопка костюма, когда надет костюм вампирши: следующий — ведьма). */
  witch: def(WITCH_HAT_ICON()),
  /** Лазеры из глаз: глаз и фиолетово-черный луч. */
  laser: def(['..OOOOO........', '.OkkkkkO.......', 'OkkxxxkkO......', 'OkxuuuxkOxxxxxx', 'OkxuWuxkOuuuuuu', 'OkxuuuxkOxxxxxx', 'OkkxxxkkO......', '.OkkkkkO.......', '..OOOOO........']),
  /** Мама или папа: два больших силуэта-значка (не портреты). */
  parents: def(silhouettes(2)),
  /** Гость: один силуэт-значок с вопросиком. */
  guest: def(silhouettes(1)),
} satisfies Record<string, SpriteDef>;

function WITCH_HAT_ICON(): string[] {
  const c = new CharCanvas(16, 15);
  for (let y = 0; y < 11; y++) {
    const half = Math.floor(y / 2) + 1;
    c.rect(8 - half, y, half * 2, 1, 'b');
    c.set(8 - half - 1, y, 'O').set(8 + half, y, 'O');
  }
  c.rect(3, 8, 10, 2, 'u').set(8, 8, 'Y');
  c.rect(0, 11, 16, 2, 'b').rect(0, 13, 16, 1, 'O').set(0, 11, 'O').set(15, 11, 'O');
  return c.rows();
}

function capeIcon(): string[] {
  const c = new CharCanvas(16, 15);
  c.set(5, 0, 'O').set(10, 0, 'O');
  for (let y = 1; y < 14; y++) {
    const half = 2 + Math.floor(y / 2);
    c.rect(8 - half, y, half * 2, 1, 'b');
    c.set(8 - half - 1, y, 'O').set(8 + half, y, 'O');
    c.set(8 - half, y, 'r').set(8 + half - 1, y, 'r');
  }
  c.rect(0, 14, 16, 1, 'O');
  c.rect(6, 1, 4, 3, 'k').rect(7, 2, 2, 1, 'x');
  return c.rows();
}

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
