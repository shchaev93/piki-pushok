import { expect, test, type Page, type Route } from '@playwright/test';

// Дом мечты: у двери выбирают, кто пришел; спальня и ванная, хозяйка, волшебство, шутки над мамой и папой.

const SHOTS = 'test-results/screens';
const SERVER = 'https://pushok.test';

type Scene = {
  id: string;
  stage?: string;
  room?: string;
  roomAlpha?: number;
  pranks?: number;
  visitor?: string;
  color?: string | null;
  clear?: boolean;
  flying?: number;
  pushok?: { busy: string | null };
  hostess?: { busy: string | null } | null;
  costume?: boolean;
  form?: string;
  laserArmed?: boolean;
  laseredCount?: number;
  teleports?: number;
  petTricks?: number;
  minis?: unknown[];
  mouseSize?: string;
  shield?: number;
};
type Dbg = { app: { frames: number; scene: Scene; targetCss(id: string): { x: number; y: number } | null } };

const ready = (page: Page) => page.waitForFunction(() => ((window as unknown as { __piki?: Dbg }).__piki?.app.frames ?? 0) > 5);
const scene = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __piki: Dbg }).__piki.app.scene;
    return {
      id: s.id, stage: s.stage, room: s.room, roomAlpha: s.roomAlpha, pranks: s.pranks, visitor: s.visitor,
      color: s.color, clear: s.clear, flying: s.flying, busy: s.pushok?.busy ?? null,
      hostess: s.hostess ? { busy: s.hostess.busy } : null,
      costume: s.costume, form: s.form, laserArmed: s.laserArmed, laseredCount: s.laseredCount, teleports: s.teleports,
      petTricks: s.petTricks, minis: s.minis?.length ?? 0, mouseSize: s.mouseSize, shield: s.shield,
    };
  });
const tap = async (page: Page, id: string) => {
  const c = await page.evaluate((id) => (window as unknown as { __piki: Dbg }).__piki.app.targetCss(id), id);
  expect(c, id).not.toBeNull();
  await page.touchscreen.tap(c!.x, c!.y);
};
const save = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('piki-pushok.save')!));

/** Сохранение (дом мечты — в спальне) и, если нужно, с настроенным разговором. */
async function start(page: Page, talk: Record<string, unknown> = {}) {
  await page.addInitScript(
    (talk) => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      const now = Date.now();
      localStorage.setItem(
        'piki-pushok.save',
        JSON.stringify({
          version: 2, createdAt: now, coins: 0, butterfliesTotal: 0, satiety: { value: 100, at: now },
          stars: { count: 5, seen: 5, log: [] },
          talk: { enabled: true, serverUrl: '', code: '', day: '', usedMs: 0, extraMs: 0, warned: false, notebook: null, history: [], ...talk },
          dream: { room: 'bedroom' },
        }),
      );
    },
    talk,
  );
  await page.goto('./?nohint');
  await ready(page);
}

async function enter(page: Page, who: 'owner' | 'parents' | 'guest') {
  await tap(page, 'btn:dream');
  await expect.poll(async () => (await scene(page)).stage).toBe('door');
  await tap(page, `who:${who}`);
  await expect.poll(async () => (await scene(page)).stage, { timeout: 6000 }).toBe('room');
}

test('дом мечты: пришла «я» — дверь открывается сама, хозяйка в спальне и ванной', async ({ page }, info) => {
  await start(page);
  await tap(page, 'btn:dream');
  await expect.poll(async () => (await scene(page)).stage).toBe('door');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-door.png` });
  await tap(page, 'who:owner');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-door-owner.png` });
  await expect.poll(async () => (await scene(page)).stage, { timeout: 6000 }).toBe('room');
  expect((await scene(page)).visitor).toBe('owner');
  expect((await scene(page)).hostess).not.toBeNull();
  expect((await scene(page)).room).toBe('bedroom');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-bedroom.png` });
  // зеркало-сердечко — хозяйкино: к нему идет она; фонарик
  await tap(page, 'obj:mirror');
  await expect.poll(async () => (await scene(page)).hostess?.busy).toBe('mirror');
  await tap(page, 'obj:flashlight');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-bedroom-mirror.png` });
  // в ванную через дверь
  await tap(page, 'door:bath');
  await expect.poll(async () => (await scene(page)).room, { timeout: 6000 }).toBe('bath');
  await page.waitForTimeout(400);
  expect((await scene(page)).hostess).not.toBeNull();
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-bath.png` });
  // с хозяйкой вещи добрые: полотенце не шутит, Пушок вытирается
  await tap(page, 'obj:towel');
  await expect.poll(async () => (await scene(page)).busy).toBe('towel');
  expect((await scene(page)).pranks).toBe(0);
  await tap(page, 'obj:jacuzzi');
  await expect.poll(async () => (await scene(page)).busy).toBe('jacuzzi');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-jacuzzi.png` });
  // домой: в следующий раз снова дверь
  await tap(page, 'btn:home');
  await expect.poll(async () => (await scene(page)).id).toBe('home');
  await tap(page, 'btn:dream');
  await expect.poll(async () => (await scene(page)).stage).toBe('door');
  expect((await save(page)).dream.room).toBe('bath');
});

