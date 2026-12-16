import type { Sfx } from './audio/sfx';
import { hitTest, type Target } from './engine/input';
import { computeLayout, cssToScene, sceneToCss, type Insets, type Layout } from './engine/layout';
import { Renderer } from './engine/renderer';
import { Pushok } from './pushok/actor';
import type { PersistState, Store } from './save/store';
import { CloudScene } from './scenes/cloud';
import { FeedScene } from './scenes/feed';
import { ShopScene } from './scenes/shop';
import { WardrobeScene } from './scenes/wardrobe';
import { KitchenScene } from './scenes/kitchen';
import { MusicScene } from './scenes/music';
import { TalkScene } from './scenes/talk';
import { HomeScene } from './scenes/home';
import { DreamScene } from './scenes/dream';
import { CafeScene } from './scenes/cafe';
import { MiniScene } from './scenes/mini';
import { drawRotate } from './scenes/rotate';
import type { Game, Scene, SceneId } from './scenes/scene';
import { createAdultPanel, type AdultPanel } from './ui/adult';
import type { Pwa } from './pwa';
import { CONFIG } from './config';
import { TalkSession } from './talk/session';

interface Hold {
  pointerId: number;
  target: Target;
  start: number;
}

const FADE_MS = 220;

export class App {
  layout!: Layout;
  persist: PersistState = 'unsupported';
  /** Обновления игры (задается после регистрации service worker). */
  pwa: Pwa | null = null;
  scene: Scene;
  readonly game: Game;
  private renderer: Renderer;
  private adult: AdultPanel;
  private hold: Hold | null = null;
  /** Пальцы, которые сцена взяла себе (перетаскивание). */
  private dragging = new Set<number>();
  private last = 0;
  private time = 0;
  private fade = 0;
  private rotatePushok = new Pushok();
  frames = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private probe: HTMLElement,
    store: Store,
    private sfx: Sfx,
    version: string,
  ) {
    this.renderer = new Renderer(canvas.getContext('2d', { alpha: false })!);
    const game = {
      store,
      sfx,
      go: (id: SceneId) => this.go(id),
      openAdult: () => this.adult.open(),
      now: () => Date.now(),
      minTarget: () => this.layout.minTarget,
    } as Game;
    game.talk = new TalkSession(game);
    this.game = game;
    // свернули игру — разговор на паузе (микрофон выключен); вернулись — касание его продолжит
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.game.talk.suspend();
    });
    this.adult = createAdultPanel({
      store,
      sfx,
      version,
      persist: () => this.persist,
      onReset: () => this.go('home'),
      pwa: () => this.pwa,
      // родители поменяли звезды: заходим в домик заново, чтобы ребенок увидел изменение
      onStarsChanged: () => this.go('home'),
      onTalkChanged: () => {
        if (this.scene.id === 'home') this.go('home');
      },
    });
    this.scene = this.make('home');
    this.resize();
    addEventListener('resize', () => this.resize());
    screen.orientation?.addEventListener?.('change', () => this.resize());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    for (const ev of ['pointerup', 'pointercancel'] as const) addEventListener(ev, (e) => this.up(e));
    requestAnimationFrame((t) => this.frame(t));
  }

  private make(id: SceneId): Scene {
    switch (id) {
      case 'cloud':
        return new CloudScene(this.game);
      case 'shop':
        return new ShopScene(this.game);
      case 'feed':
        return new FeedScene(this.game);
      case 'wardrobe':
        return new WardrobeScene(this.game);
      case 'kitchen':
        return new KitchenScene(this.game);
      case 'music':
        return new MusicScene(this.game);
      case 'talk':
        return new TalkScene(this.game);
      case 'dream':
        return new DreamScene(this.game);
      case 'cafe':
        return new CafeScene(this.game);
      case 'mini':
        return new MiniScene(this.game);
      default:
        return new HomeScene(this.game);
    }
  }

  go(id: SceneId) {
    this.hold = null;
    this.dragging.clear();
    this.scene.leave?.();
    // разговор идет в комнате «Разговор», в домике, в музыкальной комнате и в доме мечты, в остальных — пауза.
    // Сначала разговор, потом комната: комната может сразу начать действие (горку), и оно не должно сброситься.
    const talk = this.game.talk;
    if (id === 'talk') talk.enterRoom();
    else if (id === 'home' || id === 'music' || id === 'dream') talk.enterPlace(id);
    else talk.suspend();
    this.scene = this.make(id);
    this.fade = FADE_MS;
    this.resize();
  }

  private insets(): Insets {
    const s = getComputedStyle(this.probe);
    const n = (v: string) => parseFloat(v) || 0;
    return { top: n(s.paddingTop), right: n(s.paddingRight), bottom: n(s.paddingBottom), left: n(s.paddingLeft) };
  }

  /** Вертикально стоит только сцена, которая это умеет (комната разговора); остальным — экран «поверни». */
  private get vertical() {
    return this.layout.portrait && !!this.scene.portrait;
  }

  resize() {
    const size = innerHeight > innerWidth && this.scene?.portrait ? CONFIG.scenePortrait : CONFIG.scene;
    this.layout = computeLayout(innerWidth, innerHeight, devicePixelRatio || 1, this.insets(), size);
    if (this.canvas.width !== this.layout.devW || this.canvas.height !== this.layout.devH) {
      this.canvas.width = this.layout.devW;
      this.canvas.height = this.layout.devH;
    }
  }

  private targets(): Target[] {
    return this.scene.targets(this.layout.safe);
  }

  private down(e: PointerEvent) {
    e.preventDefault();
    this.sfx.unlock();
    if (this.adult.isOpen || (this.layout.portrait && !this.vertical)) return;
    // разговор задремал или был на паузе (свернули игру): любое касание в комнате разговора,
    // домике или музыкальной комнате снова включает слушание — касание нужно iPhone для звука
    const talk = this.game.talk;
    const talkPlace = this.scene.id === 'talk' || this.scene.id === 'home' || this.scene.id === 'music' || this.scene.id === 'dream';
    // iPhone мог усыпить голос или микрофон — касание разрешает их разбудить
    if (talkPlace) talk.wakeAudio();
    if (talk.on && talk.phase === 'idle' && talkPlace) talk.resume();
    const p = cssToScene(this.layout, e.clientX, e.clientY);
    const t = hitTest(this.targets(), p.x, p.y, this.layout.minTarget);
    if (t) {
      if (t.hold) {
        if (!this.hold) this.hold = { pointerId: e.pointerId, target: t, start: performance.now() };
      } else t.onTap?.();
      return;
    }
    if (this.scene.pointerDown?.(p.x, p.y, e.pointerId)) this.dragging.add(e.pointerId);
  }

  private move(e: PointerEvent) {
    if (!this.dragging.has(e.pointerId)) return;
    const p = cssToScene(this.layout, e.clientX, e.clientY);
    this.scene.pointerMove?.(p.x, p.y, e.pointerId);
  }

  private up(e: PointerEvent) {
    if (this.hold && this.hold.pointerId === e.pointerId) {
      this.hold.target.hold!.onProgress(0);
      this.hold = null;
    }
    if (this.dragging.delete(e.pointerId)) {
      const p = cssToScene(this.layout, e.clientX, e.clientY);
      this.scene.pointerUp?.(p.x, p.y, e.pointerId);
    }
  }

  private frame(ts: number) {
    const dt = Math.min(50, this.last ? ts - this.last : 16);
    this.last = ts;
    this.time += dt;
    this.frames++;

    if (this.hold) {
      const h = this.hold.target.hold!;
      const p = (performance.now() - this.hold.start) / h.ms;
      if (p >= 1) {
        this.hold = null;
        h.onComplete();
      } else h.onProgress(p);
    }

    this.game.talk.update(dt);
    const r = this.renderer;
    r.begin(this.layout);
    if (this.layout.portrait && !this.vertical) {
      this.rotatePushok.update(dt);
      drawRotate(r, this.rotatePushok, this.time);
    } else {
      this.scene.update(dt);
      this.scene.draw(r);
      if (this.fade > 0) {
        this.fade -= dt;
        const c = r.ctx;
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = Math.max(0, this.fade / FADE_MS);
        c.fillStyle = '#FFF4E2';
        c.fillRect(0, 0, this.layout.devW, this.layout.devH);
        c.restore();
      }
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Для e2e-тестов: центр цели в CSS px. */
  targetCss(id: string) {
    const t = this.targets().find((x) => x.id === id);
    if (!t) return null;
    return sceneToCss(this.layout, t.x + t.w / 2, t.y + t.h / 2);
  }

  /** Для e2e-тестов: логическая точка сцены → CSS px. */
  toCss(x: number, y: number) {
    return sceneToCss(this.layout, x, y);
  }

  /** Для e2e-тестов: размеры целей касания в CSS px после расширения. */
  targetSizesCss() {
    const k = this.layout.scale / this.layout.dpr;
    return this.targets().map((t) => ({
      id: t.id,
      w: Math.max(t.w, this.layout.minTarget) * k,
      h: Math.max(t.h, this.layout.minTarget) * k,
    }));
  }

  /** Совместимость с тестами этапа 1. */
  get home() {
    return this.scene as HomeScene;
  }
}
