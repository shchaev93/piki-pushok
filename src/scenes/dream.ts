import { CONFIG } from '../config';
import type { Target } from '../engine/input';
import type { Rect } from '../engine/layout';
import type { Renderer } from '../engine/renderer';
import {
  CAR_TEXT, CLAPS_TO_RESTORE, dreamVisit, formText, HAND_GIFT_TEXT, HAND_GIFTS, MOUSE_SCALE, nextColor, nextCostume, nextForm, nextMouseSize, PET_EVENT, PETS, pranksOn, snap, VISITOR_EVENT, VISITORS,
  type HandGift, type MouseSize, type Pet, type Visitor,
} from '../game/dream';
import { CAR_COLORS, type CarColor } from '../sprites/dream-house';
import { logEvent } from '../game/journal';
import { during, Pushok, wait, type Script } from '../pushok/actor';
import { dress } from '../pushok/dress';
import { emotionScript } from '../pushok/emotion';
import { Hostess } from '../pushok/hostess';
import type { DreamRoom } from '../save/schema';
import { DREAM_ICONS, DREAM_SPRITES, RAINBOW, type DreamSpriteId } from '../sprites/dream';
import type { SpriteDef } from '../sprites/grid';
import { FORM_SPRITES, HOSTESS_COSTUME, HOSTESS_FRAMES, HOSTESS_H, HOSTESS_W, HOSTESS_WITCH, WHO_ICONS, WITCH_ITEMS, type FormSprite } from '../sprites/hostess';
import { tintColor } from '../sprites/tint';
import { STAR_SPRITES } from '../sprites/items';
import type { Action, Magic } from '../talk/api';
import type { Cue } from '../talk/session';
import { Particles } from './particles';
import type { Game, Scene } from './scene';
import { BTN, drawButton, drawHintRing, drawHomeButton, drawTalkRing, homeButton } from './ui';

// Дом мечты: секретный дом, который слушается только хозяйку. Пушок приходит туда в гости.
// Сначала дверь: выбирают, кто пришел. «Я» — дверь сама открывается, хозяйка входит вместе
// с Пушком и колдует сама, вещи добрые. «Мама или папа» — вещи в ванной подшучивают над ними
// (летят прямо в экран, потом отрастают). «Гость» — просто в гостях.
// Волшебство: прыскалка — комната прозрачная, щелчок — снова видна или все одного цвета,
// три хлопка — цвета вернулись. Все это можно попросить и голосом через Пушка.
// Хозяйка надевает костюм вампирши (кнопка с плащом). В костюме она превращается (нажать на нее):
// летучая мышь, котик-вампир, зайчик-вампир. Лазеры из глаз (кнопка с глазом): луч идет за пальцем,
// вещи, в которые он попал, становятся фиолетово-черными; палец отпустили — волна, и она
// телепортируется туда, где был палец. Три хлопка возвращают цвета и вещам после лазера.
// Двор (дверь слева в спальне): площадка для котиков (качели с мехом, мягкая горка, золотые розы,
// заводные золотые мышки) и питомцы Помадка со своими суперсилами: котик делает сальто с волной
// или от мороженого ставит огненный щит, хомячок грызет вкусняшку — выходит малыш Мяуня,
// мышка-робот растет («вкусно-вкусно») и уменьшается («невкусно-невкусно»), попугай играет лазерами.

const FLOOR = 62;
const DOOR = { x: 76, y: 8 };
/** Кнопки «кто пришел» под дверью. */
const WHO_Y = 70;
const WHO_X: Record<Visitor, number> = { owner: 59, parents: 85, guest: 111 };
/** Клубнички-украшения на двери (от левого верхнего угла двери). */
const BERRIES: { x: number; y: number }[] = [
  { x: 6, y: 12 },
  { x: 21, y: 12 },
  { x: 6, y: 36 },
  { x: 21, y: 36 },
];

interface Thing {
  id: string;
  sprite: DreamSpriteId;
  x: number;
  y: number;
}

const BEDROOM: Thing[] = [
  { id: 'wardrobeMorning', sprite: 'wardrobeMorning', x: 27, y: 18 },
  { id: 'wardrobeEvening', sprite: 'wardrobeEvening', x: 56, y: 18 },
  { id: 'window', sprite: 'window', x: 94, y: 10 },
  { id: 'mirror', sprite: 'mirror', x: 140, y: 28 },
  { id: 'carpet', sprite: 'carpet', x: 60, y: 76 },
  { id: 'flashlight', sprite: 'flashlight', x: 152, y: 64 },
  { id: 'bed', sprite: 'rainbowBed', x: 4, y: 72 },
];

const BATH: Thing[] = [
  { id: 'towel', sprite: 'towel', x: 32, y: 20 },
  { id: 'lantern', sprite: 'lantern', x: 54, y: 16 },
  { id: 'jacuzzi', sprite: 'jacuzzi', x: 80, y: 46 },
  { id: 'toilet', sprite: 'toilet', x: 140, y: 50 },
  { id: 'paper', sprite: 'paper', x: 155, y: 48 },
  // полочка сдвинута влево: справа дверь в золотой коридор
  { id: 'paste', sprite: 'paste', x: 119, y: 31 },
  { id: 'brush', sprite: 'brushStand', x: 134, y: 22 },
  { id: 'spray', sprite: 'spray', x: 144, y: 26 },
  { id: 'soap', sprite: 'soap', x: 155, y: 33 },
];

/** Радужная кухня. */
const KITCHEN: Thing[] = [
  { id: 'stove', sprite: 'stove', x: 34, y: 34 },
  { id: 'pan', sprite: 'pan', x: 38, y: 30 },
  { id: 'fridge', sprite: 'fridge', x: 150, y: 18 },
  { id: 'table', sprite: 'kitchenTable', x: 80, y: 64 },
];

/** Радужная музыкальная комната: все золотое. */
const MUSIC: Thing[] = [
  { id: 'mic', sprite: 'goldMic', x: 34, y: 28 },
  { id: 'guitar', sprite: 'goldGuitar', x: 54, y: 28 },
  { id: 'piano', sprite: 'piano', x: 80, y: 32 },
  { id: 'flute', sprite: 'flute', x: 90, y: 26 },
  { id: 'drum', sprite: 'drum', x: 134, y: 66 },
  { id: 'bells', sprite: 'bells', x: 94, y: 8 },
];

/** Магазины: ловцы снов, ботиночки, электрощетки с насадками. */
const SHOPS: Thing[] = [
  { id: 'dreamCatcherShop', sprite: 'dreamCatcherShop', x: 32, y: 18 },
  { id: 'shoeShop', sprite: 'shoeShop', x: 78, y: 18 },
  { id: 'brushShop', sprite: 'brushShop', x: 124, y: 18 },
];

const CAR_SPRITE: Record<CarColor, DreamSpriteId> = {
  white: 'carWhite', rainbow: 'carRainbow', gold: 'carGold', red: 'carRed', purple: 'carPurple', black: 'carBlack', gray: 'carGray',
};
/** Где она выбирает машинку: два ряда машинок. */
const GARAGE: Thing[] = CAR_COLORS.map((c, i) => ({
  id: `car_${c}`,
  sprite: CAR_SPRITE[c],
  x: i < 5 ? 30 + i * 30 : 60 + (i - 5) * 60,
  y: i < 5 ? 42 : 92,
}));

/** Что выбирают в магазинах. */
const SHOP_ITEM: Record<string, { sprite: DreamSpriteId; text: string }> = {
  dreamCatcherShop: { sprite: 'dreamCatcher', text: 'в магазине ловцов снов она выбрала ловец снов' },
  shoeShop: { sprite: 'shoes', text: 'в магазине ботиночек она выбрала ботиночки' },
  brushShop: { sprite: 'eBrush', text: 'в магазине электрощеток она выбрала электрощетку с насадками' },
};

/** Двор: площадка для котиков и питомцы Помадка. */
const YARD: Thing[] = [
  { id: 'swing', sprite: 'swingFrame', x: 6, y: 36 },
  { id: 'slide', sprite: 'slide', x: 36, y: 38 },
  { id: 'roses', sprite: 'roses', x: 74, y: 52 },
  { id: 'perch', sprite: 'perch', x: 124, y: 32 },
  { id: 'cat', sprite: 'petCat', x: 76, y: 74 },
  { id: 'hamster', sprite: 'petHamster', x: 102, y: 80 },
  { id: 'mouse', sprite: 'petMouse', x: 50, y: 78 },
  { id: 'parrot', sprite: 'petParrot', x: 129, y: 17 },
  { id: 'windup', sprite: 'windupMouse', x: 14, y: 94 },
];

interface RoomDoor {
  x: number;
  y: number;
  to: DreamRoom;
  enterX: number;
}

/** Двери: спальня посередине — справа ванная, слева двор. */
const ROOM_DOORS: Record<DreamRoom, RoomDoor[]> = {
  bedroom: [
    { x: 168, y: FLOOR - 40, to: 'bath', enterX: 30 },
    { x: 3, y: FLOOR - 40, to: 'yard', enterX: 160 },
  ],
  bath: [
    { x: 4, y: FLOOR - 40, to: 'bedroom', enterX: 166 },
    { x: 168, y: FLOOR - 40, to: 'hall', enterX: 30 },
  ],
  yard: [{ x: 166, y: FLOOR - 40, to: 'bedroom', enterX: 30 }],
  // золотой коридор: двери в кухню, музыкальную комнату (радужная, на сто замков), магазины и к машинкам
  hall: [
    { x: 4, y: FLOOR - 40, to: 'bath', enterX: 166 },
    { x: 46, y: FLOOR - 40, to: 'kitchen', enterX: 30 },
    { x: 86, y: FLOOR - 40, to: 'music', enterX: 30 },
    { x: 126, y: FLOOR - 40, to: 'shops', enterX: 30 },
    { x: 166, y: FLOOR - 40, to: 'garage', enterX: 30 },
  ],
  kitchen: [{ x: 4, y: FLOOR - 40, to: 'hall', enterX: 57 }],
  music: [{ x: 4, y: FLOOR - 40, to: 'hall', enterX: 97 }],
  shops: [{ x: 4, y: FLOOR - 40, to: 'hall', enterX: 137 }],
  garage: [{ x: 4, y: FLOOR - 40, to: 'hall', enterX: 150 }],
};

/** Табличка над дверью коридора. */
const HALL_SIGN: Partial<Record<DreamRoom, DreamSpriteId>> = { kitchen: 'signKitchen', music: 'signMusic', shops: 'signShops', garage: 'signGarage' };

/** «Golden»: золотой микрофон, она поет (мелодия своя, простая, вверх-вниз). */
const GOLDEN_NOTES = [523, 587, 659, 784, 659, 784, 880, 784, 659, 587, 523];
const PIANO_NOTES = [262, 294, 330, 349, 392, 440, 494, 523];

/** Дверь из этой комнаты в комнату to (или первая). */
const doorTo = (from: DreamRoom, to: DreamRoom) => ROOM_DOORS[from].find((d) => d.to === to) ?? ROOM_DOORS[from][0];

/** Малыш Мяуня бегает по траве. */
interface Mini {
  x: number;
  y: number;
  vx: number;
  ms: number;
}

const SALTO_MS = 900;
/** Метелка летает за подарком. */
const BROOM_MS = 1800;
/** Подарок лежит у ног. */
const GIFT_MS = 4000;
/** Рука из кровати: вылезает, держит подарок, прячется. */
const HAND_MS = 2600;
const EGG_MS = 900;
const SING_MS = 3600;
const CAR_MS = 1600;
const SHOP_MS = 2200;
const SHIELD_MS = 2600;
const NIBBLE_MS = 800;
const PARROT_MS = 1200;
const WINDUP_MS = 2600;
const MINI_MS = 7000;

/** Над кем шутят вещи ванной (только над мамой и папой): что летит в экран. */
type Prank = 'towel' | 'paper' | 'paste' | 'brush' | 'toilet';

/** Вещь летит прямо в экран, стукается о стекло и падает вниз. */
interface Flyer {
  def: SpriteDef;
  key: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  t: number;
  big: number;
  /** Уже стукнулась о стекло. */
  hit: boolean;
}

