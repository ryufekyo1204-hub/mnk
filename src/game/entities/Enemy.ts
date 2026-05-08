import { Container, Graphics } from 'pixi.js';
import { ENEMY_CONFIGS, effectTier } from '../Constants';
import type { Game } from '../Game';
import { generateItem } from '../items/Item';

export class Enemy {
  x: number; y: number;
  type: string;

  hp: number; maxHp: number;
  atk: number; def: number; speed: number; exp: number;
  color: number; size: number;

  isDead = false;
  deathAnimDone = false;
  attackCooldown = 0;
  attackRate = 88;
  detectionRange = 210;

  state: 'idle' | 'chase' | 'attack' = 'idle';

  container: Container;
  private body!:  Graphics;
  private hpBar!: Graphics;
  private wobble = Math.random() * Math.PI * 2;
  private wobbleDir = Math.random() < 0.5 ? 1 : -1;

  game: Game; floor: number;

  constructor(x: number, y: number, type: string, floor: number, game: Game) {
    this.x = x; this.y = y; this.type = type; this.floor = floor; this.game = game;

    const cfg  = ENEMY_CONFIGS[type as keyof typeof ENEMY_CONFIGS] ?? ENEMY_CONFIGS.slime;
    const scale = 1 + (floor - 1) * 0.18;
    this.hp = this.maxHp = Math.round(cfg.hp * scale);
    this.atk   = Math.round(cfg.atk * scale);
    this.def   = Math.round(cfg.def * scale);
    this.speed = cfg.speed;
    this.exp   = Math.round(cfg.exp * scale);
    this.color = cfg.color;
    this.size  = cfg.size;

    this.container = new Container();
    this.body  = new Graphics();
    this.hpBar = new Graphics();
    this.drawBody();
    this.container.addChild(this.body, this.hpBar);
    this.container.x = this.x;
    this.container.y = this.y;
  }

  private lighten(c: number, a: number) {
    const r = Math.min(255, ((c >> 16) & 0xff) + Math.round(a * 255));
    const g = Math.min(255, ((c >>  8) & 0xff) + Math.round(a * 255));
    const b = Math.min(255, ( c        & 0xff)  + Math.round(a * 255));
    return (r << 16) | (g << 8) | b;
  }

