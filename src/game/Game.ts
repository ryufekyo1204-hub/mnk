import { Application, Container } from 'pixi.js';
import { Dungeon }            from './dungeon/Dungeon';
import { Player }             from './entities/Player';
import { Enemy }              from './entities/Enemy';
import { Item }               from './items/Item';
import { ParticleSystem }     from './effects/ParticleSystem';
import { DamageNumberSystem } from './effects/DamageNumber';
import { HUD }                from './ui/HUD';
import { effectTier, RARITY_COLORS as RC } from './Constants';

export class Game {
  app!: Application;
  world!:        Container;
  dungeonLayer!: Container;
  entityLayer!:  Container;
  effectLayer!:  Container;
  uiLayer!:      Container;

  dungeon!:  Dungeon;
  player!:   Player;
  enemies:   Enemy[] = [];
  droppedItems: Array<{ item: Item; container: Container }> = [];

  particles!:     ParticleSystem;
  damageNumbers!: DamageNumberSystem;
  hud!:           HUD;

  floor = 1;

  private shakeIntensity = 0;
  private shakeDuration  = 0;

  async start() {
    this.app = new Application();
    await this.app.init({
      width:       window.innerWidth,
      height:      window.innerHeight,
      background:  0x000000,
      antialias:   false,
      resolution:  window.devicePixelRatio || 1,
      autoDensity: true,
    });
    document.body.appendChild(this.app.canvas);

    this.world        = new Container();
    this.dungeonLayer = new Container();
    this.entityLayer  = new Container();
    this.effectLayer  = new Container();
    this.uiLayer      = new Container();

    this.world.addChild(this.dungeonLayer, this.entityLayer, this.effectLayer);
    this.app.stage.addChild(this.world, this.uiLayer);

    this.particles     = new ParticleSystem(this.effectLayer);
    this.damageNumbers = new DamageNumberSystem(this.effectLayer);
    this.hud           = new HUD(this.uiLayer, this);

    this.loadFloor(1);

    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea   = this.app.screen;
    this.app.stage.on('pointerdown', (e) => this.onPointerDown(e));

    window.addEventListener('resize', () => this.onResize());
    this.app.ticker.add((t) => this.update(t));
  }

  loadFloor(floor: number) {
    this.floor = floor;
    this.dungeonLayer.removeChildren();
    this.entityLayer.removeChildren();
    this.effectLayer.removeChildren();
    this.enemies     = [];
    this.droppedItems = [];

    this.dungeon = new Dungeon(floor);
    this.dungeon.render(this.dungeonLayer);

    const spawn = this.dungeon.playerSpawn;
    if (!this.player) {
      this.player = new Player(spawn.x, spawn.y, this);
    } else {
      this.player.x           = spawn.x;
      this.player.y           = spawn.y;
      this.player.moveTarget  = null;
      this.player.attackTarget = null;
      this.player.container.visible = true;
      this.player.isDead = false;
    }
    this.entityLayer.addChild(this.player.container);

    for (const s of this.dungeon.enemySpawns) {
      const e = new Enemy(s.x, s.y, s.type, floor, this);
      this.enemies.push(e);
      this.entityLayer.addChild(e.container);
    }

    this.hud.updateFloor(floor);
    this.particles.emitFloorTransition(spawn.x, spawn.y);
  }

  nextFloor() {
    this.hud.showNotif(`Floor ${this.floor + 1} 潜入！`, 0xaaddff);
    setTimeout(() => this.loadFloor(this.floor + 1), 400);
  }

  spawnItem(item: Item) {
    const c = item.container;
    c.x = item.x; c.y = item.y;
    this.entityLayer.addChild(c);
    this.droppedItems.push({ item, container: c });
    this.particles.emitItemDrop(item.x, item.y, RC[item.rarity] ?? 0xffffff);
  }

  getEffectTier() { return effectTier(this.player?.level ?? 1); }

  screenShake(intensity: number, duration: number) {
    if (intensity > this.shakeIntensity) {
      this.shakeIntensity = intensity;
      this.shakeDuration  = duration;
    }
  }

  private onPointerDown(e: any) {
    const sx = e.global.x, sy = e.global.y;
    // Ignore top HUD area
    if (sy < 64) return;
    // Ignore skill button area
    const skillX = window.innerWidth  - 56;
    const skillY = window.innerHeight - 72;
    if (Math.hypot(sx - skillX, sy - skillY) < 54) return;

    const wx = sx - this.world.x;
    const wy = sy - this.world.y;

    const tapped = this.enemies.find(
      en => !en.isDead && Math.hypot(en.x - wx, en.y - wy) < 32
    );
    if (tapped) {
      this.player.attackTarget = tapped;
      this.player.moveTarget   = null;
    } else {
      this.player.moveTo(wx, wy);
    }
  }

  private update(ticker: any) {
    const dt = ticker.deltaTime;

    if (!this.player?.isDead) {
      this.player.update(dt);

      for (const e of this.enemies) e.update(dt);

      // Cull dead enemies
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        if (this.enemies[i].isDead && this.enemies[i].deathAnimDone) {
          this.entityLayer.removeChild(this.enemies[i].container);
          this.enemies.splice(i, 1);
        }
      }

      // Item pickup
      for (let i = this.droppedItems.length - 1; i >= 0; i--) {
        const { item, container } = this.droppedItems[i];
        if (Math.hypot(item.x - this.player.x, item.y - this.player.y) < 32) {
          if (item.compareTo(this.player.equipment[item.slot])) {
            this.player.equipItem(item);
            this.hud.showItemPickup(item.name, item.rarity);
          }
          this.entityLayer.removeChild(container);
          this.droppedItems.splice(i, 1);
        } else {
          item.update(dt);
          container.x = item.x;
          container.y = item.y;
        }
      }

      // Camera
      let sx = 0, sy = 0;
      if (this.shakeDuration > 0) {
        this.shakeDuration--;
        this.shakeIntensity *= 0.88;
        sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
        sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      }
      this.world.x = window.innerWidth  / 2 - this.player.x + sx;
      this.world.y = window.innerHeight / 2 - this.player.y + sy;
    }

    this.particles.update(dt);
    this.damageNumbers.update(dt);
    this.hud.update();
  }

  onPlayerDead() { setTimeout(() => this.hud.showRespawnScreen(), 1800); }

  respawn() {
    this.player.isDead = false;
    this.player.hp     = this.player.maxHp;
    this.loadFloor(1);
  }

  private onResize() {
    this.app.renderer.resize(window.innerWidth, window.innerHeight);
    this.hud.onResize();
  }
}
