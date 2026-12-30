import { CharCanvas, type SpriteDef } from './grid';
import { FURN_PALETTE } from './home-objects';
import * as H from './dream-house';

// Дом мечты: клубнично-золотисто-радужный. Палитра домика плюс свои цвета
// (строчные буквы, чтобы не путать с общими): золото, фиолетовый, клубника, радуга.
export const DREAM_PALETTE = {
  ...FURN_PALETTE,
  g: '#D9A21E', // золото в тени
  q: '#FFE58A', // золото на свету
  u: '#9466D6', // фиолетовый
  i: '#E6D7F8', // светло-фиолетовый
  x: '#5E3B96', // темно-фиолетовый
  t: '#E8384F', // клубника
  f: '#F2575B', // радуга: красный
  h: '#7C86E8', // радуга: синий
  s: '#B8357E', // мыло: красно-фиолетовое
  k: '#7B4FC0', // фиолетовые блестки
} as const;

const def = (rows: string[]): SpriteDef => ({ rows, palette: DREAM_PALETTE });

/** Радуга сверху вниз (или слева направо). */
export const RAINBOW = ['f', 'R', 'Y', 'G', 'C', 'h', 'V'] as const;

/** Клубничка 9×10: листики, ягода, семечки. */
const STRAWBERRY = [
  '..OKOKO..',
  '.OKKKKKO.',
  'OtOKKKOtO',
  'OtttOtttO',
  'OtYttYttO',
  'OttttttYO',
  '.OtYtttO.',
  '.OttttYO.',
  '..OttO...',
  '...OO....',
];

/** Крошечная клубничка 3×3 для узоров на занавеске, полотенце, рамах. */
const TINY_BERRY = ['K.K', 'ttt', '.t.'];

/** Секретная дверь: фиолетовая, рама розовая. Клубнички на ней рисует сцена (их нажимают). */
function secretDoor(): string[] {
  const c = new CharCanvas(40, 58);
  c.box(0, 0, 40, 58, 'P'); // рама
  c.box(4, 4, 32, 54, 'u'); // полотно
  c.rect(7, 7, 26, 1, 'i');
  c.rect(7, 7, 1, 48, 'i');
  for (let x = 6; x < 36; x += 6) c.blit(TINY_BERRY, x, 1);
  c.disc(33, 29, 2, 2, 'Y'); // ручка
  c.set(32, 28, 'q');
  return c.rows();
}

/** Открытая дверь: полотно повернуто, за ним свет. */
function secretDoorOpen(): string[] {
  const c = new CharCanvas(40, 58);
  c.box(0, 0, 40, 58, 'P');
  c.rect(4, 4, 32, 54, 'q');
  c.rect(4, 4, 32, 4, 'W');
  c.box(4, 4, 7, 54, 'x'); // полотно ребром
  for (let x = 6; x < 36; x += 6) c.blit(TINY_BERRY, x, 1);
  return c.rows();
}

/** Дверь между комнатами: поменьше, тоже фиолетовая, с клубничкой. */
function roomDoor(): string[] {
  const c = new CharCanvas(22, 40);
  c.box(0, 0, 22, 40, 'P');
  c.box(3, 3, 16, 37, 'u');
  c.rect(5, 5, 12, 1, 'i');
  c.blit(TINY_BERRY, 9, 14);
  c.set(15, 24, 'Y').set(15, 23, 'q');
  return c.rows();
}

/** Шкаф: «утренний» с солнышком, «вечерний» с месяцем. Что внутри — секретик. */
function wardrobe(evening: boolean): string[] {
  const c = new CharCanvas(28, 46);
  const body = evening ? 'i' : 'W';
  c.box(0, 8, 28, 36, body);
  c.rect(13, 9, 2, 34, 'O'); // щель между дверцами
  c.rect(10, 24, 2, 4, 'Y').rect(16, 24, 2, 4, 'Y'); // золотые ручки
  c.box(2, 43, 4, 3, 'D').box(22, 43, 4, 3, 'D'); // ножки
  if (evening) {
    // месяц на табличке
    c.disc(14, 4.5, 6, 4.5, 'x');
    c.disc(13, 4.5, 3, 3, 'Y', 'Y');
    c.disc(14.5, 3.8, 2.2, 2.2, 'x', 'x');
  } else {
    // солнышко на табличке
    c.disc(14, 4.5, 6, 4.5, 'L');
    c.disc(14, 4.5, 2.6, 2.6, 'Y', 'R');
  }
  return c.rows();
}