  private drawBody() {
    this.body.clear();
    const s = this.size, c = this.color;

    switch (this.type) {
      case 'slime': {
        this.body.ellipse(0, 2, s, s * 0.82).fill(c);
        this.body.ellipse(0, 0, s * 0.82, s * 0.68).fill(this.lighten(c, 0.28));
        this.body.circle(-s * 0.3, -s * 0.1, s * 0.22).fill(0x000000);
        this.body.circle( s * 0.3, -s * 0.1, s * 0.22).fill(0x000000);
        break;
      }
      case 'skeleton': {
        this.body.circle(0, -2, s).fill(c);
        this.body.rect(-s * 0.38, 5, s * 0.28, s * 0.45).fill(c);
        this.body.rect( s * 0.1,  5, s * 0.28, s * 0.45).fill(c);
        this.body.circle(-s * 0.36, -s * 0.22, s * 0.24).fill(0x1a1a1a);
        this.body.circle( s * 0.36, -s * 0.22, s * 0.24).fill(0x1a1a1a);
        this.body.circle(-s * 0.36, -s * 0.22, s * 0.12).fill(0xff2200);
        this.body.circle( s * 0.36, -s * 0.22, s * 0.12).fill(0xff2200);
        break;
      }
      case 'demon': {
        this.body.circle(0, 0, s).fill(c);
        this.body.poly([-s*0.5,-s*0.6,-s*0.18,-s*0.25,-s*0.7,-s*1.15]).fill(c);
        this.body.poly([ s*0.5,-s*0.6, s*0.18,-s*0.25, s*0.7,-s*1.15]).fill(c);
        this.body.circle(-s * 0.36, -s * 0.1, s * 0.22).fill(0xffee00);
        this.body.circle( s * 0.36, -s * 0.1, s * 0.22).fill(0xffee00);
        this.body.circle(-s * 0.36, -s * 0.1, s * 0.1).fill(0x000000);
        this.body.circle( s * 0.36, -s * 0.1, s * 0.1).fill(0x000000);
        break;
      }
      case 'demon_lord': {
        this.body.circle(0, 0, s).fill(c);
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i / 4 - 0.5) * Math.PI * 0.85;
          this.body.poly([
            Math.cos(a) * s, Math.sin(a) * s,
            Math.cos(a + 0.16) * s * 1.35, Math.sin(a + 0.16) * s * 1.35,
            Math.cos(a + 0.32) * s, Math.sin(a + 0.32) * s,
          ]).fill(0xff8800);
        }
        this.body.circle(-s*0.36, -s*0.1, s*0.28).fill(0xffffff);
        this.body.circle( s*0.36, -s*0.1, s*0.28).fill(0xffffff);
        this.body.circle(-s*0.36, -s*0.1, s*0.14).fill(0xff0000);
        this.body.circle( s*0.36, -s*0.1, s*0.14).fill(0xff0000);
        break;
      }
    }
  }

  private updateHpBar() {
    this.hpBar.clear();
    const r = this.hp / this.maxHp;
    if (r >= 1) return;
    const bw = 36, bh = 4, by = -this.size - 9;
    this.hpBar.rect(-bw/2, by, bw, bh).fill(0x440000);
    this.hpBar.rect(-bw/2, by, Math.round(bw * r), bh)
      .fill(r > 0.5 ? 0x44cc44 : r > 0.25 ? 0xcccc00 : 0xcc4444);
  }

  update(dt: number) {
    if (this.isDead) return;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.wobble += 0.06 * dt * this.wobbleDir;

    if (this.type === 'slime') {
      this.body.scale.y = 1 + Math.sin(this.wobble) * 0.06;
      this.body.scale.x = 1 - Math.sin(this.wobble) * 0.04;
    }

    const player = this.game.player;
    if (player.isDead) return;
    const dist = Math.hypot(player.x - this.x, player.y - this.y);

    if (dist < this.detectionRange) this.state = 'chase';

    if (this.state === 'chase') {
      if (dist <= this.size + 18) {
        if (this.attackCooldown <= 0) this.doAttack();
      } else {
        const dx = player.x - this.x, dy = player.y - this.y;
        const spd = this.speed * 1.9 * dt;
        const nx  = this.x + (dx / dist) * spd;
        const ny  = this.y + (dy / dist) * spd;
        if (this.game.dungeon.isWalkable(nx, this.y)) this.x = nx;
        if (this.game.dungeon.isWalkable(this.x, ny)) this.y = ny;
      }
    }

    this.container.x = this.x;
    this.container.y = this.y;
  }

  private doAttack() {
    this.attackCooldown = this.attackRate;
    this.game.player.takeDamage(this.atk);
  }

  takeDamage(amount: number, isCrit: boolean) {
    const actual = Math.max(1, amount - this.def);
    this.hp -= actual;
    this.game.damageNumbers.spawn(this.x, this.y - this.size - 8, actual, isCrit, effectTier(this.game.player.level));
    this.body.tint = 0xff8080;
    setTimeout(() => { if (this.body) this.body.tint = 0xffffff; }, 90);
    this.updateHpBar();
    if (this.hp <= 0) this.die();
  }

  private die() {
    this.isDead = true;
    const tier = effectTier(this.game.player.level);
    this.game.particles.emitDeath(this.x, this.y, tier, this.color);
    this.dropLoot();
    this.game.player.gainExp(this.exp);
    this.container.visible = false;
    this.deathAnimDone = true;
  }

  private dropLoot() {
    const chance = this.type === 'demon_lord' ? 1.0
      : this.type === 'demon'    ? 0.55
      : this.type === 'skeleton' ? 0.38 : 0.22;
    if (Math.random() >= chance) return;
    const item = generateItem(this.game.player.level, this.floor);
    item.x = this.x + (Math.random() - 0.5) * 32;
    item.y = this.y + (Math.random() - 0.5) * 32;
    this.game.spawnItem(item);
  }
}
