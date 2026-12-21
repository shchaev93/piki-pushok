import { CONFIG } from '../config';
import type { Target } from '../engine/input';
import type { Rect } from '../engine/layout';
import type { Renderer } from '../engine/renderer';
import { goDeeper, MAX_DEPTH, MINI_FOOD_TEXT, miniPx, miniVisit, pickMiniFood, type MiniPlace } from '../game/mini';
import { logEvent } from '../game/journal';
import { dress } from '../pushok/dress';
import { Pushok, tween, wait, type Script } from '../pushok/actor';
import { CharCanvas, type SpriteDef } from '../sprites/grid';
import { FURN_PALETTE, HOME_SPRITES, SMALL_SPRITES } from '../sprites/home-objects';
import { ICONS } from '../sprites/icons';
import { BIG_CLOUD, BUTTERFLY_COLORS, butterfly, COIN, DISH_SPRITES, FOOD_SPRITES, GUITARS, ITEM_ICONS } from '../sprites/items';
import { MINI_ICONS, MINI_SPRITES } from '../sprites/mini';
import { activityScript, drawRope } from './activities';
import { HOME_OBJECTS } from './home';
import { Particles } from './particles';
import type { Game, Scene } from './scene';
import { BTN, drawButton, drawHintRing } from './ui';

// Мини-мир: за полуовальной дверкой все то же самое, только маленькое.
// Внутри мир рисуется в своих координатах 192×108, а на экране он уменьшен:
// на глубине 1 вдвое, дальше еще меньше, на последней — размером с песчинку.

const W = CONFIG.scene.width;
const H = CONFIG.scene.height;

const SUN: SpriteDef = { palette: FURN_PALETTE, rows: new CharCanvas(15, 15).disc(7.5, 7.5, 7, 7, 'Y').rect(4, 5, 2, 2, 'W').rows() };
const MOON: SpriteDef = {
  palette: { M: '#FFF6C8', Y: '#F5DE8A' },
  rows: (() => {
    const c = new CharCanvas(13, 15);
    for (let y = 0; y < 15; y++)
      for (let x = 0; x < 13; x++) {
        const inA = Math.hypot(x + 0.5 - 6.5, y + 0.5 - 7.5) <= 6.4;
        const inB = Math.hypot(x + 0.5 - 9.5, y + 0.5 - 5.5) <= 5.6;
        if (inA && !inB) c.set(x, y, Math.hypot(x + 0.5 - 6.5, y + 0.5 - 7.5) > 5.4 ? 'Y' : 'M');
      }
    return c.rows();
  })(),
};

type FlyKind = 'butterfly' | 'apple' | 'coin';
interface Flyer {
  kind: FlyKind;
  x: number;
  y: number;
  vx: number;
  phase: number;
  color: string;
  /** Падает сверху в облачко («облачко, поймай бабочку»). */
  falling?: boolean;
}

/** Друзья в мини-домике: нижний центр. */
/** Большие облачка в небе мини-облачка: на них Пушок запрыгивает (центр и верх). */
const BIG_CLOUDS = [
  { x: 40, y: 34 },
  { x: 150, y: 48 },
];

const FRIENDS = { almazik: { x: 88, y: 92 }, snake: { x: 132, y: 98 } };

export class MiniScene implements Scene {
  readonly id = 'mini' as const;
  readonly pushok: Pushok;
  private time = 0;
  private particles = new Particles();
  /** Пиксель мини-мира в логических пикселях сцены (обновляется при рисовании). */
  k = 0.5;
  box = { x: 48, y: 31 };
  menuOpen = false;
  /** Клеточка-вход в мир еще меньше: где появилась (координаты мини-мира). */
  cell: { x: number; y: number } | null = null;
  /** Мини-еда на столике в самом малюсеньком мире. */
  food: { id: keyof typeof MINI_FOOD_TEXT; t: number } | null = null;
  squeakT = 0;
  /** Скакалка крутится: угол, или null. */
  ropeAngle: number | null = null;
  hissT = 0;
  // облачко
  night = false;
  cloudX = 96;
  cloudY = 70;
  flyers: Flyer[] = [];
  private fallTo: number | null = null;
  /** На каком большом облачке стоит Пушок (null = на волшебном). */
  onBig: number | null = null;