test('дом мечты: пришли мама или папа — вещи в ванной шутят и отрастают', async ({ page }, info) => {
  await start(page);
  await enter(page, 'parents');
  expect((await scene(page)).visitor).toBe('parents');
  expect((await scene(page)).hostess).toBeNull();
  await tap(page, 'door:bath');
  await expect.poll(async () => (await scene(page)).room, { timeout: 6000 }).toBe('bath');
  await tap(page, 'obj:paper');
  await expect.poll(async () => (await scene(page)).flying).toBe(1);
  expect((await scene(page)).pranks).toBe(1);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-prank-paper.png` });
  await expect.poll(async () => (await scene(page)).flying, { timeout: 4000 }).toBe(0);
  await tap(page, 'obj:towel');
  await expect.poll(async () => (await scene(page)).pranks).toBe(2);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-prank-towel.png` });
  // вещи отрастают: через пару секунд полотенце снова на месте и по нему снова можно тапнуть
  await page.waitForTimeout(2500);
  await tap(page, 'obj:brush');
  await expect.poll(async () => (await scene(page)).pranks).toBe(3);
});

test('дом мечты: пришел гость — вещи не шутят', async ({ page }) => {
  await start(page);
  await enter(page, 'guest');
  expect((await scene(page)).visitor).toBe('guest');
  await tap(page, 'door:bath');
  await expect.poll(async () => (await scene(page)).room, { timeout: 6000 }).toBe('bath');
  await tap(page, 'obj:paper');
  await tap(page, 'obj:towel');
  await expect.poll(async () => (await scene(page)).busy).toBe('towel');
  expect((await scene(page)).pranks).toBe(0);
  expect((await scene(page)).flying).toBe(0);
});

