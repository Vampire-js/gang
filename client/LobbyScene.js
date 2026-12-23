import Phaser from "phaser";
import { car, doodleRushEnabled, lobby, side, worldWidth } from "../world.js";
import { levels } from "../levels.js";
import { connectLobby } from "./connection.js";
import { Player } from "./Player.js";
import { loadPlayerFace } from "./playerArt.js";
import { LobbyWind } from "./LobbyWind.js";
import { Bridge } from "./Bridge.js";
import { clearChat, setupChat } from "./chat.js";
import { setupRooms } from "./rooms.js";
import { artwork } from "./artwork.js";
import { Doodles } from "./Doodles.js";
import { DoodleRush } from "./DoodleRush.js";

const rushDoorX = 21 * side;

export class LobbyScene extends Phaser.Scene {
  constructor(name) {
    super("Lobby");
    this.playerName = name;
  }

  preload() {
    for (const key of ["square", "ground", "door", "car", "sign"]) {
      this.textures.addImage(key, artwork[key]);
    }
    loadPlayerFace(this.load);
  }

  create() {
    this.players = new Map();
    this.wind = new LobbyWind(this);
    this.ground = this.add.tileSprite(0, 0, 1, 36, "ground").setOrigin(0);
    this.world = this.add.container();
    this.doodles = new Doodles(this);
    this.signs = this.add.container().setVisible(false);
    this.world.add(this.signs);
    this.signs.add([
      this.makeSign("With friends", "Rooms > Create room", "Share the room ID with friends.").setAngle(-4).setScale(0.96),
      this.makeSign("With strangers", "Rooms > Join room", "Pick “Join a random room”.").setAngle(2),
    ]);
    if (doodleRushEnabled) this.rush = new DoodleRush(input => this.connection.send(input));
    this.quests = this.add.container().setVisible(false);
    this.world.add(this.quests);
    const board = this.rush
      ? this.makeSign("Side quests", "Doodle Rush  →", "Tap the door or press E nearby.")
      : this.makeSign("Side quests", "Coming soon!", "Watch this space  →");
    this.quests.add(board.setX(15 * side).setAngle(4).setScale(0.93));
    [-5, 3, -2].forEach((angle, i) => {
      const available = this.rush && i === 0;
      const x = rushDoorX + i * 4 * side;
      const door = this.add.image(x, 0, "door").setOrigin(0.5, 1).setDisplaySize(80, 120);
      const label = this.add.text(x, -144, available ? "Doodle Rush" : "Coming soon", {
        fontFamily: '"Caveat Brush", cursive', fontSize: "25px", color: "#34322e",
        stroke: "#faf7ee", strokeThickness: 4, resolution: 2,
      }).setOrigin(0.5).setAngle(angle);
      this.quests.add([door, label]);
      if (!available) door.setAlpha(0.45);
    });
    this.bridge = new Bridge(this, this.world);
    this.car = this.add.container().setVisible(false);
    this.world.add(this.car);
    this.car.add(this.add.image(0, 0, "car").setOrigin(0.5, 1).setDisplaySize(car.width, car.height));
    this.wheels = [-25, 25].map(x => {
      const wheel = this.add.graphics({ x, y: -9 });
      wheel.fillStyle(0x34322e).fillCircle(0, 0, 9);
      wheel.fillStyle(0xfffdf6).fillCircle(0, 0, 5);
      wheel.lineStyle(2, 0x34322e).lineBetween(-4, 0, 4, 0);
      this.car.add(wheel);
      return wheel;
    });
    this.layout = lobby;
    this.door = this.add.image(0, 0, "door").setOrigin(0.5, 1).setVisible(false);
    this.world.add(this.door);
    const dust = this.make.graphics({ add: false });
    dust.fillStyle(0x514d45).fillTriangle(0, 5, 4, 0, 5, 4);
    dust.generateTexture("dust", 5, 5);
    dust.destroy();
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
      this.playerName, this.syncRoom.bind(this), receiveChat, this.rooms,
      () => this.game.loop.actualFps,
      (points, age) => this.doodles.receive(points, age),
      this.rush,
    );
    this.bindControls();
    document.querySelector("#help").addEventListener("click", this.stopMoving);
  }

  enterRush() {
    if (!this.rush || !this.quests.visible || this.rush.dialog.open) return;
    this.stopMoving();
    this.doodles.clear();
    clearChat();
    this.connection.send("rush");
  }

  tapDoor(x, y) {
    if (!this.rush || !this.quests.visible || Math.abs(x - rushDoorX) > 65 || y < -165 || y > 0) return false;
    this.enterRush();
    return true;
  }

  makeSign(heading, path, instruction) {
    const sign = this.add.container();
    // Anchor the post at the floor, excluding the SVG's transparent bottom margin.
    const board = this.add.image(0, 0, "sign").setDisplayOrigin(246, 444).setScale(0.62);
    const paper = this.add.rectangle(0, -187, 262, 128, 0xfffdf6);
    sign.add([paper, board]);
    const label = (y, text, size, fontFamily = '"Patrick Hand", cursive') =>
      this.add.text(0, paper.y + y, text, {
        fontFamily, fontSize: `${size}px`, color: "#34322e", resolution: 2,
      }).setOrigin(0.5);
    sign.add([
      label(-36, heading, 28, '"Caveat Brush", cursive'),
      label(2, path, 22),
      label(36, instruction, 18),
    ]);
    return sign;
  }

  update(time) {
    if (this.layout === lobby) {
      this.wind.update(time, this.cameras.main, this.world.scaleX);
      this.doodles.update();
    }
  }

  resize({ width, height }) {
    const floor = Math.round(height * 0.75);
    const { puzzle, relay } = this.layout;
    const viewHeight = relay?.split ? 850 : puzzle ? 680 : 400;
    const scale = Math.min(1, height / viewHeight);
    const layoutWidth = worldWidth(this.layout);
    const lobbyWidth = Math.max(width, layoutWidth * scale);
    const left = -lobbyWidth / 2;
    this.ground.setPosition(left, floor - 4).setSize(lobbyWidth, 36);
    this.world.setPosition(0, floor).setScale(scale);
    const slots = 3; // Leave the right-hand spot open for doodling.
    const spacing = 338;
    // Keep the lettering readable on phones; walk sideways to see adjacent boards.
    const fitRow = width / (scale * spacing * slots);
    this.signs.setScale(Math.min(1, Math.max(0.8, fitRow), (floor - 64) / (scale * 284)));
    this.signs.list.forEach((sign, i) => {
      sign.setX((i - (slots - 1) / 2) * spacing);
    });
    this.wind.grass.setY(floor).setScale(scale);

    this.cameras.main.setBounds(left, 0, lobbyWidth, height);
    this.cameraTarget.set((this.followedPlayer?.x ?? 0) * scale, height / 2);
  }

  loadLayout(layout) {
    this.layout = layout;
    this.ground.setVisible(!layout.bridge && !layout.course && !layout.relay);
    this.wind.grass.setVisible(layout === lobby);
    this.wind.gust.setVisible(layout === lobby);
    this.dust.killAll();
    this.door.setVisible(Boolean(layout.door));
    if (layout.door) {
      const { x, width, height } = layout.door;
      this.door.setX(x).setDisplaySize(width, height);
    }
    this.resize(this.scale.gameSize);
  }

  bindControls() {
    this.input.keyboard.on("keydown-E", event => {
      if (!event.repeat && Math.abs(this.followedPlayer?.x - rushDoorX) < 2 * side) this.enterRush();
    });
    const keys = this.input.keyboard.addKeys({
      KeyA: "A",
      KeyD: "D",
      Space: "SPACE",
    });

    this.touchPanel = document.querySelector("#touch-controls");
    const touches = new Map();
    const pressed = new Set();
    const update = () => {
      const held = new Set(touches.values());
      for (const [code, key] of Object.entries(keys)) {
        if (key.isDown) held.add(code);
      }
      for (const code of Object.keys(keys)) {
        const down = held.has(code);
        if (pressed.has(code) === down) continue;
        if (down) pressed.add(code);
        else pressed.delete(code);
        document.getElementById(code).classList.toggle("pressed", down);
        this.touchPanel.querySelector(`[data-key="${code}"]`).classList.toggle("pressed", down);
        if (code === "Space") this.connection.setJumpHeld(down);
        else this.connection.move(Number(held.has("KeyD")) - Number(held.has("KeyA")));
      }
    };

    for (const key of Object.values(keys)) {
      key.on("down", update);
      key.on("up", update);
    }
    for (const button of this.touchPanel.querySelectorAll("button")) {
      button.addEventListener("pointerdown", event => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        touches.set(event.pointerId, button.dataset.key);
        update();
      });
      button.addEventListener("lostpointercapture", event => {
        touches.delete(event.pointerId);
        update();
      });
      button.addEventListener("contextmenu", event => event.preventDefault());
    }

    this.stopMoving = () => {
      touches.clear();
      this.input.keyboard.resetKeys();
      update();
    };
    this.game.events.on(Phaser.Core.Events.BLUR, this.stopMoving, this);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.stopMoving, this);
  }

  syncRoom(room, states, myId) {
    const changedRoom = room?.code !== this.room?.code;
    const changedLevel = changedRoom || room?.level !== this.room?.level;
    if (changedRoom) clearChat();
    if (room?.carX !== this.room?.carX) {
      this.car.setVisible(room?.carX !== undefined);
      if (this.car.visible) {
        this.car.x = room.carX;
        for (const wheel of this.wheels) wheel.rotation = room.carX / 9;
      }
    }
    if (changedLevel) {
      this.stopMoving();
      this.loadLayout(levels[room?.level] ?? lobby);
      this.signs.setVisible(room?.code === null && room.level === null);
      this.quests.setVisible(this.signs.visible);
      this.doodles.clear();
    }
    const bridgeChanged = room?.stairsOpen !== this.room?.stairsOpen;
    const routeChanged = room?.runnerId !== this.room?.runnerId ||
      room?.resetting !== this.room?.resetting ||
      room?.relayLocked !== this.room?.relayLocked;
    const puzzleChanged = room?.pressed !== this.room?.pressed || room?.solved !== this.room?.solved ||
      Boolean(room?.ink) !== Boolean(this.room?.ink);
    if (changedLevel || bridgeChanged || routeChanged || (this.layout.puzzle && puzzleChanged)) {
      this.bridge.draw(this.layout, room);
      this.door.setAlpha(this.layout.puzzle && !room.solved ? 0.35 : 1);
    }
    if (this.layout.course) this.bridge.movePlatforms(room.offset);
    if (changedLevel || this.players.size !== states.length || room?.count !== this.room?.count) {
      this.rooms.update(room, states, myId);
      this.touchPanel.hidden = !states.some(player => player.id === myId);
    }
    this.room = room;
    const activeIds = new Set(states.map(state => state.id));
    for (const [id, player] of this.players) {
      if (!activeIds.has(id)) {
        player.destroy();
        this.players.delete(id);
      }
    }

    for (const { id, name, x, y, mood, power } of states) {
      let player = this.players.get(id);
      if (!player) {
        player = new Player(this, name, id === myId);
        this.world.add(player);
        this.players.set(id, player);
      }
      if (!changedLevel && player.y < 0 && y === 0) {
        this.dust.explode(6, x - side / 2, 0);
        this.dust.explode(6, x + side / 2, 0);
      }
      player.setPower(power);
      if (player.x !== x || player.y !== y) player.moveTo(x, y);
      player.setMood(mood);
    }
    const local = this.players.get(myId);
    if (local) this.world.bringToTop(local);
    this.followedPlayer = local ?? this.players.values().next().value;
    if (this.layout.puzzle) this.bridge.updatePuzzle(this.layout, room, this.followedPlayer?.x ?? 0);
    if (this.layout.relay && (!this.layout.relay.split || room.runnerId !== null)) {
      this.bridge.updateRelay(this.layout.relay, room.ink, room.relayLocked, this.followedPlayer?.x ?? 0);
    }
    if (this.followedPlayer) {
      this.cameraTarget.x = this.followedPlayer.x * this.world.scaleX;
      if (changedLevel || !local) {
        this.cameras.main.centerOn(this.cameraTarget.x, this.cameraTarget.y);
      }
    }
  }
}