/** Радужное окно в розовой раме с клубничками. */
function rainbowWindow(): string[] {
  const c = new CharCanvas(38, 32);
  c.box(0, 0, 38, 32, 'P');
  c.rect(1, 1, 36, 30, 'P');
  RAINBOW.forEach((ch, i) => c.rect(4, 4 + i * 3 + (i > 0 ? 1 : 0), 30, i === 0 ? 4 : 3, ch));
  c.rect(4, 4, 30, 1, 'O').rect(4, 27, 30, 1, 'O').rect(3, 4, 1, 24, 'O').rect(34, 4, 1, 24, 'O');
  c.rect(18, 4, 2, 24, 'P'); // переплет
  c.rect(4, 15, 30, 1, 'P');
  for (const [x, y] of [[0, 0], [35, 0], [0, 29], [35, 29], [17, 0], [17, 29]]) c.blit(TINY_BERRY, x, y);
  return c.rows();
}

/** Золотая занавеска с радужными снежинками. */
function goldCurtain(): string[] {
  const c = new CharCanvas(10, 40);
  c.box(0, 0, 10, 40, 'Y');
  for (let x = 3; x < 9; x += 3) c.rect(x, 1, 1, 38, 'g'); // складки
  const flakes: [number, number, string][] = [[2, 5, 'f'], [6, 11, 'C'], [2, 18, 'G'], [6, 25, 'V'], [2, 32, 'h'], [6, 35, 'R']];
  for (const [x, y, ch] of flakes) c.set(x, y, ch).set(x - 1, y, ch).set(x + 1, y, ch).set(x, y - 1, ch).set(x, y + 1, ch);
  return c.rows();
}

/** Зеркало-сердечко (лампочки вокруг рисует сцена: они мигают). */
function heartMirror(): string[] {
  const c = new CharCanvas(28, 25);
  for (let y = 0; y < 25; y++) {
    for (let x = 0; x < 28; x++) {
      const u = (x + 0.5 - 14) / 12.5;
      const v = (12 - (y + 0.5)) / 11.5;
      // сердечко: (u² + v² - 1)³ - u²v³ ≤ 0
      const f = (q: number, w: number) => (q * q + w * w - 1) ** 3 - q * q * w ** 3;
      if (f(u, v) > 0) continue;
      const near = f((x + 1.7 - 14) / 12.5, v) > 0 || f((x - 0.7 - 14) / 12.5, v) > 0 || f(u, (12 - (y + 1.7)) / 11.5) > 0 || f(u, (12 - (y - 0.7)) / 11.5) > 0;
      c.set(x, y, near ? 'P' : 'L');
    }
  }
  // контур
  const rows = c.rows();
  const out = new CharCanvas(28, 25);
  rows.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      if (ch === '.') return;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (rows[y + dy]?.[x + dx] ?? '.') === '.');
      out.set(x, y, edge ? 'O' : ch);
    }),
  );
  out.rect(8, 7, 2, 5, 'W').rect(10, 6, 2, 2, 'W'); // блик
  return out.rows();
}

/** Золотой самый пушистый ковер. */
function goldCarpet(): string[] {
  const c = new CharCanvas(72, 16);
  c.disc(36, 8, 35.5, 7.5, 'Y');
  c.disc(36, 8, 28, 4.5, 'q', 'Y');
  // пушистая бахрома: зубчики по краю
  for (let x = 4; x < 68; x += 3) c.set(x, (x * 7) % 3 === 0 ? 0 : 15, 'g');
  for (let x = 10; x < 62; x += 6) c.set(x, 8, 'g').set(x + 3, 6, 'g');
  return c.rows();
}

/** Личный фонарик хозяйки дома. */
function flashlight(): string[] {
  return [
    '.OOOOO.',
    'OqqqqqO',
    'OYYYYYO',
    '.OuuuO.',
    '.OuiuO.',
    '.OuuuO.',
    '.OuuuO.',
    '.OuuuO.',
    '.OxxxO.',
    '..OOO..',
  ];
}

// ---------- ванная ----------

