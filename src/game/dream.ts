import type { ColorMode } from '../sprites/tint';
import { COLOR_MODES } from '../sprites/tint';
import type { DreamRoom } from '../save/schema';

// Дом мечты слушается только хозяйку. У двери выбирают, кто пришел:
// «я» — она сама: дверь сама открывается, она в доме, все вещи добрые;
// «мама или папа» — вещи в ванной над ними подшучивают;
// «гость» — пока просто гости (страшный режим для гостей — потом).

export type Visitor = 'owner' | 'parents' | 'guest';
export const VISITORS: readonly Visitor[] = ['owner', 'parents', 'guest'];

/** Хозяйка в костюме вампирши превращается: летучая мышь, котик-вампир, зайчик-вампир. */
export type Form = 'girl' | 'bat' | 'cat' | 'bunny';
export const FORMS: readonly Form[] = ['girl', 'bat', 'cat', 'bunny'];
export const nextForm = (f: Form): Form => FORMS[(FORMS.indexOf(f) + 1) % FORMS.length];
const FORM_TEXT: Record<Form, string> = { girl: '', bat: 'летучую мышь', cat: 'котика-вампира', bunny: 'зайчика-вампира' };
/** Для дневника и Пушка: в кого она превратилась. */
export const formText = (f: Form) => (f === 'girl' ? 'превратилась обратно в девочку' : `превратилась в ${FORM_TEXT[f]}`);

/** Текущий визит в дом мечты (живет, пока игра открыта; после перезапуска — снова дверь). */
export const dreamVisit = {
  /** Прошли дверь: из разговора и из соседней комнаты возвращаемся сразу в комнату. */
  inside: false,
  visitor: 'owner' as Visitor,
  /** Волшебство «щелк»: все одного цвета (null — обычные цвета). */
  color: null as ColorMode | null,
  /** Прыскалка: комната прозрачная. */
  clear: false,
  /** Хозяйка в костюме вампирши и в кого превратилась. */
  costume: false,
  form: 'girl' as Form,
  /** Хозяйка в костюме ведьмы (шляпа, черное платье, летающая метелка). */
  witch: false,
  /** Какую машинку она выбрала (null — пока не выбирала). */
  car: null as string | null,
  /** Вещи, в которые попал лазер из глаз (комната:вещь): они фиолетово-черные, пока не хлопнут три раза. */
  lasered: new Set<string>(),
};

/** Визит закончился (вернулись в домик Пушка): в следующий раз снова дверь и обычные цвета. */
export function endDreamVisit() {
  dreamVisit.inside = false;
  dreamVisit.visitor = 'owner';
  dreamVisit.color = null;
  dreamVisit.clear = false;
  dreamVisit.costume = false;
  dreamVisit.form = 'girl';
  dreamVisit.witch = false;
  dreamVisit.car = null;
  dreamVisit.lasered = new Set();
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

export const ROOM_TEXT: Record<DreamRoom, string> = {
  bedroom: 'спальня с радужной кроватью',
  bath: 'ванная',
  yard: 'двор с площадкой для котиков',
  hall: 'золотой коридор',
  kitchen: 'радужная кухня',
  music: 'радужная музыкальная комната',
  shops: 'магазины: ловцы снов, ботиночки, электрощетки',
  garage: 'место, где она выбирает машинку',
};

/** Что дает добрая рука из кровати (по кругу). */
export const HAND_GIFTS = ['iceCream', 'crown', 'teddy', 'cupcake', 'strawberry'] as const;
export type HandGift = (typeof HAND_GIFTS)[number];
export const HAND_GIFT_TEXT: Record<HandGift, string> = {
  iceCream: 'мороженое',
  crown: 'корону',
  teddy: 'мишку',
  cupcake: 'пирожное',
  strawberry: 'клубничку',
};

/** Машинки (Кира, 28.12.2026): белая, радужная, золотая, красная, фиолетовая, может быть черная и серая. */
export const CAR_TEXT = { white: 'белую', rainbow: 'радужную', gold: 'золотую', red: 'красную', purple: 'фиолетовую', black: 'черную', gray: 'серую' } as const;

/** Питомцы во дворе (все называются Помадка) и их суперсилы. */
export type Pet = 'cat' | 'hamster' | 'mouse' | 'parrot';
export const PETS: readonly Pet[] = ['cat', 'hamster', 'mouse', 'parrot'];

/** Для дневника и Пушка: что сделал питомец. */
export const PET_EVENT = {
  catSalto: 'котик Помадка сделал большое сальто, и пошла волна',
  catFire: 'котик Помадка съел мороженое, стал огненным и поставил огненный щит',
  hamster: 'хомячок Помадка сгрыз вкусняшку, и из нее вышел маленький хомячок Мяуня',
  mouseBig: 'мышка-робот Помадка сказала «вкусно-вкусно» и стала большой, чтобы защищать',
  mouseSmall: 'мышка-робот Помадка сказала «невкусно-невкусно» и стала маленькой, чтобы чинить гаджеты',
  parrot: 'попугай Помадка играл с питомцами лазерами',
} as const;

/** Мышка-робот: «вкусно-вкусно» — большая, «невкусно-невкусно» — маленькая, потом снова обычная. */
export type MouseSize = 'normal' | 'big' | 'small';
export const nextMouseSize = (m: MouseSize): MouseSize => (m === 'normal' ? 'big' : m === 'big' ? 'small' : 'normal');
export const MOUSE_SCALE: Record<MouseSize, number> = { normal: 1, big: 1.8, small: 0.6 };

const COLOR_TEXT: Record<ColorMode, string> = {
  black: 'черное', white: 'белое', gray: 'серое', red: 'красное', purple: 'фиолетовое', laser: 'фиолетово-черное',
};

/** Для Пушка в разговоре: какая сейчас комната и что с ней. */
export function dreamStateText(room: DreamRoom): string {
  const v = dreamVisit;
  return [
    ROOM_TEXT[room],
    VISITOR_TEXT[v.visitor],
    v.clear && room !== 'yard' ? 'комната прозрачная' : '',
    v.color ? `все ${COLOR_TEXT[v.color]}` : '',
    v.costume ? 'она в костюме вампирши' : '',
    v.witch ? 'она в костюме ведьмы, с летающей метелкой' : '',
    v.car ? `она выбрала ${v.car} машинку` : '',
    v.form !== 'girl' ? formText(v.form) : '',
    v.lasered.size ? `лазер из ее глаз перекрасил вещей: ${v.lasered.size}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Кнопка костюма по кругу: без костюма → вампирша → ведьма → без костюма. */
export function nextCostume(v: { costume: boolean; witch: boolean }) {
  if (v.costume) {
    v.costume = false;
    v.witch = true;
  } else if (v.witch) v.witch = false;
  else v.costume = true;
}
