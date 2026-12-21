import type { Sfx } from '../audio/sfx';
import { CONFIG } from '../config';
import type { Renderer } from '../engine/renderer';
import { during, tween, wait, type Pushok, type Script } from '../pushok/actor';
import type { SmallSpriteId } from '../sprites/home-objects';
import type { HomeObject } from './home';

// Занятия Пушка на предметах домика (кроватка, лазилка, ванна, туалет, батут, горка, скакалка).
// Общие для настоящего домика и маленького домика в мини-мире.

export interface ActivityCtx {
  pushok: Pushok;
  sfx: Sfx;
  /** Значок-частица в координатах домика. */
  spawn(sprite: SmallSpriteId, x: number, y: number, vx: number, vy: number, life: number): void;
  /** Скакалка крутится (угол) или убрана (null). */
  setRope(angle: number | null): void;
  /** Дошел до столика. */
  onTable(): void;
  /** Понюхал кастрюльку на кухне. */
  onKitchen(): void;
}

export function* activityScript(o: HomeObject, c: ActivityCtx): Script {
  const p = c.pushok;
  const ms = CONFIG.activityMs[o.id];
  const sfx = c.sfx;
  switch (o.id) {
    case 'bed': {
      yield* p.hopTo(o.rest.x, o.rest.y);
      p.sortY = 66.1;
      yield* p.jumpTo(15, 60, 8);
      p.frame = 'sleep';
      p.overlay = { sprite: 'bedBlanket', x: o.x, y: o.y };
      sfx.play('lullaby');
      let z = 0;
      yield* during(ms, (t) => {
        if (t > z) {
          z += 900;
          c.spawn('z', p.x + 6, p.y - 16, 6, -10, 1400);
        }
      });
      p.overlay = null;
      sfx.play('joy');
      yield* p.joy(1, 3);
      yield* p.jumpTo(o.rest.x, o.rest.y, 8);
      p.sortY = null;
      break;
    }
    case 'climber': {
      yield* p.hopTo(o.rest.x, o.rest.y);
      p.sortY = 64.1;
      yield* p.jumpTo(53, 64, 4, 300);
      const step = (ms - 900) / 6;
      const climbTo = (y: number, msStep: number) => {
        const sy = p.y;
        return tween(msStep, (t) => (p.y = sy + (y - sy) * t));
      };
      for (const y of [51, 43, 35]) {
        sfx.play('climb');
        yield* climbTo(y, step);
      }
      sfx.play('joy');
      yield* p.joy(1, 3);
      for (const y of [43, 51, 64]) yield* climbTo(y, step * 0.8);
      yield* p.hopTo(o.rest.x, o.rest.y);
      break;
    }
    case 'bath': {
      yield* p.hopTo(o.rest.x, o.rest.y);
      p.sortY = 63.9; // за бортиком ванны
      yield* p.jumpTo(121, 58, 12);
      sfx.play('splash');
      let b = 0;
      yield* during(ms, (t) => {
        p.lift = Math.sin(t / 180);
        p.frame = Math.floor(t / 600) % 2 ? 'happy1' : 'base';
        if (t > b) {
          b += 260;
          c.spawn('bubble', 110 + Math.random() * 22, 50, (Math.random() - 0.5) * 8, -12 - Math.random() * 8, 1200);
        }
        if (Math.floor(t / 1100) !== Math.floor((t - 16) / 1100)) sfx.play('splash');
      });
      p.lift = 0;
      yield* p.jumpTo(o.rest.x, o.rest.y, 12);
      p.sortY = null;
      break;
    }
    case 'toilet': {
      yield* p.hopTo(o.rest.x, o.rest.y);
      p.sortY = 64.1;
      yield* p.jumpTo(142, 55, 8);
      // сидит с закрытыми глазами и чуть ерзает
      yield* during(ms * 0.45, (t) => {
        p.frame = 'meditate';
        p.lift = Math.floor(t / 250) % 2 ? -1 : 0;
      });
      p.lift = 0;
      sfx.play('flush');
      p.frame = 'happy1';
      for (let i = 0; i < 6; i++) {
        c.spawn('bubble', 138 + Math.random() * 6, 56, (Math.random() - 0.5) * 16, -14 - Math.random() * 10, 900);
      }
      yield* during(ms * 0.3, (t) => (p.frame = Math.floor(t / 200) % 2 ? 'happy2' : 'happy1'));
      yield* p.jumpTo(o.rest.x, o.rest.y, 8);
      p.sortY = null;
      sfx.play('joy');
      yield* p.joy(1, 3);
      break;
    }
    case 'trampoline': {
      p.sortY = 100.1;
      yield* p.hopTo(o.rest.x, o.rest.y);
      const n = Math.max(3, Math.round(ms / 650));
      for (let i = 0; i < n; i++) {
        sfx.play('boing');
        yield* tween(ms / n, (t) => {
          p.lift = -Math.sin(Math.PI * t) * 20;
          p.frame = t < 0.12 || t > 0.9 ? 'happy1' : 'happy2';
        });
        c.spawn('sparkle', p.x + (i % 2 ? 9 : -10), p.y - 4, 0, -10, 500);
      }
      break;
    }
    case 'table': {
      // за столиком кормят: открываем крупный план
      p.sortY = 97.9;
      yield* p.hopTo(o.rest.x, o.rest.y);
      c.onTable();
      break;
    }
    case 'slide': {
      p.sortY = 100.1;
      yield* p.hopTo(103, 101);
      sfx.play('climb');
      yield* tween(ms * 0.35, (t) => {
        p.y = 101 + (70 - 101) * t;
        p.frame = Math.floor(t * 8) % 2 ? 'hopStretch' : 'base';
      });
      p.frame = 'happy2';
      sfx.play('whee');
      yield* tween(ms * 0.35, (t) => {
        const e = t * t;
        p.x = 110 + 24 * e;
        p.y = 70 + 24 * e;
      });
      c.spawn('sparkle', 136, 92, 10, -10, 500);
      yield* p.jumpTo(o.rest.x, o.rest.y, 6, 350);
      sfx.play('joy');
      yield* p.joy(1, 3);
      break;
    }
    case 'rope': {
      yield* p.hopTo(o.rest.x, o.rest.y);
      p.sortY = 99.5;
      const period = 700;
      let last = 0;
      yield* during(ms, (t) => {
        const a = ((t / period) % 1) * Math.PI * 2;
        c.setRope(a);
        // веревка внизу (a около π): Пушок подпрыгивает
        const d = Math.cos(a - Math.PI);
        p.lift = d > 0.3 ? -d * 6 : 0;
        p.frame = d > 0.3 ? 'happy2' : 'happy1';
        const turn = Math.floor(t / period);
        if (turn !== last) {
          last = turn;
          sfx.play('rope');
        }
      });
      c.setRope(null);
      sfx.play('joy');
      break;
    }
    case 'kitchen': {
      // Пушок нюхает кастрюльку и зовет на кухню
      yield* p.hopTo(o.rest.x, o.rest.y);
      sfx.play('sniff');
      c.spawn('steam', 168, 26, 0, -9, 900);
      yield* during(500, () => (p.frame = 'sniff'));
      c.onKitchen();
      break;
    }
  }
  yield* wait(0);
}

/** Скакалка в лапках: дуга перед Пушком или за ним (front), угол a. */
export function drawRope(r: Renderer, p: Pushok, a: number, front: boolean) {
  const isFront = Math.sin(a) > 0;
  if (isFront !== front) return;
  const hx = Math.round(p.x);
  const hy = Math.round(p.y) - 8;
  const half = 12;
  const sag = -Math.cos(a) * 10; // >0 вниз
  for (let dx = -half; dx <= half; dx++) {
    const t = dx / half;
    const y = Math.round(hy + sag * (1 - t * t));
    r.rect(hx + dx, y, 1, 1, '#E8457A');
  }
  r.rect(hx - half - 2, hy - 1, 3, 3, '#5A4650');
  r.rect(hx - half - 1, hy, 1, 1, '#F5C542');
  r.rect(hx + half, hy - 1, 3, 3, '#5A4650');
  r.rect(hx + half + 1, hy, 1, 1, '#F5C542');
}
