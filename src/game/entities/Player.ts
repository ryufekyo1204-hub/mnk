import { Container, Graphics } from 'pixi.js';
import { effectTier } from '../Constants';
import type { Game }  from '../Game';
import type { Enemy } from './Enemy';
import type { Item }  from '../items/Item';

const EXP_TABLE = [0, 25, 65, 130, 220, 350, 530, 770, 1090, 1500, 2050, 2750, 3650];
function expForLevel(lvl: number) {
  if (lvl < EXP_TABLE.length) return EXP_TABLE[lvl];
  return Math.round(EXP_TABLE[EXP_TABLE.length - 1] * Math.pow(1.55, lvl - EXP_TABLE.length + 1));
}

export class Player {
  x: number; y: number;

  level = 1;
  exp = 0;
  get expForNext() { return expForLevel(this.level); }

  baseHp    = 90;  hp: number; maxHp: number;
  baseAtk   = 12;
  baseDef   = 0;
  baseSpeed = 3.2;
  baseCrit  = 0.05;
  critDmg   = 1.6;
  attackRate = 58;

  bonusHp = 0; bonusAtk = 0; bonusDef = 0; bonusCrit = 0;
  equipment: { weapon: Item | null; armor: Item | null; ring: Item | null } =
    { weapon: null, armor: null, ring: null };

  get atk()        { return this.baseAtk  + this.bonusAtk  + (this.equipment.weapon?.mainStat ?? 0); }
  get def()        { return this.baseDef  + this.bonusDef  + (this.equipment.armor?.mainStat  ?? 0); }
  get critChance() { return this.baseCrit + this.bonusCrit; }

  attackTarget: Enemy | null = null;
  moveTarget:   { x: number; y: number } | null = null;
  attackRange   = 52;
  attackCooldown = 0;

  isDead = false;

  container: Container;
  private body!:  Graphics;
  private aura!:  Graphics;
  private auraAngle = 0;

  game: Game;

  constructor(x: number, y: number, game: Game) {
    this.x = x; this.y = y; this.game = game;
    this.hp = this.maxHp = this.baseHp;
    this.container = new Container();
    this.buildGraphics();
  }

  private buildGraphics() {
    this.aura = new Graphics();
    this.body = new Graphics();
    this.drawBody();
    this.container.addChild(this.aura, this.body);
  }

  private drawBody() {
    this.body.clear();
    this.body.circle(0, 0, 15).fill(0xe8dcc8);
    this.body.circle(0, 0, 11).fill(0xfff4e8);
    // Eyes
    this.body.circle(-5, -4, 3.5).fill(0x220000);
    this.body.circle( 5, -4, 3.5).fill(0x220000);
    this.body.circle(-4, -4, 1.8).fill(0xffffff);
    this.body.circle( 6, -4, 1.8).fill(0xffffff);
  }

  moveTo(wx: number, wy: number) {
    if (this.game.dungeon.isWalkable(wx, wy)) {
      this.moveTarget   = { x: wx, y: wy };
      this.attackTarget = null;
    }
  }

  update(dt: number) {
    if (this.isDead) return;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.updateAura(dt);

    if (this.attackTarget && !this.attackTarget.isDead) {
      const d = Math.hypot(this.attackTarget.x - this.x, this.attackTarget.y - this.y);
      if (d > this.attackRange) {
        this.walk(this.attackTarget.x, this.attackTarget.y, dt);
      } else {
        if (this.attackCooldown <= 0) this.doAttack(this.attackTarget);
      }
    } else if (this.attackTarget?.isDead) {
      this.attackTarget = null;
    }

    if (!this.attackTarget && this.moveTarget) {
      const d = Math.hypot(this.moveTarget.x - this.x, this.moveTarget.y - this.y);
      if (d < 5) {
        this.moveTarget = null;
        // Check stairs
        if (this.game.dungeon.getTileAtWorld(this.x, this.y) === 2) this.game.nextFloor();
      } else {
        this.walk(this.moveTarget.x, this.moveTarget.y, dt);
      }
    }

    if (!this.attackTarget && !this.moveTarget) {
      const near = this.findNearest();
      if (near && this.attackCooldown <= 0) {
        const d = Math.hypot(near.x - this.x, near.y - this.y);
        if (d <= this.attackRange) this.doAttack(near);
      }
    }

    this.container.x = this.x;
    this.container.y = this.y;
  }

