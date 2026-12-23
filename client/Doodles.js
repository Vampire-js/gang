import { doodleLifetime, lobby } from "../world.js";

const pencil = 0x34322e;

export class Doodles {
  constructor(scene) {
    this.scene = scene;
    this.marks = [];
    this.clear();
    const canvas = scene.game.canvas;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", event => {
      if (scene.room?.code !== null || event.button !== 0 || this.pointer !== null) return;
      if (!this.trace(event)) return;
      this.pointer = event.pointerId;
      canvas.setPointerCapture(this.pointer);
    });
    canvas.addEventListener("pointermove", event => {
      if (event.pointerId === this.pointer && !this.trace(event)) this.finish();
    });
    canvas.addEventListener("lostpointercapture", event => {
      if (event.pointerId === this.pointer) this.finish();
    });
  }

  clear() {
    for (const mark of this.marks) mark.graphics.destroy();
    this.marks.length = 0;
    this.pointer = null;
    this.points = [];
    this.current = null;
    this.lastSend = 0;
  }

  makeMark(age = 0) {
    const graphics = this.scene.add.graphics();
    graphics.lineStyle(3, pencil).fillStyle(pencil);
    this.scene.world.add(graphics);
    this.marks.push({ graphics, expires: performance.now() + doodleLifetime - age });
    if (this.marks.length > 1200) this.marks.shift().graphics.destroy();
    return graphics;
  }

  receive(points, age) {
    const mark = this.makeMark(age);
    mark.fillCircle(points[0], points[1], 1.5);
    for (let i = 2; i < points.length; i += 2) {
      mark.lineBetween(points[i - 2], points[i - 1], points[i], points[i + 1]);
    }
  }

  trace(event) {
    const { scale, cameras, world } = this.scene;
    const point = cameras.main.getWorldPoint(scale.transformX(event.pageX), scale.transformY(event.pageY));
    const x = Math.round((point.x - world.x) / world.scaleX);
    const y = Math.round((point.y - world.y) / world.scaleY);
    if (event.type === "pointerdown" && this.scene.tapDoor(x, y)) return false;
    if (y > 0 || y < -4096 || Math.abs(x) > lobby.limit) return false;

    const lastX = this.points.at(-2);
    const lastY = this.points.at(-1);
    if (lastX === x && lastY === y) return true;
    this.current ??= this.makeMark();
    if (lastX === undefined) this.current.fillCircle(x, y, 1.5);
    else this.current.lineBetween(lastX, lastY, x, y);
    this.points.push(x, y);
    if (this.points.length >= 64) this.flush();
    return true;
  }

  flush() {
    if (!this.current) return;
    this.scene.connection.send(`draw:${this.points.join(",")}`);
    // Repeat the last point so each packet draws a continuous, independent line.
    this.points = this.points.slice(-2);
    this.current = null;
    this.lastSend = performance.now();
  }

  finish() {
    this.flush();
    this.points = [];
    this.pointer = null;
  }

  update() {
    const now = performance.now();
    if (now - this.lastSend >= 50) this.flush();
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const { graphics, expires } = this.marks[i];
      if (now >= expires) {
        graphics.destroy();
        this.marks.splice(i, 1);
      } else {
        graphics.alpha = 0.8 * Math.min(1, (expires - now) / 2000);
      }
    }
  }
}
