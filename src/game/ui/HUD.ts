import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { RARITY_COLORS } from '../Constants';
import type { Game } from '../Game';

export class HUD {
  private g:        Container;
  private game:     Game;

  private hpBar!:        Graphics;
  private hpText!:       Text;
  private expBar!:       Graphics;
  private levelText!:    Text;
  private floorText!:    Text;
  private skillBg!:      Graphics;
  private skillCdMask!:  Graphics;
  private skillLabel!:   Text;
  private skillCdText!:  Text;
  private notifText!:    Text;
  private notifTimer = 0;

  skillCooldown    = 0;
  skillMaxCooldown = 280;
  skillRadius      = 130;

  constructor(container: Container, game: Game) {
    this.g = container;
    this.game = game;
    this.build();
  }

  private build() {
    const W = window.innerWidth, H = window.innerHeight;

    // Top panel bg
    const topBg = new Graphics();
    topBg.rect(0, 0, W, 62).fill({ color: 0x000000, alpha: 0.65 });
    this.g.addChild(topBg);

    // HP bar
    this.hpBar = new Graphics();
    this.g.addChild(this.hpBar);

    // EXP bar
    this.expBar = new Graphics();
    this.g.addChild(this.expBar);

    // Level text
    this.levelText = new Text({
      text: 'Lv.1',
      style: new TextStyle({ fontSize: 18, fill: 0xffd700, fontWeight: 'bold', fontFamily: 'Arial' }),
    });
    this.levelText.x = 10; this.levelText.y = 6;
    this.g.addChild(this.levelText);

    // HP text
    this.hpText = new Text({
      text: '',
      style: new TextStyle({ fontSize: 12, fill: 0xdddddd, fontFamily: 'Arial' }),
    });
    this.hpText.x = 56; this.hpText.y = 29;
    this.g.addChild(this.hpText);

    // Floor
    this.floorText = new Text({
      text: 'Floor 1',
      style: new TextStyle({ fontSize: 15, fill: 0xaaddff, fontWeight: 'bold', fontFamily: 'Arial' }),
    });
    this.floorText.anchor.set(1, 0);
    this.floorText.x = W - 10; this.floorText.y = 10;
    this.g.addChild(this.floorText);

    // Skill button (bottom right)
    const cx = W - 56, cy = H - 72;
    this.skillBg = new Graphics();
    this.skillBg.circle(cx, cy, 44).fill({ color: 0x112244, alpha: 0.85 });
    this.skillBg.circle(cx, cy, 44).stroke({ color: 0x3366cc, width: 2.5 });
    this.skillBg.eventMode = 'static';
    this.skillBg.cursor = 'pointer';
    this.skillBg.on('pointerdown', (e) => { e.stopPropagation(); this.useSkill(); });
    this.g.addChild(this.skillBg);

    this.skillCdMask = new Graphics();
    this.g.addChild(this.skillCdMask);

    this.skillLabel = new Text({
      text: '⚡',
      style: new TextStyle({ fontSize: 26, fill: 0xffffff, fontFamily: 'Arial' }),
    });
    this.skillLabel.anchor.set(0.5, 0.5);
    this.skillLabel.x = cx; this.skillLabel.y = cy - 6;
    this.g.addChild(this.skillLabel);

    this.skillCdText = new Text({
      text: '',
      style: new TextStyle({ fontSize: 13, fill: 0xaaaaaa, fontFamily: 'Arial' }),
    });
    this.skillCdText.anchor.set(0.5, 0);
    this.skillCdText.x = cx; this.skillCdText.y = cy + 14;
    this.g.addChild(this.skillCdText);

    // Notification
    this.notifText = new Text({
      text: '',
      style: new TextStyle({
        fontSize: 17, fill: 0xffffff, fontWeight: 'bold', fontFamily: 'Arial',
        stroke: { color: 0x000000, width: 3 },
      }),
    });
    this.notifText.anchor.set(0.5, 0);
    this.notifText.x = W / 2; this.notifText.y = H - 170;
    this.notifText.alpha = 0;
    this.g.addChild(this.notifText);
  }

