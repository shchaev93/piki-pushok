import type { SpriteDef } from './grid';

// Волшебство «щелк»: все комнаты и вещи становятся одного цвета — черными, белыми,
// серыми, красными или фиолетовыми. Светлое остается светлым, темное темным,
// поэтому вещи по-прежнему видны. Пушок не перекрашивается.

export type ColorMode = 'black' | 'white' | 'gray' | 'red' | 'purple' | 'laser';
/** Цвета щелчка по кругу. «laser» — не по щелчку: так красит лазер из глаз (фиолетово-черный). */
export const COLOR_MODES: readonly ColorMode[] = ['black', 'white', 'gray', 'red', 'purple'];

/** Самый темный и самый светлый цвет режима. */
const RANGE: Record<ColorMode, [string, string]> = {
  black: ['#120E16', '#5E5568'],
  white: ['#A9A3B4', '#FFFFFF'],
  gray: ['#3C3842', '#DAD7DF'],
  red: ['#57101D', '#FF9AA6'],
  purple: ['#2C1650', '#E4CCFF'],
  laser: ['#120A1A', '#5E3B96'],
};

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hex2 = (v: number) => Math.round(v).toString(16).padStart(2, '0');

/** Цвет в режиме: по яркости между темным и светлым концом режима. */
export function tintColor(color: string, mode: ColorMode): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return color;
  const [r, g, b] = rgb(color);
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const [lo, hi] = RANGE[mode].map(rgb);
  return `#${[0, 1, 2].map((i) => hex2(lo[i] + (hi[i] - lo[i]) * l)).join('')}`;
}

const cache = new WeakMap<SpriteDef, Map<ColorMode, SpriteDef>>();

/** Спрайт в режиме цвета (палитра перекрашена, сетка та же). */
export function tintDef(def: SpriteDef, mode: ColorMode): SpriteDef {
  let m = cache.get(def);
  if (!m) cache.set(def, (m = new Map()));
  let out = m.get(mode);
  if (!out) {
    const palette: Record<string, string> = {};
    for (const [k, v] of Object.entries(def.palette)) palette[k] = tintColor(v, mode);
    out = { rows: def.rows, palette };
    m.set(mode, out);
  }
  return out;
}
