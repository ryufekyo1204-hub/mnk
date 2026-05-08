import { Container, Graphics } from 'pixi.js';
import { TILE_SIZE, DUNGEON_W, DUNGEON_H } from '../Constants';

export const TileType = { WALL: 0, FLOOR: 1, STAIRS: 2 } as const;
export type TileType = (typeof TileType)[keyof typeof TileType];

export interface Room { x: number; y: number; w: number; h: number; }

interface BSPNode {
  x: number; y: number; w: number; h: number;
  left?: BSPNode; right?: BSPNode; room?: Room;
}

export interface EnemySpawn { x: number; y: number; type: string; }

export class Dungeon {
  tiles: Uint8Array;
  rooms: Room[] = [];
  enemySpawns: EnemySpawn[] = [];
  playerSpawn = { x: 0, y: 0 };
  stairsPos = { x: 0, y: 0 };

  constructor(floor: number) {
    this.tiles = new Uint8Array(DUNGEON_W * DUNGEON_H).fill(TileType.WALL);
    this.generate(floor);
  }

  private t(x: number, y: number) { return y * DUNGEON_W + x; }

  private set(x: number, y: number, v: TileType) {
    if (x > 0 && x < DUNGEON_W - 1 && y > 0 && y < DUNGEON_H - 1)
      this.tiles[this.t(x, y)] = v;
  }

  get(x: number, y: number): TileType {
    if (x < 0 || x >= DUNGEON_W || y < 0 || y >= DUNGEON_H) return TileType.WALL;
    return this.tiles[this.t(x, y)] as TileType;
  }

  isWalkable(wx: number, wy: number): boolean {
    return this.get(Math.floor(wx / TILE_SIZE), Math.floor(wy / TILE_SIZE)) !== TileType.WALL;
  }

  getTileAtWorld(wx: number, wy: number): TileType {
    return this.get(Math.floor(wx / TILE_SIZE), Math.floor(wy / TILE_SIZE));
  }

  private generate(floor: number) {
    const root: BSPNode = { x: 1, y: 1, w: DUNGEON_W - 2, h: DUNGEON_H - 2 };
    const maxDepth = Math.min(4 + Math.floor(floor / 2), 6);
    this.splitNode(root, 0, maxDepth);
    this.collectRooms(root);
    this.connectRooms();
    this.placeSpecials(floor);
  }

  private splitNode(node: BSPNode, depth: number, maxDepth: number) {
    const minRoom = 7;
    const tooSmall = node.w < minRoom * 2 && node.h < minRoom * 2;

    if (depth >= maxDepth || tooSmall) {
      const rw = Math.floor(minRoom * 0.7 + Math.random() * (node.w - minRoom * 0.7));
      const rh = Math.floor(minRoom * 0.7 + Math.random() * (node.h - minRoom * 0.7));
      const rx = node.x + Math.floor(Math.random() * (node.w - rw));
      const ry = node.y + Math.floor(Math.random() * (node.h - rh));
      node.room = { x: rx, y: ry, w: Math.max(4, rw), h: Math.max(4, rh) };
      for (let y = ry; y < ry + node.room.h; y++)
        for (let x = rx; x < rx + node.room.w; x++)
          this.set(x, y, TileType.FLOOR);
      return;
    }

    const horizontal = node.w > node.h
      ? true
      : node.h > node.w ? false : Math.random() < 0.5;

    if (horizontal) {
      const split = node.x + minRoom + Math.floor(Math.random() * (node.w - minRoom * 2));
      node.left  = { x: node.x, y: node.y, w: split - node.x, h: node.h };
      node.right = { x: split,  y: node.y, w: node.x + node.w - split, h: node.h };
    } else {
      const split = node.y + minRoom + Math.floor(Math.random() * (node.h - minRoom * 2));
      node.left  = { x: node.x, y: node.y,  w: node.w, h: split - node.y };
      node.right = { x: node.x, y: split, w: node.w, h: node.y + node.h - split };
    }
    this.splitNode(node.left!, depth + 1, maxDepth);
    this.splitNode(node.right!, depth + 1, maxDepth);
  }

