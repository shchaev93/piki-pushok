import type { ColorMode } from '../sprites/tint';
import { COLOR_MODES } from '../sprites/tint';
import { DREAM_SIGN_LEN, type DreamRoom } from '../save/schema';

// Дом мечты слушается только хозяйку. Как дом ее узнает: по тайному знаку на двери —
// по каким клубничкам и в каком порядке нажать. Знак она задумывает сама при первом входе.
// Без знака дверь тоже открывается, но вошел «гость»: вещи в ванной над ним подшучивают.

export type Visitor = 'owner' | 'guest';

/** Текущий визит в дом мечты (живет, пока игра открыта; после перезапуска — снова дверь). */
export const dreamVisit = {
  /** Прошли дверь: из разговора и из соседней комнаты возвращаемся сразу в комнату. */
  inside: false,
  visitor: 'owner' as Visitor,
  /** Волшебство «щелк»: все одного цвета (null — обычные цвета). */
  color: null as ColorMode | null,
  /** Прыскалка: комната прозрачная. */
  clear: false,
};

/** Визит закончился (вернулись в домик Пушка): в следующий раз снова дверь и обычные цвета. */
export function endDreamVisit() {
  dreamVisit.inside = false;
  dreamVisit.visitor = 'owner';
  dreamVisit.color = null;
  dreamVisit.clear = false;
}

/** Что вышло из нажатий на клубнички двери: задуман новый знак, хозяйка или гость. */
export function signResult(sign: readonly number[] | null, taps: readonly number[]): 'new' | Visitor {
  if (!sign) return 'new';
  return sign.length === taps.length && sign.every((n, i) => n === taps[i]) ? 'owner' : 'guest';
}

export const signComplete = (taps: readonly number[]) => taps.length >= DREAM_SIGN_LEN;

/** Следующий цвет по щелчку: черный → белый → серый → красный → фиолетовый → черный… */
export function nextColor(c: ColorMode | null): ColorMode {
  return COLOR_MODES[(c ? COLOR_MODES.indexOf(c) + 1 : 0) % COLOR_MODES.length];
}

/** Щелчок: если комната прозрачная — снова видна; иначе все становится следующим цветом. */
export function snap(v: { color: ColorMode | null; clear: boolean }) {
  if (v.clear) v.clear = false;
  else v.color = nextColor(v.color);
}

/** Сколько хлопков возвращают цвета. */
export const CLAPS_TO_RESTORE = 3;

export const ROOM_TEXT: Record<DreamRoom, string> = { bedroom: 'спальня', bath: 'ванная' };

const COLOR_TEXT: Record<ColorMode, string> = {
  black: 'черное', white: 'белое', gray: 'серое', red: 'красное', purple: 'фиолетовое',
};

/** Для Пушка в разговоре: какая сейчас комната и что с ней. */
export function dreamStateText(room: DreamRoom): string {
  const v = dreamVisit;
  return [
    ROOM_TEXT[room],
    v.visitor === 'guest' ? 'вошли без тайного знака (гость)' : 'вошла хозяйка, по тайному знаку',
    v.clear ? 'комната прозрачная' : '',
    v.color ? `все ${COLOR_TEXT[v.color]}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}
