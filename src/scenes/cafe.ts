import type { Target } from '../engine/input';
import type { Rect } from '../engine/layout';
import type { Renderer } from '../engine/renderer';
import { enterMini, squeak, type CopyStack } from '../game/mini';
import { logEvent } from '../game/journal';
import { dress } from '../pushok/dress';
import { Pushok, wait, type Script } from '../pushok/actor';
import { MINI_SPRITES, type MiniSpriteId } from '../sprites/mini';
import { Particles } from './particles';
import type { Game, Scene } from './scene';
import { drawHomeButton, homeButton } from './ui';

// Кафе Драгоценного Алмазика. Копии-алмазики устроили тут «перекосяк»: посуда на полу,
// кетчупы на потолке, столы непонятно где. Большая дверь ведет в «Пики Пушок»,
// маленькая полуовальная дверка — в мини-мир.

const FLOOR_Y = 70;

/** Где что стоит (левый верхний угол спрайта). */
const PLACES = {
  bigDoor: { x: 8, y: FLOOR_Y - 48 },
  miniDoor: { x: 172, y: FLOOR_Y - 11 },
  tableTilt: { x: 44, y: FLOOR_Y - 10 },
  table: { x: 84, y: FLOOR_Y - 13 },
  tableUpside: { x: 128, y: FLOOR_Y - 8 },
};
/** Кетчупы приклеены к потолку. */
const KETCHUPS = [38, 66, 104, 142, 160];
/** Посуда на полу. */
const FLOOR_THINGS: { s: MiniSpriteId; x: number; y: number }[] = [
  { s: 'cup', x: 36, y: 86 },
  { s: 'plate', x: 60, y: 99 },
  { s: 'cup', x: 118, y: 101 },
  { s: 'plate', x: 150, y: 84 },
  { s: 'plate', x: 22, y: 104 },
];

interface Runner {
  x: number;
  y: number;
  vx: number;
  lift: number;
  hop: number;
  squeakT: number;
}

interface Drop {
  x: number;
  y: number;
  vy: number;
  /** Упала: лужица на полу, мс до исчезновения. */
  splat: number;
}

export class CafeScene implements Scene {
  readonly id = 'cafe' as const;
  readonly pushok: Pushok;
  private time = 0;
  private particles = new Particles();
  /** Алмазик: нижний центр. */
  almazik = { x: 70, y: 96, lift: 0, squeakT: 0 };
  snake = { x: 138, y: 100, hissT: 0 };
  readonly copies: CopyStack = { onHead: 0, running: 0 };
  runners: Runner[] = [];
  private drops: Drop[] = [];
  /** Идут в маленькую дверку: 0..1, null — не идут. */
  entering: number | null = null;

  constructor(private g: Game) {
    this.pushok = new Pushok(() => g.sfx.play('hop'));
    this.pushok.x = 104;
    this.pushok.y = 94;
    dress(this.pushok, g.store.data);
    g.store.update((s) => logEvent(s, 'пришел в кафе Драгоценного Алмазика'));
  }

  update(dt: number) {
    this.time += dt;
    this.pushok.update(dt);
    this.particles.update(dt);
    const a = this.almazik;
    if (a.squeakT > 0) a.squeakT -= dt;
    a.lift = a.squeakT > 0 ? -Math.sin((a.squeakT / 400) * Math.PI) * 3 : 0;
    if (this.snake.hissT > 0) this.snake.hissT -= dt;
    for (const r of this.runners) {
      r.x += (r.vx * dt) / 1000;
      if (r.x < 24 || r.x > 168) r.vx = -r.vx;
      r.hop += dt;
      r.lift = -Math.abs(Math.sin(r.hop / 140)) * 2;
      if (r.squeakT > 0) {
        r.squeakT -= dt;
        r.lift -= Math.sin((r.squeakT / 400) * Math.PI) * 6;
      }
    }
    for (const d of this.drops) {
      if (d.splat > 0) d.splat -= dt;
      else {
        d.vy += (240 * dt) / 1000;
        d.y += (d.vy * dt) / 1000;
        if (d.y >= FLOOR_Y + 8) {
          d.splat = 2500;
          this.g.sfx.play('pop');
        }
      }
    }
    this.drops = this.drops.filter((d) => d.splat > 0 || d.y < FLOOR_Y + 8);
    if (this.entering !== null) {
      this.entering = Math.min(1, this.entering + dt / 1400);
      if (this.entering >= 1) {
        this.entering = null;
        enterMini();
        this.g.go('mini');
      }
    }
  }

  // ---------- касания ----------

