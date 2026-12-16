import { CharCanvas, type SpriteDef } from './grid';
import { FURN_PALETTE } from './home-objects';

// Кафе Драгоценного Алмазика и мини-мир (идеи Киры 08.12 и 10.12.2026).
// Палитра домика плюс свои цвета строчными буквами.
export const MINI_PALETTE = {
  ...FURN_PALETTE,
  a: '#47355F', // шерстка Алмазика: черно-фиолетовая
  b: '#6B4C8F', // фиолетовый отлив шерстки
  e: '#0B0A0F', // глазки только черные
  g: '#D9A21E', // золото в тени
  q: '#FFE58A', // золото на свету
  p: '#FF6FAE', // розовые алмазы
  u: '#9466D6', // фиолетовый
  x: '#5E3B96', // темно-фиолетовый
  t: '#F2E3C6', // плитка кафе
  // радужные пятнышки Шипелки (идеи Киры 06.12): красные, желтые, оранжевые, зеленые, синие, голубые, фиолетовые, розовые
  h: '#EE4B3E',
  i: '#FFF06A',
  j: '#FF9A2E',
  k: '#45C46B',
  l: '#3D6FE0',
  m: '#6FD0F5',
} as const;

const def = (rows: string[]): SpriteDef => ({ rows, palette: MINI_PALETTE });

/** Симметричная сетка: пишем левую половину с серединой, правая — зеркало. */
const mirror = (half: string[]) => half.map((h) => h + [...h.slice(0, -1)].reverse().join(''));

/**
 * Драгоценный Алмазик 13×12: меньше Пушка, кругленький как пуфик, шерстка черно-фиолетовая,
 * глазки черные. Платье с золотой юбкой и розовыми алмазами, на голове золото-радужное украшение.
 */
const ALMAZIK = mirror([
  '.....qJ',
  '.OO..gC',
  'ObbOOOO',
  'Obaaaaa',
  'Oaeeaaa',
  'Oaeeaaa',
  'OaaaaaJ',
  'Ogggqgg',
  'Ogpgggp',
  'Oggpggg',
  '.Oggqgg',
  '..OqqOO',
]);

/** Он пискнул: глазки зажмурены, ротик открыт. */
const ALMAZIK_SQUEAK = ALMAZIK.map((row, i) => {
  if (i === 4) return row.replace(/ee/g, 'aa');
  if (i === 5) return row.replace(/ee/g, 'OO');
  if (i === 6) return 'OaaaaaOaaaaaO';
  return row;
});

/** Копия поменьше 9×8: появляется у него на голове, когда он пищит. */
const COPY = [
  '...qJq...',
  'ObOOOOObO',
  'OaaaaaaaO',
  'OeaaaaaeO',
  'OaaaJaaaO',
  'OgpgggpgO',
  'OgggpgggO',
  '.OqO.OqO.',
];

/** Еще меньшая копия 5×5. */
const TINY = ['.qJq.', 'OaaaO', 'OeaeO', 'OgpgO', '.O.O.'];

/** Обводит заливку контуром 'O' снаружи (для фигур, собранных из кругов). */
function outlined(c: CharCanvas): string[] {
  const rows = c.rows();
  const h = rows.length;
  const w = rows[0].length;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : rows[y][x]);
  return rows.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== '.') return ch;
        const near = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].some((n) => n !== '.' && n !== 'O');
        return near ? 'O' : '.';
      })
      .join(''),
  );
}

/** Змейка Шипелка 26×12: зеленая, волной, с пятнышками, глазками и язычком. */
/** Изгиб тела Шипелки: высота середины тела в столбике x. */
const snakeY = (x: number) => 8 + Math.round(Math.sin(x / 2.6) * 1.6);

/** Змейка-королева Шипелка: золотая (пятнышки рисуются отдельным слоем, см. snakeSpots). */
function snake(tongue: boolean): string[] {
  const c = new CharCanvas(26, 12);
  for (let x = 1; x <= 18; x++) {
    const y = snakeY(x);
    const r = x < 4 ? 1 : 1.6;
    for (let j = -2; j <= 2; j++) for (let i = -1; i <= 1; i++) if (Math.hypot(i, j) <= r) c.set(x + i, y + j, j === -2 ? 'q' : 'g');
  }
  // шейка вверх к голове
  c.rect(18, 5, 3, 4, 'g');
  // голова
  for (let y = 0; y < 12; y++) for (let x = 0; x < 26; x++) if (Math.hypot((x + 0.5 - 21) / 3.6, (y + 0.5 - 4) / 2.6) <= 1) c.set(x, y, 'g');
  c.set(19, 2, 'q').set(20, 2, 'q');
  c.set(20, 3, 'E').set(23, 3, 'E');
  c.set(21, 6, 'O').set(22, 6, 'O');
  const rows = outlined(c);
  if (!tongue) return rows;
  // язычок «ш-ш»
  const t = new CharCanvas(26, 12);
  t.blit(rows, 0, 0);
  t.set(25, 5, 'p').set(25, 6, 'p');
  return t.rows();
}

/**
 * Радужные пятнышки Шипелки: отдельный слой поверх тела (в одном спрайте столько цветов
 * не помещается в правило «не больше 9»). Тот же размер, что у snake.
 */
function snakeSpots(): string[] {
  const c = new CharCanvas(26, 12);
  const colors = ['h', 'i', 'j', 'k', 'l', 'm', 'u', 'p'];
  [3, 5, 7, 9, 11, 13, 15, 17].forEach((x, n) => c.set(x, snakeY(x) + (n % 2 ? 1 : 0), colors[n]));
  // два пятнышка на голове
  c.set(22, 1, 'p').set(18, 4, 'k');
  return c.rows();
}