/** Джакузи: снаружи радужная, внутри розовая, с пузырьками и цветами. */
function jacuzzi(): string[] {
  const c = new CharCanvas(54, 24);
  c.box(0, 4, 54, 18, 'f');
  for (let x = 1; x < 53; x++) c.rect(x, 5, 1, 16, RAINBOW[Math.floor((x - 1) / 7.5) % RAINBOW.length]);
  c.rect(0, 4, 54, 1, 'O');
  c.box(0, 2, 54, 4, 'P'); // розовый бортик
  c.rect(2, 3, 50, 1, 'W');
  c.box(4, 20, 6, 4, 'Y').box(44, 20, 6, 4, 'Y'); // золотые ножки
  // розовые пузырьки над бортиком
  for (const [x, y] of [[8, 0], [15, 1], [24, 0], [33, 1], [41, 0]]) c.disc(x, y + 1.5, 2, 1.6, 'P', 'O');
  // цветочки на бортике
  for (const x of [12, 30, 46]) c.set(x, 3, 'J').set(x - 1, 3, 'Y').set(x + 1, 3, 'Y');
  return c.rows();
}

/** Вода в джакузи (рисуется поверх Пушка, когда он купается). */
function jacuzziWater(): string[] {
  const c = new CharCanvas(54, 8);
  c.box(0, 2, 54, 6, 'P');
  c.rect(2, 3, 50, 1, 'W');
  for (const [x, y] of [[6, 0], [14, 1], [22, 0], [30, 1], [38, 0], [47, 1]]) c.disc(x, y + 1.5, 2, 1.6, 'W', 'P');
  return c.rows();
}

/** Золотой кран с клубничками. */
function goldTap(): string[] {
  return [
    '...OOO...',
    '..OqYgO..',
    'OOOOYOOOO',
    'OKtOYOtKO',
    '.OO.YO...',
    '....YO...',
    'OOOOYO...',
    'OqqYYO...',
    'OOOOOO...',
  ];
}

/** Золотая занавеска в ванной: розовые клубнички с зелеными листиками. */
function bathCurtain(): string[] {
  const c = new CharCanvas(16, 42);
  c.rect(0, 0, 16, 2, 'O');
  c.box(1, 1, 14, 41, 'Y');
  for (let x = 4; x < 15; x += 4) c.rect(x, 2, 1, 39, 'g');
  for (let y = 5; y < 38; y += 8) {
    c.set(4, y, 'K').set(5, y + 1, 'J').set(4, y + 1, 'J').set(4, y + 2, 'J');
    c.set(10, y + 4, 'K').set(11, y + 5, 'J').set(10, y + 5, 'J').set(10, y + 6, 'J');
  }
  return c.rows();
}

/** Золотой туалет. */
function goldToilet(lidUp = false): string[] {
  const c = new CharCanvas(12, 18);
  c.box(1, 1, 9, 7, 'Y'); // бачок
  c.box(6, 2, 2, 2, 'q');
  if (lidUp) c.box(1, 0, 9, 3, 'g');
  c.box(0, 8, 12, 3, 'q'); // сиденье
  c.box(2, 10, 8, 5, 'Y');
  c.box(1, 14, 10, 4, 'Y');
  c.rect(3, 11, 1, 3, 'g');
  return c.rows();
}

/** Розовое полотенце с клубничками и фиолетовыми полосками (на крючке). */
function towel(): string[] {
  const c = new CharCanvas(16, 24);
  c.rect(7, 0, 2, 3, 'Y'); // крючок
  c.box(0, 2, 16, 22, 'P');
  for (const y of [6, 18]) c.rect(1, y, 14, 2, 'u');
  c.blit(TINY_BERRY, 3, 10).blit(TINY_BERRY, 10, 12);
  c.rect(1, 22, 14, 1, 'J');
  return c.rows();
}

/** Радужная туалетная бумага с клубничками (на золотом держателе). */
function paperRoll(): string[] {
  const c = new CharCanvas(10, 10);
  c.rect(0, 0, 10, 2, 'Y');
  c.box(1, 2, 8, 8, 'W');
  RAINBOW.slice(0, 6).forEach((ch, i) => c.rect(2 + i, 3, 1, 6, ch));
  c.set(4, 5, 't').set(5, 5, 't').set(4, 4, 'K');
  return c.rows();
}

/** Полочка с клубничными вещами. */
function shelf(): string[] {
  const c = new CharCanvas(44, 4);
  c.box(0, 0, 44, 4, 'Y');
  c.rect(1, 1, 42, 1, 'q');
  return c.rows();
}

/** Клубничная зубная паста: розовый тюбик, крышечка-клубничка. */
function paste(capOn = true): string[] {
  const c = new CharCanvas(13, 7);
  c.box(0, 1, 9, 6, 'P');
  c.rect(1, 2, 7, 1, 'W');
  c.set(3, 4, 't').set(4, 4, 't').set(3, 3, 'K');
  if (capOn) c.box(9, 2, 4, 4, 't').set(10, 2, 'K').set(11, 2, 'K');
  else c.box(9, 3, 2, 2, 'W');
  return c.rows();
}

