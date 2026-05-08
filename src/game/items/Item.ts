import { Container, Graphics } from 'pixi.js';
import { RARITY_COLORS } from '../Constants';

export type ItemSlot   = 'weapon' | 'armor' | 'ring';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type AffixType  = 'hp' | 'atk' | 'def' | 'crit' | 'exp';

export interface Affix { type: AffixType; value: number; }

const SLOT_NAMES: Record<ItemSlot, string[]> = {
  weapon: ['短剣', '剣', '斧', '戦槌', '魔杖', '刀'],
  armor:  ['皮鎧', '革鎧', '鎖鎧', '板金鎧', '魔法鎧'],
  ring:   ['銅指輪', '銀指輪', '金指輪', '宝石指輪', '古代指輪'],
};

const RARITIES: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function lightenColor(color: number, amount: number): number {
  const r = Math.min(255, ((color >> 16) & 0xff) + Math.round(amount * 255));
  const g = Math.min(255, ((color >> 8)  & 0xff) + Math.round(amount * 255));
  const b = Math.min(255, ( color        & 0xff)  + Math.round(amount * 255));
  return (r << 16) | (g << 8) | b;
}

export class Item {
  slot: ItemSlot;
  rarity: ItemRarity;
  name: string;
  mainStat: number;
  affixes: Affix[];
  x = 0; y = 0;
  container: Container;

  private glowAnim!: Graphics;
  private glowAngle = Math.random() * Math.PI * 2;

  constructor(slot: ItemSlot, rarity: ItemRarity, name: string, mainStat: number, affixes: Affix[]) {
    this.slot = slot;
    this.rarity = rarity;
    this.name = name;
    this.mainStat = mainStat;
    this.affixes = affixes;
    this.container = new Container();
    this.buildGraphics();
  }

  private buildGraphics() {
    const color = RARITY_COLORS[this.rarity];

    this.glowAnim = new Graphics();
    this.container.addChild(this.glowAnim);

    const icon = new Graphics();
    if (this.slot === 'weapon') {
      icon.rect(-3, -11, 6, 16).fill(color);
      icon.poly([-3, -11, 0, -18, 3, -11]).fill(lightenColor(color, 0.2));
      icon.rect(-9, 2, 18, 3).fill(lightenColor(color, 0.4));
    } else if (this.slot === 'armor') {
      icon.poly([-9, -10, 9, -10, 11, 0, 0, 11, -11, 0]).fill(color);
      icon.poly([-5, -7, 5, -7, 7, 0, 0, 7, -7, 0]).fill(lightenColor(color, 0.25));
    } else {
      icon.circle(0, 0, 9).stroke({ color, width: 3 });
      icon.circle(0, -9, 4).fill(lightenColor(color, 0.3));
    }
    this.container.addChild(icon);
  }

  update(_dt: number) {
    this.glowAngle += 0.04;
    this.glowAnim.clear();

    const rarityIdx = RARITIES.indexOf(this.rarity);
    if (rarityIdx < 1) {
      // Common: small pulse
      const a = 0.12 + Math.sin(this.glowAngle) * 0.04;
      this.glowAnim.circle(0, 0, 12).fill({ color: RARITY_COLORS[this.rarity], alpha: a });
      return;
    }

    const color = RARITY_COLORS[this.rarity];
    const pulse = Math.sin(this.glowAngle);
    const size  = 14 + rarityIdx * 3 + pulse * 2;
    const alpha = 0.18 + rarityIdx * 0.05 + pulse * 0.06;

    this.glowAnim.circle(0, 0, size).fill({ color, alpha });

    if (rarityIdx >= 3) {
      this.glowAnim.circle(
        Math.cos(this.glowAngle * 2) * 14,
        Math.sin(this.glowAngle * 2) * 14,
        3
      ).fill({ color, alpha: 0.6 });
    }
    if (rarityIdx >= 4) {
      for (let i = 0; i < 3; i++) {
        const a = this.glowAngle * 1.5 + (i / 3) * Math.PI * 2;
        this.glowAnim.circle(Math.cos(a) * 18, Math.sin(a) * 18, 4)
          .fill({ color: 0xffffff, alpha: 0.7 });
      }
    }
  }

  powerScore(): number {
    return this.mainStat * 2 + this.affixes.reduce((s, a) => {
      if (a.type === 'crit') return s + a.value * 200;
      if (a.type === 'hp')   return s + a.value * 0.5;
      return s + a.value * 3;
    }, 0);
  }

  compareTo(equipped: Item | null): boolean {
    return !equipped || this.powerScore() > equipped.powerScore();
  }

  getDescription(): string {
    const lines: string[] = [`[${this.rarity.toUpperCase()}] ${this.name}`];
    if (this.mainStat > 0)
      lines.push(this.slot === 'weapon' ? `ATK +${this.mainStat}` : `DEF +${this.mainStat}`);
    for (const a of this.affixes) {
      const labels: Record<AffixType, string> = { hp:'HP', atk:'ATK', def:'DEF', crit:'CRIT', exp:'EXP' };
      const val = a.type === 'crit' ? `${Math.round(a.value * 100)}%` : `${a.value}`;
      lines.push(`${labels[a.type]} +${val}`);
    }
    return lines.join('\n');
  }
}

export function generateItem(playerLevel: number, floor: number): Item {
  // Weighted rarity roll
  const boostPerFloor = 0.6;
  const weights = [50 - floor * boostPerFloor * 4, 30, 15 + floor * boostPerFloor, 4 + floor * boostPerFloor * 0.5, 1 + floor * 0.1];
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  let rarity: ItemRarity = 'common';
  for (let i = 0; i < RARITIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) { rarity = RARITIES[i]; break; }
  }

  const slots: ItemSlot[] = ['weapon', 'armor', 'ring'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const name = SLOT_NAMES[slot][Math.floor(Math.random() * SLOT_NAMES[slot].length)];

  const rarityIdx  = RARITIES.indexOf(rarity);
  const rarityMult = [1, 1.3, 1.8, 2.4, 3.2][rarityIdx];
  const base       = Math.round((4 + playerLevel * 1.5 + floor * 2) * rarityMult);
  const mainStat   = slot === 'ring' ? 0 : base;

  const numAffixes = Math.min(3, rarityIdx);
  const affixes: Affix[] = [];
  const affixPool: AffixType[] = ['hp', 'atk', 'def', 'crit', 'exp'];
  const used = new Set<AffixType>();

  for (let i = 0; i < numAffixes; i++) {
    let type: AffixType;
    do { type = affixPool[Math.floor(Math.random() * affixPool.length)]; }
    while (used.has(type));
    used.add(type);

    let value: number;
    if      (type === 'crit') value = Math.round((0.02 + Math.random() * 0.06) * rarityMult * 100) / 100;
    else if (type === 'hp')   value = Math.round((12 + playerLevel * 4 + floor * 5) * rarityMult);
    else                      value = Math.round((2 + playerLevel * 0.6 + floor * 1.5) * rarityMult);

    affixes.push({ type, value });
  }

  return new Item(slot, rarity, name, mainStat, affixes);
}