  private useSkill() {
    if (this.skillCooldown > 0 || this.game.player.isDead) return;
    this.skillCooldown = this.skillMaxCooldown;

    const { x, y } = this.game.player;
    const r = this.skillRadius;
    let hits = 0;

    for (const e of this.game.enemies) {
      if (e.isDead) continue;
      if (Math.hypot(e.x - x, e.y - y) <= r) {
        const tier   = this.game.getEffectTier();
        const base   = this.game.player.atk;
        const dmg    = Math.round(base * (2.2 + tier * 0.6));
        const isCrit = Math.random() < this.game.player.critChance;
        e.takeDamage(isCrit ? Math.round(dmg * this.game.player.critDmg) : dmg, isCrit);
        hits++;
      }
    }

    this.game.particles.emitSkill(x, y, r, this.game.getEffectTier());
    if (hits >= 2) this.game.screenShake(7, 16);
  }

  update() {
    const p = this.game.player;
    const W = window.innerWidth;

    // HP bar
    this.hpBar.clear();
    const barX = 52, barW = Math.min(220, W - 100), barY = 26;
    const ratio = p.hp / p.maxHp;
    this.hpBar.rect(barX, barY, barW, 16).fill(0x3a0000);
    const hpCol = ratio > 0.5 ? 0x44cc44 : ratio > 0.25 ? 0xcccc00 : 0xcc3333;
    this.hpBar.rect(barX, barY, Math.round(barW * Math.max(0, ratio)), 16).fill(hpCol);
    this.hpBar.rect(barX, barY, barW, 16).stroke({ color: 0x555555, width: 1 });
    this.hpText.text = `${p.hp} / ${p.maxHp}`;

    // EXP bar
    this.expBar.clear();
    const expRatio = p.exp / p.expForNext;
    this.expBar.rect(0, 56, W, 6).fill(0x1a1a2a);
    this.expBar.rect(0, 56, Math.round(W * expRatio), 6).fill(0x8844ff);

    this.levelText.text = `Lv.${p.level}`;

    // Skill cooldown
    this.skillCooldown = Math.max(0, this.skillCooldown - 1);
    const cx = W - 56;
    const cy = window.innerHeight - 72;
    this.skillCdMask.clear();
    if (this.skillCooldown > 0) {
      const cdRatio = this.skillCooldown / this.skillMaxCooldown;
      this.skillCdMask.circle(cx, cy, 44).fill({ color: 0x000000, alpha: cdRatio * 0.7 });
      this.skillCdText.text = `${Math.ceil(this.skillCooldown / 60)}s`;
    } else {
      this.skillCdText.text = '';
    }

    // Notif fade
    if (this.notifTimer > 0) {
      this.notifTimer--;
      this.notifText.alpha = Math.min(1, this.notifTimer / 25);
    }
  }

  showNotif(msg: string, color: number = 0xffffff) {
    this.notifText.text  = msg;
    (this.notifText.style as TextStyle).fill = color;
    this.notifText.alpha = 1;
    this.notifTimer = 130;
  }

  showLevelUp(level: number) { this.showNotif(`Level ${level} UP！`, 0xffd700); }
  updateFloor(floor: number) { this.floorText.text = `Floor ${floor}`; }

  showItemPickup(name: string, rarity: string) {
    const col = RARITY_COLORS[rarity] ?? 0xffffff;
    this.showNotif(`${name} を装備！`, col);
  }

  showRespawnScreen() {
    const W = window.innerWidth, H = window.innerHeight;
    const overlay = new Graphics();
    overlay.rect(0, 0, W, H).fill({ color: 0x000000, alpha: 0.75 });

    const dead = new Text({
      text: '死亡...',
      style: new TextStyle({ fontSize: 42, fill: 0xff4444, fontWeight: 'bold', fontFamily: 'Arial',
        stroke: { color: 0x000000, width: 5 } }),
    });
    dead.anchor.set(0.5); dead.x = W / 2; dead.y = H / 2 - 60;

    const respawnText = new Text({
      text: 'リスタート',
      style: new TextStyle({ fontSize: 22, fill: 0xffffff, fontFamily: 'Arial', fontWeight: 'bold' }),
    });
    respawnText.anchor.set(0.5); respawnText.x = W / 2; respawnText.y = H / 2 + 36;

    const btn = new Graphics();
    btn.roundRect(W/2 - 90, H/2 + 10, 180, 52, 10)
      .fill({ color: 0x224488, alpha: 0.9 });
    btn.roundRect(W/2 - 90, H/2 + 10, 180, 52, 10)
      .stroke({ color: 0x4488ff, width: 2 });
    btn.eventMode = 'static'; btn.cursor = 'pointer';
    btn.on('pointerdown', () => {
      this.g.removeChild(overlay, dead, btn, respawnText);
      this.game.respawn();
    });

    this.g.addChild(overlay, dead, btn, respawnText);
  }

  onResize() { this.g.removeChildren(); this.build(); }
}
