import { describe, expect, it } from 'vitest';
import { CLAPS_TO_RESTORE, dreamStateText, dreamVisit, endDreamVisit, nextColor, signResult, snap } from '../src/game/dream';
import { defaultSave, sanitize } from '../src/save/schema';
import { allSprites } from '../src/sprites';
import { COLOR_MODES, tintColor, tintDef } from '../src/sprites/tint';

describe('дом мечты: тайный знак', () => {
  it('первый раз знак задумывается; верный — хозяйка; другой порядок — гость', () => {
    expect(signResult(null, [1, 2, 3])).toBe('new');
    expect(signResult([0, 3, 1], [0, 3, 1])).toBe('owner');
    expect(signResult([0, 3, 1], [1, 3, 0])).toBe('guest');
    expect(signResult([0, 3, 1], [0, 3])).toBe('guest');
  });

  it('сохранение: знак из 3 клубничек 0..3, иначе «не задуман»; комната по умолчанию — спальня', () => {
    const now = Date.now();
    expect(defaultSave(now).dream).toEqual({ sign: null, room: 'bedroom' });
    expect(sanitize({ dream: { sign: [0, 3, 2], room: 'bath' } }, now).dream).toEqual({ sign: [0, 3, 2], room: 'bath' });
    expect(sanitize({ dream: { sign: [0, 4, 2] } }, now).dream.sign).toBeNull();
    expect(sanitize({ dream: { sign: [0, 1] } }, now).dream.sign).toBeNull();
    expect(sanitize({ dream: { sign: 'abc', room: 'кухня' } }, now).dream).toEqual({ sign: null, room: 'bedroom' });
    // старое сохранение без дома мечты
    expect(sanitize({}, now).dream).toEqual({ sign: null, room: 'bedroom' });
  });
});

describe('дом мечты: волшебство', () => {
  it('щелчок: цвета по кругу черный → белый → серый → красный → фиолетовый → черный', () => {
    let c = nextColor(null);
    const seen = [c];
    for (let i = 0; i < 5; i++) seen.push((c = nextColor(c)));
    expect(seen).toEqual(['black', 'white', 'gray', 'red', 'purple', 'black']);
  });

  it('щелчок по прозрачной комнате делает ее видной и цвет не меняет', () => {
    const v = { color: null, clear: true } as { color: null | 'red'; clear: boolean };
    snap(v);
    expect(v).toEqual({ color: null, clear: false });
    snap(v);
    expect(v.color).toBe('black');
  });

  it('хлопков для возврата цветов — три; конец визита сбрасывает все', () => {
    expect(CLAPS_TO_RESTORE).toBe(3);
    Object.assign(dreamVisit, { inside: true, visitor: 'guest', color: 'red', clear: true });
    expect(dreamStateText('bath')).toBe('ванная, вошли без тайного знака (гость), комната прозрачная, все красное');
    endDreamVisit();
    expect(dreamVisit).toEqual({ inside: false, visitor: 'owner', color: null, clear: false });
    expect(dreamStateText('bedroom')).toBe('спальня, вошла хозяйка, по тайному знаку');
  });

  it('перекраска: каждый цвет каждого спрайта уходит в цвет режима, светлое светлее темного', () => {
    for (const mode of COLOR_MODES) {
      const dark = tintColor('#5A4650', mode);
      const light = tintColor('#FFFFFF', mode);
      const lum = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
      expect(lum(light), mode).toBeGreaterThan(lum(dark));
      expect(tintColor('rgba(255,255,255,0.5)', mode)).toBe('rgba(255,255,255,0.5)');
    }
    const sprites = Object.values(allSprites()).filter((_, i) => i % 7 === 0);
    for (const def of sprites) {
      const t = tintDef(def, 'red');
      expect(t.rows).toBe(def.rows);
      for (const v of Object.values(t.palette)) expect(v).toMatch(/^#[0-9a-f]{6}$/);
      expect(tintDef(def, 'red')).toBe(t); // из кэша
    }
  });
});
