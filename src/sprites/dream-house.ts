import { CharCanvas } from './grid';

// Дом мечты, вторая часть (Кира, 28.12.2026): радужная спальня с кроватью и рукой,
// открытые шкафы, радужная кухня, радужная музыкальная комната, золотой коридор,
// выбор машинок и магазины (ловцы снов, ботиночки, электрощетки с насадками).
// Здесь только сетки; палитра — DREAM_PALETTE (sprites/dream.ts).
// Буквы палитры: O контур, W белый, P розовый, J малиновый, Y/q/g золото, u/i/x фиолетовые,
// f R Y G C h V — радуга, E почти черный, S серый, L голубоватый, D/B дерево, K/G зелень, t клубника.

const RB = ['f', 'R', 'Y', 'G', 'C', 'h', 'V'] as const;

/** Радужная кровать: золотые спинки, розовая подушка, радужное одеяло. */
export function rainbowBed(): string[] {
  const c = new CharCanvas(42, 22);
  c.box(0, 2, 5, 20, 'Y').rect(1, 3, 3, 1, 'q'); // изголовье
  c.box(37, 8, 5, 14, 'Y').rect(38, 9, 3, 1, 'q'); // изножье
  c.box(4, 11, 34, 5, 'W'); // матрас
  c.box(5, 7, 10, 6, 'P').rect(6, 8, 8, 1, 'W'); // подушка
  // одеяло: радужные полоски поперек
  c.rect(14, 9, 24, 8, 'O');
  for (let x = 15; x < 37; x++) c.rect(x, 10, 1, 6, RB[Math.floor((x - 15) / 3) % RB.length]);
  c.box(4, 16, 34, 4, 'g');
  return c.rows();
}

/** Добрая рука из кровати: розовая перчатка с сердечком, золотой манжет. Не ползает — только дает. */
export function bedHand(): string[] {
  const c = new CharCanvas(12, 16);
  c.box(3, 9, 6, 7, 'Y').rect(4, 10, 4, 1, 'q'); // манжет
  c.box(1, 2, 10, 9, 'P'); // ладошка
  c.box(0, 4, 3, 5, 'P'); // большой палец
  for (const x of [2, 4, 6, 8]) c.box(x, 0, 3, 4, 'P'); // пальчики
  c.rect(0, 4, 1, 1, '.');
  c.set(5, 5, 'J').set(7, 5, 'J').rect(5, 6, 3, 1, 'J').set(6, 7, 'J'); // сердечко на ладошке
  return c.rows();
}

/** Что рука может дать (по кругу): мороженое, корона, мишка, пирожное, звездочка. */
export function iceCream(): string[] {
  const c = new CharCanvas(9, 12);
  c.disc(4.5, 3.5, 4, 3.5, 'P').set(3, 2, 'W').set(6, 3, 'f');
  for (let y = 6; y < 12; y++) {
    const half = Math.max(0, 3 - Math.floor((y - 6) / 2));
    c.rect(4 - half, y, half * 2 + 1, 1, 'B');
    c.set(4 - half - 1, y, 'O').set(4 + half + 1, y, 'O');
  }
  return c.rows();
}

export function crown(): string[] {
  const c = new CharCanvas(11, 8);
  c.box(0, 3, 11, 5, 'Y');
  for (const x of [0, 4, 8]) c.box(x, 0, 3, 4, 'Y');
  c.set(1, 1, 'q').set(5, 1, 'q').set(9, 1, 'q').set(5, 5, 'J').set(2, 5, 'C').set(8, 5, 'G');
  return c.rows();
}

export function teddy(): string[] {
  const c = new CharCanvas(11, 11);
  c.disc(2, 2, 2, 2, 'B').disc(8.5, 2, 2, 2, 'B');
  c.disc(5.5, 4.5, 4, 3.5, 'B').disc(5.5, 9, 4, 2.5, 'B');
  c.set(4, 4, 'O').set(7, 4, 'O').set(5, 6, 'D').set(6, 6, 'D');
  return c.rows();
}