  private walk(tx: number, ty: number, dt: number) {
    const dx = tx - this.x, dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    const spd  = this.baseSpeed * 2 * dt;
    const nx = this.x + (dx / dist) * spd;
    const ny = this.y + (dy / dist) * spd;
    if (this.game.dungeon.isWalkable(nx, this.y)) this.x = nx;
    if (this.game.dungeon.isWalkable(this.x, ny)) this.y = ny;
  }

  private findNearest(): Enemy | null {
    let best: Enemy | null = null, min = this.attackRange * 1.4;
    for (const e of this.game.enemies) {
      if (e.isDead) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d < min) { min = d; best = e; }
    }
    return best;
  }

  private doAttack(enemy: Enemy) {
    const rate = Math.max(18, this.attackRate - this.level * 1.2);
    this.attackCooldown = rate;

    let dmg = this.atk * (0.85 + Math.random() * 0.3);
    const isCrit = Math.random() < this.critChance;
    if (isCrit) dmg *= this.critDmg;
    const final = Math.max(1, Math.round(dmg));

    const tier = effectTier(this.level);
    this.game.particles.emitHit(enemy.x, enemy.y, tier);
    enemy.takeDamage(final, isCrit);

    if (isCrit && tier >= 2) this.game.screenShake(tier >= 3 ? 9 : 5, 10);
  }

  takeDamage(amount: number) {
    const actual = Math.max(1, amount - this.def);
    this.hp = Math.max(0, this.hp - actual);
    this.game.damageNumbers.spawn(this.x, this.y - 20, actual, false, 0, true);
    this.game.particles.emitHit(this.x, this.y, 0, 0xff4444);
    if (this.hp <= 0) this.die();
  }

  gainExp(amount: number) {
    this.exp += amount;
    while (this.exp >= this.expForNext) {
      this.exp -= this.expForNext;
      this.levelUp();
    }
  }

  private levelUp() {
    this.level++;
    const prevMax = this.maxHp;
    this.baseHp  += 18;
    this.baseAtk += 3;
    this.baseDef += 1;
    this.recalcStats();
    this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMax) + 25);

    const tier = effectTier(this.level);
    this.game.particles.emitLevelUp(this.x, this.y, tier);
    this.game.hud.showLevelUp(this.level);
    if (tier >= 2) this.game.screenShake(6, 14);
  }

  equipItem(item: Item) {
    this.equipment[item.slot] = item;
    this.recalcStats();
  }

  private recalcStats() {
    this.bonusHp = 0; this.bonusAtk = 0; this.bonusDef = 0; this.bonusCrit = 0;
    for (const eq of Object.values(this.equipment)) {
      if (!eq) continue;
      for (const a of eq.affixes) {
        if (a.type === 'hp')   this.bonusHp   += a.value;
        if (a.type === 'atk')  this.bonusAtk  += a.value;
        if (a.type === 'def')  this.bonusDef  += a.value;
        if (a.type === 'crit') this.bonusCrit += a.value;
      }
    }
    this.maxHp = this.baseHp + this.bonusHp;
  }

  private updateAura(dt: number) {
    const tier = effectTier(this.level);
    this.aura.clear();
    if (tier === 0) return;

    this.auraAngle += 0.025 * dt;
    const pulse = Math.sin(this.auraAngle * 3) * 0.04;

    if (tier >= 1) {
      this.aura.circle(0, 0, 18 + pulse * 40)
        .fill({ color: 0x4466ff, alpha: 0.18 + pulse });
    }
    if (tier >= 2) {
      this.aura.circle(Math.cos(this.auraAngle) * 7, Math.sin(this.auraAngle) * 7, 13)
        .fill({ color: 0xff7722, alpha: 0.14 });
    }
    if (tier >= 3) {
      for (let i = 0; i < 4; i++) {
        const a = this.auraAngle * 1.3 + (i / 4) * Math.PI * 2;
        const col = [0xffd700, 0xff4400, 0x00ffcc, 0xff00ff][i];
        this.aura.circle(Math.cos(a) * 20, Math.sin(a) * 20, 5.5)
          .fill({ color: col, alpha: 0.85 });
      }
    }
  }

  private die() {
    this.isDead = true;
    this.container.visible = false;
    this.game.particles.emitDeath(this.x, this.y, 1, 0xffffff);
    this.game.onPlayerDead();
  }
}