  constructor(private g: Game) {
    this.pushok = new Pushok(() => g.sfx.play('hop'));
    dress(this.pushok, g.store.data);
    if (miniVisit.guitar) this.pushok.guitar = 'rainbow';
    if (miniVisit.place === 'home') {
      this.pushok.x = 64;
      this.pushok.y = 90;
    } else {
      this.pushok.frame = 'meditate';
      this.pushok.x = this.cloudX;
      this.pushok.y = this.cloudY + 4;
      for (let i = 0; i < 7; i++) this.flyers.push(this.newFlyer(i % 3 === 0 ? 'coin' : i % 3 === 1 ? 'apple' : 'butterfly', true));
    }
    g.store.update((s) => logEvent(s, miniVisit.depth >= MAX_DEPTH ? 'попал в самый малюсенький мир, там все размером с песчинку' : 'зашел в мини-мир, там все маленькое'));
  }

  get place(): MiniPlace {
    return miniVisit.place;
  }

  private newFlyer(kind: FlyKind, anywhere = false): Flyer {
    const dir = Math.random() < 0.5 ? -1 : 1;
    return {
      kind,
      x: anywhere ? 20 + Math.random() * (W - 40) : dir > 0 ? -8 : W + 8,
      y: 14 + Math.random() * 46,
      vx: dir * (10 + Math.random() * 12),
      phase: Math.random() * 10,
      color: BUTTERFLY_COLORS[Math.floor(Math.random() * BUTTERFLY_COLORS.length)],
    };
  }

  update(dt: number) {
    this.time += dt;
    this.pushok.update(dt);
    this.particles.update(dt);
    if (this.squeakT > 0) this.squeakT -= dt;
    if (this.hissT > 0) this.hissT -= dt;
    if (this.food) {
      this.food.t += dt;
      if (this.food.t > 3200) this.food = null;
    }
    if (this.place === 'cloud') {
      if (this.fallTo !== null) this.cloudX += (this.fallTo - this.cloudX) * Math.min(1, dt / 120);
      for (const f of this.flyers) {
        if (f.falling) {
          f.y += (30 * dt) / 1000;
          f.x += (this.cloudX + 10 - f.x) * Math.min(1, dt / 300);
          if (f.y >= this.cloudY - 2) {
            f.falling = false;
            this.particles.burst(f.x, f.y, 5);
            this.g.sfx.play('catch');
            Object.assign(f, this.newFlyer('butterfly'));
          }
          continue;
        }
        f.x += (f.vx * dt) / 1000;
        f.y += Math.sin((this.time + f.phase * 400) / 500) * 0.05 * dt / 16;
        if (f.x < -12 || f.x > W + 12) Object.assign(f, this.newFlyer(f.kind));
      }
    }
  }

  // ---------- касания ----------

  /** Точка мини-мира → логические координаты экрана. */
  private out(x: number, y: number, w: number, h: number) {
    return { x: this.box.x + x * this.k, y: this.box.y + y * this.k, w: w * this.k, h: h * this.k };
  }