/** Большая дверь из кафе в «Пики Пушок»: деревянная, полукругом сверху, с вывеской-алмазиком. */
function bigDoor(): string[] {
  const c = new CharCanvas(28, 48);
  c.disc(14, 13, 14, 13, 'D');
  c.rect(0, 13, 28, 35, 'O');
  c.rect(1, 13, 26, 35, 'D');
  c.disc(14, 13, 11, 10, 'B');
  c.rect(4, 13, 20, 35, 'B');
  c.rect(13, 4, 2, 44, 'D');
  c.disc(22, 30, 2, 2, 'Y');
  c.set(21, 29, 'q');
  // вывеска: розовый алмаз
  c.blit(['..O..', '.OpO.', 'OpqpO', '.OpO.', '..O..'], 6, 20);
  return c.rows();
}

/** Маленькая дверка в форме полуовала (мини-мир). */
function miniDoor(open: boolean): string[] {
  const c = new CharCanvas(14, 12);
  const inner = open ? 'q' : 'u';
  c.disc(7, 8, 7, 8, 'g');
  c.rect(0, 8, 14, 4, 'O').rect(1, 8, 12, 3, 'g');
  c.disc(7, 8, 5, 6, inner);
  c.rect(2, 8, 10, 3, inner);
  if (open) c.rect(4, 5, 6, 1, 'W');
  else c.set(9, 8, 'q');
  return c.rows();
}

/** Столик кафе 22×14. tilt: столешница наискосок (перекосяк). */
function cafeTable(tilt: boolean): string[] {
  const c = new CharCanvas(22, 14);
  if (tilt) {
    c.line(0, 6, 21, 1, 'O').line(0, 7, 21, 2, 'J').line(0, 8, 21, 3, 'J').line(0, 9, 21, 4, 'O');
    c.rect(6, 7, 2, 7, 'D').rect(15, 5, 2, 9, 'D');
  } else {
    c.box(0, 0, 22, 4, 'J');
    c.rect(2, 1, 1, 1, 'W').rect(7, 1, 1, 1, 'W').rect(12, 1, 1, 1, 'W').rect(17, 1, 1, 1, 'W');
    c.rect(10, 4, 2, 9, 'D').rect(6, 13, 10, 1, 'D');
  }
  return c.rows();
}

/** Столик кверху ножками. */
function tableUpside(): string[] {
  const c = new CharCanvas(22, 12);
  c.rect(10, 0, 2, 8, 'D').rect(6, 0, 10, 1, 'D');
  c.box(0, 8, 22, 4, 'J');
  return c.rows();
}

/** Кетчуп вверх ногами (приклеен к потолку). */
const KETCHUP = ['.OOO.', '.OWO.', 'OOOOO', 'ONNNO', 'ONWNO', 'ONNNO', 'ONNNO', '.OOO.'];

export const MINI_SPRITES = {
  almazik: def(ALMAZIK),
  almazikSqueak: def(ALMAZIK_SQUEAK),
  copy: def(COPY),
  tiny: def(TINY),
  snake: def(snake(false)),
  snakeHiss: def(snake(true)),
  snakeSpots: def(snakeSpots()),
  bigDoor: def(bigDoor()),
  miniDoor: def(miniDoor(false)),
  miniDoorOpen: def(miniDoor(true)),
  table: def(cafeTable(false)),
  tableTilt: def(cafeTable(true)),
  tableUpside: def(tableUpside()),
  ketchup: def(KETCHUP),
  cup: def(['OOOO.', 'OWWOO', 'OWWO.', '.OO..']),
  plate: def(['.OOOOO.', 'OWSSSWO', '.OOOOO.']),
  /** Капля кетчупа. */
  drop: def(['.N.', 'NNN', '.N.']),
  /** Клеточка-вход в мир еще меньше: появляется, когда кто-то пискнет. */
  cell: def(['OOOOOOO', 'OqgqgqO', 'OgxuxgO', 'OqupuqO', 'OgxuxgO', 'OqgqgqO', 'OOOOOOO']),
  /** Картинка на стене домика: кафе Алмазика (тап = туда). */
  picture: def(
    new CharCanvas(20, 17)
      .box(0, 0, 20, 17, 'g')
      .rect(2, 2, 16, 13, 't')
      .rect(2, 2, 16, 3, 'p')
      .blit(COPY, 6, 7)
      .rows(),
  ),
} as const;

export const MINI_ICONS = {
  /** Меню мини-мира: три полоски. */
  menu: def(['OOOOOOOOOO', 'OuuuuuuuuO', 'OOOOOOOOOO', '..........', 'OOOOOOOOOO', 'OuuuuuuuuO', 'OOOOOOOOOO', '..........', 'OOOOOOOOOO', 'OuuuuuuuuO', 'OOOOOOOOOO']),
  /** Меню одежды: вешалка. */
  hanger: def(['....OO....', '...O..O...', '......O...', '.....O....', '...OOOO...', '..OqqqqO..', '.OqqqqqqO.', 'OOOOOOOOOO']),
  /** Большая дверь: выйти и снова стать большими. */
  door: def([
    '..OOOOOO..',
    '.OBBBBBBO.',
    'OBBBDBBBBO',
    'OBBBDBBBBO',
    'OBBBDBBBBO',
    'OBBBDBBYBO',
    'OBBBDBBBBO',
    'OBBBDBBBBO',
    'OOOOOOOOOO',
  ]),
} as const;

export type MiniSpriteId = keyof typeof MINI_SPRITES;