test('дом мечты: хозяйка колдует сама — щелчок, три хлопка, прыскалка', async ({ page }, info) => {
  await start(page);
  await enter(page, 'owner');
  expect((await scene(page)).visitor).toBe('owner');
  await tap(page, 'btn:snap');
  await expect.poll(async () => (await scene(page)).color).toBe('black');
  expect((await scene(page)).hostess?.busy).toBe('magic');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-snap.png` });
  await tap(page, 'btn:snap');
  await tap(page, 'btn:snap');
  await tap(page, 'btn:snap');
  await expect.poll(async () => (await scene(page)).color).toBe('red');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-red.png` });
  for (let i = 0; i < 3; i++) await tap(page, 'btn:clap');
  await expect.poll(async () => (await scene(page)).color).toBeNull();
  await tap(page, 'btn:spray');
  await expect.poll(async () => (await scene(page)).roomAlpha, { timeout: 3000 }).toBeLessThan(0.2);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-clear.png` });
  // щелчок: прозрачная комната снова видна (цвет не меняется)
  await tap(page, 'btn:snap');
  await expect.poll(async () => (await scene(page)).roomAlpha, { timeout: 3000 }).toBe(1);
  expect((await scene(page)).color).toBeNull();
});

test('дом мечты: Пушок слышит просьбу «щелкни» — дом слушается; Пушок знает, где он', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  const talks: Record<string, unknown>[] = [];
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Access-Code' };
  await page.route(`${SERVER}/**`, async (route: Route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname === '/talk') {
      const body = JSON.parse(route.request().postData() ?? '{}');
      talks.push(body);
      return route.fulfill({
        json: { heard: body.audio ? 'щелкни' : '', reply: body.audio ? 'Щелк!' : 'Привет!', audio: [], ...(body.audio ? { magic: 'snap' } : {}) },
        headers: cors,
      });
    }
    return route.fulfill({ json: { notebook: null, changed: false }, headers: cors });
  });
  await start(page, { serverUrl: SERVER, code: 'c' });
  await tap(page, 'btn:talk');
  await expect.poll(() => talks.length, { timeout: 5000 }).toBe(1);
  await tap(page, 'btn:home');
  await enter(page, 'owner');
  await page.waitForTimeout(1300);
  await page.evaluate(() => (window as unknown as { __piki: { app: { game: { talk: { rec: { finish(): void } } } } } }).__piki.app.game.talk.rec.finish());
  await expect.poll(() => talks.length, { timeout: 5000 }).toBe(2);
  await expect.poll(async () => (await scene(page)).color, { timeout: 5000 }).toBe('black');
  const last = talks[1] as { place: string; game: { dream?: string } };
  expect(last.place).toBe('dream');
  expect(last.game.dream).toContain('спальня');
});

test('дом мечты: костюм вампирши, превращения, лазер из глаз пальцем — волна и телепорт', async ({ page }, info) => {
  await start(page);
  await enter(page, 'owner');
  await tap(page, 'btn:costume');
  await expect.poll(async () => (await scene(page)).costume).toBe(true);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-costume.png` });
  // превращения: нажать на нее
  for (const f of ['bat', 'cat', 'bunny']) {
    await tap(page, 'hostess');
    await expect.poll(async () => (await scene(page)).form).toBe(f);
    await page.waitForTimeout(f === 'bunny' ? 300 : 500);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-form-${f}.png` });
  }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-form-bunny-fly.png` });
  await tap(page, 'hostess');
  await expect.poll(async () => (await scene(page)).form).toBe('girl');
  // лазер: луч ведут пальцем от шкафа к окну; отпустили — волна и телепорт
  const from = await page.evaluate(() => (window as unknown as { __piki: Dbg }).__piki.app.targetCss('obj:wardrobeMorning'));
  const to = await page.evaluate(() => (window as unknown as { __piki: Dbg }).__piki.app.targetCss('obj:window'));
  await tap(page, 'btn:laser');
  await expect.poll(async () => (await scene(page)).laserArmed).toBe(true);
  await page.mouse.move(from!.x, from!.y);
  await page.mouse.down();
  await page.mouse.move(to!.x, to!.y, { steps: 8 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-laser.png` });
  await page.mouse.up();
  await expect.poll(async () => (await scene(page)).teleports, { timeout: 3000 }).toBe(1);
  expect((await scene(page)).laseredCount).toBeGreaterThanOrEqual(2);
  expect((await scene(page)).laserArmed).toBe(false);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-lasered.png` });
  // три хлопка возвращают цвета и вещам после лазера
  for (let i = 0; i < 3; i++) await tap(page, 'btn:clap');
  await expect.poll(async () => (await scene(page)).laseredCount).toBe(0);
});

test('дом мечты: двор — питомцы Помадка показывают суперсилы, щелчок делает все темным', async ({ page }, info) => {
  await start(page);
  await enter(page, 'owner');
  await tap(page, 'door:yard');
  await expect.poll(async () => (await scene(page)).room, { timeout: 6000 }).toBe('yard');
  expect((await scene(page)).hostess).not.toBeNull();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-yard.png` });
  // котик: сальто, потом огненный щит; хомячок: выходит малыш Мяуня; мышка: растет; попугай: лазеры
  await tap(page, 'obj:cat');
  await page.waitForTimeout(1100);
  await tap(page, 'obj:cat');
  await expect.poll(async () => (await scene(page)).shield).toBeGreaterThan(0);
  await tap(page, 'obj:hamster');
  await expect.poll(async () => (await scene(page)).minis, { timeout: 3000 }).toBe(1);
  await tap(page, 'obj:mouse');
  expect((await scene(page)).mouseSize).toBe('big');
  await tap(page, 'obj:parrot');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-yard-pets.png` });
  expect((await scene(page)).petTricks).toBe(5);
  // качели
  await tap(page, 'obj:swing');
  await expect.poll(async () => (await scene(page)).busy).toBe('swing');
  // во дворе прыскалки нет, щелчок делает все одного цвета, три хлопка возвращают цвета
  const c = await page.evaluate(() => (window as unknown as { __piki: Dbg }).__piki.app.targetCss('btn:spray'));
  expect(c).toBeNull();
  await tap(page, 'btn:snap');
  await expect.poll(async () => (await scene(page)).color).toBe('black');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-dream-yard-snap.png` });
  for (let i = 0; i < 3; i++) await tap(page, 'btn:clap');
  await expect.poll(async () => (await scene(page)).color).toBeNull();
  // обратно в спальню
  await tap(page, 'door:bedroom');
  await expect.poll(async () => (await scene(page)).room, { timeout: 6000 }).toBe('bedroom');
  expect((await save(page)).dream.room).toBe('bedroom');
});
