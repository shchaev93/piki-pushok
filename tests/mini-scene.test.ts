import { describe, expect, it } from 'vitest';
import { enterMini } from '../src/game/mini';
import { defaultSave } from '../src/save/schema';
import { MiniScene } from '../src/scenes/mini';

// Кира (21.12.2026): в мини-мире на скакалке и кроватке Пушок только подпрыгивал и пускал сердечки.
// Теперь предметы мини-домика дают те же занятия, что в большом домике.

function scene() {
  const data = defaultSave(Date.now());
  const g = {
    store: { data, update: (f: (s: typeof data) => void) => f(data) },
    sfx: { play: () => {} },
    go: () => {},
    openAdult: () => {},
    now: () => Date.now(),
    minTarget: () => 12,
    talk: {},
  } as never;
  enterMini();
  return new MiniScene(g);
}
const run = (m: MiniScene, ms: number, check?: () => boolean) => {
  for (let t = 0; t < ms; t += 16) {
    m.update(16);
    if (check?.()) return true;
  }
  return false;
};

describe('мини-домик: занятия на предметах', () => {
  it('скакалка: Пушок прыгает на скакалке (скакалка крутится)', () => {
    const m = scene();
    m.tapObject('rope');
    expect(run(m, 4000, () => m.ropeAngle !== null)).toBe(true);
  });

  it('кроватка: Пушок ложится под одеяло', () => {
    const m = scene();
    m.tapObject('bed');
    expect(run(m, 4000, () => m.pushok.overlay?.sprite === 'bedBlanket')).toBe(true);
  });

  it('остальные предметы: Пушок занят своим занятием, а не только радуется', () => {
    for (const id of ['climber', 'bath', 'toilet', 'trampoline', 'slide']) {
      const m = scene();
      m.tapObject(id);
      expect(m.pushok.busy, id).toBe(id);
      run(m, 1500);
      expect(m.pushok.busy, id).toBe(id);
    }
  });

  it('столик: мини-еда на любой глубине', () => {
    const m = scene();
    m.tapObject('table');
    expect(m.food).not.toBeNull();
  });
});

describe('мини-облачко: большие облачка', () => {
  it('Пушок запрыгивает на большое облачко и спрыгивает обратно на волшебное', async () => {
    const { miniVisit } = await import('../src/game/mini');
    const m = scene();
    miniVisit.place = 'cloud';
    const c = new MiniScene((m as unknown as { g: never }).g);
    c.jumpToBig(0);
    run(c, 1200);
    expect(c.onBig).toBe(0);
    expect(c.pushok.busy).toBeNull();
    const onBigY = c.pushok.y;
    c.jumpOff();
    expect(c.onBig).toBeNull();
    run(c, 2000);
    expect(c.pushok.y).toBe(c.cloudY + 4);
    expect(c.pushok.y).not.toBe(onBigY);
    miniVisit.place = 'home';
  });
});