const FLY_MS = 650;
const STUCK_MS = 450;
const FALL_MS = 500;
/** Через сколько вещь, которая улетела, снова на месте (отросла). */
const REGROW_MS = 700;

const sz = (s: DreamSpriteId) => ({ w: DREAM_SPRITES[s].rows[0].length, h: DREAM_SPRITES[s].rows.length });

/** Стены и пол комнат: спальня и ванная фиолетовые, коридор золотой, кухня и музыка радужные. */
const WALLS: Partial<Record<DreamRoom, { wall: string; dot: string; floor: string; line: string; rainbow?: boolean }>> = {
  bedroom: { wall: '#E6D7F8', dot: '#F5C542', floor: '#A27BDB', line: '#9466D6' },
  bath: { wall: '#E6D7F8', dot: '#F5C542', floor: '#A27BDB', line: '#9466D6' },
  hall: { wall: '#FFE58A', dot: '#D9A21E', floor: '#F5C542', line: '#D9A21E' },
  kitchen: { wall: '#FFF1BF', dot: '#FFFFFF', floor: '#F7A9C0', line: '#E8457A', rainbow: true },
  music: { wall: '#FFF1BF', dot: '#F5C542', floor: '#F5C542', line: '#D9A21E', rainbow: true },
  shops: { wall: '#FBE3EC', dot: '#F5C542', floor: '#E7B985', line: '#B9825A' },
  garage: { wall: '#E8EAF0', dot: '#CBD2DE', floor: '#CBD2DE', line: '#A7AFBF' },
};

/** Цвета луча фонарика по кругу (светится любым цветом). */
const BEAM = ['#FFE58A', '#F7A9C0', '#8ECDF2', '#9BD38A', '#C9A6E8', '#F5A04A'];
/** Силуэты на стене от фонарика. */
const SHAPES: string[][] = [
  ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XX.XX.', 'X.....X'],
  ['..XXX..', '.XX....', 'XX.....', 'XX.....', '.XX....', '..XXX..'],
  ['X.....X', 'XX...XX', 'XXX.XXX', '.XXXXX.', 'XXX.XXX', 'XX...XX'],
];

export class DreamScene implements Scene {
  readonly id = 'dream' as const;
  readonly pushok: Pushok;
  private particles = new Particles();
  private time = 0;
  /** Дверь (кто пришел) или комната. */
  stage: 'door' | 'room';
  room: DreamRoom;
  /** Хозяйка дома: в комнатах, если пришла она сама. */
  hostess: Hostess | null = null;
  /** У двери уже выбрали, кто пришел. */
  private picked = false;
  /** Лазеры из глаз наготове: следующее касание экрана — луч за пальцем. */
  laserArmed = false;
  private beam: { x: number; y: number } | null = null;
  private beamSound = 0;
  private wave: { x: number; y: number; t: number } | null = null;
  private doorOpen = false;
  /** Прозрачность комнаты: 1 — видна, почти 0 — прозрачная (видно двор). */
  roomAlpha: number;
  /** Метелка ведьмы в полете за подарком (мс), null — рядом с хозяйкой. */
  broomTrip: number | null = null;
  /** Принесенный подарок у ног хозяйки (сколько еще лежит, мс). */
  gift = 0;
  /** Добрая рука из кровати: сколько еще видна и что держит. */
  hand: { ms: number; gift: HandGift } | null = null;
  handNext = 0;
  /** Открытые шкафы в спальне. */
  openWardrobes = new Set<string>();
  eggFlip = 0;
  fridgeOpen = false;
  steam = 0;
  singing = 0;
  pianoKey = 0;
  /** Выбранная машинка выезжает вперед. */
  carDrive: { id: string; ms: number } | null = null;
  /** Покупка из магазина летит к хозяйке. */
  shopPop: { sprite: DreamSpriteId; x: number; y: number; ms: number } | null = null;
  claps = 0;
  /** Сколько раз вещи подшутили (для тестов). */
  pranks = 0;
  private flyers: Flyer[] = [];
  /** Вещи, которые улетели: id → мс до того, как отрастут. */
  private gone = new Map<string, number>();
  private regrow = new Map<string, number>();
  private wobble = new Map<string, number>();
  private shake = 0;
  private flash = 0;
  private torch: { color: number; shape: number; ms: number } | null = null;
  private lampGlow = 0;
  private mirrorGlow = 0;
  private bathing = false;
  private brushing = false;
  private paperOut = 0;
  // двор: питомцы
  /** Сальто котика: сколько мс прошло (null — не крутится). */
  private salto: number | null = null;
  shield = 0;
  private catTaps = 0;
  private nibble = 0;
  minis: Mini[] = [];
  mouseSize: MouseSize = 'normal';
  private mouseScale = 1;
  private parrotPlay = 0;
  private petHop = new Map<Pet, number>();
  private windup = 0;
  private swinging = 0;
  /** Сколько раз питомцы показали суперсилу (для тестов). */
  petTricks = 0;

  constructor(private g: Game) {
    this.pushok = new Pushok(() => g.sfx.play('hop'));
    dress(this.pushok, g.store.data);
    this.room = g.store.data.dream.room;
    this.stage = dreamVisit.inside ? 'room' : 'door';
    this.roomAlpha = dreamVisit.clear ? 0.12 : 1;
    if (this.stage === 'door') {
      this.pushok.x = 158;
      this.pushok.y = 90;
    } else {
      this.pushok.x = enterX ?? 96;
      this.pushok.y = 88;
      enterX = null;
      if (dreamVisit.visitor === 'owner') {
        // хозяйка входит рядом с Пушком, чуть ближе к середине комнаты
        this.hostess = new Hostess();
        this.hostess.x = this.pushok.x < 96 ? this.pushok.x + 18 : this.pushok.x - 18;
        this.hostess.y = 92;
      }
    }
    g.talk.onCue = (c) => this.onCue(c);
    const cue = g.talk.takeCue();
    if (cue && this.stage === 'room') this.onCue(cue);
  }

  get visitor() {
    return dreamVisit.visitor;
  }
  /** Для тестов: режим цвета и прозрачность. */
  get color() {
    return dreamVisit.color;
  }
  get clear() {
    return dreamVisit.clear;
  }
  get flying() {
    return this.flyers.length;
  }
  get costume() {
    return dreamVisit.costume;
  }
  get witch() {
    return dreamVisit.witch;
  }
  /** Подарок от метелки лежит у ног (для проверок). */
  get giftShown() {
    return this.gift > 0;
  }
  get form() {
    return dreamVisit.form;
  }
  get handShown() {
    return this.hand?.gift ?? null;
  }
  get wardrobesOpen() {
    return [...this.openWardrobes];
  }
  get car() {
    return dreamVisit.car;
  }

  private get things(): Thing[] {
    return { bedroom: BEDROOM, bath: BATH, yard: YARD, hall: [], kitchen: KITCHEN, music: MUSIC, shops: SHOPS, garage: GARAGE }[this.room];
  }

  private thing(id: string) {
    return this.things.find((t) => t.id === id)!;
  }

  // ---------- кнопки ----------

  private topRight(safe: Rect, k: number) {
    return { x: Math.floor(Math.min(safe.x1, CONFIG.scene.width + 40)) - 3 - BTN * (k + 1) - 3 * k, y: Math.ceil(safe.y0) + 3 };
  }

  private buttons(safe: Rect) {
    const list: { id: 'talk' | 'snap' | 'spray' | 'clap' | 'costume' | 'laser'; x: number; y: number }[] = [];
    let k = 0;
    if (this.g.talk.on) list.push({ id: 'talk', ...this.topRight(safe, k++) });
    if (this.stage === 'room') {
      list.push({ id: 'snap', ...this.topRight(safe, k++) });
      // во дворе стен нет: прозрачной становиться нечему
      if (this.room !== 'yard') list.push({ id: 'spray', ...this.topRight(safe, k++) });
      if (dreamVisit.color || dreamVisit.lasered.size) list.push({ id: 'clap', ...this.topRight(safe, k++) });
      if (this.hostess) {
        list.push({ id: 'costume', ...this.topRight(safe, k++) });
        if (dreamVisit.costume && dreamVisit.form === 'girl') list.push({ id: 'laser', ...this.topRight(safe, k++) });
      }
    }
    return list;
  }

  targets(safe: Rect): Target[] {
    const list: Target[] = [];
    const h = homeButton(safe);
    list.push({ id: 'btn:home', x: h.x, y: h.y, w: BTN, h: BTN, onTap: () => this.goHome() });
    for (const b of this.buttons(safe)) {
      const id = b.id;
      const onTap =
        id === 'talk' ? () => this.g.go('talk') : id === 'costume' ? () => this.toggleCostume() : id === 'laser' ? () => this.armLaser() : () => this.magic(id);
      list.push({ id: `btn:${id}`, x: b.x, y: b.y, w: BTN, h: BTN, onTap });
    }
    // лазер наготове: все остальное касание — луч (его ловит pointerDown)
    if (this.laserArmed) return list;
    if (this.stage === 'door') {
      if (!this.picked) {
        for (const v of VISITORS) list.push({ id: `who:${v}`, x: WHO_X[v], y: WHO_Y, w: BTN, h: BTN, onTap: () => this.pick(v) });
      }
    } else {
      for (const d of ROOM_DOORS[this.room]) list.push({ id: `door:${d.to}`, x: d.x, y: d.y, w: 22, h: 40, onTap: () => this.goRoom(d) });
      for (const t of this.things) {
        const { w, h: hh } = sz(t.sprite);
        list.push({ id: `obj:${t.id}`, x: t.x, y: t.y, w, h: hh, onTap: () => this.tapThing(t.id) });
      }
    }
    // Пушок и хозяйка — поверх вещей (она часто стоит на ковре)
    const p = this.pushok;
    list.push({ id: 'pushok', x: p.x - 9, y: p.y - 17, w: 18, h: 18, onTap: () => this.tapPushok() });
    const k = this.hostess;
    if (k) {
      // превращения летают повыше
      const up = dreamVisit.form === 'girl' ? 0 : 12;
      list.push({ id: 'hostess', x: k.x - 8, y: k.y - HOSTESS_H - up, w: 17, h: HOSTESS_H, onTap: () => this.tapHostess() });
    }
    return list;
  }

  // ---------- дверь: кто пришел ----------

  /** Выбрали у двери, кто пришел. */
  pick(v: Visitor) {
    if (this.picked) return;
    this.picked = true;
    dreamVisit.visitor = v;
    this.g.sfx.play('tap');
    this.g.store.update((s) => logEvent(s, VISITOR_EVENT[v]));
    this.g.talk.rec.hold(2500);
    const owner = v === 'owner';
    if (owner) {
      // хозяйка выходит слева и подходит к своей двери
      const k = (this.hostess = new Hostess());
      k.x = 30;
      k.y = 92;
      this.particles.burst(k.x, k.y - 14, 8);
      k.run('walk', k.walkTo(DOOR.x + 6, FLOOR + 26));
    }
    this.pushok.run('door', this.doorScript(owner));
  }

  private *doorScript(owner: boolean): Script {
    const p = this.pushok;
    // перед хозяйкой дверь открывается сама, когда она подошла; у остальных — со скрипом
    yield* wait(owner ? 1000 : 250);
    this.doorOpen = true;
    this.g.sfx.play(owner ? 'magic' : 'creak');
    for (let i = 0; i < 8; i++) this.particles.spawn('sparkle', DOOR.x + 6 + Math.random() * 28, DOOR.y + 6 + Math.random() * 46, (Math.random() - 0.5) * 20, -10, 900);
    const k = this.hostess;
    if (k) k.run('joy', k.joy(1, 4));
    if (owner) yield* p.joy(1, 4);
    if (k) k.run('walk', k.walkTo(DOOR.x + 14, FLOOR + 12));
    yield* p.hopTo(DOOR.x + 26, FLOOR + 14);
    yield* wait(250);
    dreamVisit.inside = true;
    enterX = 96;
    this.g.go('dream');
  }

