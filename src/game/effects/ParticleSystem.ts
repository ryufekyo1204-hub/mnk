import { Container, Graphics } from 'pixi.js';
import { lerpColor } from '../Constants';

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  size: number;
  color: number; colorEnd: number;
  gravity: number;
  drag: number;
  alpha: number;
  gfx: Graphics;
}

const TIER_HIT_COLORS   = [0xffa050, 0xff7020, 0xff4400, 0x00ccff] as const;
const TIER_RING_COLORS  = [0xffffff, 0xffaa44, 0xff6600, 0xff2200] as const;

export class ParticleSystem {
  private container: Container;
  private active: Particle[] = [];
  private pool: Graphics[] = [];

  constructor(container: Container) { this.container = container; }

  private getGfx(): Graphics {
    return this.pool.pop() ?? new Graphics();
  }

  private emit(
    x: number, y: number, vx: number, vy: number,
    life: number, size: number,
    color: number, colorEnd: number,
    gravity: number, drag: number, alpha = 1
  ) {
    if (this.active.length > 600) return;
    const gfx = this.getGfx();
    gfx.clear();
    gfx.circle(0, 0, size).fill({ color, alpha });
    gfx.x = x; gfx.y = y;
    this.container.addChild(gfx);
    this.active.push({ x, y, vx, vy, life, maxLife: life, size, color, colorEnd, gravity, drag, alpha, gfx });
  }

  emitHit(x: number, y: number, tier: number, color = TIER_HIT_COLORS[tier] as number) {
    const count  = [4, 7, 12, 18][tier];
    const speed  = [2.5, 3.5, 5, 7][tier];
    const size   = [2, 3, 4, 5][tier];
    const life   = [14, 20, 26, 32][tier];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s - 0.8,
        life, size * (0.5 + Math.random() * 0.7), color, 0x000000, 0.12, 0.88);
    }
    if (tier >= 2) this.emitRing(x, y, tier);
  }

  emitDeath(x: number, y: number, tier: number, color: number) {
    const count  = [10, 18, 30, 50][tier];
    const speed  = [3.5, 5.5, 8, 12][tier];
    const size   = [3, 5, 7, 10][tier];
    const life   = [22, 35, 50, 65][tier];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      const col = Math.random() < 0.25 ? 0xffffff : color;
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s - 2,
        life, size * (0.4 + Math.random() * 0.9), col, 0x110000, 0.18, 0.90);
    }

    if (tier >= 1) {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        this.emit(x, y, Math.cos(a) * (2 + Math.random() * 3), Math.sin(a) * (2 + Math.random() * 3) - 4,
          45, 2, 0xffaa00, 0xff2200, 0.08, 0.97);
      }
    }
    if (tier >= 2) {
      this.emitRing(x, y, tier);
      this.emitRing(x, y, tier - 1);
    }
    if (tier >= 3) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const s = 9 + Math.random() * 6;
        const cols = [0xffdd00, 0xff8800, 0xff3300, 0xffffff];
        this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s,
          55, 8, cols[Math.floor(Math.random() * cols.length)], 0x000000, 0.04, 0.95);
      }
    }
  }

  private emitRing(x: number, y: number, tier: number) {
    const count = 20 + tier * 10;
    const speed = [3, 5, 8, 12][tier];
    const color = TIER_RING_COLORS[tier] as number;
    const life  = [20, 28, 38, 50][tier];

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.emit(x, y, Math.cos(a) * speed, Math.sin(a) * speed,
        life, [1.5, 2.5, 3.5, 4.5][tier], color, color, 0, 0.97, 0.75);
    }
  }

  emitLevelUp(x: number, y: number, tier: number) {
    const count = 30 + tier * 15;
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI;
      const s = 3 + Math.random() * 6;
      const col = tier >= 3 ? lerpColor(0xffd700, 0xffffff, Math.random())
                : tier >= 2 ? 0xff8800 : 0xffd700;
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s - 1,
        50, 3 + tier, col, 0x000000, -0.06, 0.94);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.emit(x, y, Math.cos(a) * 6, Math.sin(a) * 6,
        70, 5, 0xffd700, 0xff8800, 0, 0.97);
    }
  }

  emitSkill(x: number, y: number, radius: number, tier: number) {
    const cols = [0x4488ff, 0x44ffcc, 0xff88ff, 0xffffff];
    const col  = cols[tier];
    const count = 32 + tier * 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = radius * (0.6 + Math.random() * 0.5);
      this.emit(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5,
        Math.cos(a) * (3 + tier * 2), Math.sin(a) * (3 + tier * 2) - 2,
        35 + tier * 10, 3 + tier, col, 0x000000, -0.05, 0.93);
    }
    this.emitRing(x, y, Math.min(tier, 3));
  }

  emitItemDrop(x: number, y: number, color: number) {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      this.emit(x, y, Math.cos(a) * 2, Math.sin(a) * 2 - 3,
        28, 2.5, color, 0x000000, 0.14, 0.92, 0.8);
    }
  }

  emitFloorTransition(x: number, y: number) {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      this.emit(x, y, Math.cos(a) * 5, Math.sin(a) * 5,
        60, 4, 0xaaddff, 0x0044aa, 0, 0.96);
    }
  }

  update(dt: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;

      if (p.life <= 0) {
        this.container.removeChild(p.gfx);
        p.gfx.clear();
        this.pool.push(p.gfx);
        this.active.splice(i, 1);
        continue;
      }

      p.vy += p.gravity * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const t = 1 - p.life / p.maxLife;
      const col = lerpColor(p.color, p.colorEnd, t);
      p.gfx.clear();
      p.gfx.circle(0, 0, p.size * (1 - t * 0.5))
        .fill({ color: col, alpha: p.alpha * (1 - t) });
      p.gfx.x = p.x;
      p.gfx.y = p.y;
    }
  }

  get count() { return this.active.length; }
}
