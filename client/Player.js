import Phaser from "phaser";
import { side } from "../world.js";

export class Player extends Phaser.GameObjects.Container {
  constructor(scene, name, isLocal) {
    super(scene, 0, 0);
    this.sprite = scene.add.sprite(0, 0, "square");
    this.eyes = scene.add.container();
    this.expression = { roll: 0, scowl: 0 };
    this.mood = "idle";
    this.isLocal = isLocal;
    // The blink pivots around the middle of the drawn eyes, not the whole square.
    this.eyeOutline = scene.add.image(0, 0, "normal-eyes").setOrigin(0.5, 80 / 183);
    this.pupils = scene.add.image(0, 0, "normal-pupils").setOrigin(0.5, 80 / 183);
    this.springs = scene.add.image(0, 0, "springs").setDisplaySize(side, side).setOrigin(0.5, 1);
    this.eyeOutline.setDisplaySize(side, side);
    this.pupils.setDisplaySize(side, side);
    this.eyes.add([this.eyeOutline, this.pupils]);
    this.brows = scene.add.graphics();
    this.brows.lineStyle(3, 0x282724);
    this.brows.lineBetween(-15, -10, -2, -4);
    this.brows.lineBetween(2, -4, 15, -10);
    this.eyes.add(this.brows);
    this.label = scene.add.text(0, 0, name, {
      fontFamily: '"Patrick Hand", cursive',
      fontSize: "18px",
      color: "#282724",
      stroke: "#faf7ee",
      strokeThickness: 3,
    }).setOrigin(0.5, 1);
    this.arrow = scene.add.triangle(0, 0, 0, 0, 10, 0, 5, 6, 0x111111);
    this.arrow.setVisible(isLocal);
    this.add([this.springs, this.sprite, this.eyes, this.label, this.arrow]);
    this.setSkin("square");
    this.scheduleBlink();
    this.once("destroy", () => scene.tweens.killTweensOf([this.eyes, this.expression]));
  }

  setPower(power) {
    if (this.power === power) return;
    this.power = power;
    const key = power ?? "normal";
    const pivot = (power ? 65 : 80) / 183;
    this.eyeOutline.setTexture(`${key}-eyes`).setOrigin(0.5, pivot);
    this.pupils.setTexture(`${key}-pupils`).setOrigin(0.5, pivot);
    this.setSkin("square");
  }

  setMood(mood) {
    if (this.mood === mood) return;
    this.mood = mood;
    // Leave space for the player standing where the name would normally be.
    this.label.setVisible(mood === "idle");
    this.arrow.setVisible(this.isLocal && mood === "idle");
    this.scene.tweens.killTweensOf(this.expression);
    this.scene.tweens.add({
      targets: this.expression,
      roll: mood === "idle" ? 0 : Math.PI,
      scowl: mood === "angry" ? 1 : 0,
      duration: mood === "annoyed" ? 480 : 180,
      ease: mood === "angry" ? "Back.Out" : "Sine.InOut",
      onUpdate: () => this.updateEyes(),
    });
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
    this.springs.setVisible(texture === "square" && this.power === "Jumper");
    this.sprite.setScale(1).setRotation(0).setOrigin(0.5, 1).setY(0);
    this.label.y = -this.sprite.displayHeight - (this.springs.visible ? 40 : 28);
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
    this.updateEyes();
  }

  updateEyes() {
    const { roll, scowl } = this.expression;
    // Let power designs rock while rolling, but keep the springs above the box.
    const tilt = this.power ? Math.sin(this.sprite.rotation * 4) * 0.18 : this.sprite.rotation;
    const angle = this.mood === "idle" ? tilt : 0;
    this.springs.setRotation(angle).setY(this.sprite.y);
    const offset = side * (0.5 - this.eyeOutline.originY);
    this.eyes.setRotation(angle).setPosition(offset * Math.sin(angle), this.sprite.y - offset * Math.cos(angle));
    this.brows.setAlpha(scowl).setY(4 * (scowl - 1));
    // The artwork already looks down and slightly right at rest.
    this.eyeOutline.displayHeight = side * (1 - 0.2 * scowl);
    if (this.power) {
      this.pupils.displayHeight = this.eyeOutline.displayHeight;
      this.pupils.setPosition(Math.sin(roll), Math.cos(roll) - 1);
      return;
    }
    const gaze = angle + roll;
    this.pupils.displayHeight = side;
    this.pupils.setPosition(
      1.5 * (Math.cos(gaze) - 1) + 1.6 * Math.sin(gaze),
      3 * (Math.cos(gaze) - 1) + 3 * scowl,
    );
  }
}