  targets(safe: Rect): Target[] {
    if (this.entering !== null) return [];
    const list: Target[] = [];
    const size = (s: MiniSpriteId) => ({ w: MINI_SPRITES[s].rows[0].length, h: MINI_SPRITES[s].rows.length });
    for (const kx of KETCHUPS) {
      list.push({ id: `ketchup:${kx}`, x: kx, y: 2, w: 5, h: 8, onTap: () => this.tapKetchup(kx) });
    }
    list.push({ id: 'bigDoor', ...PLACES.bigDoor, ...size('bigDoor'), onTap: () => this.goHome() });
    list.push({ id: 'miniDoor', ...PLACES.miniDoor, ...size('miniDoor'), onTap: () => this.tapMiniDoor() });
    const s = this.snake;
    list.push({ id: 'snake', x: s.x - 13, y: s.y - 12, w: 26, h: 12, onTap: () => this.tapSnake() });
    const a = this.almazik;
    list.push({ id: 'almazik', x: a.x - 7, y: a.y - 12 - this.copies.onHead * 7, w: 14, h: 12 + this.copies.onHead * 7, onTap: () => this.tapAlmazik() });
    this.runners.forEach((r, i) => {
      list.push({ id: `copy:${i}`, x: r.x - 5, y: r.y - 8, w: 9, h: 8, onTap: () => this.tapRunner(r) });
    });
    const p = this.pushok;
    list.push({ id: 'pushok', x: p.x - 9, y: p.y - 17, w: 18, h: 18, onTap: () => this.tapPushok() });
    const hb = homeButton(safe);
    list.push({ id: 'btn:home', x: hb.x, y: hb.y, w: 22, h: 22, onTap: () => this.goHome() });
    return list;
  }

  private goHome() {
    this.g.sfx.play('tap');
    this.g.go('home');
  }

  tapAlmazik() {
    const g = this.g;
    g.sfx.play('squeak');
    this.almazik.squeakT = 400;
    const what = squeak(this.copies);
    const a = this.almazik;
    if (what === 'grow') {
      this.particles.burst(a.x, a.y - 14 - this.copies.onHead * 6, 5);
      g.store.update((s) => logEvent(s, 'Алмазик пискнул, и у него на голове появилась копия поменьше'));
      return;
    }
    // копии спрыгивают и бегают по кафе
    while (this.runners.length < this.copies.running) {
      const dir = this.runners.length % 2 ? 1 : -1;
      this.runners.push({ x: a.x + dir * 6, y: 78 + ((this.runners.length * 7) % 24), vx: dir * (18 + Math.random() * 16), lift: 0, hop: Math.random() * 500, squeakT: 0 });
    }
    this.particles.burst(a.x, a.y - 18, 8);
    g.store.update((s) => logEvent(s, 'копии Алмазика спрыгнули и бегают по кафе'));
  }

  private tapRunner(r: Runner) {
    this.g.sfx.play('squeak');
    r.squeakT = 400;
    r.vx = -r.vx;
  }

  private tapSnake() {
    this.g.sfx.play('hiss');
    this.snake.hissT = 900;
  }

  private tapKetchup(x: number) {
    this.g.sfx.play('tap');
    this.drops.push({ x: x + 1, y: 10, vy: 0, splat: 0 });
  }

  private tapPushok() {
    if (this.pushok.busy) return;
    this.g.sfx.play('joy');
    this.particles.spawn('heart', this.pushok.x, this.pushok.y - 18, 0, -14, 900);
    this.pushok.run(null, this.pushok.joy(2));
  }

  /** Все вместе идут к маленькой дверке и заходят туда маленькими. */
  tapMiniDoor() {
    if (this.entering !== null) return;
    this.g.sfx.play('magic');
    this.pushok.run('door', this.walkToDoor());
    this.entering = 0;
  }

  private *walkToDoor(): Script {
    yield* this.pushok.hopTo(166, 72);
    yield* wait(2000);
  }

  // ---------- рисование ----------