  targets(safe: Rect): Target[] {
    const list: Target[] = [];
    if (this.place === 'home') {
      for (const o of HOME_OBJECTS) {
        const d = HOME_SPRITES[o.sprite];
        list.push({ id: `obj:${o.id}`, ...this.out(o.x, o.y, d.rows[0].length, d.rows.length), onTap: () => this.tapObject(o.id) });
      }
      const a = FRIENDS.almazik;
      list.push({ id: 'almazik', ...this.out(a.x - 7, a.y - 12, 14, 12), onTap: () => this.tapFriend('almazik') });
      const s = FRIENDS.snake;
      list.push({ id: 'snake', ...this.out(s.x - 13, s.y - 12, 26, 12), onTap: () => this.tapFriend('snake') });
    } else {
      list.push({ id: 'sun', ...this.out(150, 8, 15, 15), onTap: () => this.tapSky() });
      list.push({ id: 'cloud', ...this.out(this.cloudX - 18, this.cloudY + 1, 36, 13), onTap: () => this.tapCloud() });
      BIG_CLOUDS.forEach((c, i) => list.push({ id: `big:${i}`, ...this.out(c.x - 18, c.y, 36, 13), onTap: () => this.jumpToBig(i) }));
      this.flyers.forEach((f, i) => {
        if (!f.falling) list.push({ id: `fly:${i}`, ...this.out(f.x - 4, f.y - 4, 8, 8), onTap: () => this.catchFlyer(f) });
      });
    }
    const p = this.pushok;
    list.push({ id: 'pushok', ...this.out(p.x - 9, p.y - 17, 18, 18), onTap: () => (this.place === 'home' ? this.tapFriend('pushok') : this.jumpOff()) });
    if (this.cell) {
      const o = this.out(this.cell.x, this.cell.y, 0, 0);
      list.push({ id: 'cell', x: o.x - 4, y: o.y - 4, w: 9, h: 9, onTap: () => this.enterCell() });
    }
    for (const b of this.buttons(safe)) list.push({ id: `btn:${b.id}`, x: b.x, y: b.y, w: BTN, h: BTN, onTap: () => this.tapButton(b.id) });
    return list;
  }

  /** Кнопки: слева большая дверь (выйти), справа меню; открытое меню — локации и одежда. */
  buttons(safe: Rect) {
    const top = Math.ceil(safe.y0) + 3;
    const right = Math.floor(Math.min(safe.x1, W + 40)) - 3 - BTN;
    const list: { id: string; x: number; y: number }[] = [
      { id: 'exit', x: Math.ceil(safe.x0) + 3, y: top },
      { id: 'menu', x: right, y: top },
    ];
    if (this.menuOpen) {
      ['place:home', 'place:cloud', 'wear:guitar'].forEach((id, i) => list.push({ id, x: right, y: top + (i + 1) * (BTN + 3) }));
    }
    return list;
  }

  tapButton(id: string) {
    const g = this.g;
    g.sfx.play('tap');
    if (id === 'exit') {
      // через большую дверь: снова большие, в кафе Алмазика
      g.store.update((s) => logEvent(s, 'вышел из мини-мира через большую дверь и снова стал большим'));
      g.go('cafe');
      return;
    }
    if (id === 'menu') {
      this.menuOpen = !this.menuOpen;
      return;
    }
    if (id === 'wear:guitar') {
      miniVisit.guitar = !miniVisit.guitar;
      this.pushok.guitar = miniVisit.guitar ? 'rainbow' : null;
      if (!miniVisit.guitar) dress(this.pushok, g.store.data);
      this.particles.burst(this.box.x + this.pushok.x * this.k, this.box.y + (this.pushok.y - 10) * this.k, 5);
      return;
    }
    const place = id === 'place:cloud' ? 'cloud' : 'home';
    if (place === this.place) {
      this.menuOpen = false;
      return;
    }
    miniVisit.place = place;
    g.go('mini');
  }

  tapObject(id: string) {
    const o = HOME_OBJECTS.find((x) => x.id === id)!;
    const g = this.g;
    g.sfx.play('tap');
    if (id === 'table') {
      // столик в мини-мире: там мини-еда, какая именно — Пушок сам узнает
      const food = pickMiniFood();
      this.food = { id: food, t: 0 };
      g.store.update((s) => logEvent(s, `нашел на маленьком столике ${MINI_FOOD_TEXT[food]}`));
      this.pushok.run('eat', this.goEat(o.rest.x, o.rest.y));
      return;
    }
    // остальные предметы: те же занятия, что в большом домике (кроватка, скакалка, батут...)
    this.ropeAngle = null;
    const k = this.k;
    this.pushok.run(
      id,
      activityScript(o, {
        pushok: this.pushok,
        sfx: g.sfx,
        spawn: (sp, x, y, vx, vy, life) => {
          const q = this.out(x, y, 0, 0);
          this.particles.spawn(sp, q.x, q.y, vx * k, vy * k, life);
        },
        setRope: (a) => (this.ropeAngle = a),
        onTable: () => {},
        // на кухне мини-мира Пушок только нюхает кастрюльку и радуется (большая кухня осталась дома)
        onKitchen: () => this.pushok.run(null, this.pushok.joy(2)),
      }),
    );
  }

