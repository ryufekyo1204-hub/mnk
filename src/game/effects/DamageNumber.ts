import { Container, Text, TextStyle } from 'pixi.js';

interface DmgNum {
  y: number; vy: number;
  life: number; maxLife: number;
  isCrit: boolean;
  text: Text;
}

const TIER_NORMAL_COLORS = [0xffffff, 0xffcc66, 0xff8844, 0xffd700];
const TIER_CRIT_COLORS   = [0xffee00, 0xff8800, 0xff3300, 0xffffff];

export class DamageNumberSystem {
  private container: Container;
  private nums: DmgNum[] = [];

  constructor(container: Container) { this.container = container; }

  spawn(x: number, y: number, amount: number, isCrit: boolean, tier: number, isPlayerDamage = false) {
    const color = isPlayerDamage
      ? (isCrit ? 0xff2222 : 0xff6666)
      : (isCrit ? TIER_CRIT_COLORS[tier] : TIER_NORMAL_COLORS[tier]);

    const mag  = Math.log10(Math.max(1, amount));
    const base = isPlayerDamage ? 13 : 12 + tier * 2;
    const size = isCrit
      ? Math.min(52, base + mag * 10 + tier * 4)
      : Math.min(34, base + mag * 5);

    const label = isCrit ? `${amount}!` : `${amount}`;

    const text = new Text({
      text: label,
      style: new TextStyle({
        fontSize: size,
        fontWeight: 'bold',
        fill: color,
        fontFamily: 'Arial Black, Arial',
        stroke: { color: 0x000000, width: isCrit ? 4 : 2 },
        dropShadow: isCrit ? {
          color: color,
          blur: 8,
          distance: 0,
          alpha: 0.6,
        } : undefined,
      }),
    });

    text.anchor.set(0.5, 0.5);
    text.x = x + (Math.random() - 0.5) * 24;
    text.y = y;
    if (isCrit && tier >= 1) text.rotation = (Math.random() - 0.5) * 0.25;

    this.container.addChild(text);

    const lifeBase = isCrit ? 75 : 52;
    this.nums.push({
      y: text.y, vy: -(1.5 + Math.random() + tier * 0.4),
      life: lifeBase, maxLife: lifeBase,
      isCrit, text,
    });
  }

  update(dt: number) {
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.life -= dt;

      if (n.life <= 0) {
        this.container.removeChild(n.text);
        n.text.destroy();
        this.nums.splice(i, 1);
        continue;
      }

      n.vy *= 0.96;
      n.y += n.vy * dt;
      n.text.y = n.y;

      const t = n.life / n.maxLife;
      n.text.alpha = t < 0.4 ? t / 0.4 : 1;

      // Crit: pop-in scale
      const age = n.maxLife - n.life;
      if (n.isCrit && age < 12) {
        const s = 1 + (1 - age / 12) * 0.4;
        n.text.scale.set(s);
      } else if (n.isCrit) {
        n.text.scale.set(1);
      }
    }
  }
}
