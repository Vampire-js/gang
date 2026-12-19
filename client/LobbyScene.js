import Phaser from "phaser";
import { lobby, side, worldWidth } from "../world.js";
import { levels } from "../levels.js";
import { connectLobby } from "./connection.js";
import { Player } from "./Player.js";
import { clearChat, setupChat } from "./chat.js";
import { setupRooms } from "./rooms.js";

export class LobbyScene extends Phaser.Scene {
  constructor(name) {
    super("Lobby");
    this.playerName = name;
  }

  create() {
    this.players = new Map();
    this.createTextures();
    this.floorFill = this.add.rectangle(0, 0, 1, 1, 0xf1f1ee).setOrigin(0);
    this.ground = this.add.tileSprite(0, 0, 1, 16, "ground").setOrigin(0);
    this.markers = this.add.graphics();
    this.world = this.add.container();
    this.layout = lobby;
    this.door = this.add.graphics();
    this.world.add(this.door);
    this.dust = this.add.particles(0, 0, "dust", {
      emitting: false,
      lifespan: { min: 220, max: 340 },
      speedX: { min: -110, max: 110 },
      speedY: { min: -100, max: -55 },
      gravityY: 350,
      scale: { start: 1, end: 0.2 },
      alpha: { start: 0.7, end: 0 },
      rotate: { min: 0, max: 90 },
    });
    this.world.add(this.dust);
    this.cameraTarget = new Phaser.Math.Vector2();
    this.resize(this.scale.gameSize);
    this.cameras.main.startFollow(this.cameraTarget, true, 0.12, 1);
    this.scale.on("resize", this.resize, this);

    const stopMoving = () => this.stopMoving();
    const receiveChat = setupChat(text => this.connection.chat(text), stopMoving);
    this.rooms = setupRooms(input => this.connection.send(input), stopMoving);
    this.connection = connectLobby(
      this.playerName, this.syncRoom.bind(this), receiveChat, this.rooms.showError,
    );
    this.bindControls();
  }

  createTextures() {
    const graphics = this.make.graphics({ add: false });
    graphics.fillStyle(0x000000);
    graphics.fillRect(0, 0, side, side);
    graphics.fillStyle(0xffffff);
    graphics.fillRect(4, 4, side - 8, side - 8);
    graphics.generateTexture("square", side, side);

    graphics.clear();
    graphics.fillStyle(0x555555);
    graphics.fillRect(0, 0, 5, 5);
    graphics.generateTexture("dust", 5, 5);

    graphics.clear();
    graphics.fillStyle(0xf1f1ee);
    graphics.fillRect(0, 0, 10, 16);
    graphics.lineStyle(1, 0xbbbbbb);
    graphics.lineBetween(10, 4, 0, 14);
    graphics.fillStyle(0x111111);
    graphics.fillRect(0, 0, 10, 4);
    graphics.generateTexture("ground", 10, 16);
    graphics.destroy();
  }

  resize({ width, height }) {
    const floor = Math.round(height * 0.75);
    const scale = Math.min(1, height / 400);
    const layoutWidth = worldWidth(this.layout);
    const lobbyWidth = Math.max(width, layoutWidth * scale);
    const left = -lobbyWidth / 2;
    this.floorFill.setPosition(left, floor).setDisplaySize(lobbyWidth, height - floor);
    this.ground.setPosition(left, floor).setSize(lobbyWidth, 16);
    this.world.setPosition(0, floor).setScale(scale);

    // Floor ticks give a sense of movement even when playing alone.
    this.markers.clear().fillStyle(0x888888);
    for (let x = 0; x < layoutWidth / 2; x += side * 5) {
      const length = x === 0 ? 18 : 9;
      this.markers.fillRect(x * scale - 1, floor + 16, 2, length);
      this.markers.fillRect(-x * scale - 1, floor + 16, 2, length);
    }

    this.cameras.main.setBounds(left, 0, lobbyWidth, height);
    this.cameraTarget.set((this.followedPlayer?.x ?? 0) * scale, height / 2);
  }

  loadLayout(layout) {
    this.layout = layout;
    this.dust.killAll();
    this.door.clear();
    if (layout.door) {
      const { x, width, height } = layout.door;
      const left = x - width / 2;
      this.door.fillStyle(0x111111).fillRect(left, -height, width, height);
      this.door.fillStyle(0xffffff).fillRect(left + 5, 5 - height, width - 10, height - 5);
      this.door.fillStyle(0x111111).fillCircle(left + width - 14, -height / 2, 4);
    }
    this.resize(this.scale.gameSize);
  }

  bindControls() {
    const keys = this.input.keyboard.addKeys({
      KeyA: "A",
      KeyD: "D",
      Space: "SPACE",
    });

    const updateDirection = () => {
      this.connection.move(Number(keys.KeyD.isDown) - Number(keys.KeyA.isDown));
    };

    for (const [code, key] of Object.entries(keys)) {
      const hint = document.getElementById(code);
      key.on("down", () => {
        hint.classList.add("pressed");
        if (code === "Space") this.connection.setJumpHeld(true);
        else updateDirection();
      });
      key.on("up", () => {
        hint.classList.remove("pressed");
        if (code === "Space") this.connection.setJumpHeld(false);
        else updateDirection();
      });
    }

    this.game.events.on(Phaser.Core.Events.BLUR, this.stopMoving, this);
  }

  stopMoving() {
    this.input.keyboard.resetKeys();
    this.connection.move(0);
    this.connection.setJumpHeld(false);
    for (const hint of document.querySelectorAll("kbd")) hint.classList.remove("pressed");
  }

  syncRoom(room, states, myId) {
    const changedRoom = room?.code !== this.room?.code;
    const changedLevel = changedRoom || room?.level !== this.room?.level;
    if (changedRoom) clearChat();
    if (changedLevel) {
      this.stopMoving();
      this.loadLayout(levels[room?.level] ?? lobby);
    }
    if (changedLevel || this.players.size !== states.length) {
      this.rooms.update(room, states, myId);
    }
    this.room = room;
    const activeIds = new Set(states.map(state => state.id));
    for (const [id, player] of this.players) {
      if (!activeIds.has(id)) {
        player.destroy();
        this.players.delete(id);
      }
    }

    for (const { id, metadata, x, y } of states) {
      let player = this.players.get(id);
      if (!player) {
        player = new Player(this, metadata.name, id === myId);
        this.world.add(player);
        this.players.set(id, player);
      }
      if (!changedLevel && player.y < 0 && y === 0) {
        this.dust.explode(6, x - side / 2, 0);
        this.dust.explode(6, x + side / 2, 0);
      }
      player.moveTo(x, y);
    }
    const local = this.players.get(myId);
    if (local) this.world.bringToTop(local);
    this.followedPlayer = local ?? this.players.values().next().value;
    if (this.followedPlayer) {
      this.cameraTarget.x = this.followedPlayer.x * this.world.scaleX;
      if (changedLevel || !local) {
        this.cameras.main.centerOn(this.cameraTarget.x, this.cameraTarget.y);
      }
    }
  }
}