  private *goEat(x: number, y: number): Script {
    const p = this.pushok;
    yield* p.hopTo(x, y);
    yield* wait(900);
    for (let i = 0; i < 3; i++) {
      this.g.sfx.play('chew');
      yield* wait(260);
    }
    yield* p.joy(2);
  }

  /** Кто-то пискнул: появляется клеточка-вход в мир еще меньше. */
  tapFriend(who: 'pushok' | 'almazik' | 'snake') {
    const g = this.g;
    if (who === 'snake') {
      g.sfx.play('hiss');
      this.hissT = 900;
    } else {
      g.sfx.play('squeak');
      if (who === 'almazik') this.squeakT = 400;
      else if (!this.pushok.busy) this.pushok.run(null, this.pushok.joy(1, 4));
    }
    const at = who === 'pushok' ? { x: this.pushok.x, y: this.pushok.y } : FRIENDS[who];
    if (miniVisit.depth < MAX_DEPTH) {
      this.cell = { x: Math.round(at.x + 14), y: Math.round(at.y - 6) };
    } else {
      // меньше уже некуда: просто сердечко
      const o = this.out(at.x, at.y - 18, 0, 0);
      this.particles.spawn('heart', o.x, o.y, 0, -10, 900);
    }
  }

  enterCell() {
    if (!this.cell) return;
    this.g.sfx.play('poof');
    if (goDeeper()) {
      this.g.store.update((s) => logEvent(s, 'зашел через клеточку в мир еще меньше'));
      this.g.go('mini');
    }
  }

  // облачко

  tapSky() {
    this.g.sfx.play(this.night ? 'joy' : 'lullaby');
    this.night = !this.night;
  }

  /** «Облачко, поймай бабочку»: бабочка появляется сверху и опускается в облачко. */
  tapCloud() {
    this.g.sfx.play('magic');
    const f = this.newFlyer('butterfly');
    f.x = this.cloudX + 10;
    f.y = -6;
    f.falling = true;
    this.flyers.push(f);
    if (this.flyers.length > 12) this.flyers.splice(0, this.flyers.findIndex((x) => !x.falling) + 1);
  }

  catchFlyer(f: Flyer) {
    const o = this.out(f.x, f.y, 0, 0);
    this.particles.burst(o.x, o.y, 4);
    this.g.sfx.play(f.kind === 'coin' ? 'coin' : f.kind === 'apple' ? 'chew' : 'catch');
    Object.assign(f, this.newFlyer(f.kind));
  }

  /** Пушок прыгает с облачка, а облачко его ловит. */
  /** Тап по большому облачку: Пушок прыгает на него. */
  jumpToBig(i: number) {
    const p = this.pushok;
    if (p.busy || this.onBig === i) return;
    const c = BIG_CLOUDS[i];
    this.g.sfx.play('whee');
    const self = this;
    p.run('jump', (function* (): Script {
      p.frame = 'hopStretch';
      const sx = p.x;
      const sy = p.y;
      const tx = c.x;
      const ty = c.y + 3;
      const top = Math.min(sy, ty) - 18;
      yield* tween(650, (t) => {
        p.x = sx + (tx - sx) * t;
        // дуга через верх: вверх до top, потом вниз на облачко
        const base = sy + (ty - sy) * t;
        p.y = base - Math.sin(Math.PI * t) * (Math.min(sy, ty) - top);
      });
      p.x = tx;
      p.y = ty;
      self.onBig = i;
      self.g.sfx.play('boing');
      p.frame = 'happy2';
      yield* wait(200);
      p.frame = 'base';
    })());
  }

