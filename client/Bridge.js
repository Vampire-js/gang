import { bridgeSteps, bridgeVisible } from "../levels.js";
import { side, worldWidth } from "../world.js";

const ink = 0x34322e;

export class Bridge {
  constructor(scene, world) {
    this.scene = scene;
    this.layer = scene.add.container();
    world.add(this.layer);
  }

  draw(layout, room) {
    this.layer.removeAll(true);
    this.movers = [];
    if (layout.relay) {
      this.drawRelay(layout, room);
      return;
    }
    if (layout.course) {
      for (const { left, width, y, direction } of layout.course.platforms) {
        if (direction && room.solved) continue;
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
      if (layout.puzzle) this.drawPuzzle(layout.puzzle, room);
      return;
    }
    if (!layout.bridge) return;

    const open = room.stairsOpen;
    const { left, right, rise, piston } = layout.bridge;
    const edge = worldWidth(layout) / 2;
    this.platform(-edge, -rise, edge + left);
    this.platform(right, 0, edge - right);
    if (open) {
      for (const step of bridgeSteps(layout.bridge)) {
        this.platform(step.left, step.y, step.width);
      }
    }

    this.drawPiston(piston, open);
  }

  drawRelay(layout, room) {
    const { bell, height, left, right, finish, split } = layout.relay;
    const edge = worldWidth(layout) / 2;
    this.platform(-edge, 0, edge + left);
    this.platform(right, 0, edge - right);

    if (split) {
      const pressed = room.runnerId !== null;
      const route = room.resetting ? [] : pressed ? split.upper : split.lower;
      for (const tile of [split.island, ...route]) this.platform(tile.left, tile.y, tile.width);
      if (room.relayLocked) {
        for (const step of split.lower) {
          if (step.left < split.island.left) this.platform(step.left, step.y, step.width);
        }
      }
      this.drawPiston(split.piston, pressed);
      if (!pressed) return;
    }
    const start = split ? split.island.left + split.island.width : left;
    const marks = this.scene.add.graphics();
    marks.lineStyle(2, ink, 0.45);
    for (let x = start; x < right; x += 17) marks.lineBetween(x, 1, x + 7, 0);
    marks.lineStyle(2, ink);
    marks.lineBetween(finish, 0, finish + 1, -81);
    marks.fillStyle(ink).fillTriangle(finish, -80, finish + 42, -69, finish, -55);
    for (let i = 0; i < 3; i++) {
      const x = start - 51 + i * 13;
      marks.lineBetween(x, 9, x + 7, 16);
      marks.lineBetween(x + 7, 16, x, 23);
    }
    this.layer.add(marks);

    this.bell = this.drawBell({ x: bell, height });
    this.inkLine = this.drawInk(start, right);
    this.clock = this.makeClock();
  }

  drawBell({ x, height }) {
    const bell = this.scene.add.graphics({ x, y: -height - side });
    bell.lineStyle(2, ink).strokeCircle(0, -40, 5);
    bell.fillStyle(ink).fillCircle(0, 0, 5);
    const outline = [
      [-22, -4], [-15, -14], [-13, -27], [-8, -34], [1, -37],
      [10, -33], [14, -26], [16, -13], [23, -5],
    ].map(([x, y]) => ({ x, y }));
    bell.fillStyle(0xfaf7ee).fillPoints(outline, true).strokePoints(outline, true);
    bell.lineBetween(-17, -10, 17, -11);
    this.layer.add(bell);
    return bell;
  }

  drawInk(start, right, y = 0) {
    const line = this.scene.add.graphics({ y });
    line.lineStyle(4, ink).lineBetween(start, 0, right, 0);
    line.lineStyle(2, ink, 0.6).lineBetween(start, 5, right, 3);
    for (let x = start; x < right - 12; x += 9) {
      line.lineBetween(x, 16 + 3 * Math.sin(x), x + 11, 4);
    }
    this.layer.add(line);
    return line;
  }

  makeClock() {
    const clock = this.scene.add.text(0, 25, "", {
      fontFamily: '"Caveat Brush", cursive', fontSize: "24px", color: "#34322e",
    }).setOrigin(0.5, 0);
    this.layer.add(clock);
    return clock;
  }

  drawPuzzle(puzzle, room) {
    puzzle.bridges.forEach(({ left, width, y }, index) => {
      if (bridgeVisible(puzzle.type, index, room.pressed, room.ink > 0, room.solved)) {
        this.drawInk(left, left + width, y);
      } else {
        const guide = this.scene.add.graphics();
        guide.lineStyle(2, ink, 0.4);
        for (let x = left; x < left + width; x += 17) guide.lineBetween(x, y, x + 7, y);
        this.layer.add(guide);
      }
    });
    puzzle.plates.forEach((plate, i) => {
      this.drawPiston(plate, room.solved || (room.pressed & (1 << i)));
      if (plate.cargo) {
        const mark = this.scene.add.graphics({ x: plate.x, y: plate.y - 59 });
        mark.lineStyle(2, ink, 0.7).strokeRect(-10, -10, 20, 20);
        mark.lineBetween(-9, -9, 9, 9).lineBetween(-9, 9, 9, -9);
        this.layer.add(mark);
      }
    });
    this.bells = puzzle.bells.map(bell => this.drawBell(bell));
    if (puzzle.crate !== undefined) {
      this.crate = this.scene.add.graphics();
      this.crate.fillStyle(0xecdab8).fillRect(-22, -44, side, side);
      this.crate.lineStyle(3, ink).strokeRect(-22, -44, side, side);
      this.crate.lineBetween(-19, -41, 19, -3).lineBetween(-19, -3, 19, -41);
      this.crate.lineStyle(1, ink).strokeRect(-18, -40, 36, 36);
      this.layer.add(this.crate);
    }
    this.clock = this.makeClock();
    this.clock.y = 38;
  }

  updatePuzzle(layout, room, x) {
    if (room.crateX !== null) this.crate.setPosition(room.crateX, room.crateY);
    this.bells.forEach((bell, i) => {
      bell.rotation = room.ink && i === room.ringing ? Math.sin(room.ink * 22) * 0.3 : 0;
    });
    const margin = layout.limit - 3 * side;
    this.clock.x = Math.max(-margin, Math.min(margin, x));
    this.clock.setText(room.solved ? "Unlocked!" : room.ink ? `${room.ink.toFixed(1)}s` : layout.puzzle.goal);
  }

  updateRelay(relay, remaining, locked, x) {
    this.bell.rotation = remaining ? Math.sin(remaining * 22) * 0.3 : 0;
    this.inkLine.setVisible(locked || remaining > 0);
    this.inkLine.alpha = locked ? 1 : 0.2 + 0.8 * remaining / relay.seconds;
    this.clock.x = Math.max(relay.left, Math.min(relay.right, x));
    this.clock.setText(locked ? "Locked in!" : remaining ? `${remaining.toFixed(1)}s` : "Ring the bell!");
  }

  drawPiston(piston, open) {
    const plate = this.scene.add.graphics({ y: piston.y ?? 0 });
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
