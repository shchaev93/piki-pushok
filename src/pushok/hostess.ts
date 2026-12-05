import { CONFIG } from '../config';
import type { HostessFrame } from '../sprites/hostess';
import { tween, type Script } from './actor';

/** Хозяйка дома мечты в игре: ходит шажками, моргает, колдует. Сценарии — как у Пушка. */
export class Hostess {
  /** Нижний центр в координатах сцены. */
  x = 60;
  y = 88;
  lift = 0;
  frame: HostessFrame = 'base';
  busy: string | null = null;
  private script: Script | null = null;
  private blinkIn = 2500;
  private blinkLeft = 0;

  get displayFrame(): HostessFrame {
    return this.frame === 'base' && this.blinkLeft > 0 ? 'blink' : this.frame;
  }

  run(busy: string | null, script: Script) {
    try {
      this.script?.return(undefined);
    } catch {
      /* сценарий прерывает сам себя */
    }
    this.frame = 'base';
    this.lift = 0;
    this.busy = busy;
    this.script = script;
    this.step(0);
  }

  update(dt: number) {
    if (this.script) this.step(dt);
    if (this.blinkLeft > 0) this.blinkLeft -= dt;
    else if ((this.blinkIn -= dt) <= 0) {
      this.blinkLeft = CONFIG.pushok.blinkMs;
      const [a, b] = CONFIG.pushok.blinkEveryMs;
      this.blinkIn = a + Math.random() * (b - a);
    }
  }

  private step(dt: number) {
    const r = this.script!.next(dt);
    if (r.done) {
      this.script = null;
      this.busy = null;
      this.frame = 'base';
      this.lift = 0;
    }
  }

  /** Идет шажками к точке. */
  *walkTo(x: number, y: number, speed = 45): Script {
    const sx = this.x;
    const sy = this.y;
    const dist = Math.hypot(x - sx, y - sy);
    if (dist < 0.5) return;
    const ms = Math.max(200, (dist / speed) * 1000);
    yield* tween(ms, (t) => {
      this.x = sx + (x - sx) * t;
      this.y = sy + (y - sy) * t;
      const step = Math.floor((t * ms) / 160);
      this.frame = t >= 1 ? 'base' : step % 2 ? 'walk1' : 'walk2';
      this.lift = t >= 1 ? 0 : -(step % 2);
    });
    this.frame = 'base';
    this.lift = 0;
  }

  /** Подпрыгивает от радости, руки вверх. */
  *joy(times = 2, height = 4): Script {
    for (let i = 0; i < times; i++) {
      yield* tween(400, (t) => {
        this.lift = -Math.sin(Math.PI * t) * height;
        this.frame = t < 0.15 || t > 0.85 ? 'base' : 'joy';
      });
    }
    this.lift = 0;
    this.frame = 'base';
  }

  /** Зайчик-вампир: сначала прыгает очень высоко (крылышки сложены), потом летит. */
  jumping = false;
  *bunnyLeap(): Script {
    this.jumping = true;
    try {
      yield* tween(550, (t) => {
        this.lift = -50 * Math.sin((t * Math.PI) / 2);
      });
      this.jumping = false;
      yield* tween(700, (t) => {
        this.lift = -50 * (1 - t);
      });
    } finally {
      this.jumping = false;
      this.lift = 0;
    }
  }

  /** Постоять в позе (щелчок, брызгает) ms миллисекунд. */
  *pose(frame: HostessFrame, ms: number): Script {
    yield* tween(ms, () => {
      this.frame = frame;
    });
    this.frame = 'base';
  }
}