  jumpOff() {
    const p = this.pushok;
    if (p.busy) return;
    this.onBig = null;
    this.g.sfx.play('whee');
    const self = this;
    const land = Math.max(30, Math.min(W - 30, this.cloudX + (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 30)));
    p.run('jump', (function* (): Script {
      p.frame = 'hopStretch';
      const sx = p.x;
      const sy = p.y;
      yield* tween(400, (t) => {
        p.y = sy - Math.sin((t * Math.PI) / 2) * 30;
        p.x = sx + (land - sx) * t * 0.5;
      });
      self.fallTo = land;
      const top = p.y;
      const mx = p.x;
      yield* tween(CONFIG.mini.fallMs, (t) => {
        p.y = top + (self.cloudY + 4 - top) * t * t;
        p.x = mx + (land - mx) * t;
      });
      self.fallTo = null;
      self.cloudX = land;
      p.x = land;
      p.y = self.cloudY + 4;
      self.g.sfx.play('boing');
      yield* wait(150);
      p.frame = 'meditate';
    })());
  }

  // ---------- рисование ----------

  draw(r: Renderer) {
    const L = r.layout;
    const px = miniPx(L.scale, miniVisit.depth);
    this.k = px / L.scale;
    const bw = W * this.k;
    const bh = H * this.k;
    this.box = { x: Math.round((W - bw) / 2), y: Math.round((H - bh) / 2) + 6 };
    this.drawAround(r, L.view, bw, bh);

    const c = r.ctx;
    c.save();
    c.translate(this.box.x, this.box.y);
    c.scale(this.k, this.k);
    // мир внутри рамки: за край не рисуем
    c.beginPath?.();
    if (this.place === 'home') this.drawHome(r);
    else this.drawCloud(r);
    c.restore();
    if (this.cell) this.drawCell(r);

    if (this.cell) {
      const o = this.out(this.cell.x, this.cell.y, 0, 0);
      drawHintRing(r, o.x, o.y, 6, this.time, '#FFE58A');
    }
    if (this.food) this.drawFood(r);
    this.particles.draw(r);
    this.drawUi(r, L.safe);
  }

  /** Вокруг мини-мира: волшебная фиолетовая темнота с искорками и золотая полуовальная рамка. */
  private drawAround(r: Renderer, v: Rect, bw: number, bh: number) {
    const x0 = Math.floor(v.x0) - 1;
    const y0 = Math.floor(v.y0) - 1;
    r.rect(x0, y0, Math.ceil(v.x1 - v.x0) + 2, Math.ceil(v.y1 - v.y0) + 2, '#3B2A5C');
    for (let i = 0; i < 40; i++) {
      const sx = (i * 53) % 230 - 20;
      const sy = (i * 37) % 120 - 6;
      if ((Math.floor(this.time / 300) + i) % 4) r.rect(sx, sy, 1, 1, i % 3 ? '#9466D6' : '#FFE58A');
    }
    // рамка-полуовал: сверху дуга, по бокам и снизу ровно (по столбикам, чтобы дуга была сплошной)
    const { x, y } = this.box;
    const cx = x + bw / 2;
    const rx = bw / 2 + 3;
    const top = Math.max(4, Math.round(bh * 0.35));
    for (let xi = Math.floor(x - 3); xi < Math.ceil(x + bw + 3); xi++) {
      const d = (xi + 0.5 - cx) / rx;
      const hh = Math.round(top * Math.sqrt(Math.max(0, 1 - d * d)));
      r.rect(xi, y - hh, 1, hh + 1, '#5E3B96'); // свет из-под арки
      r.rect(xi, y - hh - 2, 1, 2, '#D9A21E');
    }
    r.rect(x - 3, y - 1, 2, bh + 4, '#D9A21E');
    r.rect(x + bw + 1, y - 1, 2, bh + 4, '#D9A21E');
    r.rect(x - 3, y + bh + 1, bw + 6, 2, '#D9A21E');
  }

