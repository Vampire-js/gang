import Phaser from "phaser";
import { side } from "../world.js";

export class Player extends Phaser.GameObjects.Container {
  constructor(scene, name, isLocal) {
    super(scene, 0, 0);
    this.sprite = scene.add.sprite(0, 0, "square");
    this.eyes = scene.add.container();
    this.pupils = [];
    for (const x of [-8, 8]) {
      const eye = scene.add.circle(x, 0, 7, 0xfffef9).setStrokeStyle(2, 0x282724);
      const pupil = scene.add.circle(x, 0, 3, 0x282724);
      this.eyes.add([eye, pupil]);
      this.pupils.push({ pupil, eye });
    }
    this.label = scene.add.text(0, 0, name, {
      fontFamily: '"Patrick Hand", cursive',
      fontSize: "18px",
      color: "#282724",
      stroke: "#faf7ee",
      strokeThickness: 3,
    }).setOrigin(0.5, 1);
    this.arrow = scene.add.triangle(0, 0, 0, 0, 10, 0, 5, 6, 0x111111);
    this.arrow.setVisible(isLocal);
    this.add([this.sprite, this.eyes, this.label, this.arrow]);
    this.setSkin("square");
    this.scheduleBlink();
    this.once("destroy", () => scene.tweens.killTweensOf(this.eyes));
  }

  scheduleBlink() {
    this.scene.tweens.add({
      targets: this.eyes,
      scaleY: 0.08,
      delay: Phaser.Math.Between(2200, 6000),
      duration: 70,
      hold: 35,
      yoyo: true,
      onComplete: () => this.scheduleBlink(),
    });
  }

  setSkin(texture, frame) {
    this.sprite.setTexture(texture, frame);
    this.eyes.setVisible(texture === "square");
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
    this.eyes.setRotation(angle).setPosition(5 * Math.sin(angle), -radius - 5 * Math.cos(angle));

    // Counter-rotate the downward offset so gravity always pulls toward the floor.
    for (const { pupil, eye } of this.pupils) {
      pupil.setPosition(eye.x + 3 * Math.sin(angle), eye.y + 3 * Math.cos(angle));
    }
  }
}