/** Щетка на подставке-клубничке. */
function brushStand(withBrush = true): string[] {
  const c = new CharCanvas(9, 16);
  if (withBrush) {
    c.box(3, 0, 3, 4, 'W'); // щетинка
    c.rect(4, 1, 1, 2, 'C');
    c.box(3, 3, 3, 8, 'u'); // ручка
  }
  c.blit(STRAWBERRY.slice(2), 0, 8);
  c.set(2, 7, 'K').set(4, 7, 'K').set(6, 7, 'K'); // листики из фоамирана
  return c.rows();
}

/** Брызгалка для рта: флакон-клубничка с бантиком и малиновыми сердечками. */
function mouthSpray(): string[] {
  return [
    '...OO....',
    '...OSO...',
    '..OOOO...',
    'OJO.OKKO.',
    '.OJOKKKO.',
    'OtttttttO',
    'OtJtttJtO',
    'OJJJtJJJO',
    'OtJtYtJtO',
    '.OttttYO.',
    '..OtttO..',
    '...OOO...',
  ];
}

/** Мыло: красно-фиолетовое с фиолетовыми блестками. */
function soap(): string[] {
  return ['.OOOOOOO.', 'OsssssssO', 'OskssWksO', 'OsWsksssO', '.OOOOOOO.'];
}

/** Золотой фонарь со звездочками. */
function lantern(): string[] {
  return [
    '....OO....',
    '...OYYO...',
    '.OOOOOOOO.',
    'OYgggggYO.',
    'OYqqYqqYO.',
    'OYqYYYqYO.',
    'OYqqYqqYO.',
    'OYqYqYqYO.',
    'OYgggggYO.',
    '.OOOOOOOO.',
    '...OYYO...',
    '....OO....',
  ].map((r) => r.slice(0, 10));
}

/** Маленькая щеточка-«снаряд» (щетка пуляется щеточками). */
const BRUSHLET = ['OOO', 'OWO', 'OCO', 'OuO', 'OuO', '.O.'];
/** Крышечка пасты, которая бьет по лбу. */
const CAP = ['.OKO.', 'OtttO', 'OtYtO', '.OOO.'];

// ---------- двор: площадка для котиков и питомцы Помадка ----------

/** Дополняет строки точками до одной ширины (рисовать по-человечески, без подсчета точек). */
const pad = (rows: string[]): string[] => {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, '.'));
};

/** Котик Помадка: розовый, с золотым колокольчиком на ошейнике. */
const PET_CAT = pad([
  '.O....O',
  'OPO..OPO',
  'OPPOOPPO',
  'OPPPPPPPO',
  'OPEPPEPPO...O',
  'OPPJPPPPO..OPO',
  '.OPPqPPOOOOPO',
  '.OPPPPPPPPPPO',
  '.OPWWPPPPPPPO',
  '.OPWWPPPPPPO',
  '.OPO.OPO.OPO',
  '.OO..OO..OO',
]);

/** Хомячок Помадка: рыженький, с розовым бантиком. */
const PET_HAMSTER = pad([
  '.OO.....OO',
  'OPRO.JJORPO',
  'ORRROJORRRO',
  'ORRRRRRRRRO',
  'OREWRRRREWRO',
  'ORRRPRRPRRRO',
  'ORRRRJJRRRRO',
  '.ORWWWWWWRO',
  '.ORWWWWWWRO',
  '..OROOOORO',
  '..OO....OO',
]);

/** Мышка-робот: серебристая, с антенкой и голубыми глазками. */
const PET_MOUSE = pad([
  '.....q',
  '.....O',
  '.OO.OSO.OO',
  'OSSOSSSOSSO',
  '.OSSSSSSSO',
  '.OSCSSSCSO',
  'OSSSSJSSSSO',
  '.OSSSSSSSO..O',
  '..OSqSSqSO.OO',
  '..OOOOOOOOO',
]);

/** Попугай: яркий, как Ара. Красная головка, желтая грудка, синие крылья. */
const PET_PARROT = pad([
  '...OOOO',
  '..OffffO',
  '.OfWEffO',
  '.OffffffO',
  '.OffffWWO',
  '..OfffWO',
  '..OYYYYO',
  '.OhYYYYhO',
  'OhhYYYYhhO',
  'OhhhYYhhhO',
  '.OhhhhhhO',
  '..OhhhhO',
  '...OffO',
  '...OffO',
  '...OOO',
]);

