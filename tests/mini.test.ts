import { describe, expect, it } from 'vitest';
import { enterMini, goDeeper, MAX_DEPTH, MINI_FOOD_TEXT, MINI_FOODS, miniPx, miniVisit, pickMiniFood, squeak } from '../src/game/mini';
import { DISH_SPRITES, FOOD_SPRITES } from '../src/sprites/items';

describe('мини-мир: все меньше и меньше', () => {
  it('пиксель мини-мира целый, на каждой глубине меньше, а на последней всегда 1 (песчинка)', () => {
    for (const scale of [2, 3, 4, 6, 8, 12]) {
      let prev = scale;
      for (let d = 1; d <= MAX_DEPTH; d++) {
        const px = miniPx(scale, d);
        expect(Number.isInteger(px)).toBe(true);
        expect(px).toBeGreaterThanOrEqual(1);
        expect(px).toBeLessThanOrEqual(prev);
        prev = px;
      }
      expect(miniPx(scale, MAX_DEPTH)).toBe(1);
      // мини-мир (глубина 1) хотя бы вдвое меньше обычного
      expect(miniPx(scale, 1) * 2).toBeLessThanOrEqual(scale);
    }
  });

  it('вход через дверку = глубина 1 и домик; глубже последней не пускает', () => {
    miniVisit.place = 'cloud';
    enterMini();
    expect(miniVisit).toMatchObject({ depth: 1, place: 'home' });
    for (let d = 2; d <= MAX_DEPTH; d++) {
      expect(goDeeper()).toBe(true);
      expect(miniVisit.depth).toBe(d);
    }
    expect(goDeeper()).toBe(false);
    expect(miniVisit.depth).toBe(MAX_DEPTH);
    enterMini();
    expect(miniVisit.depth).toBe(1);
  });

  it('мини-еда: у каждой есть картинка и слово для дневника', () => {
    for (const f of MINI_FOODS) {
      expect((FOOD_SPRITES as Record<string, unknown>)[f] ?? (DISH_SPRITES as Record<string, unknown>)[f], f).toBeTruthy();
      expect(MINI_FOOD_TEXT[f]).toMatch(/^мини-/);
    }
    expect(pickMiniFood(() => 0)).toBe(MINI_FOODS[0]);
    expect(pickMiniFood(() => 0.9999)).toBe(MINI_FOODS[MINI_FOODS.length - 1]);
  });
});

describe('Алмазик пищит: копии', () => {
  it('две копии на голове, третий писк: копии спрыгивают и бегают, но не больше предела', () => {
    const s = { onHead: 0, running: 0 };
    expect(squeak(s)).toBe('grow');
    expect(squeak(s)).toBe('grow');
    expect(s.onHead).toBe(2);
    expect(squeak(s)).toBe('jump');
    expect(s).toEqual({ onHead: 0, running: 2 });
    for (let i = 0; i < 20; i++) squeak(s);
    expect(s.running).toBeLessThanOrEqual(6);
  });
});