  // ---------- комнаты ----------

  private goRoom(d: RoomDoor) {
    if (this.pushok.busy === 'walk') return;
    if (this.room === 'hall' && d.to === 'music' && dreamVisit.visitor !== 'owner') {
      // радужная дверь на сто замков: замков нет только перед хозяйкой
      this.g.sfx.play('nope');
      this.wobble.set('door:music', 500);
      return;
    }
    const to = d.to;
    this.g.sfx.play('tap');
    const k = this.hostess;
    if (k) k.run('walk', k.walkTo(d.x + 11, FLOOR + 22));
    this.pushok.run('walk', (function* (self: DreamScene): Script {
      yield* self.pushok.hopTo(d.x + 11, FLOOR + 20);
      self.g.store.update((s) => (s.dream.room = to));
      enterX = d.enterX;
      self.g.go('dream');
    })(this));
  }

  /** Домой: визит закончился (домик сам сбрасывает волшебство и «прошли дверь»). */
  private goHome() {
    this.g.go('home');
  }

  /** Новые вещи дома мечты (кровать, кухня, музыка, машинки, магазины). true — тап обработан. */
  private tapHouse(id: string): boolean {
    const k = this.hostess;
    const log = (text: string) => this.g.store.update((s) => logEvent(s, text));
    const parents = pranksOn(dreamVisit.visitor);
    if (id === 'bed') {
      if (this.hand) return true;
      const gift = HAND_GIFTS[this.handNext++ % HAND_GIFTS.length];
      this.hand = { ms: HAND_MS, gift };
      this.g.sfx.play('magic');
      const b = this.thing('bed');
      for (let i = 0; i < 8; i++) this.particles.spawn('sparkle', b.x + 18 + Math.random() * 14, b.y + 4, (Math.random() - 0.5) * 20, -14, 700);
      log(`из радужной кровати вылезла добрая рука и дала ей ${HAND_GIFT_TEXT[gift]}`);
      return true;
    }
    if (this.room === 'kitchen') {
      const t = this.thing(id === 'pan' ? 'stove' : id);
      if (!t) return false;
      const { w } = sz(t.sprite);
      if (parents && !this.flyers.length && (id === 'stove' || id === 'pan' || id === 'fridge' || id === 'table')) {
        // кухня шутит только над мамой и папой
        this.g.talk.rec.hold(2500);
        if (id === 'fridge') this.fly(null, DREAM_SPRITES.cabbage, 'dream.cabbage', t.x + w / 2, t.y + 14, 7);
        else if (id === 'table') for (let i = 0; i < 3; i++) this.later(i * 200, () => this.fly(null, DREAM_SPRITES.teaDrop, 'dream.teaDrop', t.x + 7 + i * 12, t.y + 4, 8, (i - 1) * 24, 0));
        else {
          this.g.sfx.play('boing');
          this.fly(null, DREAM_SPRITES.egg, 'dream.egg', t.x + 9, t.y - 4, 8);
        }
        log(
          id === 'fridge'
            ? 'холодильник на кухне кинул сухой капустой в маму или папу'
            : id === 'table'
              ? 'чашки на кухне бросились чаем в маму или папу'
              : 'сковородка на кухне кинула яичницу в маму или папу',
        );
        return true;
      }
      if (id === 'stove' || id === 'pan') {
        if (this.eggFlip > 0) return true;
        this.eggFlip = EGG_MS;
        this.g.sfx.play('boing');
        log('на радужной кухне сковородка подбросила яичницу');
        return true;
      }
      if (id === 'fridge') {
        this.fridgeOpen = !this.fridgeOpen;
        this.g.sfx.play(this.fridgeOpen ? 'creak' : 'tap');
        if (this.fridgeOpen) log('она открыла радужный холодильник');
        return true;
      }
      if (id === 'table') {
        this.steam = 2000;
        this.g.sfx.play('pop');
        this.particles.spawn('heart', t.x + 20, t.y - 4, 0, -10, 900);
        log('она попила чай за кухонным столом');
        return true;
      }
      return false;
    }
    if (this.room === 'music') {
      const t = this.thing(id);
      if (!t) return false;
      const { w } = sz(t.sprite);
      const notes = (n: number) => {
        for (let i = 0; i < n; i++) this.particles.spawn('note', t.x + w / 2 + (Math.random() - 0.5) * 10, t.y + 4, (Math.random() - 0.5) * 20, -14, 900);
      };
      switch (id) {
        case 'mic': {
          if (this.singing > 0) return true;
          const sing = () => {
            this.singing = SING_MS;
            this.g.sfx.sing(GOLDEN_NOTES, 0.3);
            log('она спела "Golden" в золотой микрофон');
          };
          if (!k) sing();
          else
            k.run('mic', (function* (): Script {
              yield* k.walkTo(t.x + 14, FLOOR + 26);
              sing();
              yield* k.joy(2, 3);
            })());
          return true;
        }
        case 'guitar':
          for (const [i, f] of [330, 415, 494].entries()) this.later(i * 70, () => this.g.sfx.piano(f));
          this.wobble.set('guitar', 500);
          notes(3);
          log('она поиграла на золотой гитаре');
          return true;
        case 'piano':
          this.g.sfx.piano(PIANO_NOTES[this.pianoKey++ % PIANO_NOTES.length]);
          notes(1);
          if (this.pianoKey % PIANO_NOTES.length === 1) log('она поиграла на пианино');
          return true;
        case 'flute':
          this.g.sfx.sing([784, 880, 988], 0.18);
          notes(2);
          log('она подудела в золотую дудку');
          return true;
        case 'drum':
          this.g.sfx.drum();
          this.wobble.set('drum', 300);
          this.shake = 120;
          return true;
        case 'bells':
          for (const [i, f] of [1047, 1319, 1568].entries()) this.later(i * 90, () => this.g.sfx.piano(f));
          this.wobble.set('bells', 600);
          notes(2);
          return true;
      }
      return false;
    }
    if (this.room === 'garage' && id.startsWith('car_')) {
      const color = id.slice(4) as CarColor;
      dreamVisit.car = CAR_TEXT[color];
      this.carDrive = { id, ms: CAR_MS };
      this.g.sfx.play('whee');
      const t = this.thing(id);
      for (let i = 0; i < 6; i++) this.particles.spawn('sparkle', t.x + Math.random() * 26, t.y, (Math.random() - 0.5) * 20, -12, 700);
      log(`она выбрала ${CAR_TEXT[color]} машинку`);
      return true;
    }
    if (this.room === 'shops' && SHOP_ITEM[id]) {
      if (this.shopPop) return true;
      const t = this.thing(id);
      const item = SHOP_ITEM[id];
      this.shopPop = { sprite: item.sprite, x: t.x + 16, y: t.y + 14, ms: SHOP_MS };
      this.g.sfx.play('catch');
      if (k) k.run('shop', (function* (): Script {
        yield* k.walkTo(t.x + 20, FLOOR + 26);
        yield* k.joy(1, 3);
      })());
      log(item.text);
      return true;
    }
    return false;
  }

  tapThing(id: string) {
    if (this.gone.has(id)) return;
    if (pranksOn(dreamVisit.visitor) && this.room === 'bath' && this.prank(id)) return;
    const k = this.hostess;
    if (this.room === 'yard' && this.tapYard(id)) return;
    if (this.tapHouse(id)) return;
    switch (id) {
      case 'wardrobeMorning':
      case 'wardrobeEvening': {
        // шкаф открывается (Кира, 28.12.2026) и закрывается (хозяйка сначала подходит к нему)
        const t = this.thing(id);
        const open = () => {
          const was = this.openWardrobes.has(id);
          if (was) this.openWardrobes.delete(id);
          else this.openWardrobes.add(id);
          this.g.sfx.play(was ? 'wiggle' : 'creak');
          this.wobble.set(id, 300);
          this.particles.spawn('heart', t.x + 14, t.y + 20, 0, -12, 700);
          if (!was)
            this.g.store.update((s) =>
              logEvent(s, id === 'wardrobeMorning' ? 'она открыла утренний гардероб: платья, ободки и маски-очки' : 'она открыла вечерний шкаф: там лучшие пижамы (какие - секретик)'),
            );
        };
        if (!k) return open();
        k.run(id, (function* (): Script {
          yield* k.walkTo(t.x + 14, FLOOR + 26);
          open();
          yield* k.joy(1, 3);
        })());
        return;
      }
      case 'window': {
        this.g.sfx.play('catch');
        const t = this.thing(id);
        for (let i = 0; i < RAINBOW.length; i++) this.particles.spawn('sparkle', t.x + 4 + i * 5, t.y + 6 + i * 3, (i - 3) * 4, -8, 800);
        return;
      }
      case 'flashlight':
        this.g.sfx.play('pop');
        this.torch = { color: this.torch ? (this.torch.color + 1) % BEAM.length : 0, shape: this.torch ? (this.torch.shape + 1) % SHAPES.length : 0, ms: 4000 };
        return;
      case 'lantern':
        this.g.sfx.play('catch');
        this.lampGlow = 2500;
        return;
      case 'spray':
        this.g.sfx.play('spray');
        for (let i = 0; i < 8; i++) this.particles.spawn(i % 2 ? 'heart' : 'bubble', 148 + Math.random() * 4, 18, -10 - Math.random() * 30, -6 + Math.random() * 12, 900);
        return;
      case 'soap':
        this.g.sfx.play('pop');
        this.particles.burst(159, 20, 6, 'bubble');
        return;
      case 'paper':
        this.g.sfx.play('swoosh');
        this.paperOut = 1600;
        return;
    }
    // ребенок может тапать что угодно: новое занятие прерывает прошлое (кроме перехода в другую комнату)
    if (this.pushok.busy === 'walk' || this.pushok.busy === 'door') return;
    if (id === 'mirror' && k) {
      // зеркало-сердечко — хозяйкино: она сама подходит и любуется
      this.g.sfx.play('tap');
      k.run('mirror', this.hostessMirror(k));
      return;
    }
    const scripts: Record<string, () => Script> = {
      swing: () => this.swingScript(),
      slide: () => this.slideScript(),
      roses: () => this.rosesScript(),
      mirror: () => this.mirrorScript(),
      carpet: () => this.carpetScript(),
      jacuzzi: () => this.bathScript(),
      toilet: () => this.toiletScript(),
      towel: () => this.towelScript(),
      paste: () => this.brushScript(),
      brush: () => this.brushScript(),
    };
    if (!scripts[id]) return;
    this.g.sfx.play('tap');
    this.pushok.run(id, scripts[id]());
  }

  private tapPushok() {
    if (this.pushok.busy) return;
    this.g.sfx.play('joy');
    this.pushok.run(null, this.pushok.joy(2, 4));
  }

  private tapHostess() {
    const k = this.hostess!;
    if (dreamVisit.costume) return this.transform();
    if (dreamVisit.witch) return this.callBroom();
    if (k.busy) return;
    this.g.sfx.play('joy');
    k.run('joy', k.joy(2, 4));
    this.particles.spawn('heart', k.x, k.y - HOSTESS_H - 2, 0, -12, 800);
  }

  // ---------- костюм вампирши, превращения, лазеры из глаз ----------

  private toggleCostume() {
    const k = this.hostess;
    if (!k) return;
    const wasWitch = dreamVisit.witch;
    nextCostume(dreamVisit);
    dreamVisit.form = 'girl';
    this.laserArmed = false;
    this.broomTrip = null;
    this.g.sfx.play('poof');
    for (let i = 0; i < 10; i++) this.particles.spawn('sparkle', k.x + (Math.random() - 0.5) * 20, k.y - Math.random() * 28, (Math.random() - 0.5) * 20, -10, 700);
    const text = dreamVisit.costume
      ? 'она надела костюм вампирши'
      : dreamVisit.witch
        ? 'она сняла костюм вампирши и надела костюм ведьмы: шляпа, черное платье, в кармашке летучая мышка-кот, рядом летающая метелка'
        : wasWitch
          ? 'она сняла костюм ведьмы'
          : 'она сняла костюм вампирши';
    this.g.store.update((s) => logEvent(s, text));
    k.run('joy', k.joy(1, 3));
  }