export function cupcake(): string[] {
  const c = new CharCanvas(10, 10);
  c.disc(5, 3.5, 4.5, 3.5, 'P').set(5, 0, 't').set(3, 3, 'W').set(7, 2, 'C');
  c.box(1, 6, 8, 4, 'Y').set(3, 7, 'g').set(6, 7, 'g');
  return c.rows();
}

/** Открытый шкаф: дверцы распахнуты, внутри — платья и ободки или пижамы (секретик). */
export function wardrobeOpen(evening: boolean): string[] {
  const c = new CharCanvas(28, 46);
  const body = evening ? 'i' : 'W';
  c.box(0, 8, 28, 36, body);
  c.box(3, 10, 22, 32, evening ? 'x' : 'V'); // внутри
  c.rect(4, 13, 20, 1, 'g'); // золотая перекладина
  c.rect(0, 9, 3, 34, body).rect(25, 9, 3, 34, body); // распахнутые дверцы (торцы)
  c.set(1, 26, 'Y').set(26, 26, 'Y');
  c.box(2, 43, 4, 3, 'D').box(22, 43, 4, 3, 'D');
  if (evening) {
    // лучшие пижамы стопкой; какие — секретик (знак вопроса)
    c.box(5, 30, 18, 4, 'P').box(5, 33, 18, 4, 'u').box(5, 36, 18, 4, 'C');
    c.blit(['.OOO.', 'O...O', '...O.', '..O..', '.....', '..O..'], 11, 18);
    c.disc(14, 4.5, 6, 4.5, 'x').set(12, 3, 'Y').set(13, 3, 'Y').set(12, 4, 'Y').set(12, 5, 'Y').set(13, 6, 'Y');
  } else {
    // платья на вешалках
    const dress = (x: number, ch: string) => {
      c.set(x + 2, 13, 'O').rect(x + 1, 14, 3, 3, ch).rect(x, 17, 5, 8, ch);
      c.set(x - 1, 18, 'O').set(x + 5, 18, 'O');
    };
    dress(5, 'u');
    dress(11, 'P');
    dress(17, 'h');
    // ободки и маски-очки с дырочками на полочке
    c.rect(4, 31, 20, 1, 'g');
    c.disc(8, 34.5, 3, 2, 'Y', 'O').rect(7, 34, 3, 2, 'V');
    c.disc(15, 34.5, 3, 2, 'P', 'O').rect(14, 34, 3, 2, 'V');
    c.rect(19, 35, 5, 3, 'O').set(20, 36, 'W').set(22, 36, 'W'); // маска-очки
    c.disc(14, 4.5, 6, 4.5, 'Y').set(14, 4, 'q');
  }
  return c.rows();
}

// ---------- золотой коридор ----------

/** Радужная дверь музыкальной комнаты. */
export function rainbowDoor(): string[] {
  const c = new CharCanvas(22, 40);
  c.box(0, 0, 22, 40, 'Y');
  c.rect(3, 3, 16, 37, 'O');
  for (let x = 4; x < 18; x++) c.rect(x, 4, 1, 36, RB[Math.floor((x - 4) / 2) % RB.length]);
  c.set(15, 24, 'q').set(15, 23, 'W');
  return c.rows();
}

/** Табличка над дверью: кастрюлька, нотка или машинка. */
export function sign(kind: 'kitchen' | 'music' | 'shops' | 'garage'): string[] {
  const c = new CharCanvas(14, 10);
  c.box(0, 0, 14, 10, 'q');
  if (kind === 'kitchen') c.box(3, 4, 7, 4, 'E').rect(10, 5, 3, 1, 'D').rect(4, 3, 5, 1, 'O');
  if (kind === 'music') c.rect(8, 2, 1, 5, 'O').rect(9, 2, 2, 1, 'O').disc(6.5, 7, 2, 1.5, 'u');
  if (kind === 'shops') c.box(3, 5, 8, 3, 'P').box(3, 2, 3, 4, 'P'); // ботиночек
  if (kind === 'garage') c.box(2, 3, 10, 4, 'f').box(4, 1, 6, 3, 'L').set(4, 7, 'E').set(9, 7, 'E');
  return c.rows();
}

