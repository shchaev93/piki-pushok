import { describe, expect, it } from 'vitest';
import {
  CAR_TEXT, CLAPS_TO_RESTORE, dreamStateText, dreamVisit, endDreamVisit, FORMS, HAND_GIFT_TEXT, HAND_GIFTS, MOUSE_SCALE, nextColor, nextCostume, nextForm, nextMouseSize, PET_EVENT, PETS, pranksOn, snap, VISITORS,
} from '../src/game/dream';
import { DREAM_SPRITES } from '../src/sprites/dream';
import { defaultSave, sanitize } from '../src/save/schema';
import { allSprites } from '../src/sprites';
import { HOSTESS_COSTUME, HOSTESS_FRAMES, HOSTESS_H, HOSTESS_W, HOSTESS_WITCH, WITCH_ITEMS } from '../src/sprites/hostess';
import { COLOR_MODES, tintColor, tintDef } from '../src/sprites/tint';
import { CAR_COLORS } from '../src/sprites/dream-house';

describe('дом мечты: кто пришел', () => {
  it('у двери три варианта; вещи шутят только над мамой и папой', () => {
    expect(VISITORS).toEqual(['owner', 'parents', 'guest']);
    expect(VISITORS.filter(pranksOn)).toEqual(['parents']);
  });

  it('сохранение: только комната (по умолчанию спальня); старый тайный знак 0.18 отбрасывается', () => {
    const now = Date.now();
    expect(defaultSave(now).dream).toEqual({ room: 'bedroom' });
    expect(sanitize({ dream: { sign: [0, 3, 2], room: 'bath' } }, now).dream).toEqual({ room: 'bath' });
    expect(sanitize({ dream: { room: 'кухня' } }, now).dream).toEqual({ room: 'bedroom' });
    expect(sanitize({ dream: { room: 'yard' } }, now).dream).toEqual({ room: 'yard' });
    expect(sanitize({}, now).dream).toEqual({ room: 'bedroom' });
  });

  it('хозяйка: все кадры одного размера (стоит на земле в любом кадре)', () => {
    for (const [name, f] of [...Object.entries(HOSTESS_FRAMES), ...Object.entries(HOSTESS_COSTUME)]) {
      expect(f.rows.length, name).toBe(HOSTESS_H);
      expect(f.rows[0].length, name).toBe(HOSTESS_W);
    }
    expect(Object.keys(HOSTESS_COSTUME)).toEqual(Object.keys(HOSTESS_FRAMES));
  });

  it('костюм вампирши — по ее описанию: клыки белые, плащ черный с красным, без золотого ободка', () => {
    const rows = HOSTESS_COSTUME.base.rows.join('');
    const pal = HOSTESS_COSTUME.base.palette as Record<string, string>;
    expect(rows).toContain('b');
    expect(rows).toContain('r');
    expect(rows).not.toContain('Y');
    expect(pal.W).toBe('#FFFFFF');
  });

  it('превращения по кругу: летучая мышь → котик-вампир → зайчик-вампир → снова девочка', () => {
    const seen = [];
    let f = FORMS[0];
    for (let i = 0; i < 4; i++) seen.push((f = nextForm(f)));
    expect(seen).toEqual(['bat', 'cat', 'bunny', 'girl']);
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
    Object.assign(dreamVisit, { inside: true, visitor: 'parents', color: 'red', clear: true });
    expect(dreamStateText('bath')).toBe('ванная, пришли мама или папа (вещи над ними шутят), комната прозрачная, все красное');
    dreamVisit.visitor = 'guest';
    expect(dreamStateText('bath')).toContain('пришел гость');
    Object.assign(dreamVisit, { visitor: 'owner', color: null, clear: false, costume: true, form: 'bunny', lasered: new Set(['bath:towel', 'bath:soap']) });
    expect(dreamStateText('bath')).toBe('ванная, пришла хозяйка (она сама), она в костюме вампирши, превратилась в зайчика-вампира, лазер из ее глаз перекрасил вещей: 2');
    endDreamVisit();
    expect(dreamVisit).toEqual({ inside: false, visitor: 'owner', color: null, clear: false, costume: false, form: 'girl', witch: false, car: null, lasered: new Set() });
    expect(dreamStateText('bedroom')).toBe('спальня с радужной кроватью, пришла хозяйка (она сама)');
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

describe('дом мечты: двор и питомцы Помадка', () => {
  it('четыре питомца: котик, хомячок, мышка-робот и попугай; у каждого свой спрайт', () => {
    expect(PETS).toEqual(['cat', 'hamster', 'mouse', 'parrot']);
    for (const id of ['petCat', 'petHamster', 'petMouse', 'petParrot', 'miniHamster'] as const) expect(DREAM_SPRITES[id].rows.length, id).toBeGreaterThan(4);
    for (const text of Object.values(PET_EVENT)) expect(text).toContain('Помадка');
  });

  it('мышка-робот: «вкусно-вкусно» — большая, «невкусно-невкусно» — маленькая, потом обычная', () => {
    const seen = [];
    let m = nextMouseSize('normal');
    seen.push(m);
    for (let i = 0; i < 2; i++) seen.push((m = nextMouseSize(m)));
    expect(seen).toEqual(['big', 'small', 'normal']);
    expect(MOUSE_SCALE.big).toBeGreaterThan(1);
    expect(MOUSE_SCALE.small).toBeLessThan(1);
  });

  it('для Пушка: во дворе нет «прозрачной комнаты»', () => {
    Object.assign(dreamVisit, { visitor: 'owner', clear: true, color: 'black' });
    expect(dreamStateText('yard')).toBe('двор с площадкой для котиков, пришла хозяйка (она сама), все черное');
    endDreamVisit();
  });
});

describe('костюм ведьмы', () => {
  it('кнопка костюма по кругу: без костюма, вампирша, ведьма, снова без костюма', () => {
    const v = { costume: false, witch: false };
    nextCostume(v);
    expect(v).toEqual({ costume: true, witch: false });
    nextCostume(v);
    expect(v).toEqual({ costume: false, witch: true });
    nextCostume(v);
    expect(v).toEqual({ costume: false, witch: false });
  });

  it('кадры ведьмы того же размера, что и обычные; черное платье, шляпа и метелка есть', () => {
    expect(Object.keys(HOSTESS_WITCH)).toEqual(Object.keys(HOSTESS_FRAMES));
    for (const f of Object.values(HOSTESS_WITCH)) {
      expect(f.rows.length).toBe(HOSTESS_H);
      expect(f.rows[0].length).toBe(HOSTESS_W);
    }
    expect(HOSTESS_WITCH.base.rows.slice(20, 24).join('')).not.toContain('u'.repeat(5));
    expect(WITCH_ITEMS.hat.rows.join('')).toContain('b');
    expect(WITCH_ITEMS.broom.rows.join('')).toMatch(/Y{5}/);
  });

  it('Пушок знает, что она в костюме ведьмы', () => {
    endDreamVisit();
    dreamVisit.witch = true;
    expect(dreamStateText('bedroom')).toBe('спальня с радужной кроватью, пришла хозяйка (она сама), она в костюме ведьмы, с летающей метелкой');
    endDreamVisit();
    expect(dreamVisit.witch).toBe(false);
  });
});


describe('новые комнаты дома мечты (Кира, 28.12.2026)', () => {
  it('сохранение помнит новые комнаты, неизвестное — снова спальня', () => {
    for (const room of ['hall', 'kitchen', 'music', 'shops', 'garage'] as const) {
      expect(sanitize({ dream: { room } }, 0).dream.room).toBe(room);
    }
    expect(sanitize({ dream: { room: 'attic' } }, 0).dream.room).toBe('bedroom');
  });

  it('Пушок знает, какую машинку она выбрала, а конец визита это сбрасывает', () => {
    endDreamVisit();
    dreamVisit.car = CAR_TEXT.rainbow;
    expect(dreamStateText('garage')).toBe('место, где она выбирает машинку, пришла хозяйка (она сама), она выбрала радужную машинку');
    endDreamVisit();
    expect(dreamVisit.car).toBeNull();
  });

  it('рука из кровати дает подарки по кругу, у каждого есть картинка и слово', () => {
    expect(HAND_GIFTS.length).toBeGreaterThan(3);
    for (const g of HAND_GIFTS) {
      expect(DREAM_SPRITES[g]).toBeDefined();
      expect(HAND_GIFT_TEXT[g]).toBeTruthy();
    }
  });

  it('машинки всех цветов из записки, и серая тоже', () => {
    expect(CAR_COLORS).toEqual(['white', 'rainbow', 'gold', 'red', 'purple', 'black', 'gray']);
    for (const c of CAR_COLORS) expect(CAR_TEXT[c]).toBeTruthy();
  });
});