  /** Ведьма зовет метелку: метелка улетает за подарком и приносит его к ногам. */
  callBroom() {
    if (this.broomTrip) return;
    this.broomTrip = 0;
    this.g.sfx.play('wiggle');
    this.hostess?.run('magic', this.hostess.pose('snap', 260));
  }

  /** Где сейчас метелка: рядом с хозяйкой или в полете за подарком. */
  private broomAt() {
    const k = this.hostess!;
    const homeX = k.x - 26;
    const homeY = k.y + k.lift - 16 + Math.round(Math.sin(this.time / 300) * 2);
    const t = this.broomTrip;
    if (t === null || t >= BROOM_MS) return { x: homeX, y: homeY };
    const e = t / BROOM_MS;
    // улетает вверх и вбок, исчезает за краем и возвращается с подарком
    const away = Math.sin(e * Math.PI);
    return { x: homeX + away * 60, y: homeY - away * 70 };
  }

  /** В костюме: девочка → летучая мышь → котик-вампир → зайчик-вампир → девочка. */
  transform() {
    const k = this.hostess!;
    const next = nextForm(dreamVisit.form);
    dreamVisit.form = next;
    this.laserArmed = false;
    this.g.sfx.play('poof');
    for (let i = 0; i < 12; i++) this.particles.spawn('sparkle', k.x + (Math.random() - 0.5) * 22, k.y - 6 - Math.random() * 24, (Math.random() - 0.5) * 30, -14, 700);
    this.g.store.update((s) => logEvent(s, `в костюме вампирши она ${formText(next)}`));
    k.run(next === 'bunny' ? 'leap' : null, next === 'bunny' ? k.bunnyLeap() : wait(0));
  }

  private armLaser() {
    if (!this.hostess || !dreamVisit.costume || dreamVisit.form !== 'girl') return;
    this.laserArmed = !this.laserArmed;
    this.g.sfx.play(this.laserArmed ? 'laser' : 'tap');
  }

  /** Откуда идет лазер: из глаз хозяйки. */
  private eyes() {
    const k = this.hostess!;
    return { x: k.x, y: k.y + k.lift - 20 };
  }

  pointerDown(x: number, y: number): boolean {
    if (!this.laserArmed || !this.hostess) return false;
    this.beam = { x, y };
    this.beamSound = 0;
    this.hostess.run(null, wait(0));
    this.laserHit(x, y);
    return true;
  }

  pointerMove(x: number, y: number) {
    if (!this.beam) return;
    this.beam = { x, y };
    this.laserHit(x, y);
  }

  pointerUp(x: number, y: number) {
    if (!this.beam) return;
    this.beam = null;
    this.laserArmed = false;
    const k = this.hostess!;
    // после лазера — волна, и она телепортируется туда, где был палец
    this.wave = { x: k.x, y: k.y - 14, t: 0 };
    this.g.sfx.play('wave');
    this.g.talk.rec.hold(1500);
    const tx = Math.max(14, Math.min(178, x));
    const ty = Math.max(76, Math.min(100, y));
    this.later(450, () => {
      for (let i = 0; i < 8; i++) this.particles.spawn('sparkle', k.x + (Math.random() - 0.5) * 16, k.y - Math.random() * 26, 0, -12, 500);
      k.x = tx;
      k.y = ty;
      this.particles.burst(tx, ty - 14, 10);
      this.teleports++;
    });
    this.g.store.update((s) => logEvent(s, 'лазер из ее глаз перекрасил вещи, потом пошла волна, и она телепортировалась'));
  }

  /** Сколько раз телепортировалась (для тестов). */
  teleports = 0;
  get laseredCount() {
    return dreamVisit.lasered.size;
  }

  /** Луч от глаз до пальца: вещи на его пути становятся фиолетово-черными. */
  private laserHit(x: number, y: number) {
    const e = this.eyes();
    const n = Math.max(1, Math.ceil(Math.hypot(x - e.x, y - e.y) / 2));
    for (let i = 0; i <= n; i++) {
      const px = e.x + ((x - e.x) * i) / n;
      const py = e.y + ((y - e.y) * i) / n;
      for (const t of this.things) {
        const key = `${this.room}:${t.id}`;
        if (dreamVisit.lasered.has(key) || this.gone.has(t.id)) continue;
        const { w, h } = sz(t.sprite);
        if (px >= t.x && px < t.x + w && py >= t.y && py < t.y + h) {
          dreamVisit.lasered.add(key);
          for (let j = 0; j < 5; j++) this.particles.spawn('sparkle', px, py, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 500);
        }
      }
    }
  }

  /** Вещь под лазером рисуется фиолетово-черной. */
  private tinted(r: Renderer, id: string, f: () => void) {
    if (!dreamVisit.lasered.has(`${this.room}:${id}`)) return f();
    const prev = r.tint;
    r.tint = 'laser';
    f();
    r.tint = prev;
  }

  private *hostessMirror(k: Hostess): Script {
    const m = this.thing('mirror');
    yield* k.walkTo(m.x + 14, FLOOR + 26);
    this.mirrorGlow = 2000;
    this.g.sfx.play('joy');
    for (let i = 0; i < 3; i++) this.particles.spawn('heart', m.x + 8 + i * 6, 44, (i - 1) * 6, -12, 900);
    yield* k.joy(2, 3);
  }

  private *mirrorScript(): Script {
    const p = this.pushok;
    const m = this.thing('mirror');
    yield* p.hopTo(m.x + 14, FLOOR + 10);
    this.mirrorGlow = 2000;
    this.g.sfx.play('joy');
    for (let i = 0; i < 3; i++) this.particles.spawn('heart', m.x + 8 + i * 6, 44, (i - 1) * 6, -12, 900);
    yield* p.joy(2, 3);
    yield* wait(400);
  }

  private *carpetScript(): Script {
    const p = this.pushok;
    yield* p.hopTo(96, FLOOR + 22);
    // самый пушистый ковер: Пушок нежится, закрыв глазки
    let n = 0;
    yield* during(2400, (t) => {
      p.frame = 'meditate';
      p.lift = -Math.round(Math.sin(t / 300));
      if (t > n) {
        n += 700;
        this.particles.spawn('heart', p.x + (Math.random() - 0.5) * 12, p.y - 18, 0, -10, 800);
      }
    });
    p.lift = 0;
  }

  /** Купание в радужной джакузи с розовыми пузырьками. */
  private *bathScript(): Script {
    const p = this.pushok;
    const j = this.thing('jacuzzi');
    this.g.talk.setAction(6000);
    try {
      yield* p.hopTo(j.x + 27, FLOOR + 18);
      yield* p.jumpTo(j.x + 27, j.y + 12, 12);
      this.bathing = true;
      this.g.sfx.play('splash');
      this.g.store.update((s) => logEvent(s, 'купался в радужной джакузи в доме мечты'));
      let n = 0;
      yield* during(3200, (t) => {
        p.frame = Math.floor(t / 400) % 2 ? 'happy1' : 'base';
        if (t > n) {
          n += 260;
          this.particles.spawn(Math.random() < 0.3 ? 'heart' : 'bubble', j.x + 8 + Math.random() * 38, j.y, (Math.random() - 0.5) * 8, -14, 1000);
        }
      });
      this.bathing = false;
      yield* p.jumpTo(j.x + 27, FLOOR + 20, 12);
      this.g.sfx.play('joy');
    } finally {
      this.bathing = false;
      this.g.talk.setAction(0);
    }
  }

  private *toiletScript(): Script {
    const p = this.pushok;
    const t = this.thing('toilet');
    this.g.talk.setAction(5000);
    try {
      yield* p.hopTo(t.x + 6, FLOOR + 18);
      yield* p.jumpTo(t.x + 6, t.y + 9, 8);
      yield* wait(1400);
      yield* p.jumpTo(t.x + 6, FLOOR + 18, 8);
      this.g.sfx.play('flush');
      this.g.store.update((s) => logEvent(s, 'сходил в золотой туалет в доме мечты'));
      yield* wait(600);
    } finally {
      this.g.talk.setAction(0);
    }
  }

  private *towelScript(): Script {
    const p = this.pushok;
    yield* p.hopTo(40, FLOOR + 18);
    this.wobble.set('towel', 900);
    this.g.sfx.play('rope');
    yield* p.joy(1, 3);
    for (let i = 0; i < 4; i++) this.particles.spawn('sparkle', p.x + (i - 1.5) * 6, p.y - 16, (i - 1.5) * 6, -10, 600);
  }

  /** Чистит зубки клубничной пастой. */
  private *brushScript(): Script {
    const p = this.pushok;
    yield* p.hopTo(164, FLOOR + 18);
    this.brushing = true;
    this.g.sfx.play('rope');
    try {
      yield* during(1800, (t) => {
        p.frame = Math.floor(t / 150) % 2 ? 'eatOpen' : 'eatMunch';
      });
    } finally {
      this.brushing = false;
    }
    this.particles.spawn('heart', p.x, p.y - 20, 0, -12, 900);
    this.g.sfx.play('joy');
    yield* p.joy(1, 3);
  }

  // ---------- двор: питомцы Помадка и площадка для котиков ----------