// ---------- радужная кухня ----------

export function stove(): string[] {
  const c = new CharCanvas(26, 28);
  c.box(0, 0, 26, 28, 'W');
  c.rect(1, 1, 24, 4, 'E');
  c.disc(7, 3, 3, 1.5, 'S').disc(18, 3, 3, 1.5, 'S');
  for (let y = 6; y < 27; y++) c.rect(1, y, 24, 1, RB[Math.floor((y - 6) / 3) % RB.length]);
  c.box(4, 10, 18, 12, 'L').rect(6, 12, 14, 1, 'W'); // окошко духовки
  c.rect(8, 8, 10, 1, 'Y'); // золотая ручка
  return c.rows();
}

export function pan(): string[] {
  const c = new CharCanvas(18, 5);
  c.box(0, 0, 11, 5, 'E').rect(1, 1, 9, 1, 'S');
  c.box(10, 1, 8, 3, 'D');
  return c.rows();
}

export function egg(): string[] {
  const c = new CharCanvas(9, 7);
  c.disc(4.5, 3.5, 4.5, 3.5, 'W').disc(4.5, 3.5, 1.8, 1.6, 'Y').set(4, 3, 'q');
  return c.rows();
}

export function fridge(open: boolean): string[] {
  const c = new CharCanvas(22, 44);
  c.box(0, 0, 22, 44, 'W');
  if (!open) {
    for (let y = 1; y < 43; y++) c.rect(1, y, 20, 1, RB[Math.floor((y - 1) / 6) % RB.length]);
    c.rect(1, 15, 20, 1, 'O'); // морозилка сверху
    c.rect(17, 6, 2, 6, 'Y').rect(17, 20, 2, 10, 'Y');
  } else {
    c.box(1, 1, 20, 42, 'L');
    for (const y of [12, 22, 32]) c.rect(2, y, 18, 1, 'S');
    // клубника, капуста, молоко, тортик
    c.disc(5.5, 9, 2.5, 2.5, 't').set(5, 6, 'G');
    c.disc(14.5, 9, 3, 2.5, 'G').set(14, 8, 'K').set(15, 10, 'K');
    c.box(4, 15, 5, 7, 'W').rect(5, 16, 3, 1, 'C');
    c.box(11, 17, 8, 5, 'P').rect(12, 17, 6, 1, 'W').set(15, 15, 't');
    c.box(4, 25, 13, 6, 'Y').rect(5, 26, 11, 1, 'q');
  }
  return c.rows();
}

export function cabbage(): string[] {
  const c = new CharCanvas(9, 8);
  c.disc(4.5, 4, 4.5, 4, 'G').set(3, 3, 'K').set(5, 5, 'K').set(6, 2, 'K').set(4, 6, 'K');
  return c.rows();
}

/** Стол с чашками и тортиком. */
export function kitchenTable(): string[] {
  const c = new CharCanvas(40, 22);
  c.box(0, 8, 40, 4, 'P').rect(1, 9, 38, 1, 'W'); // скатерть
  c.box(3, 11, 3, 11, 'Y').box(34, 11, 3, 11, 'Y');
  c.box(4, 3, 6, 6, 'W').rect(5, 4, 4, 1, 'R').set(10, 5, 'O').set(10, 6, 'O'); // чашка
  c.box(28, 3, 6, 6, 'W').rect(29, 4, 4, 1, 'G').set(34, 5, 'O').set(34, 6, 'O'); // чашка
  c.box(14, 2, 11, 7, 'P').rect(15, 2, 9, 1, 'W').set(19, 0, 't').set(19, 1, 'O'); // тортик
  return c.rows();
}

/** Капля чая (летит в маму или папу). */
export function teaDrop(): string[] {
  const c = new CharCanvas(5, 7);
  c.set(2, 0, 'O').rect(1, 1, 3, 1, 'O').set(2, 1, 'R').disc(2.5, 4.5, 2.5, 2.5, 'R').set(1, 4, 'W');
  return c.rows();
}

// ---------- радужная музыкальная комната ----------

