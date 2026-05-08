export const TILE_SIZE = 40;
export const DUNGEON_W = 52;
export const DUNGEON_H = 52;

export const ENEMY_CONFIGS = {
  slime: {
    hp: 22, atk: 4, def: 0, speed: 1.2, exp: 6, color: 0x44dd44,
    size: 13, name: 'スライム',
  },
  skeleton: {
    hp: 40, atk: 9, def: 2, speed: 1.6, exp: 14, color: 0xcccccc,
    size: 15, name: 'スケルトン',
  },
  demon: {
    hp: 70, atk: 15, def: 5, speed: 2.1, exp: 28, color: 0xdd2222,
    size: 17, name: 'デーモン',
  },
  demon_lord: {
    hp: 130, atk: 24, def: 9, speed: 1.9, exp: 65, color: 0x880000,
    size: 21, name: 'デーモンロード',
  },
} as const;

export const RARITY_COLORS: Record<string, number> = {
  common:    0xbbbbbb,
  uncommon:  0x44ff44,
  rare:      0x4488ff,
  epic:      0xcc44ff,
  legendary: 0xff8800,
};

export const RARITY_NAMES: Record<string, string> = {
  common:    'コモン',
  uncommon:  'アンコモン',
  rare:      'レア',
  epic:      'エピック',
  legendary: 'レジェンダリー',
};

export function effectTier(level: number): number {
  if (level < 10) return 0;
  if (level < 20) return 1;
  if (level < 35) return 2;
  return 3;
}

export function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  return (
    (Math.round(ar + (br - ar) * t) << 16) |
    (Math.round(ag + (bg - ag) * t) << 8) |
    Math.round(ab + (bb - ab) * t)
  );
}
