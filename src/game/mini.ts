import { CONFIG, type FoodId } from '../config';

// Кафе Драгоценного Алмазика и мини-мир (идеи Киры 08.12 и 10.12.2026).
// Маленькая полуовальная дверка в кафе ведет в мини-мир: там все то же самое, только маленькое.
// Если в мини-мире кто-то пискнет, появляется клеточка-вход в мир еще меньше, и так до самого
// малюсенького, где все размером с песчинку. Через большую дверь выходят и снова становятся большими.

/** Локации мини-мира (меню включает их все). */
export type MiniPlace = 'home' | 'cloud';
export const MINI_PLACES: readonly MiniPlace[] = ['home', 'cloud'];

/** Глубина 1 = мини-мир, дальше еще меньше; последняя = самый-самый малюсенький (песчинка). */
export const MAX_DEPTH = CONFIG.mini.maxDepth;

/**
 * Сколько физических пикселей экрана в одном пикселе мини-мира на глубине depth.
 * Целое число, чтобы пиксели оставались ровными квадратиками; меньше одного пикселя не бывает.
 * На самой малой глубине всегда 1: песчинка.
 */
export function miniPx(screenScale: number, depth: number): number {
  if (depth >= MAX_DEPTH) return 1;
  return Math.max(1, Math.floor(screenScale / 2 ** depth));
}

/** Текущий поход в мини-мир (живет, пока игра открыта; в сохранение не попадает). */
export const miniVisit = {
  depth: 1,
  place: 'home' as MiniPlace,
  /** Радужная гитара из меню одежды (только в мини-мире). */
  guitar: false,
};

export function enterMini() {
  miniVisit.depth = 1;
  miniVisit.place = 'home';
}

/** Пискнули: в следующий, еще меньший мир (если он есть). Возвращает, получилось ли. */
export function goDeeper(): boolean {
  if (miniVisit.depth >= MAX_DEPTH) return false;
  miniVisit.depth++;
  miniVisit.place = 'home';
  return true;
}

/** Мини-еда на столике в самом малюсеньком мире: какая именно — Пушок сам узнает. */
export const MINI_FOODS: readonly (FoodId | 'pie' | 'soup' | 'sandwich' | 'salad')[] = [
  'seeds', 'apple', 'carrot', 'cheese', 'bread', 'pie', 'soup', 'sandwich', 'salad',
];
export function pickMiniFood(rnd: () => number = Math.random) {
  return MINI_FOODS[Math.floor(rnd() * MINI_FOODS.length) % MINI_FOODS.length];
}

/** Для дневника (Пушок потом может рассказать). */
export const MINI_FOOD_TEXT: Record<(typeof MINI_FOODS)[number], string> = {
  seeds: 'мини-семечки', apple: 'мини-яблочко', carrot: 'мини-морковку', cheese: 'мини-сырок', bread: 'мини-хлебушек',
  pie: 'мини-пирожок', soup: 'мини-супчик', sandwich: 'мини-бутербродик', salad: 'мини-салатик',
};

/**
 * Алмазик пищит: на голове появляется копия поменьше, а если пискнет копия — еще меньше.
 * Третий писк: копии спрыгивают и бегают по кафе (устраивают перекосяк).
 */
export interface CopyStack {
  /** Сколько копий сидит у него на голове (0..2). */
  onHead: number;
  /** Сколько копий бегает по кафе. */
  running: number;
}

export function squeak(s: CopyStack): 'grow' | 'jump' {
  if (s.onHead < 2) {
    s.onHead++;
    return 'grow';
  }
  s.running = Math.min(CONFIG.mini.maxRunningCopies, s.running + s.onHead);
  s.onHead = 0;
  return 'jump';
}