export function goldMic(): string[] {
  const c = new CharCanvas(10, 34);
  c.disc(5, 4, 4, 4, 'Y').set(4, 2, 'q').set(6, 3, 'q').set(3, 4, 'g').set(5, 5, 'g');
  c.box(3, 7, 4, 4, 'g');
  c.box(4, 10, 2, 21, 'g');
  c.box(0, 30, 10, 4, 'Y');
  return c.rows();
}

export function goldGuitar(): string[] {
  const c = new CharCanvas(16, 34);
  c.box(6, 0, 4, 4, 'g');
  c.box(7, 3, 2, 16, 'g');
  c.disc(8, 21, 6, 4.5, 'Y').disc(8, 28, 7.5, 5.5, 'Y');
  c.disc(8, 24, 2, 2, 'E');
  c.rect(5, 30, 6, 1, 'g');
  for (let y = 4; y < 18; y++) c.set(8, y, 'q'); // струна по грифу
  return c.rows();
}

/** Пианино: золотой корпус, радужные клавиши-полоски над белыми. */
export function piano(): string[] {
  const c = new CharCanvas(42, 30);
  c.box(0, 0, 42, 20, 'Y').rect(1, 1, 40, 1, 'q');
  for (let x = 2; x < 40; x++) c.rect(x, 4, 1, 3, RB[Math.floor((x - 2) / 5) % RB.length]);
  c.box(0, 12, 42, 7, 'W');
  for (let x = 3; x < 41; x += 3) c.rect(x, 13, 1, 5, 'O');
  for (let x = 4; x < 40; x += 6) c.rect(x, 13, 2, 3, 'E');
  c.box(2, 19, 4, 11, 'g').box(36, 19, 4, 11, 'g');
  return c.rows();
}

/** Золотая дудка. */
export function flute(): string[] {
  const c = new CharCanvas(22, 5);
  c.box(0, 0, 22, 5, 'Y').rect(1, 1, 20, 1, 'q');
  for (const x of [6, 10, 14, 18]) c.set(x, 2, 'O');
  return c.rows();
}

/** Барабан с розовыми наклейками-сердечками. */
export function drum(): string[] {
  const c = new CharCanvas(20, 16);
  c.disc(10, 3, 9.5, 3, 'W');
  c.rect(0, 3, 20, 10, 'O').rect(1, 4, 18, 8, 'Y');
  c.disc(10, 13, 9.5, 3, 'g');
  c.rect(1, 4, 18, 8, 'Y');
  for (const x of [4, 13]) c.set(x, 6, 'P').set(x + 2, 6, 'P').rect(x, 7, 3, 1, 'P').set(x + 1, 8, 'P');
  return c.rows();
}

export function bells(): string[] {
  const c = new CharCanvas(20, 12);
  c.rect(0, 0, 20, 1, 'g');
  for (const x of [1, 8, 15]) {
    c.set(x + 2, 1, 'g').set(x + 2, 2, 'g');
    c.disc(x + 2.5, 7, 2.5, 3.5, 'Y').set(x + 2, 6, 'q').set(x + 2, 11, 'O');
  }
  return c.rows();
}

// ---------- машинки и магазины ----------

export type CarColor = 'white' | 'rainbow' | 'gold' | 'red' | 'purple' | 'black' | 'gray';
export const CAR_COLORS: CarColor[] = ['white', 'rainbow', 'gold', 'red', 'purple', 'black', 'gray'];
const CAR_FILL: Record<Exclude<CarColor, 'rainbow'>, string> = { white: 'W', gold: 'Y', red: 'f', purple: 'u', black: 'E', gray: 'S' };

export function car(color: CarColor): string[] {
  const c = new CharCanvas(26, 13);
  const fill = color === 'rainbow' ? 'W' : CAR_FILL[color];
  c.box(0, 5, 26, 6, fill);
  c.box(5, 0, 15, 6, fill);
  c.box(7, 1, 5, 4, 'L').box(13, 1, 5, 4, 'L');
  if (color === 'rainbow') for (let x = 1; x < 25; x++) c.rect(x, 6, 1, 4, RB[Math.floor((x - 1) / 4) % RB.length]);
  if (color === 'gold') c.rect(1, 6, 24, 1, 'q');
  c.disc(6, 10.5, 2.5, 2.5, 'E').disc(19, 10.5, 2.5, 2.5, 'E');
  c.set(6, 10, 'S').set(19, 10, 'S');
  c.set(24, 7, 'q');
  return c.rows();
}