  draw(r: Renderer) {
    const v = r.layout.view;
    const safe = r.layout.safe;
    this.drawRoom(r, v);
    const sp = (s: MiniSpriteId, x: number, y: number) => r.sprite(`mini.${s}`, MINI_SPRITES[s], x, y);

    for (const kx of KETCHUPS) sp('ketchup', kx, 2);
    const opening = this.entering !== null;
    sp('bigDoor', PLACES.bigDoor.x, PLACES.bigDoor.y);
    sp(opening ? 'miniDoorOpen' : 'miniDoor', PLACES.miniDoor.x, PLACES.miniDoor.y);
    sp('tableTilt', PLACES.tableTilt.x, PLACES.tableTilt.y);
    sp('table', PLACES.table.x, PLACES.table.y);
    sp('cup', PLACES.table.x + 15, PLACES.table.y - 4); // единственная чашка на месте
    sp('tableUpside', PLACES.tableUpside.x, PLACES.tableUpside.y);
    for (const f of FLOOR_THINGS) sp(f.s, f.x, f.y);
    for (const d of this.drops) {
      if (d.splat > 0) {
        r.rect(d.x - 2, FLOOR_Y + 9, 5, 1, '#D93A55');
        r.rect(d.x - 1, FLOOR_Y + 8, 3, 1, '#D93A55');
      } else sp('drop', d.x - 1, d.y);
    }

    // герои: кто ниже на экране, тот впереди
    const k = this.entering ?? 0;
    const door = { x: PLACES.miniDoor.x + 7, y: FLOOR_Y + 1 };
    const toDoor = (x: number, y: number) => ({ x: x + (door.x - x) * k, y: y + (door.y - y) * k });
    const shrink = 1 - 0.75 * k;
    const items: { y: number; draw: () => void }[] = [];
    const a = this.almazik;
    items.push({
      y: a.y,
      draw: () => {
        const pos = toDoor(a.x, a.y);
        scaled(r, pos.x, pos.y + a.lift, shrink, () => this.drawAlmazik(r));
      },
    });
    const s = this.snake;
    items.push({
      y: s.y,
      draw: () => {
        const pos = toDoor(s.x, s.y);
        scaled(r, pos.x, pos.y, shrink, () => {
          sp(s.hissT > 0 && Math.floor(s.hissT / 150) % 2 ? 'snakeHiss' : 'snake', -13, -12);
          sp('snakeSpots', -13, -12);
        });
      },
    });
    for (const c of this.runners) {
      items.push({ y: c.y, draw: () => sp('copy', c.x - 4, c.y - 8 + c.lift) });
    }
    const p = this.pushok;
    items.push({
      y: p.y,
      draw: () => {
        if (k > 0.5) {
          // заходит в дверку: уменьшается
          const pos = toDoor(p.x, p.y);
          const sx = p.x;
          const sy = p.y;
          p.x = 0;
          p.y = 0;
          scaled(r, pos.x, pos.y, shrink, () => r.pushok(p));
          p.x = sx;
          p.y = sy;
        } else r.pushok(p);
      },
    });
    items.sort((x, y) => x.y - y.y);
    for (const it of items) it.draw();

    this.particles.draw(r);
    drawHomeButton(r, safe);
  }

  /** Алмазик и копии у него на голове (рисуется от нижнего центра в точке 0,0). */
  private drawAlmazik(r: Renderer) {
    const sq = this.almazik.squeakT > 0;
    r.sprite(sq ? 'mini.almazikSqueak' : 'mini.almazik', sq ? MINI_SPRITES.almazikSqueak : MINI_SPRITES.almazik, -6, -12);
    if (this.copies.onHead >= 1) r.sprite('mini.copy', MINI_SPRITES.copy, -4, -19);
    if (this.copies.onHead >= 2) r.sprite('mini.tiny', MINI_SPRITES.tiny, -2, -23);
  }

  private drawRoom(r: Renderer, v: Rect) {
    const x0 = Math.floor(v.x0) - 1;
    const w = Math.ceil(v.x1 - v.x0) + 2;
    const y0 = Math.floor(v.y0) - 1;
    // потолок
    r.rect(x0, y0, w, 2 - y0, '#B9825A');
    // стена: теплая, в полоску, как в кафе в Испании
    r.rect(x0, 2, w, FLOOR_Y - 2, '#FBE3D0');
    for (let x = Math.floor(x0 / 10) * 10; x < x0 + w; x += 10) r.rect(x, 2, 4, FLOOR_Y - 22, '#F7D2BC');
    // плитка внизу стены
    for (let x = Math.floor(x0 / 6) * 6, i = 0; x < x0 + w; x += 6, i++) {
      r.rect(x, FLOOR_Y - 20, 6, 20, i % 2 ? '#F2E3C6' : '#8ECDF2');
      r.rect(x + 2, FLOOR_Y - 12, 2, 2, i % 2 ? '#E8457A' : '#FFFFFF');
    }
    r.rect(x0, FLOOR_Y - 21, w, 1, '#5A4650');
    // вывеска над стойкой: чашечка и алмаз
    r.rect(74, 14, 44, 14, '#5A4650');
    r.rect(75, 15, 42, 12, '#E8457A');
    r.sprite('mini.cup', MINI_SPRITES.cup, 84, 19);
    r.sprite('mini.copy', MINI_SPRITES.copy, 100, 17);
    // пол в клетку
    r.rect(x0, FLOOR_Y, w, 1, '#5A4650');
    const yEnd = Math.ceil(v.y1) + 1;
    for (let y = FLOOR_Y + 1, row = 0; y < yEnd; y += 8, row++) {
      for (let x = Math.floor(x0 / 16) * 16 - (row % 2 ? 8 : 0); x < x0 + w; x += 16) {
        r.rect(x, y, 8, 8, '#F2E3C6');
        r.rect(x + 8, y, 8, 8, '#E7B985');
      }
    }
  }
}

/** Рисует fn в точке (x, y) уменьшенным в k раз (fn рисует относительно 0,0). */
function scaled(r: Renderer, x: number, y: number, k: number, fn: () => void) {
  const c = r.ctx;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (k !== 1) c.scale(k, k);
  fn();
  c.restore();
}