/** Хомячок-малыш Мяуня (выходит из вкусняшки). */
const MINI_HAMSTER = pad(['.O..O', 'ORRRRO', 'OEWREO', 'ORRPRO', '.OWWO', '..OO']);

/** Заводная золотая мышка с ключиком на спинке. */
const WINDUP_MOUSE = pad(['...Og.', '..OgO.', '.OqqqO.O', 'OEqqqqOO', 'OqqqqqO', '.OOOOO']);

/** Золотые розы без колючек: три розочки на зеленых стебельках. */
function goldRoses(): string[] {
  const c = new CharCanvas(22, 14);
  for (const x of [1, 8, 15]) {
    c.rect(x + 2, 5, 1, 9, 'K');
    c.set(x + 1, 9, 'G').set(x + 3, 11, 'G');
    c.disc(x + 2.5, 3, 3, 3, 'q');
    c.set(x + 2, 2, 'g').set(x + 3, 3, 'g').set(x + 2, 4, 'Y');
  }
  return c.rows();
}

/** Рама качелей: две золотые стойки и перекладина. */
function swingFrame(): string[] {
  const c = new CharCanvas(26, 32);
  c.box(0, 0, 26, 3, 'q');
  c.box(1, 2, 3, 30, 'g');
  c.box(22, 2, 3, 30, 'g');
  return c.rows();
}

/** Сиденье качелей: закрытое, с радужно-золотым мехом. */
function swingSeat(): string[] {
  const c = new CharCanvas(16, 7);
  c.box(0, 0, 16, 7, 'q');
  const fur = ['f', 'R', 'Y', 'G', 'C', 'h', 'V'];
  for (let x = 1; x < 15; x++) c.set(x, 1, fur[x % fur.length]).set(x, 5, x % 2 ? 'q' : 'Y');
  c.rect(1, 2, 14, 3, 'W');
  return c.rows();
}

/** Мягкая горка: лесенка слева, розовый скат вправо. */
function softSlide(): string[] {
  const c = new CharCanvas(34, 30);
  c.box(0, 0, 3, 30, 'g');
  c.box(8, 0, 3, 30, 'g');
  for (let y = 5; y < 30; y += 6) c.rect(2, y, 7, 2, 'q');
  c.box(0, 0, 14, 4, 'V');
  // широкий мягкий скат: розовые подушечки в полоску
  for (let i = 0; i < 23; i++) {
    const y = 1 + i;
    c.rect(11 + i, y, 1, 7, 'O');
    c.rect(11 + i, y + 1, 1, 5, i % 6 < 3 ? 'P' : 'W');
  }
  return c.rows();
}

/** Золотая жердочка попугая. */
function perch(): string[] {
  const c = new CharCanvas(20, 34);
  c.box(0, 0, 20, 3, 'q');
  c.box(8, 2, 4, 30, 'g');
  c.box(3, 31, 14, 3, 'q');
  return c.rows();
}