  private drawHome(r: Renderer) {
    // те же стены, окно и пол, что в домике, только маленькие
    const FLOOR = 58;
    r.rect(0, 0, W, FLOOR, '#FFF4E2');
    for (let y = 6; y < FLOOR - 4; y += 10) for (let x = y % 20 ? 6 : 0; x < W; x += 12) r.rect(x, y, 1, 1, '#F6DFC3');
    r.rect(74, 28, 28, 20, '#5A4650');
    r.rect(75, 29, 26, 18, '#BFE6FA');
    r.rect(87, 29, 1, 18, '#5A4650');
    r.rect(75, 37, 26, 1, '#5A4650');
    r.rect(72, 48, 32, 2, '#B9825A');
    r.rect(0, FLOOR, W, 1, '#5A4650');
    r.rect(0, FLOOR + 1, W, 2, '#E7B985');
    r.rect(0, FLOOR + 3, W, H - FLOOR - 3, '#F3D6AE');
    for (let y = FLOOR + 12; y < H; y += 10) r.rect(0, y, W, 1, '#E5BF90');
    r.rect(68, 78, 40, 9, '#F7C6D3');

    const p = this.pushok;
    const rope = this.ropeAngle;
    const items: { y: number; draw: () => void }[] = HOME_OBJECTS.map((o) => ({
      y: o.y + HOME_SPRITES[o.sprite].rows.length,
      draw: () => {
        if (o.id === 'rope' && rope !== null) return; // скакалка в лапках у Пушка
        const sprite = o.id === 'bed' && p.overlay ? 'bedSleep' : o.sprite;
        r.sprite(`home.${sprite}`, HOME_SPRITES[sprite], o.x, o.y);
      },
    }));
    const a = FRIENDS.almazik;
    const sq = this.squeakT > 0;
    const hop = sq ? Math.round(Math.sin((this.squeakT / 400) * Math.PI) * 3) : 0;
    items.push({ y: a.y, draw: () => r.sprite(sq ? 'mini.almazikSqueak' : 'mini.almazik', sq ? MINI_SPRITES.almazikSqueak : MINI_SPRITES.almazik, a.x - 6, a.y - 12 - hop) });
    const s = FRIENDS.snake;
    const hiss = this.hissT > 0 && Math.floor(this.hissT / 150) % 2 === 1;
    items.push({
      y: s.y,
      draw: () => {
        r.sprite(hiss ? 'mini.snakeHiss' : 'mini.snake', hiss ? MINI_SPRITES.snakeHiss : MINI_SPRITES.snake, s.x - 13, s.y - 12);
        r.sprite('mini.snakeSpots', MINI_SPRITES.snakeSpots, s.x - 13, s.y - 12);
      },
    });
    items.push({
      y: p.sortY ?? p.y,
      draw: () => {
        if (rope !== null) drawRope(r, p, rope, false);
        r.pushok(p);
        if (p.overlay) r.sprite(`home.${p.overlay.sprite}`, HOME_SPRITES[p.overlay.sprite], p.overlay.x, p.overlay.y);
        if (rope !== null) drawRope(r, p, rope, true);
      },
    });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.draw();
  }

