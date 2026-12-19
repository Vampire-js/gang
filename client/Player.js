import Phaser from "phaser";
import { side } from "../world.js";

export class Player extends Phaser.GameObjects.Container {
  constructor(scene, name, isLocal) {
    super(scene, 0, 0);
    this.sprite = scene.add.sprite(0, 0, "square");
    this.label = scene.add.text(0, 0, name, {
      font: "bold 13px monospace",
      color: "#111111",
    }).setOrigin(0.5, 1);
    this.arrow = scene.add.triangle(0, 0, 0, 0, 10, 0, 5, 6, 0x111111);
    this.arrow.setVisible(isLocal);
    this.add([this.sprite, this.label, this.arrow]);
    this.setSkin("square");
  }

  setSkin(texture, frame) {
    this.sprite.setTexture(texture, frame);
    this.sprite.setScale(1).setRotation(0).setOrigin(0.5, 1).setY(0);
    this.label.y = -this.sprite.displayHeight - 28;
    this.arrow.y = this.label.y + 10;
    this.moveTo(this.x, this.y);
  }

  moveTo(x, y) {
    this.setPosition(x, y);
    if (this.sprite.texture.key !== "square") return;

    // Lift the square as it rolls so its lowest corner stays on the ground.
    const angle = x / side * Math.PI / 2;
    const radius = side / 2 * (Math.abs(Math.sin(angle)) + Math.abs(Math.cos(angle)));
    this.sprite.setOrigin(0.5).setRotation(angle).setY(-radius);
  }
}