  private collectRooms(node: BSPNode) {
    if (node.room) this.rooms.push(node.room);
    if (node.left)  this.collectRooms(node.left);
    if (node.right) this.collectRooms(node.right);
  }

  private connectRooms() {
    const shuffled = [...this.rooms].sort(() => Math.random() - 0.5);
    for (let i = 1; i < shuffled.length; i++) {
      const a = shuffled[i - 1], b = shuffled[i];
      const ax = Math.floor(a.x + a.w / 2), ay = Math.floor(a.y + a.h / 2);
      const bx = Math.floor(b.x + b.w / 2), by = Math.floor(b.y + b.h / 2);
      this.carve(ax, ay, bx, ay);
      this.carve(bx, ay, bx, by);
    }
  }

  private carve(x1: number, y1: number, x2: number, y2: number) {
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
    let x = x1, y = y1;
    while (x !== x2 || y !== y2) {
      this.set(x, y, TileType.FLOOR);
      this.set(x + (dy !== 0 ? 1 : 0), y + (dx !== 0 ? 1 : 0), TileType.FLOOR);
      if (x !== x2) x += dx;
      else if (y !== y2) y += dy;
    }
    this.set(x2, y2, TileType.FLOOR);
  }

  private placeSpecials(floor: number) {
    if (this.rooms.length < 2) return;

    const first = this.rooms[0];
    this.playerSpawn = {
      x: (first.x + Math.floor(first.w / 2)) * TILE_SIZE + TILE_SIZE / 2,
      y: (first.y + Math.floor(first.h / 2)) * TILE_SIZE + TILE_SIZE / 2,
    };

    const last = this.rooms[this.rooms.length - 1];
    const sx = last.x + Math.floor(last.w / 2);
    const sy = last.y + Math.floor(last.h / 2);
    this.tiles[this.t(sx, sy)] = TileType.STAIRS;
    this.stairsPos = {
      x: sx * TILE_SIZE + TILE_SIZE / 2,
      y: sy * TILE_SIZE + TILE_SIZE / 2,
    };

    const types = this.enemyTypes(floor);
    for (let i = 1; i < this.rooms.length - 1; i++) {
      const room = this.rooms[i];
      const count = 2 + Math.floor(Math.random() * 3) + Math.floor(floor / 2);
      for (let j = 0; j < count; j++) {
        const ex = room.x + 1 + Math.floor(Math.random() * (room.w - 2));
        const ey = room.y + 1 + Math.floor(Math.random() * (room.h - 2));
        this.enemySpawns.push({
          x: ex * TILE_SIZE + TILE_SIZE / 2,
          y: ey * TILE_SIZE + TILE_SIZE / 2,
          type: types[Math.floor(Math.random() * types.length)],
        });
      }
    }
  }

  private enemyTypes(floor: number): string[] {
    if (floor <= 2) return ['slime'];
    if (floor <= 4) return ['slime', 'skeleton'];
    if (floor <= 6) return ['skeleton', 'demon'];
    return ['skeleton', 'demon', 'demon_lord'];
  }

  render(container: Container) {
    const g = new Graphics();

    for (let y = 0; y < DUNGEON_H; y++) {
      for (let x = 0; x < DUNGEON_W; x++) {
        const tile = this.get(x, y);
        const px = x * TILE_SIZE, py = y * TILE_SIZE;

        if (tile === TileType.WALL) {
          g.rect(px, py, TILE_SIZE, TILE_SIZE).fill(0x0a0e18);
          g.rect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2).fill(0x121826);
        } else if (tile === TileType.FLOOR) {
          const shade = (x + y) % 3 === 0 ? 0x1c2132 : 0x181d2c;
          g.rect(px, py, TILE_SIZE, TILE_SIZE).fill(shade);
        } else if (tile === TileType.STAIRS) {
          g.rect(px, py, TILE_SIZE, TILE_SIZE).fill(0x181d2c);
          g.rect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8).fill(0x4a3010);
          g.rect(px + 8, py + 8, TILE_SIZE - 16, TILE_SIZE - 16).fill(0x9a6020);
          g.circle(px + TILE_SIZE / 2, py + TILE_SIZE / 2, 6)
            .fill({ color: 0xffcc44, alpha: 0.8 });
        }
      }
    }

    container.addChild(g);
  }
}