  private drawCloud(r: Renderer) {
    const day = ['#A9DCF7', '#BFE6FA', '#D2EEFC', '#E3F5FD'];
    const night = ['#1C2156', '#232963', '#2C3271', '#373E7E'];
    const bands = this.night ? night : day;
    bands.forEach((col, i) => r.rect(0, (i * H) / 4, W, H / 4 + 1, col));
    if (this.night) {
      for (let i = 0; i < 24; i++) if ((Math.floor(this.time / 400) + i) % 5) r.rect((i * 41) % W, (i * 23) % 60 + 2, 1, 1, '#FFF6C8');
      r.sprite('mini.moon', MOON, 151, 8);
    } else r.sprite('mini.sun', SUN, 150, 8);
    r.sprite('icon.cloud', ICONS.cloud, 96, 12);
    // большие облачка: на них можно запрыгнуть
    for (const c of BIG_CLOUDS) r.sprite('cloud.big', BIG_CLOUD, c.x - 18, c.y);
    for (const f of this.flyers) {
      if (f.kind === 'apple') r.sprite('food.apple', FOOD_SPRITES.apple, Math.round(f.x) - 6, Math.round(f.y) - 6);
      else if (f.kind === 'coin') r.sprite('item.coin', COIN, Math.round(f.x) - 2, Math.round(f.y) - 2);
      else {
        const open = Math.floor((this.time + f.phase * 300) / 140) % 2 === 0;
        r.sprite(`bf:${open ? 1 : 0}:${f.color}`, butterfly(open, f.color), Math.round(f.x) - 3, Math.round(f.y) - 2);
      }
    }
    r.pushok(this.pushok);
    // Пушок стоит в большом облачке: облачко спереди, как у волшебного
    if (this.onBig !== null) {
      const c = BIG_CLOUDS[this.onBig];
      r.sprite('cloud.big', BIG_CLOUD, c.x - 18, c.y);
    }
    r.sprite('cloud.big', BIG_CLOUD, Math.round(this.cloudX) - 18, this.cloudY + 1);
  }

  private drawCell(r: Renderer) {
    // клеточка-вход рисуется обычного размера: ее должно быть видно и в самом малом мире
    const o = this.out(this.cell!.x, this.cell!.y, 0, 0);
    const bob = Math.round(Math.sin(this.time / 200));
    r.sprite('mini.cell', MINI_SPRITES.cell, Math.round(o.x) - 3, Math.round(o.y) - 3 + bob);
  }

  /** Мини-еда: Пушок узнает, какая она — показываем ее крупно над столиком. */
  private drawFood(r: Renderer) {
    const f = this.food!;
    const def = (FOOD_SPRITES as Record<string, SpriteDef>)[f.id] ?? DISH_SPRITES[f.id];
    const table = HOME_OBJECTS.find((o) => o.id === 'table')!;
    const o = this.out(table.x + 12, table.y, 0, 0);
    const w = def.rows[0].length;
    const hh = def.rows.length;
    const rise = Math.min(1, f.t / 500) * 10;
    // пузырик-лупа
    const bx = Math.round(o.x - w - 3);
    const by = Math.round(o.y - hh * 2 - 8 - rise);
    r.rect(bx - 1, by - 1, w * 2 + 6, hh * 2 + 6, '#5A4650');
    r.rect(bx, by, w * 2 + 4, hh * 2 + 4, '#FFFFFF');
    r.sprite(`food.big.${f.id}`, def, bx + 2, by + 2, 2);
    r.rect(Math.round(o.x), by + hh * 2 + 5, 1, Math.max(1, Math.round(o.y - (by + hh * 2 + 5))), '#5A4650');
  }

  private drawUi(r: Renderer, safe: Rect) {
    for (const b of this.buttons(safe)) {
      const icon =
        b.id === 'exit'
          ? MINI_ICONS.door
          : b.id === 'menu'
            ? MINI_ICONS.menu
            : b.id === 'place:home'
              ? ITEM_ICONS.house
              : b.id === 'place:cloud'
                ? ICONS.cloud
                : GUITARS.rainbow;
      const active = (b.id === 'place:home' && this.place === 'home') || (b.id === 'place:cloud' && this.place === 'cloud') || (b.id === 'wear:guitar' && miniVisit.guitar);
      drawButton(r, b, `miniBtn.${b.id}`, icon, 0, active);
    }
    if (this.menuOpen) {
      // вешалка рядом с гитарой: это меню одежды
      const g = this.buttons(safe).find((b) => b.id === 'wear:guitar')!;
      r.sprite('miniIcon.hanger', MINI_ICONS.hanger, g.x - 12, g.y + 7);
    }
    // глубина: сколько миров вниз (точечки под меню)
    const m = this.buttons(safe).find((b) => b.id === 'exit')!;
    for (let i = 0; i < miniVisit.depth; i++) r.sprite('small.sparkle', SMALL_SPRITES.sparkle, m.x + 26 + i * 5, m.y + 9);
  }
}