/** Ларек: полосатый навес, прилавок, на витрине товары. */
function booth(awning: [string, string], drawGoods: (c: CharCanvas) => void): string[] {
  const c = new CharCanvas(40, 44);
  c.rect(2, 6, 2, 38, 'D').rect(36, 6, 2, 38, 'D'); // стойки
  c.rect(0, 0, 40, 9, 'O');
  for (let x = 1; x < 39; x++) c.rect(x, 1, 1, 6, Math.floor((x - 1) / 4) % 2 ? awning[1] : awning[0]);
  for (let x = 1; x < 39; x += 4) c.set(x + 1, 8, 'O').set(x + 2, 8, 'O');
  c.box(0, 30, 40, 14, 'B').rect(1, 31, 38, 1, 'W');
  drawGoods(c);
  return c.rows();
}

export function dreamCatcherShop(): string[] {
  return booth(['u', 'i'], (c) => {
    for (const [x, ch] of [[9, 'P'], [20, 'Y'], [31, 'C']] as const) {
      c.set(x, 9, 'O').set(x, 10, 'O');
      c.disc(x + 0.5, 15, 4, 4, ch);
      c.disc(x + 0.5, 15, 2.5, 2.5, 'W');
      c.set(x, 15, ch);
      c.rect(x - 2, 19, 1, 6, 'W').rect(x, 19, 1, 8, 'O').rect(x + 2, 19, 1, 6, 'W');
      c.set(x - 2, 25, 'V').set(x, 27, 'P').set(x + 2, 25, 'V');
    }
  });
}

export function shoeShop(): string[] {
  return booth(['P', 'W'], (c) => {
    c.rect(4, 19, 32, 1, 'g');
    const shoe = (x: number, y: number, ch: string) => c.box(x, y, 7, 4, ch).box(x, y - 3, 3, 4, ch);
    shoe(6, 15, 'u');
    shoe(17, 15, 'P');
    shoe(28, 15, 'Y');
    shoe(6, 26, 'f');
    shoe(17, 26, 'C');
    shoe(28, 26, 'W');
  });
}

export function brushShop(): string[] {
  return booth(['C', 'W'], (c) => {
    // электрощетки: розовенькая, фиолетовенькая, голубая; рядом насадки
    for (const [x, ch] of [[7, 'P'], [14, 'u'], [21, 'C']] as const) {
      c.box(x, 14, 4, 16, ch).box(x + 1, 10, 2, 5, 'W');
      c.set(x + 1, 22, 'W');
    }
    for (const [x, ch] of [[28, 'P'], [32, 'u']] as const) {
      c.box(x, 22, 3, 8, 'W').set(x + 1, 21, ch).set(x + 1, 20, ch);
    }
  });
}

export function dreamCatcher(): string[] {
  const c = new CharCanvas(9, 15);
  c.disc(4.5, 4.5, 4.5, 4.5, 'u').disc(4.5, 4.5, 3, 3, 'W').set(4, 4, 'u');
  c.rect(2, 9, 1, 5, 'P').rect(4, 9, 1, 6, 'O').rect(6, 9, 1, 5, 'P');
  return c.rows();
}

export function shoes(): string[] {
  const c = new CharCanvas(17, 7);
  const shoe = (x: number) => c.box(x, 3, 8, 4, 'u').box(x, 0, 3, 4, 'u').set(x + 4, 4, 'Y');
  shoe(0);
  shoe(9);
  return c.rows();
}

export function eBrush(): string[] {
  const c = new CharCanvas(5, 18);
  c.box(0, 5, 5, 13, 'P').box(1, 0, 3, 6, 'W').set(2, 1, 'C').set(2, 12, 'W').set(2, 9, 'Y');
  return c.rows();
}