export const DREAM_SPRITES = {
  // вторая часть дома мечты (Кира, 28.12.2026)
  rainbowBed: def(H.rainbowBed()),
  bedHand: def(H.bedHand()),
  iceCream: def(H.iceCream()),
  crown: def(H.crown()),
  teddy: def(H.teddy()),
  cupcake: def(H.cupcake()),
  wardrobeMorningOpen: def(H.wardrobeOpen(false)),
  wardrobeEveningOpen: def(H.wardrobeOpen(true)),
  rainbowDoor: def(H.rainbowDoor()),
  signKitchen: def(H.sign('kitchen')),
  signMusic: def(H.sign('music')),
  signShops: def(H.sign('shops')),
  signGarage: def(H.sign('garage')),
  stove: def(H.stove()),
  pan: def(H.pan()),
  egg: def(H.egg()),
  fridge: def(H.fridge(false)),
  fridgeOpen: def(H.fridge(true)),
  cabbage: def(H.cabbage()),
  kitchenTable: def(H.kitchenTable()),
  teaDrop: def(H.teaDrop()),
  goldMic: def(H.goldMic()),
  goldGuitar: def(H.goldGuitar()),
  piano: def(H.piano()),
  flute: def(H.flute()),
  drum: def(H.drum()),
  bells: def(H.bells()),
  carWhite: def(H.car('white')),
  carRainbow: def(H.car('rainbow')),
  carGold: def(H.car('gold')),
  carRed: def(H.car('red')),
  carPurple: def(H.car('purple')),
  carBlack: def(H.car('black')),
  carGray: def(H.car('gray')),
  dreamCatcherShop: def(H.dreamCatcherShop()),
  shoeShop: def(H.shoeShop()),
  brushShop: def(H.brushShop()),
  dreamCatcher: def(H.dreamCatcher()),
  shoes: def(H.shoes()),
  eBrush: def(H.eBrush()),
  door: def(secretDoor()),
  doorOpen: def(secretDoorOpen()),
  strawberry: def(STRAWBERRY),
  roomDoor: def(roomDoor()),
  wardrobeMorning: def(wardrobe(false)),
  wardrobeEvening: def(wardrobe(true)),
  window: def(rainbowWindow()),
  curtain: def(goldCurtain()),
  mirror: def(heartMirror()),
  carpet: def(goldCarpet()),
  flashlight: def(flashlight()),
  jacuzzi: def(jacuzzi()),
  jacuzziWater: def(jacuzziWater()),
  tap: def(goldTap()),
  bathCurtain: def(bathCurtain()),
  toilet: def(goldToilet()),
  toiletLid: def(goldToilet(true)),
  towel: def(towel()),
  paper: def(paperRoll()),
  shelf: def(shelf()),
  paste: def(paste()),
  pasteOpen: def(paste(false)),
  brushStand: def(brushStand()),
  standEmpty: def(brushStand(false)),
  spray: def(mouthSpray()),
  soap: def(soap()),
  lantern: def(lantern()),
  brushlet: def(BRUSHLET),
  cap: def(CAP),
  petCat: def(PET_CAT),
  petHamster: def(PET_HAMSTER),
  petMouse: def(PET_MOUSE),
  petParrot: def(PET_PARROT),
  miniHamster: def(MINI_HAMSTER),
  windupMouse: def(WINDUP_MOUSE),
  roses: def(goldRoses()),
  swingFrame: def(swingFrame()),
  swingSeat: def(swingSeat()),
  slide: def(softSlide()),
  perch: def(perch()),
} as const;

export type DreamSpriteId = keyof typeof DREAM_SPRITES;

// ---------- иконки кнопок (на круглой подложке 22×22) ----------

export const DREAM_ICONS = {
  /** Вход в дом мечты: фиолетовая дверь с клубничкой. */
  door: def([
    'OOOOOOOOOOOO',
    'OPPPPPPPPPPO',
    'OPOOOOOOOOPO',
    'OPOuuuuuuOPO',
    'OPOuiiiiuOPO',
    'OPOuKOKuuOPO',
    'OPOutttuuOPO',
    'OPOuttuuuOPO',
    'OPOuuuuuuOPO',
    'OPOuuuuYqOPO',
    'OPOuuuuuuOPO',
    'OPOuuuuuuOPO',
    'OPOuuuuuuOPO',
    'OOOOOOOOOOOO',
  ]),
  /** Прыскалка: комната станет прозрачной. */
  spray: def([
    '..OOOOO...',
    '..OuuuOOO.',
    '..OuuuO...',
    '..OOOOO...',
    '...OuO....',
    '..OiiiO.C.',
    '.OiiiiiO.C',
    '.OiiiiiO..',
    '.OuuuuuO.C',
    '.OuuuuuO..',
    '.OuuuuuO..',
    '..OOOOO...',
  ]),
  /** Щелчок пальцами: искорки у руки. */
  snap: def([
    'Y......Y......',
    '.Y....Y.......',
    '...OO.........',
    '..OWWO.OO.....',
    '..OWWOOWWO....',
    '..OWWWOWWO....',
    '.OOWWWWWWO.Y..',
    'OWWOWWWWWO..Y.',
    'OWWWWWWWWO....',
    '.OWWWWWWO.....',
    '..OWWWWWO.....',
    '...OOOOO......',
  ]),
  /** Хлопок ладошками: цвета вернутся. */
  clap: def([
    '.Y..........Y.',
    '..Y........Y..',
    '....OO..OO....',
    '...OWWOOWWO...',
    '...OWWOOWWO...',
    '..OWWWOOWWWO..',
    '..OWWWOOWWWO..',
    '..OWWWOOWWWO..',
    '...OWWOOWWO...',
    '...OWWOOWWO...',
    '....OOOOOO....',
  ]),
} as const;
