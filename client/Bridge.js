import { bridgeSteps } from "../levels.js";
import { worldWidth } from "../world.js";

const ink = 0x34322e;

export class Bridge {
  constructor(scene, world) {
    this.scene = scene;
    this.layer = scene.add.container();
    world.add(this.layer);
  }

  draw(layout, open) {
    this.layer.removeAll(true);
    this.movers = [];
    if (layout.course) {
      for (const { left, width, y, direction } of layout.course.platforms) {
        const tile = this.scene.add.container(left, y);
        this.layer.add(tile);
        this.platform(0, 0, width, tile);
        if (!direction) continue;
        this.movers.push({ tile, left, direction });
        const arrows = this.scene.add.graphics();
        arrows.lineStyle(2, ink, 0.75);
        const center = width / 2;
        arrows.lineBetween(center - 17, 16, center + 17, 16);
        for (const sign of [-1, 1]) {
          const tip = center + sign * 17;
          arrows.lineBetween(tip, 16, tip - sign * 6, 11);
          arrows.lineBetween(tip, 16, tip - sign * 6, 21);
        }
        tile.add(arrows);
      }
      return;
    }
    if (!layout.bridge) return;

    const { left, right, rise, piston } = layout.bridge;
    const edge = worldWidth(layout) / 2;
    this.platform(-edge, -rise, edge + left);
    this.platform(right, 0, edge - right);
    if (open) {
      for (const step of bridgeSteps(layout.bridge)) {
        this.platform(step.left, step.y, step.width);
      }
    }

    const plate = this.scene.add.graphics();
    const x = piston.x - piston.width / 2;
    const y = open ? -4 : -16;
    plate.fillStyle(0xfaf7ee).fillRect(x + 9, y, piston.width - 18, -y);
    plate.lineStyle(2, ink).strokeRect(x + 9, y, piston.width - 18, -y);
    plate.fillStyle(ink).fillRoundedRect(x, y - 3, piston.width, 7, 3);
    if (!open) {
      for (let i = -1; i <= 1; i++) {
        const center = piston.x + i * 16;
        plate.lineBetween(center - 5, -35, center, -29);
        plate.lineBetween(center, -29, center + 5, -36);
      }
    }
    this.layer.add(plate);
  }

  movePlatforms(offset) {
    for (const { tile, left, direction } of this.movers) {
      tile.x = left + direction * offset;
    }
  }

  platform(x, y, width, layer = this.layer) {
    const surface = this.scene.add.tileSprite(x, y - 4, width, 36, "ground").setOrigin(0);
    const edges = this.scene.add.graphics();
    edges.lineStyle(2, ink, 0.8);
    edges.lineBetween(x, y, x + 1, y + 24);
    edges.lineBetween(x + width, y, x + width - 1, y + 25);
    layer.add([surface, edges]);
  }
}
