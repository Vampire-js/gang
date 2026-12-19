import Phaser from "phaser";
import { lobby } from "../world.js";

const random = Phaser.Math.Between;

export class LobbyWind {
  constructor(scene) {
    this.grass = scene.add.graphics();
    this.gust = scene.add.graphics().setScrollFactor(0);
    this.blades = [];
    for (let x = -lobby.limit; x < lobby.limit; x += random(46, 132)) {
      const height = random(12, 29);
      const count = random(5, 12);
      for (let i = 0; i < count; i++) {
        this.blades.push({
          x: x + random(-12, 12),
          height: random(7, height),
          lean: random(-9, 9),
        });
      }
    }

    // Sample the loop once, then reveal a moving section like an SVG dash.
    const curl = new Phaser.Curves.Path(0, 0);
    curl.cubicBezierTo(138, -16, 45, -9, 94, 14);
    curl.cubicBezierTo(102, -27, 184, -51, 115, -73);
    curl.cubicBezierTo(265, -24, 88, 19, 214, -1);
    this.trail = curl.getSpacedPoints(120);
    this.nextGust = random(1200, 3000);
  }

  update(time, camera, scale) {
    const left = camera.scrollX / scale;
    const right = left + camera.width / scale;
    this.grass.clear();
    for (const blade of this.blades) {
      const { x, height, lean } = blade;
      if (x < left - 30 || x > right + 30) continue;
      const phase = time * 0.0026 - x * 0.019;
      const sway = Math.sin(phase) * 0.22 + Math.sin(phase * 1.7) * 0.08;
      const bend = lean + height * (0.12 + sway);
      this.grass.lineStyle(1.3, 0x49463e, 0.76);
      this.grass.beginPath();
      this.grass.moveTo(x, 0);
      this.grass.lineTo(x + bend * 0.23, -height * 0.56);
      this.grass.lineTo(x + bend, -height);
      this.grass.strokePath();
    }

    if (time >= this.nextGust) {
      this.start = time;
      this.nextGust = time + random(4400, 9000);
      const size = Math.min(camera.width / 380, 1) * random(75, 115) / 100;
      const margin = 170 * size;
      this.gust.setScale(size);
      this.gust.setPosition(random(margin, camera.width - margin), camera.height * random(32, 60) / 100);
    }
    this.gust.clear();
    if (this.start === undefined) return;
    const progress = (time - this.start) / 2100;
    if (progress >= 1) return;

    const tailLength = 96;
    const head = Math.floor(progress * (this.trail.length - 1 + tailLength));
    const offset = progress * 60 - 162;
    this.gust.setAlpha(Math.sin(progress * Math.PI));
    for (let i = Math.max(1, head - tailLength); i <= Math.min(head, this.trail.length - 1); i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      const weight = Math.sin((head - i) * Math.PI / tailLength);
      this.gust.lineStyle(0.6 + weight * 1.6, 0x514d45, weight * 0.8);
      this.gust.lineBetween(offset + a.x, a.y, offset + b.x, b.y);
      if (i < 30 || i > 85) {
        this.gust.lineStyle(1, 0x514d45, weight * 0.45);
        this.gust.lineBetween(offset + a.x - 10, a.y + 7, offset + b.x - 10, b.y + 7);
      }
    }
  }
}
