import Phaser from "phaser";
import { car, lobby, side, worldWidth } from "../world.js";
import { levels } from "../levels.js";
import { connectLobby } from "./connection.js";
import { Player } from "./Player.js";
import { loadPlayerFace } from "./playerArt.js";
import { LobbyWind } from "./LobbyWind.js";
import { Bridge } from "./Bridge.js";
import { clearChat, setupChat } from "./chat.js";
import { setupRooms } from "./rooms.js";
import squareArt from "./art/square.svg";
import groundArt from "./art/ground.svg";
import doorArt from "./art/door.svg";
import carArt from "./art/car.svg";
import musicTrack from "./art/music/gang.mp3";

export class LobbyScene extends Phaser.Scene {
  constructor(name) {
    super("Lobby");
    this.playerName = name;
  }

  preload() {
    this.load.image("square", squareArt);
    loadPlayerFace(this.load);
    this.load.image("ground", groundArt);
    this.load.image("door", doorArt);
    this.load.image("car", carArt);
    this.load.audio("gang", musicTrack);
  }

  create() {
    if (this.cache.audio.exists("gang")) this.playMusic();
    this.players = new Map();
    this.wind = new LobbyWind(this);
    this.ground = this.add.tileSprite(0, 0, 1, 36, "ground").setOrigin(0);
    this.world = this.add.container();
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
    );
    this.bindControls();
    document.querySelector("#help").addEventListener("click", this.stopMoving);
  }

  playMusic() {
    const music = this.sound.add("gang", { loop: true, volume: 0.15 });
    const button = document.querySelector("#mute");
    button.hidden = false;
    button.onclick = () => {
      music.setMute(!music.mute);
      button.setAttribute("aria-pressed", String(music.mute));
      button.title = music.mute ? "Unmute music" : "Mute music";
      button.setAttribute("aria-label", button.title);
    };
    music.play();
  }

  update(time) {
    if (this.layout === lobby) {
      this.wind.update(time, this.cameras.main, this.world.scaleX);
    }
  }

  resize({ width, height }) {
    const floor = Math.round(height * 0.75);
    const scale = Math.min(1, height / (this.layout.relay?.split ? 850 : 400));
    const layoutWidth = worldWidth(this.layout);
    const lobbyWidth = Math.max(width, layoutWidth * scale);
    const left = -lobbyWidth / 2;
    this.ground.setPosition(left, floor - 4).setSize(lobbyWidth, 36);
    this.world.setPosition(0, floor).setScale(scale);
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
        document.querySelector("#chat input").blur();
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
    }
    const bridgeChanged = room?.stairsOpen !== this.room?.stairsOpen;
    const routeChanged = room?.runnerId !== this.room?.runnerId ||
      room?.resetting !== this.room?.resetting ||
      room?.relayLocked !== this.room?.relayLocked;
    if (changedLevel || bridgeChanged || routeChanged) this.bridge.draw(this.layout, room);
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
