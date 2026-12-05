import type { ColorMode } from '../sprites/tint';
import { COLOR_MODES } from '../sprites/tint';
import type { DreamRoom } from '../save/schema';

// Дом мечты слушается только хозяйку. У двери выбирают, кто пришел:
// «я» — она сама: дверь сама открывается, она в доме, все вещи добрые;
// «мама или папа» — вещи в ванной над ними подшучивают;
// «гость» — пока просто гости (страшный режим для гостей — потом).

export type Visitor = 'owner' | 'parents' | 'guest';
export const VISITORS: readonly Visitor[] = ['owner', 'parents', 'guest'];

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

/** Над кем шутят вещи ванной: только над мамой и папой. */
export const pranksOn = (v: Visitor) => v === 'parents';

const VISITOR_TEXT: Record<Visitor, string> = {
  owner: 'пришла хозяйка (она сама)',
  parents: 'пришли мама или папа (вещи над ними шутят)',
  guest: 'пришел гость',
};

/** Для дневника игры: кто пришел к двери. */
export const VISITOR_EVENT: Record<Visitor, string> = {
  owner: 'она пришла в свой дом мечты, и дверь сама открылась перед ней',
  parents: 'в дом мечты пришли мама или папа',
  guest: 'в дом мечты пришел гость',
};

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
    VISITOR_TEXT[v.visitor],
    v.clear ? 'комната прозрачная' : '',
    v.color ? `все ${COLOR_TEXT[v.color]}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}