  /** Тап во дворе: питомцы показывают суперсилы, заводные мышки бегут. true — обработано. */
  private tapYard(id: string): boolean {
    const t = this.thing(id);
    const { w, h } = sz(t.sprite);
    const cx = t.x + w / 2;
    const log = (e: string) => this.g.store.update((s) => logEvent(s, e));
    switch (id) {
      case 'cat': {
        if (this.salto !== null) return true;
        this.petTricks++;
        // по очереди: большое сальто с волной, потом мороженое и огненный щит
        if (this.catTaps++ % 2 === 0) {
          this.salto = 0;
          this.g.sfx.play('whee');
          log(PET_EVENT.catSalto);
        } else {
          this.shield = SHIELD_MS;
          this.g.sfx.play('magic');
          this.particles.spawn('heart', cx, t.y - 2, 0, -10, 700);
          log(PET_EVENT.catFire);
        }
        return true;
      }
      case 'hamster': {
        if (this.nibble > 0) return true;
        this.petTricks++;
        this.nibble = NIBBLE_MS;
        this.g.sfx.play('chew');
        this.later(NIBBLE_MS, () => {
          // из вкусняшки выходит малыш Мяуня (больше трех сразу не бегает)
          if (this.minis.length >= 3) this.minis.shift();
          this.minis.push({ x: cx, y: t.y + h + 2, vx: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 10), ms: MINI_MS });
          this.particles.burst(cx, t.y + h - 2, 6);
          this.g.sfx.play('pop');
        });
        log(PET_EVENT.hamster);
        return true;
      }
      case 'mouse': {
        this.petTricks++;
        this.mouseSize = nextMouseSize(this.mouseSize);
        this.g.sfx.play(this.mouseSize === 'small' ? 'pop' : 'poof');
        for (let i = 0; i < 8; i++) this.particles.spawn('sparkle', cx + (Math.random() - 0.5) * 20, t.y + Math.random() * h, (Math.random() - 0.5) * 20, -10, 600);
        if (this.mouseSize !== 'normal') log(this.mouseSize === 'big' ? PET_EVENT.mouseBig : PET_EVENT.mouseSmall);
        return true;
      }
      case 'parrot':
      case 'perch': {
        if (this.parrotPlay > 0) return true;
        this.petTricks++;
        this.parrotPlay = PARROT_MS;
        this.g.sfx.play('laser');
        // лучики попадают в питомцев, и те подпрыгивают от радости
        for (const [i, pet] of PETS.filter((x) => x !== 'parrot').entries()) this.later(200 + i * 200, () => this.petHop.set(pet, 500));
        log(PET_EVENT.parrot);
        return true;
      }
      case 'windup':
        if (this.windup > 0) return true;
        this.windup = WINDUP_MS;
        this.g.sfx.play('wiggle');
        return true;
    }
    return false;
  }

  /** Где сейчас нарисован питомец (с прыжком): для лучей попугая. */
  private petCenter(id: Pet) {
    const t = this.thing(id);
    const { w, h } = sz(t.sprite);
    return { x: t.x + w / 2, y: t.y + h / 2 };
  }

  private *swingScript(): Script {
    const p = this.pushok;
    const t = this.thing('swing');
    yield* p.hopTo(t.x + 13, FLOOR + 22);
    yield* p.jumpTo(t.x + 13, t.y + 22, 10);
    this.g.sfx.play('whee');
    this.g.store.update((s) => logEvent(s, 'качался на качелях с радужно-золотым мехом во дворе дома мечты'));
    this.swinging = 2800;
    yield* during(2800, (k) => {
      p.frame = Math.floor(k / 350) % 2 ? 'happy1' : 'base';
      p.x = t.x + 13 + Math.round(Math.sin(k / 220) * 5);
    });
    this.swinging = 0;
    yield* p.jumpTo(t.x + 13, FLOOR + 24, 10);
    this.g.sfx.play('joy');
  }

  private *slideScript(): Script {
    const p = this.pushok;
    const t = this.thing('slide');
    yield* p.hopTo(t.x + 5, FLOOR + 20);
    this.g.sfx.play('climb');
    yield* p.jumpTo(t.x + 6, t.y + 2, 6, 700);
    this.g.sfx.play('whee');
    // мягкий скат: по диагонали вниз
    const x0 = t.x + 12;
    const y0 = t.y + 2;
    yield* during(900, (k) => {
      const e = k / 900;
      p.x = x0 + e * 24;
      p.y = y0 + e * 26;
      p.frame = 'happy2';
    });
    p.frame = 'base';
    yield* p.hopTo(t.x + 40, FLOOR + 24);
    this.g.store.update((s) => logEvent(s, 'катался с мягкой горки во дворе дома мечты'));
    yield* p.joy(1, 4);
  }

  private *rosesScript(): Script {
    const p = this.pushok;
    const t = this.thing('roses');
    yield* p.hopTo(t.x + 11, FLOOR + 18);
    this.g.sfx.play('sniff');
    for (let i = 0; i < 5; i++) this.particles.spawn(i % 2 ? 'sparkle' : 'heart', t.x + 4 + i * 4, t.y + 2, (i - 2) * 4, -12, 900);
    yield* p.joy(1, 3);
  }

  private updateYard(dt: number) {
    if (this.salto !== null && (this.salto += dt) >= SALTO_MS) {
      this.salto = null;
      const c = this.petCenter('cat');
      this.wave = { x: c.x, y: c.y, t: 0 };
      this.g.sfx.play('wave');
    }
    this.shield = Math.max(0, this.shield - dt);
    this.nibble = Math.max(0, this.nibble - dt);
    this.parrotPlay = Math.max(0, this.parrotPlay - dt);
    this.windup = Math.max(0, this.windup - dt);
    for (const [k, v] of this.petHop) {
      if (v - dt <= 0) this.petHop.delete(k);
      else this.petHop.set(k, v - dt);
    }
    const target = MOUSE_SCALE[this.mouseSize];
    this.mouseScale += Math.sign(target - this.mouseScale) * Math.min(Math.abs(target - this.mouseScale), dt / 400);
    for (const m of this.minis) {
      m.ms -= dt;
      m.x += (m.vx * dt) / 1000;
      if (m.x < 6 || m.x > 186) m.vx = -m.vx;
    }
    this.minis = this.minis.filter((m) => m.ms > 0);
    if (this.shield > 0 && Math.random() < dt / 90) {
      const c = this.petCenter('cat');
      const a = Math.random() * Math.PI * 2;
      this.particles.spawn('sparkle', c.x + Math.cos(a) * 12, c.y + Math.sin(a) * 10, 0, -14, 500);
    }
  }

  /** Подскок питомца от лучика попугая. */
  private hop(pet: Pet) {
    const v = this.petHop.get(pet);
    return v ? -Math.round(Math.sin((1 - v / 500) * Math.PI) * 6) : 0;
  }

  private drawYardRoom(r: Renderer) {
    const c = r.ctx;
    this.drawYard(r);
    for (const d of ROOM_DOORS.yard) r.sprite('dream.roomDoor', DREAM_SPRITES.roomDoor, d.x, d.y);
    // площадка для котиков
    const sw = this.thing('swing');
    this.drawThing(r, sw);
    const swing = this.swinging ? Math.sin((2800 - this.swinging) / 220) * 5 : 0;
    const seatX = Math.round(sw.x + 5 + swing);
    const seatY = sw.y + 24;
    r.rect(sw.x + 6, sw.y + 3, 1, seatY - sw.y - 3, '#D9A21E');
    r.rect(sw.x + 19, sw.y + 3, 1, seatY - sw.y - 3, '#D9A21E');
    this.tinted(r, 'swing', () => r.sprite('dream.swingSeat', DREAM_SPRITES.swingSeat, seatX, seatY));
    this.drawThing(r, this.thing('slide'));
    this.drawThing(r, this.thing('roses'));
    this.drawThing(r, this.thing('perch'));
    // заводные золотые мышки: две, бегают по траве туда и обратно
    const wu = this.thing('windup');
    const run = this.windup ? Math.sin(((WINDUP_MS - this.windup) / WINDUP_MS) * Math.PI) * 60 : 0;
    this.tinted(r, 'windup', () => {
      r.sprite('dream.windupMouse', DREAM_SPRITES.windupMouse, Math.round(wu.x + run), wu.y);
      r.sprite('dream.windupMouse', DREAM_SPRITES.windupMouse, Math.round(wu.x + 12 + run * 0.8), wu.y + 4);
    });
    // попугай на жердочке
    const pa = this.thing('parrot');
    const bob = this.parrotPlay ? Math.round(Math.sin(this.time / 60)) : 0;
    this.tinted(r, 'parrot', () => r.sprite('dream.petParrot', DREAM_SPRITES.petParrot, pa.x, pa.y + bob));
    // котик: сальто (крутится в прыжке) и огненный щит
    const cat = this.thing('cat');
    const cs = sz('petCat');
    if (this.shield > 0) {
      const a = Math.min(1, this.shield / 400);
      for (const [rad, color, al] of [[14, '#F2575B', 0.4], [11, '#F5A04A', 0.45], [8, '#F5C542', 0.4]] as const) {
        c.save();
        c.globalAlpha *= a * al;
        c.fillStyle = r.tint ? tintColor(color, r.tint) : color;
        c.beginPath();
        c.arc(cat.x + cs.w / 2, cat.y + cs.h / 2, rad + (Math.floor(this.time / 120) % 2), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
    this.tinted(r, 'cat', () => {
      if (this.salto === null) return r.sprite('dream.petCat', DREAM_SPRITES.petCat, cat.x, cat.y + this.hop('cat'));
      const e = this.salto / SALTO_MS;
      c.save();
      c.translate(cat.x + cs.w / 2, cat.y + cs.h / 2 - Math.sin(e * Math.PI) * 22);
      c.rotate(-e * Math.PI * 2);
      r.sprite('dream.petCat', DREAM_SPRITES.petCat, -Math.floor(cs.w / 2), -Math.floor(cs.h / 2));
      c.restore();
    });
    // хомячок: грызет вкусняшку
    const hm = this.thing('hamster');
    const chew = this.nibble ? Math.floor(this.time / 100) % 2 : 0;
    this.tinted(r, 'hamster', () => r.sprite('dream.petHamster', DREAM_SPRITES.petHamster, hm.x, hm.y + chew + this.hop('hamster')));
    if (this.nibble) r.rect(hm.x + 5, hm.y + 7 + chew, 2, 2, '#F9C37A');
    for (const m of this.minis) {
      const fl = m.vx < 0;
      const step = Math.floor(this.time / 120) % 2;
      c.save();
      c.translate(Math.round(m.x), Math.round(m.y - step));
      if (fl) c.scale(-1, 1);
      r.sprite('dream.miniHamster', DREAM_SPRITES.miniHamster, -3, -6);
      c.restore();
    }
    // мышка-робот растет и уменьшается (стоит на земле)
    const ms = this.thing('mouse');
    const mz = sz('petMouse');
    this.tinted(r, 'mouse', () => {
      c.save();
      c.translate(ms.x + mz.w / 2, ms.y + mz.h + this.hop('mouse'));
      c.scale(this.mouseScale, this.mouseScale);
      r.sprite('dream.petMouse', DREAM_SPRITES.petMouse, -Math.floor(mz.w / 2), -mz.h);
      c.restore();
    });
    // лучики попугая к питомцам
    if (this.parrotPlay > 0) {
      const from = { x: pa.x + 8, y: pa.y + 4 + bob };
      const colors = ['#F2575B', '#F5C542', '#8ECDF2'];
      c.save();
      c.lineCap = 'round';
      c.lineWidth = 1.5;
      PETS.filter((x) => x !== 'parrot').forEach((pet, i) => {
        if (this.parrotPlay > PARROT_MS - 200 - i * 200) return;
        const to = this.petCenter(pet);
        c.strokeStyle = r.tint ? tintColor(colors[i], r.tint) : colors[i];
        c.beginPath();
        c.moveTo(from.x, from.y);
        c.lineTo(to.x, to.y + this.hop(pet));
        c.stroke();
      });
      c.restore();
    }
  }

  // ---------- шутки над мамой и папой (над хозяйкой и гостями вещи не шутят) ----------

  private prank(id: string): boolean {
    const what: Prank | null =
      id === 'towel' ? 'towel' : id === 'paper' ? 'paper' : id === 'paste' ? 'paste' : id === 'brush' ? 'brush' : id === 'toilet' ? 'toilet' : null;
    if (!what || this.flyers.length) return !!what;
    this.pranks++;
    this.g.talk.rec.hold(2500);
    const t = this.thing(id);
    const { w, h } = sz(t.sprite);
    const cx = t.x + w / 2;
    const cy = t.y + h / 2;
    switch (what) {
      case 'towel':
        // сначала ворчит «зашибу и укушу», потом прыгает в лицо
        this.g.sfx.play('growl');
        this.wobble.set('towel', 600);
        this.later(600, () => this.fly(id, DREAM_SPRITES.towel, 'dream.towel', cx, cy, 5));
        break;
      case 'paper':
        this.fly(id, DREAM_SPRITES.paper, 'dream.paper', cx, cy, 6);
        break;
      case 'paste':
        // крышечка бьет по лбу, а тюбик остается открытым, пока крышка не отрастет
        this.regrow.set('pasteCap', FLY_MS + STUCK_MS + FALL_MS + REGROW_MS);
        this.fly(null, DREAM_SPRITES.cap, 'dream.cap', cx + 5, cy, 9);
        break;
      case 'brush':
        // щетка пуляется щеточками
        for (let i = 0; i < 4; i++) this.later(i * 220, () => this.fly(null, DREAM_SPRITES.brushlet, 'dream.brushlet', cx, t.y + 3, 7, (i - 1.5) * 26, (i % 2) * 14 - 7));
        break;
      case 'toilet':
        // хлопает крышкой
        this.wobble.set('toiletLid', 700);
        this.later(350, () => {
          this.g.sfx.play('bonk');
          this.shake = 300;
        });
        break;
    }
    this.g.store.update((s) => logEvent(s, 'вещи в ванной дома мечты подшутили над мамой или папой'));
    this.later(1500, () => {
      if (!this.pushok.busy) this.pushok.run('emotion', emotionScript(this.pushok, 'laugh', (sp, x, y, vx, vy, life) => this.particles.spawn(sp, x, y, vx, vy, life)));
    });
    return true;
  }

  private timers: { ms: number; f: () => void }[] = [];
  private later(ms: number, f: () => void) {
    this.timers.push({ ms, f });
  }

  private fly(id: string | null, def: SpriteDef, key: string, x: number, y: number, big: number, dx = 0, dy = 0) {
    if (id) this.gone.set(id, FLY_MS + STUCK_MS + FALL_MS + REGROW_MS);
    this.g.sfx.play('swoosh');
    this.flyers.push({ def, key, x, y, tx: CONFIG.scene.width / 2 + dx, ty: CONFIG.scene.height / 2 + dy, t: 0, big, hit: false });
  }

  // ---------- волшебство ----------

  /** Волшебство: по кнопке или по просьбе голосом. */
  magic(m: Magic) {
    if (this.stage !== 'room') return;
    this.g.talk.rec.hold(1200);
    const spawn = (sp: Parameters<Particles['spawn']>[0], x: number, y: number, vx: number, vy: number, life: number) => this.particles.spawn(sp, x, y, vx, vy, life);
    // хозяйка колдует сама: рука вверх — щелк, рука вбок — прыск
    const k = this.hostess;
    if (k && m !== 'clap') {
      k.run('magic', k.pose(m === 'snap' ? 'snap' : 'spray', 700));
      if (m === 'snap') for (let i = 0; i < 5; i++) this.particles.spawn('sparkle', k.x + 7, k.y - 24, (Math.random() - 0.3) * 24, -14 - Math.random() * 10, 600);
      else for (let i = 0; i < 6; i++) this.particles.spawn('bubble', k.x + 10, k.y - 14, 16 + Math.random() * 24, -6 + Math.random() * 10, 800);
    }
    if (m === 'spray' && this.room === 'yard') {
      // во дворе прыскалка просто брызгает пузырьками (стен, чтобы стать прозрачными, нет)
      this.g.sfx.play('spray');
      for (let i = 0; i < 14; i++) this.particles.spawn('bubble', Math.random() * 192, 40 + Math.random() * 50, (Math.random() - 0.5) * 16, -6, 1200);
    } else if (m === 'snap' && this.room === 'yard') {
      // щелчок на площадке: все становится одного цвета (темным), даже питомцы и их суперсилы
      this.g.sfx.play('snap');
      this.flash = 160;
      dreamVisit.color = nextColor(dreamVisit.color);
      this.claps = 0;
      this.g.store.update((s) => logEvent(s, 'щелчок пальцами: двор дома мечты и все питомцы стали одного цвета'));
    } else if (m === 'spray') {
      this.g.sfx.play('spray');
      for (let i = 0; i < 18; i++) this.particles.spawn('bubble', Math.random() * 192, 20 + Math.random() * 60, (Math.random() - 0.5) * 16, -6, 1200);
      if (!dreamVisit.clear) this.g.store.update((s) => logEvent(s, 'прыскалка сделала комнату дома мечты прозрачной'));
      dreamVisit.clear = true;
      if (!this.pushok.busy) this.pushok.run('emotion', emotionScript(this.pushok, 'surprise', spawn));
    } else if (m === 'snap') {
      this.g.sfx.play('snap');
      this.flash = 160;
      const was = dreamVisit.clear;
      snap(dreamVisit);
      this.claps = 0;
      this.g.store.update((s) =>
        logEvent(s, was ? 'щелчок пальцами: комната дома мечты снова видна' : 'щелчок пальцами: весь дом мечты стал одного цвета'),
      );
      if (!this.pushok.busy) this.pushok.run('emotion', emotionScript(this.pushok, 'surprise', spawn));
    } else {
      this.clap();
    }
  }

  /** Хлопок; три хлопка подряд возвращают цвета. Голосом «хлопни три раза» — сразу три. */
  private clap() {
    this.g.sfx.play('clap');
    const k = this.hostess;
    if (k) {
      k.run('magic', k.pose('clap', 220));
      this.particles.burst(k.x, k.y - 14, 3);
    } else this.particles.burst(this.pushok.x, this.pushok.y - 20, 3);
    if (!dreamVisit.color && !dreamVisit.lasered.size) return;
    this.claps++;
    if (this.claps >= CLAPS_TO_RESTORE) {
      this.claps = 0;
      dreamVisit.color = null;
      dreamVisit.lasered.clear();
      this.g.sfx.play('joy');
      this.g.store.update((s) => logEvent(s, 'три хлопка: цвета в доме мечты вернулись'));
    }
  }

  // ---------- разговор ----------

  private onCue(c: Cue) {
    if (c.magic && this.stage === 'room') {
      if (c.magic === 'clap') for (let i = 0; i < CLAPS_TO_RESTORE; i++) this.later(i * 300, () => this.clap());
      else this.magic(c.magic);
    }
    if (c.actions.length) {
      // в доме мечты: купаться — в джакузи, туалет — золотой, песня и гитара — здесь; остальное — в домике
      const HERE: Action[] = this.room === 'yard' ? ['bath', 'toilet', 'sing', 'guitar', 'slide'] : ['bath', 'toilet', 'sing', 'guitar'];
      const i = c.actions.findIndex((a) => !HERE.includes(a));
      const here = i < 0 ? c.actions : c.actions.slice(0, i);
      const rest = i < 0 ? [] : c.actions.slice(i);
      const toHome = () => {
        this.g.talk.pendingCue = { ...c, actions: rest, magic: null };
        this.g.go('home');
      };
      if (!here.length || this.stage !== 'room') return toHome();
      const self = this;
      this.pushok.run(here[0], (function* (): Script {
        for (const [k, a] of here.entries()) {
          if (k > 0) {
            self.pushok.resetPose();
            self.pushok.busy = a;
          }
          yield* self.cueStep(a);
        }
        if (rest.length) toHome();
      })());
      return;
    }
    if (c.emotion && !this.pushok.busy) {
      this.pushok.run('emotion', emotionScript(this.pushok, c.emotion, (sp, x, y, vx, vy, life) => this.particles.spawn(sp, x, y, vx, vy, life)));
    }
  }

  private *cueStep(a: Action): Script {
    if (a === 'slide' && this.room === 'yard') return yield* this.slideScript();
    if ((a === 'bath' || a === 'toilet') && this.room !== 'bath') {
      // ванная за дверью: Пушок переходит туда сам (сцена та же, меняем комнату)
      const d = doorTo(this.room, 'bath');
      yield* this.pushok.hopTo(d.x + 11, FLOOR + 20);
      this.g.store.update((s) => (s.dream.room = 'bath'));
      this.room = 'bath';
      this.pushok.x = doorTo('bedroom', 'bath').enterX;
      const k = this.hostess;
      if (k) {
        k.run(null, wait(0));
        k.x = this.pushok.x + 18;
      }
    }
    if (a === 'bath') return yield* this.bathScript();
    if (a === 'toilet') return yield* this.toiletScript();
    // песенка или гитара: пританцовывает с нотками
    const p = this.pushok;
    this.g.talk.setAction(3500);
    try {
      if (a === 'guitar' && p.guitar) this.g.sfx.melody(p.guitar);
      else this.g.sfx.sing([784, 659, 784, 659, 880, 784], 0.3);
      let n = 0;
      yield* during(1900, (t) => {
        p.frame = Math.floor(t / 170) % 2 ? 'happy2' : 'happy1';
        if (t > n) {
          n += 320;
          this.particles.spawn('note', p.x + 8 + Math.random() * 6, p.y - 22, 6 + Math.random() * 8, -14, 1000);
        }
      });
    } finally {
      this.g.talk.setAction(0);
    }
  }

  // ---------- кадр ----------

  update(dt: number) {
    this.time += dt;
    this.pushok.update(dt);
    this.hostess?.update(dt);
    if (this.broomTrip !== null) {
      const was = this.broomTrip;
      this.broomTrip += dt;
      if (was < BROOM_MS && this.broomTrip >= BROOM_MS) {
        this.broomTrip = null;
        this.gift = GIFT_MS;
        const k = this.hostess;
        this.g.sfx.play('joy');
        if (k) this.particles.burst(k.x + 12, k.y - 6, 6);
        this.g.store.update((s) => logEvent(s, 'летающая метелка принесла ей подарок'));
      }
    }
    if (this.gift > 0) this.gift = Math.max(0, this.gift - dt);
    if (this.hand && (this.hand.ms -= dt) <= 0) this.hand = null;
    if (this.eggFlip > 0) this.eggFlip = Math.max(0, this.eggFlip - dt);
    if (this.steam > 0) this.steam = Math.max(0, this.steam - dt);
    if (this.singing > 0) {
      this.singing = Math.max(0, this.singing - dt);
      const m = this.room === 'music' ? this.thing('mic') : null;
      if (m && Math.floor(this.singing / 300) !== Math.floor((this.singing + dt) / 300))
        this.particles.spawn('note', m.x + 5 + (Math.random() - 0.5) * 12, m.y - 2, (Math.random() - 0.5) * 18, -14, 1000);
    }
    if (this.carDrive && (this.carDrive.ms -= dt) <= 0) this.carDrive = null;
    if (this.shopPop && (this.shopPop.ms -= dt) <= 0) this.shopPop = null;
    if (this.wave && (this.wave.t += dt) > 700) this.wave = null;
    if (this.beam && (this.beamSound -= dt) <= 0) {
      this.beamSound = 260;
      this.g.sfx.play('laser');
    }
    this.particles.update(dt);
    for (const t of [...this.timers]) {
      t.ms -= dt;
      if (t.ms <= 0) {
        this.timers.splice(this.timers.indexOf(t), 1);
        t.f();
      }
    }
    const talk = this.g.talk;
    if (talk.on && !this.pushok.busy) {
      this.pushok.frame = talk.phase === 'speaking' && talk.voice.level > 0.12 ? 'eatOpen' : 'base';
    }
    const dec = (m: Map<string | number, number>, done?: (k: string | number) => void) => {
      for (const [k, v] of m) {
        if (v - dt <= 0) {
          m.delete(k);
          done?.(k);
        } else m.set(k, v - dt);
      }
    };
    dec(this.wobble as Map<string | number, number>);
    dec(this.regrow as Map<string | number, number>);
    dec(this.gone as Map<string | number, number>, (k) => {
      // вещь отросла на своем месте
      const t = this.things.find((x) => x.id === k);
      if (!t) return;
      const { w, h } = sz(t.sprite);
      this.particles.burst(t.x + w / 2, t.y + h / 2, 6);
      this.g.sfx.play('pop');
    });
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.lampGlow = Math.max(0, this.lampGlow - dt);
    this.mirrorGlow = Math.max(0, this.mirrorGlow - dt);
    this.paperOut = Math.max(0, this.paperOut - dt);
    if (this.room === 'yard') this.updateYard(dt);
    if (this.torch && (this.torch.ms -= dt) <= 0) this.torch = null;
    // волшебный фонарь в ванной: если подойти, ярко светит
    if (this.room === 'bath' && this.pushok.x < 74 && this.lampGlow < 400) this.lampGlow = 400;
    const target = dreamVisit.clear ? 0.12 : 1;
    const step = dt / 900;
    this.roomAlpha = target < this.roomAlpha ? Math.max(target, this.roomAlpha - step) : Math.min(target, this.roomAlpha + step);
    for (const f of this.flyers) {
      f.t += dt;
      if (!f.hit && f.t >= FLY_MS) {
        f.hit = true;
        this.g.sfx.play('bonk');
        this.shake = 350;
        for (let i = 0; i < 5; i++) this.particles.spawn('sparkle', f.tx + (Math.random() - 0.5) * 50, f.ty + (Math.random() - 0.5) * 30, 0, 0, 500);
      }
    }
    this.flyers = this.flyers.filter((f) => f.t < FLY_MS + STUCK_MS + FALL_MS);
  }

  draw(r: Renderer) {
    const c = r.ctx;
    c.save();
    if (this.shake > 0) c.translate(Math.round(Math.sin(this.time / 25) * 2), Math.round(Math.cos(this.time / 31) * 1.5));
    r.tint = dreamVisit.color;
    if (this.stage === 'door') this.drawDoorStage(r);
    else this.drawRoom(r);
    r.tint = null;
    this.drawLaser(r);
    this.particles.draw(r);
    this.drawFlyers(r);
    c.restore();
    if (this.flash > 0) r.rect(r.layout.view.x0 - 1, r.layout.view.y0 - 1, r.layout.view.x1 - r.layout.view.x0 + 2, r.layout.view.y1 - r.layout.view.y0 + 2, 'rgba(255,255,255,0.7)');
    this.drawUi(r);
  }

  /** Стены и пол дома мечты: светло-фиолетовые стены, фиолетовый пол. */
  private drawWalls(r: Renderer) {
    const v = r.layout.view;
    const x0 = Math.floor(v.x0) - 1;
    const w = Math.ceil(v.x1 - v.x0) + 2;
    const y0 = Math.floor(v.y0) - 1;
    const yEnd = Math.ceil(v.y1) + 1;
    const room = this.room;
    const look = WALLS[room] ?? WALLS.bedroom!;
    if (look.rainbow) {
      // радужные стены: мягкие полоски радуги
      const bands = ['#FBD0D2', '#FDE3C8', '#FFF1BF', '#DDF1D6', '#D6EEFB', '#DCDFF8', '#EADCF8'];
      const bh = Math.ceil((FLOOR - y0) / bands.length);
      bands.forEach((col, i) => r.rect(x0, y0 + i * bh, w, bh + 1, col));
    } else r.rect(x0, y0, w, FLOOR - y0, look.wall);
    for (let y = 6; y < FLOOR - 4; y += 12) {
      for (let x = Math.floor(x0 / 16) * 16 + (y % 24 ? 8 : 0); x < x0 + w; x += 16) r.rect(x, y, 1, 1, look.dot);
    }
    if (room === 'bedroom') {
      // радужная спальня: радужная полоска под потолком
      const top = Math.max(y0, 0);
      ['#F2575B', '#F5A04A', '#F5C542', '#9BD38A', '#8ECDF2', '#7C86E8', '#C9A6E8'].forEach((col, i) => r.rect(x0, top + i, w, 1, col));
    }
    r.rect(x0, FLOOR - 3, w, 3, '#F5C542'); // золотой плинтус
    r.rect(x0, FLOOR, w, 1, '#5A4650');
    r.rect(x0, FLOOR + 1, w, yEnd - FLOOR - 1, look.floor);
    for (let y = FLOOR + 10; y < yEnd; y += 10) r.rect(x0, y, w, 1, look.line);
  }

  /** Двор за прозрачной комнатой: трава и забор из радужных и золотых дощечек. */
  private drawYard(r: Renderer) {
    const v = r.layout.view;
    const x0 = Math.floor(v.x0) - 1;
    const w = Math.ceil(v.x1 - v.x0) + 2;
    const y0 = Math.floor(v.y0) - 1;
    const yEnd = Math.ceil(v.y1) + 1;
    r.rect(x0, y0, w, yEnd - y0, '#BDE6FA');
    r.rect(x0, 58, w, yEnd - 58, '#9BD38A');
    for (let x = Math.floor(x0 / 7) * 7, i = 0; x < x0 + w; x += 7, i++) {
      const rainbow = i % 2 === 0;
      r.rect(x, 40, 6, 22, '#5A4650');
      if (rainbow) RAINBOW.forEach((_, k) => r.rect(x + 1, 41 + k * 3, 4, 3, ['#F2575B', '#F5A04A', '#F5C542', '#9BD38A', '#8ECDF2', '#7C86E8', '#C9A6E8'][k]));
      else r.rect(x + 1, 41, 4, 20, '#F5C542');
    }
    r.rect(x0, 46, w, 2, '#5A4650');
  }

  private drawDoorStage(r: Renderer) {
    this.drawWalls(r);
    r.sprite(this.doorOpen ? 'dream.doorOpen' : 'dream.door', this.doorOpen ? DREAM_SPRITES.doorOpen : DREAM_SPRITES.door, DOOR.x, DOOR.y);
    if (!this.doorOpen) {
      for (const b of BERRIES) r.sprite('dream.strawberry', DREAM_SPRITES.strawberry, DOOR.x + b.x, DOOR.y + b.y);
    }
    r.tint = null;
    this.drawActors(r);
  }

  /** Пушок и хозяйка: кто ниже на экране — тот впереди. */
  private drawActors(r: Renderer) {
    const k = this.hostess;
    const drawK = () => {
      if (!k) return;
      const form = dreamVisit.form;
      if (form === 'girl') {
        const f = this.laserArmed ? 'laser' : k.displayFrame;
        const set = dreamVisit.costume ? HOSTESS_COSTUME : dreamVisit.witch ? HOSTESS_WITCH : HOSTESS_FRAMES;
        const name = dreamVisit.costume ? 'costume' : dreamVisit.witch ? 'witch' : 'hostess';
        const left = Math.round(k.x) - Math.floor(HOSTESS_W / 2);
        const top = Math.round(k.y + k.lift) - HOSTESS_H;
        if (dreamVisit.witch) {
          const b = this.broomAt();
          r.sprite('witchItem.broom', WITCH_ITEMS.broom, Math.round(b.x) - 11, Math.round(b.y));
        }
        r.sprite(`${name}.${f}`, set[f], left, top);
        if (dreamVisit.witch) {
          r.sprite('witchItem.hat', WITCH_ITEMS.hat, left + 3, top - 8);
          if (this.gift > 0) {
            // подарок: розовая коробочка с золотой ленточкой
            const gx = Math.round(k.x) - 18;
            const gy = Math.round(k.y) - 7;
            r.rect(gx - 1, gy - 1, 9, 8, '#5A4650');
            r.rect(gx, gy, 7, 6, '#F4A0A8');
            r.rect(gx + 3, gy, 1, 6, '#F5C542');
            r.rect(gx, gy + 2, 7, 1, '#F5C542');
            r.rect(gx + 2, gy - 2, 3, 1, '#F5C542');
          }
        }
        return;
      }
      // превращения летают: тень на полу, машут крыльями
      const key: FormSprite = form === 'bunny' && k.jumping ? 'bunnyJump' : (`${form}${Math.floor(this.time / 150) % 2 ? 1 : 2}` as FormSprite);
      const def = FORM_SPRITES[key];
      const hover = k.jumping ? 0 : -12 + Math.round(Math.sin(this.time / 260) * 2);
      r.rect(Math.round(k.x) - 5, Math.round(k.y) - 1, 10, 2, 'rgba(46,34,54,0.25)');
      r.sprite(`form.${key}`, def, Math.round(k.x) - Math.floor(def.rows[0].length / 2), Math.round(k.y + k.lift + hover) - def.rows.length);
    };
    if (k && k.y > this.pushok.y) {
      r.pushok(this.pushok);
      drawK();
    } else {
      drawK();
      r.pushok(this.pushok);
    }
  }

  private drawRoom(r: Renderer) {
    const c = r.ctx;
    const tint = r.tint;
    if (this.room === 'yard') this.drawYardRoom(r);
    else {
      if (this.roomAlpha < 1) this.drawYard(r);
      c.globalAlpha = this.roomAlpha;
      this.drawWalls(r);
      this.drawDoors(r);
      if (this.room === 'bedroom') this.drawBedroom(r);
      else if (this.room === 'bath') this.drawBath(r);
      else if (this.room === 'kitchen') this.drawKitchen(r);
      else if (this.room === 'music') this.drawMusic(r);
      else if (this.room === 'shops') this.drawShops(r);
      else if (this.room === 'garage') this.drawGarage(r);
    }
    c.globalAlpha = 1;
    r.tint = null;
    this.drawActors(r);
    r.tint = tint;
    if (this.bathing) {
      const j = this.thing('jacuzzi');
      c.globalAlpha = Math.max(0.5, this.roomAlpha);
      r.sprite('dream.jacuzziWater', DREAM_SPRITES.jacuzziWater, j.x, j.y + 4);
      c.globalAlpha = 1;
    }
    if (this.brushing) r.sprite('dream.brushlet', DREAM_SPRITES.brushlet, this.pushok.x + 5 + (Math.floor(this.time / 120) % 2), this.pushok.y - 9);
  }

  private wob(id: string) {
    const w = this.wobble.get(id);
    return w ? Math.round(Math.sin(w / 45) * 1.5) : 0;
  }

  private drawThing(r: Renderer, t: Thing, sprite: DreamSpriteId = t.sprite) {
    this.tinted(r, t.id, () => this.drawThingAs(r, t, sprite));
  }

  private drawThingAs(r: Renderer, t: Thing, sprite: DreamSpriteId) {
    if (this.gone.has(t.id)) {
      const left = this.gone.get(t.id)!;
      if (left > REGROW_MS) return;
      // отрастает: растет снизу вверх
      const k = 1 - left / REGROW_MS;
      const { w, h } = sz(sprite);
      const b = DREAM_SPRITES[sprite];
      const kw = Math.max(1, Math.round(w * k));
      const kh = Math.max(1, Math.round(h * k));
      r.ctx.save();
      r.ctx.translate(t.x + (w - kw) / 2, t.y + (h - kh));
      r.ctx.scale(kw / w, kh / h);
      r.sprite(`dream.${sprite}`, b, 0, 0);
      r.ctx.restore();
      return;
    }
    r.sprite(`dream.${sprite}`, DREAM_SPRITES[sprite], t.x + this.wob(t.id), t.y);
  }

  private drawBedroom(r: Renderer) {
    const curtain = DREAM_SPRITES.curtain;
    const win = this.thing('window');
    this.tinted(r, 'window', () => {
      r.sprite('dream.window', DREAM_SPRITES.window, win.x, win.y);
      r.sprite('dream.curtain', curtain, win.x - 8, win.y - 2);
      r.sprite('dream.curtain', curtain, win.x + 36, win.y - 2);
    });
    r.rect(win.x - 10, win.y - 3, 58, 2, '#D9A21E'); // золотой карниз
    for (const id of ['wardrobeMorning', 'wardrobeEvening', 'carpet', 'flashlight']) {
      const open = this.openWardrobes.has(id);
      this.drawThing(r, this.thing(id), open ? (id === 'wardrobeMorning' ? 'wardrobeMorningOpen' : 'wardrobeEveningOpen') : undefined);
    }
    // радужная кровать и добрая рука из нее (Кира, 28.12.2026)
    const bed = this.thing('bed');
    if (this.hand) {
      const e = 1 - this.hand.ms / HAND_MS;
      const up = Math.round(Math.min(1, Math.min(e, 1 - e) * 5) * 14);
      const hx = bed.x + 24;
      const hy = bed.y + 10 - up;
      r.sprite('dream.bedHand', DREAM_SPRITES.bedHand, hx, hy);
      const g = DREAM_SPRITES[this.hand.gift];
      if (up > 10) r.sprite(`dream.${this.hand.gift}`, g, hx + 6 - Math.floor(g.rows[0].length / 2), hy - g.rows.length + 1);
    }
    this.drawThing(r, bed);
    // зеркало-сердечко с белыми лампочками, как в салоне
    const m = this.thing('mirror');
    this.drawThing(r, m);
    const bulbs = [[2, 4], [7, 0], [13, 3], [19, 0], [24, 4], [26, 11], [21, 18], [14, 24], [6, 18], [1, 11]];
    bulbs.forEach(([bx, by], i) => {
      const on = this.mirrorGlow > 0 ? Math.floor(this.time / 90 + i) % 2 === 0 : (Math.floor(this.time / 600) + i) % 5 !== 0;
      r.rect(m.x + bx - 1, m.y + by - 1, 3, 3, '#5A4650');
      r.rect(m.x + bx, m.y + by, 1, 1, on ? '#FFFFFF' : '#CBD2DE');
    });
    // фонарик: луч любого цвета и силуэт на стене
    if (this.torch) {
      const f = this.thing('flashlight');
      const color = BEAM[this.torch.color];
      r.ctx.save();
      r.ctx.globalAlpha *= 0.35;
      r.ctx.fillStyle = color;
      r.ctx.beginPath();
      r.ctx.moveTo(f.x + 1, f.y + 1);
      r.ctx.lineTo(f.x + 6, f.y + 1);
      r.ctx.lineTo(f.x + 22, 18);
      r.ctx.lineTo(f.x - 16, 18);
      r.ctx.closePath();
      r.ctx.fill();
      r.ctx.restore();
      const shape = SHAPES[this.torch.shape];
      shape.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch === 'X') r.rect(f.x - 10 + x * 2, 12 + y * 2, 2, 2, color);
        }),
      );
    }
  }

  /** Двери комнаты; в коридоре — таблички, радужная дверь музыкальной комнаты и ее замки. */
  private drawDoors(r: Renderer) {
    for (const d of ROOM_DOORS[this.room]) {
      const rainbow = this.room === 'hall' && d.to === 'music';
      const wob = rainbow ? this.wob('door:music') : 0;
      r.sprite(rainbow ? 'dream.rainbowDoor' : 'dream.roomDoor', rainbow ? DREAM_SPRITES.rainbowDoor : DREAM_SPRITES.roomDoor, d.x + wob, d.y);
      if (this.room === 'hall') {
        const sign = HALL_SIGN[d.to];
        if (sign) r.sprite(`dream.${sign}`, DREAM_SPRITES[sign], d.x + 4, d.y + 3); // табличка на двери: сверху мешают кнопки
        if (rainbow && dreamVisit.visitor !== 'owner') {
          // сто замков (на картинке — восемь): перед хозяйкой их нет
          for (let i = 0; i < 8; i++) {
            const lx = d.x + 5 + (i % 2) * 8 + wob;
            const ly = d.y + 6 + Math.floor(i / 2) * 8;
            r.rect(lx - 1, ly - 1, 6, 6, '#5A4650');
            r.rect(lx, ly, 4, 4, '#F5C542');
            r.rect(lx + 1, ly - 2, 2, 2, '#5A4650');
          }
        }
      }
    }
  }

  private drawKitchen(r: Renderer) {
    const st = this.thing('stove');
    this.drawThing(r, st);
    const p = this.thing('pan');
    this.tinted(r, 'pan', () => r.sprite('dream.pan', DREAM_SPRITES.pan, p.x, p.y));
    // яичница подлетает и переворачивается
    const e = this.eggFlip > 0 ? 1 - this.eggFlip / EGG_MS : 0;
    const lift = Math.round(Math.sin(e * Math.PI) * 18);
    if (!this.flyers.length || !pranksOn(dreamVisit.visitor)) this.tinted(r, 'pan', () => r.sprite('dream.egg', DREAM_SPRITES.egg, p.x + 1, p.y - 4 - lift));
    const f = this.thing('fridge');
    this.tinted(r, 'fridge', () => r.sprite(this.fridgeOpen ? 'dream.fridgeOpen' : 'dream.fridge', this.fridgeOpen ? DREAM_SPRITES.fridgeOpen : DREAM_SPRITES.fridge, f.x, f.y));
    const t = this.thing('table');
    this.drawThing(r, t);
    if (this.steam > 0 && Math.floor(this.time / 100) % 3 === 0) {
      this.particles.spawn('sparkle', t.x + 7, t.y + 1, (Math.random() - 0.5) * 6, -10, 600);
      this.particles.spawn('sparkle', t.x + 31, t.y + 1, (Math.random() - 0.5) * 6, -10, 600);
    }
  }

  private drawMusic(r: Renderer) {
    for (const id of ['bells', 'mic', 'guitar', 'piano', 'flute', 'drum']) this.drawThing(r, this.thing(id));
    if (this.singing > 0) {
      // золотой микрофон светится, пока она поет
      const m = this.thing('mic');
      r.ctx.save();
      r.ctx.globalAlpha *= 0.3;
      r.ctx.fillStyle = r.tint ? tintColor('#FFE58A', r.tint) : '#FFE58A';
      r.ctx.beginPath();
      r.ctx.arc(m.x + 5, m.y + 4, 7 + (Math.floor(this.time / 150) % 2), 0, Math.PI * 2);
      r.ctx.fill();
      r.ctx.restore();
    }
  }

  private drawShops(r: Renderer) {
    for (const t of SHOPS) this.drawThing(r, t);
    if (this.shopPop) {
      const e = 1 - this.shopPop.ms / SHOP_MS;
      const k = this.hostess;
      const tx = k ? k.x - 4 : this.shopPop.x;
      const ty = k ? k.y - 40 : this.shopPop.y - 20;
      const x = this.shopPop.x + (tx - this.shopPop.x) * Math.min(1, e * 1.6);
      const y = this.shopPop.y + (ty - this.shopPop.y) * Math.min(1, e * 1.6) - Math.sin(Math.min(1, e * 1.6) * Math.PI) * 12;
      r.sprite(`dream.${this.shopPop.sprite}`, DREAM_SPRITES[this.shopPop.sprite], Math.round(x), Math.round(y));
    }
  }

  private drawGarage(r: Renderer) {
    for (const t of GARAGE) {
      const driving = this.carDrive?.id === t.id;
      const dx = driving ? Math.round(Math.sin((1 - this.carDrive!.ms / CAR_MS) * Math.PI) * 14) : 0;
      this.tinted(r, t.id, () => r.sprite(`dream.${t.sprite}`, DREAM_SPRITES[t.sprite], t.x + dx, t.y));
      if (dreamVisit.car && CAR_TEXT[t.id.slice(4) as CarColor] === dreamVisit.car) {
        // выбранная машинка: золотая звездочка над ней
        const sx = t.x + 11 + dx;
        r.rect(sx, t.y - 6, 3, 3, '#5A4650');
        r.rect(sx + 1, t.y - 5, 1, 1, '#F5C542');
        r.rect(sx - 1, t.y - 5, 5, 1, '#F5C542');
        r.rect(sx + 1, t.y - 7, 1, 5, '#F5C542');
      }
    }
  }

  private drawBath(r: Renderer) {
    const j = this.thing('jacuzzi');
    r.sprite('dream.bathCurtain', DREAM_SPRITES.bathCurtain, j.x - 15, j.y - 34);
    r.rect(j.x - 16, j.y - 35, 20, 1, '#D9A21E');
    // фонарь: если подойти — сильно светит золотыми звездочками
    const l = this.thing('lantern');
    if (this.lampGlow > 0) {
      // мягкое круглое сияние: два круга, ярче к середине
      const k = Math.min(1, this.lampGlow / 400);
      for (const [rad, a] of [[16, 0.2], [10, 0.3]] as const) {
        r.ctx.save();
        r.ctx.globalAlpha *= k * a;
        r.ctx.fillStyle = r.tint ? tintColor('#FFE58A', r.tint) : '#FFE58A';
        r.ctx.beginPath();
        r.ctx.arc(l.x + 5, l.y + 6, rad, 0, Math.PI * 2);
        r.ctx.fill();
        r.ctx.restore();
      }
      if (Math.floor(this.time / 140) % 3 === 0) this.particles.spawn('sparkle', l.x + Math.random() * 10, l.y + 4 + Math.random() * 6, (Math.random() - 0.5) * 16, -8, 500);
    }
    this.drawThing(r, l);
    this.drawThing(r, this.thing('towel'));
    this.drawThing(r, j);
    r.sprite('dream.tap', DREAM_SPRITES.tap, j.x + 46, j.y - 6);
    const t = this.thing('toilet');
    this.tinted(r, 'toilet', () =>
      r.sprite(this.wobble.has('toiletLid') ? 'dream.toiletLid' : 'dream.toilet', this.wobble.has('toiletLid') ? DREAM_SPRITES.toiletLid : DREAM_SPRITES.toilet, t.x, t.y),
    );
    const p = this.thing('paper');
    this.drawThing(r, p);
    if (this.paperOut > 0) {
      // бумажка разматывается радужной ленточкой и сматывается обратно
      const k = Math.sin((this.paperOut / 1600) * Math.PI);
      const len = Math.round(k * 12);
      for (let i = 0; i < len; i++) r.rect(p.x + 3, p.y + 10 + i, 4, 1, ['#F2575B', '#F5A04A', '#F5C542', '#9BD38A', '#8ECDF2', '#7C86E8'][i % 6]);
    }
    r.sprite('dream.shelf', DREAM_SPRITES.shelf, 118, 38);
    const paste = this.thing('paste');
    if (this.regrow.has('pasteCap')) this.tinted(r, 'paste', () => r.sprite('dream.pasteOpen', DREAM_SPRITES.pasteOpen, paste.x, paste.y));
    else this.drawThing(r, paste);
    const brush = this.thing('brush');
    if (this.brushing) this.tinted(r, 'brush', () => r.sprite('dream.standEmpty', DREAM_SPRITES.standEmpty, brush.x, brush.y));
    else this.drawThing(r, brush);
    this.drawThing(r, this.thing('spray'));
    this.drawThing(r, this.thing('soap'));
  }

  /** Вещь летит в экран: растет, стукается о стекло, сползает вниз. */
  private drawFlyers(r: Renderer) {
    for (const f of this.flyers) {
      const w = f.def.rows[0].length;
      const h = f.def.rows.length;
      let k: number;
      let x: number;
      let y: number;
      if (f.t < FLY_MS) {
        const p = f.t / FLY_MS;
        const e = p * p;
        k = 1 + (f.big - 1) * e;
        x = f.x + (f.tx - f.x) * e;
        y = f.y + (f.ty - f.y) * e;
      } else if (f.t < FLY_MS + STUCK_MS) {
        k = f.big;
        x = f.tx;
        y = f.ty;
      } else {
        const p = (f.t - FLY_MS - STUCK_MS) / FALL_MS;
        k = f.big;
        x = f.tx;
        y = f.ty + p * p * 90;
      }
      r.ctx.save();
      r.ctx.translate(Math.round(x - (w * k) / 2), Math.round(y - (h * k) / 2));
      r.ctx.scale(k, k);
      r.sprite(f.key, f.def, 0, 0);
      r.ctx.restore();
    }
  }

  /** Фиолетово-черный луч из глаз и волна после него. */
  private drawLaser(r: Renderer) {
    const c = r.ctx;
    if (this.beam && this.hostess) {
      const e = this.eyes();
      c.save();
      c.lineCap = 'round';
      for (const [w, color] of [[3, '#2E2236'], [1.5, '#9466D6']] as const) {
        c.strokeStyle = color;
        c.lineWidth = w;
        for (const dx of [-2, 2]) {
          c.beginPath();
          c.moveTo(e.x + dx, e.y);
          c.lineTo(this.beam.x, this.beam.y);
          c.stroke();
        }
      }
      c.fillStyle = '#9466D6';
      c.beginPath();
      c.arc(this.beam.x, this.beam.y, 3 + (Math.floor(this.time / 80) % 2), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    if (this.wave) {
      const k = this.wave.t / 700;
      c.save();
      c.globalAlpha = 1 - k;
      c.strokeStyle = '#7B4FC0';
      c.lineWidth = 3;
      for (const rad of [k * 70, k * 45]) {
        c.beginPath();
        c.arc(this.wave.x, this.wave.y, Math.max(1, rad), 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
  }

  private drawUi(r: Renderer) {
    const safe = r.layout.safe;
    drawHomeButton(r, safe);
    if (this.stage === 'door' && !this.picked) {
      // кто пришел: «я», «мама или папа», «гость»; «я» зовет нажать
      for (const v of VISITORS) {
        const icon = WHO_ICONS[v === 'owner' ? 'me' : v];
        drawButton(r, { x: WHO_X[v], y: WHO_Y }, `who.${v}`, icon);
      }
      drawHintRing(r, WHO_X.owner + BTN / 2, WHO_Y + BTN / 2, 13, this.time, '#F5C542');
    }
    for (const b of this.buttons(safe)) {
      if (b.id === 'talk') {
        drawButton(r, b, 'btn.talk', STAR_SPRITES.talk);
        drawTalkRing(r, b.x + 11, b.y + 11, this.g.talk, this.time);
      } else if (b.id === 'costume' || b.id === 'laser') {
        const icon = b.id === 'costume' && dreamVisit.costume ? 'witch' : b.id;
        drawButton(r, b, `who.${icon}`, WHO_ICONS[icon], 0, b.id === 'laser' && this.laserArmed);
      } else drawButton(r, b, `dreamIcon.${b.id}`, DREAM_ICONS[b.id], 0, b.id === 'clap');
    }
  }

  leave() {
    this.g.talk.setAction(0);
  }
}

/** Куда встать Пушку в новой комнате (у двери, через которую вошли). */
let enterX: number | null = null;
