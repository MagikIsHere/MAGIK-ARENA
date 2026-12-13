import Phaser from "phaser";
import { Client, type Room } from "@colyseus/sdk";
import { GAME_CONFIG, getArenaLayout } from "@magik/shared";
import "./styles.css";

type StateLike = {
  phase: "lobby" | "playing" | "intermission" | "finished";
  roomCode: string;
  round: number;
  countdown: number;
  roundWinnerId: string;
  timeRemaining: number;
  players: Map<string, PlayerLike>;
  projectiles: Map<string, ProjectileLike>;
  winnerId: string;
};

type PlayerLike = {
  name: string;
  x: number;
  y: number;
  health: number;
  score: number;
  roundsWon: number;
  color: number;
  ready: boolean;
  alive: boolean;
  connected: boolean;
};

type ProjectileLike = { x: number; y: number; ownerId: string };

const app = document.querySelector<HTMLDivElement>("#app")!;
const configuredServerUrl = import.meta.env.VITE_SERVER_URL?.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
const serverUrl = configuredServerUrl || `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.hostname}:2567`;

app.innerHTML = `
  <main id="home" class="shell home-shell">
    <section class="card">
      <h1 class="logo">MAGIK<br>ARENA</h1>
      <p class="tagline">Enter the arena. Blast your rivals.</p>
      <label class="field-label" for="nickname">Nickname</label>
      <input id="nickname" class="nickname" maxlength="16" value="Player" autocomplete="nickname" />
      <div class="actions">
        <button id="quick" class="btn primary">Quick Play</button>
        <button id="create" class="btn">Create Room</button>
        <button id="settingsOpen" class="btn secondary">Controls & Settings</button>
        <div class="room-row">
          <input id="roomCode" class="nickname" maxlength="32" placeholder="ROOM ID" />
          <button id="join" class="btn secondary">Join</button>
        </div>
      </div>
      <p id="status" class="status"></p>
    </section>
    <aside class="rules-panel" aria-labelledby="rulesTitle">
      <h2 id="rulesTitle">MATCH RULES</h2>
      <ul>
        <li><strong>${Math.ceil(GAME_CONFIG.maxHealth / GAME_CONFIG.projectileDamage)} hits</strong> eliminate a player. Eliminated players respawn.</li>
        <li><strong>${GAME_CONFIG.roundDurationSeconds} seconds</strong> per round.</li>
        <li><strong>${GAME_CONFIG.totalRounds} rounds</strong> per match, with a ${GAME_CONFIG.roundIntermissionSeconds}-second break between rounds.</li>
        <li><strong>Every round,</strong> the arena grows and adds more obstacles.</li>
        <li><strong>Most kills</strong> wins a round; health breaks ties. Most round wins takes the match; total kills break ties.</li>
        <li><strong>Level</strong> goes up by 1 per elimination, not per hit.</li>
      </ul>
    </aside>
  </main>
  <main id="lobby" class="shell" style="display:none">
    <section class="card">
      <h2 style="text-align:center;margin:0">Arena Lobby</h2>
      <div id="lobbyCode" class="lobby-code">------</div>
      <div id="playerList" class="player-list"></div>
      <div class="actions">
        <button id="ready" class="btn primary">Ready</button>
        <button id="start" class="btn">Start Match</button>
        <button id="leave" class="btn danger">Leave</button>
      </div>
      <p id="lobbyStatus" class="status"></p>
    </section>
  </main>
  <div id="game">
    <div class="hud">
      <div class="hud-panel">
        <strong id="healthName">Health</strong>
        <div class="health-bar"><div id="healthFill" class="health-fill"></div></div>
      </div>
      <div class="hud-panel round-label" id="roundLabel">ROUND 1 / 5</div>
      <div class="hud-panel timer" id="timer">04:00</div>
      <div class="hud-panel" id="score">Level 0</div>
      <button id="settingsGame" class="hud-settings">Controls</button>
    </div>
    <div id="roundBanner" class="round-banner" aria-live="polite"></div>
  </div>
  <div id="results" class="results">
    <section class="card">
      <h2 id="winner" style="text-align:center">Match Complete</h2>
      <div id="finalScores" class="player-list"></div>
      <div class="actions">
        <button id="playAgain" class="btn primary">Play Again</button>
        <button id="menu" class="btn secondary">Main Menu</button>
      </div>
    </section>
  </div>
  <div id="settingsModal" class="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settingsTitle" style="display:none">
    <section class="card settings-card">
      <h2 id="settingsTitle" style="text-align:center;margin:0">Controls & Settings</h2>
      <p class="tagline">Choose Change, then press the key you want to use.</p>
      <div class="binding-row"><strong>Move up</strong><span id="binding-up" class="binding-key"></span><button class="btn secondary bind-action" data-action="up">Change</button></div>
      <div class="binding-row"><strong>Move down</strong><span id="binding-down" class="binding-key"></span><button class="btn secondary bind-action" data-action="down">Change</button></div>
      <div class="binding-row"><strong>Move left</strong><span id="binding-left" class="binding-key"></span><button class="btn secondary bind-action" data-action="left">Change</button></div>
      <div class="binding-row"><strong>Move right</strong><span id="binding-right" class="binding-key"></span><button class="btn secondary bind-action" data-action="right">Change</button></div>
      <div class="binding-row"><strong>Shoot</strong><span id="binding-shoot" class="binding-key"></span><button class="btn secondary bind-action" data-action="shoot">Change</button></div>
      <p id="settingsStatus" class="status" aria-live="polite"></p>
      <div class="actions">
        <button id="settingsClose" class="btn primary">Done</button>
      </div>
    </section>
  </div>
`;

const home = document.querySelector<HTMLElement>("#home")!;
const lobby = document.querySelector<HTMLElement>("#lobby")!;
const gameRoot = document.querySelector<HTMLElement>("#game")!;
const results = document.querySelector<HTMLElement>("#results")!;
const status = document.querySelector<HTMLElement>("#status")!;
const lobbyStatus = document.querySelector<HTMLElement>("#lobbyStatus")!;
const nickname = document.querySelector<HTMLInputElement>("#nickname")!;
const roomCodeInput = document.querySelector<HTMLInputElement>("#roomCode")!;
const settingsModal = document.querySelector<HTMLElement>("#settingsModal")!;
const settingsStatus = document.querySelector<HTMLElement>("#settingsStatus")!;

type ControlAction = "up" | "down" | "left" | "right" | "shoot";
type ControlBindings = Record<ControlAction, string>;

const defaultBindings: ControlBindings = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  shoot: "Space",
};

function isControlBindings(value: unknown): value is ControlBindings {
  if (typeof value !== "object" || value === null) return false;
  const bindings = value as Partial<ControlBindings>;
  const keys = ["up", "down", "left", "right", "shoot"] as const;
  return keys.every((key) => typeof bindings[key] === "string" && bindings[key]!.length > 0) &&
    new Set(keys.map((key) => bindings[key])).size === keys.length;
}

function loadControlBindings(): ControlBindings {
  const saved = localStorage.getItem("magik-arena-controls");
  if (!saved) return { ...defaultBindings };
  try {
    const parsed: unknown = JSON.parse(saved);
    if (isControlBindings(parsed)) return { ...parsed };
    console.warn("Saved controls are invalid; using defaults.");
  } catch (error) {
    console.error("Could not read saved controls; using defaults.", error);
  }
  return { ...defaultBindings };
}

const controlBindings = loadControlBindings();
const movementKeys = new Set<string>();
let pendingBinding: ControlAction | null = null;
let settingsOpen = false;

function displayKey(code: string): string {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code === "ArrowUp") return "↑";
  if (code === "ArrowDown") return "↓";
  if (code === "ArrowLeft") return "←";
  if (code === "ArrowRight") return "→";
  if (code === "Space") return "Space";
  return code;
}

function renderControlBindings(): void {
  (Object.keys(controlBindings) as ControlAction[]).forEach((action) => {
    const keyLabel = document.querySelector<HTMLElement>(`#binding-${action}`);
    const button = document.querySelector<HTMLButtonElement>(`.bind-action[data-action="${action}"]`);
    if (keyLabel) keyLabel.textContent = displayKey(controlBindings[action]);
    if (button) button.textContent = pendingBinding === action ? "Press a key..." : "Change";
  });
}

function setSettingsOpen(open: boolean): void {
  settingsOpen = open;
  settingsModal.style.display = open ? "grid" : "none";
  pendingBinding = null;
  settingsStatus.textContent = "";
  renderControlBindings();
}

let client: Client | null = null;
let room: Room<StateLike> | null = null;
let ready = false;
let phaserGame: Phaser.Game | null = null;
let arenaScene: ArenaScene | null = null;

window.addEventListener("keydown", (event) => {
  if (pendingBinding) {
    event.preventDefault();
    event.stopPropagation();
    if (event.code === "Escape") {
      pendingBinding = null;
      settingsStatus.textContent = "Key change cancelled.";
      renderControlBindings();
      return;
    }
    if (event.repeat || ["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(event.code)) return;
    const duplicate = (Object.keys(controlBindings) as ControlAction[]).find(
      (action) => action !== pendingBinding && controlBindings[action] === event.code,
    );
    if (duplicate) {
      settingsStatus.textContent = "That key is already assigned. Choose another key.";
      return;
    }

    controlBindings[pendingBinding] = event.code;
    pendingBinding = null;
    try {
      localStorage.setItem("magik-arena-controls", JSON.stringify(controlBindings));
      settingsStatus.textContent = "Controls saved.";
    } catch (error) {
      console.error("Could not save controls.", error);
      settingsStatus.textContent = "Could not save controls in this browser.";
    }
    renderControlBindings();
    return;
  }

  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) return;

  if (gameRoot.style.display === "block" && !settingsOpen) {
    const movementAction = (Object.keys(controlBindings) as ControlAction[]).find(
      (action) => action !== "shoot" && controlBindings[action] === event.code,
    );
    if (movementAction) {
      event.preventDefault();
      movementKeys.add(event.code);
    }
    if (controlBindings.shoot === event.code && !event.repeat) {
      event.preventDefault();
      arenaScene?.fireKeyboardAttack();
    }
  }
});
window.addEventListener("keyup", (event) => movementKeys.delete(event.code));
window.addEventListener("blur", () => movementKeys.clear());
renderControlBindings();

class ArenaScene extends Phaser.Scene {
  private visuals = new Map<string, Phaser.GameObjects.Container>();
  private projectileVisuals = new Map<string, Phaser.GameObjects.Container>();
  private playerNames = new Map<string, Phaser.GameObjects.Text>();
  private targetPositions = new Map<string, { x: number; y: number }>();
  private arenaGraphics?: Phaser.GameObjects.Graphics;
  private mapRound = 0;
  private sceneReady = false;
  private inputSeq = 0;
  private lastSentX = 0;
  private lastSentY = 0;

  constructor() { super("arena"); }

  create(): void {
    this.arenaGraphics = this.add.graphics().setDepth(-10);
    this.drawArena(1);
    this.game.canvas.tabIndex = 0;
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => this.fireAt(pointer));
    this.sceneReady = true;
    if (room?.state) this.sync(room.state);
  }

  private drawArena(round: number): void {
    const layout = getArenaLayout(round);
    const art = this.arenaGraphics;
    if (!art) return;
    art.clear();
    art.fillStyle(0x2f315f, 1).fillRect(0, 0, layout.width, layout.height);
    art.lineStyle(8, 0x54578f, 1).strokeRect(4, 4, layout.width - 8, layout.height - 8);
    art.fillStyle(0x4e5188, 1);
    for (let x = 40; x < layout.width; x += 80) {
      for (let y = 40; y < layout.height; y += 80) art.fillCircle(x, y, 2);
    }
    for (const wall of layout.obstacles) {
      art.fillStyle(0xffb84d, 1).fillRoundedRect(wall.x, wall.y, wall.w, wall.h, 6);
      art.lineStyle(5, 0x804e35, 1).strokeRoundedRect(wall.x, wall.y, wall.w, wall.h, 6);
    }
    const zoom = Math.min(this.scale.width / layout.width, this.scale.height / layout.height);
    this.cameras.main.setZoom(zoom);
    this.cameras.main.centerOn(layout.width / 2, layout.height / 2);
    this.mapRound = round;
  }

  private fireAt(pointer: Phaser.Input.Pointer): void {
    if (!room) return;
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.fireAtWorld(world.x, world.y);
  }

  fireKeyboardAttack(): void {
    if (!room) return;
    const player = room.state.players.get(room.sessionId);
    if (!player) return;
    let target: PlayerLike | undefined;
    let nearestDistance = Number.POSITIVE_INFINITY;
    room.state.players.forEach((candidate, id) => {
      if (id === room?.sessionId || !candidate.alive) return;
      const distance = Math.hypot(candidate.x - player.x, candidate.y - player.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        target = candidate;
      }
    });
    this.fireAtWorld(target?.x ?? player.x + 100, target?.y ?? player.y);
  }

  private fireAtWorld(aimX: number, aimY: number): void {
    room?.send("player:attack", { seq: Date.now(), aimX, aimY });
  }

  private createPlayerVisual(player: PlayerLike): { container: Phaser.GameObjects.Container; name: Phaser.GameObjects.Text } {
    const art = this.add.graphics();
    const accent = player.color;

    art.fillStyle(0x15142a, 0.45).fillEllipse(0, 15, 42, 16);

    art.fillStyle(0x234a56, 1);
    art.fillTriangle(-16, -5, 16, -5, 13, 19);
    art.fillTriangle(-16, -5, 13, 19, -11, 23);
    art.lineStyle(2, 0x172b3b, 1);
    art.lineBetween(-16, -5, -11, 23);
    art.lineBetween(16, -5, 13, 19);
    art.lineBetween(-11, 23, 13, 19);

    art.fillStyle(0x4f456e, 1).fillRoundedRect(-17, -8, 34, 20, 7);
    art.lineStyle(2, 0xd8c9ff, 1).strokeRoundedRect(-17, -8, 34, 20, 7);
    art.fillStyle(0x8c79c7, 1).fillRoundedRect(-12, -5, 24, 15, 5);
    art.fillStyle(0xffd47b, 1).fillRoundedRect(-8, 12, 16, 4, 2);
    art.fillStyle(0x29233f, 1).fillRoundedRect(-12, 17, 9, 5, 2);
    art.fillStyle(0x29233f, 1).fillRoundedRect(3, 17, 9, 5, 2);

    art.fillStyle(0xd8c9ff, 1).fillRoundedRect(-13, -27, 26, 22, 9);
    art.lineStyle(2, 0x443765, 1).strokeRoundedRect(-13, -27, 26, 22, 9);
    art.fillStyle(0x8c79c7, 1).fillRoundedRect(-9, -31, 18, 8, 4);
    art.fillStyle(0x39314f, 1).fillRoundedRect(-10, -20, 20, 7, 3);
    art.fillStyle(0x75f0db, 1).fillRoundedRect(-6, -18, 4, 2, 1);
    art.fillStyle(0x75f0db, 1).fillRoundedRect(2, -18, 4, 2, 1);
    art.fillStyle(accent, 1).fillCircle(0, 5, 3);
    art.lineStyle(2, accent, 0.9).lineBetween(-12, 7, 12, 7);

    const container = this.add.container(player.x, player.y, [art]).setDepth(5);
    const name = this.add.text(0, 34, player.name, {
      fontSize: "14px",
      color: "#ffffff",
      fontStyle: "bold",
      stroke: "#17142d",
      strokeThickness: 4,
    }).setOrigin(.5);
    container.add(name);
    return { container, name };
  }

  update(_time: number, delta: number): void {
    if (!room) return;
    for (const [id, target] of this.targetPositions) {
      const container = this.visuals.get(id);
      if (!container) continue;
      const smoothing = 1 - Math.exp(-delta / 45);
      container.x = Phaser.Math.Linear(container.x, target.x, smoothing);
      container.y = Phaser.Math.Linear(container.y, target.y, smoothing);
    }

    if (room.state.phase !== "playing") {
      this.lastSentX = 0;
      this.lastSentY = 0;
      return;
    }

    const left = movementKeys.has(controlBindings.left);
    const right = movementKeys.has(controlBindings.right);
    const up = movementKeys.has(controlBindings.up);
    const down = movementKeys.has(controlBindings.down);
    const x = (right ? 1 : 0) - (left ? 1 : 0);
    const y = (down ? 1 : 0) - (up ? 1 : 0);
    const magnitude = Math.hypot(x, y);
    const normalizedX = magnitude > 1 ? x / magnitude : x;
    const normalizedY = magnitude > 1 ? y / magnitude : y;

    if (normalizedX !== this.lastSentX || normalizedY !== this.lastSentY) {
      room.send("player:input", { seq: ++this.inputSeq, x: normalizedX, y: normalizedY });
      this.lastSentX = normalizedX;
      this.lastSentY = normalizedY;
    }
  }

  sync(state: StateLike): void {
    if (!state || !this.sceneReady) return;
    if (this.mapRound !== state.round) this.drawArena(state.round);
    document.querySelector<HTMLElement>("#roundLabel")!.textContent = `ROUND ${state.round} / ${GAME_CONFIG.totalRounds}`;
    const roundBanner = document.querySelector<HTMLElement>("#roundBanner")!;
    if (state.phase === "intermission") {
      const winner = state.players.get(state.roundWinnerId);
      roundBanner.textContent = `${winner ? `${winner.name} wins round ${state.round}` : `Round ${state.round} tied`} · Next round in ${Math.ceil(state.countdown)}s`;
      roundBanner.style.display = "block";
    } else {
      roundBanner.style.display = "none";
    }

    const aliveIds = new Set<string>();
    state.players.forEach((player, id) => {
      aliveIds.add(id);
      let container = this.visuals.get(id);
      if (!container) {
        const visual = this.createPlayerVisual(player);
        container = visual.container;
        this.visuals.set(id, container);
        this.playerNames.set(id, visual.name);
      }
      this.targetPositions.set(id, { x: player.x, y: player.y });
      container.setVisible(player.alive);
      container.setAlpha(player.connected ? 1 : .45);
      const name = this.playerNames.get(id);
      if (name) name.setText(`${player.name} · Lv ${player.score}`);
      if (id === room?.sessionId) {
        document.querySelector<HTMLElement>("#healthName")!.textContent = player.name;
        document.querySelector<HTMLElement>("#healthFill")!.style.width = `${player.health / GAME_CONFIG.maxHealth * 100}%`;
        document.querySelector<HTMLElement>("#score")!.textContent = `Level ${player.score}`;
      }
    });

    for (const [id, container] of this.visuals) {
      if (!aliveIds.has(id)) {
        container.destroy();
        this.visuals.delete(id);
        this.playerNames.delete(id);
        this.targetPositions.delete(id);
      }
    }

    const projectileIds = new Set<string>();
    state.projectiles.forEach((projectile, id) => {
      projectileIds.add(id);
      let visual = this.projectileVisuals.get(id);
      if (!visual) {
        const glow = this.add.circle(0, 0, 9, 0xffe66d, .35);
        const core = this.add.circle(0, 0, GAME_CONFIG.projectileRadius, 0xffffff).setStrokeStyle(2, 0xffb84d);
        visual = this.add.container(projectile.x, projectile.y, [glow, core]).setDepth(4);
        this.projectileVisuals.set(id, visual);
      }
      visual.setPosition(projectile.x, projectile.y);
    });
    for (const [id, visual] of this.projectileVisuals) {
      if (!projectileIds.has(id)) { visual.destroy(); this.projectileVisuals.delete(id); }
    }

    const seconds = Math.max(0, Math.ceil(state.timeRemaining));
    document.querySelector<HTMLElement>("#timer")!.textContent =
      `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }
}

function setScreen(active: "home" | "lobby" | "game"): void {
  home.style.display = active === "home" ? "grid" : "none";
  lobby.style.display = active === "lobby" ? "grid" : "none";
  gameRoot.style.display = active === "game" ? "block" : "none";
  results.style.display = "none";
}

async function connect(mode: "quick" | "create" | "join"): Promise<void> {
  status.textContent = "Connecting...";
  lobbyStatus.textContent = "";
  const name = nickname.value.trim() || "Player";
  try {
    client = client ?? new Client(serverUrl);
    if (mode === "quick") room = await client.joinOrCreate<StateLike>("arena", { name });
    else if (mode === "create") room = await client.create<StateLike>("arena", { name });
    else {
      const code = roomCodeInput.value.trim();
      room = await client.joinById<StateLike>(code, { name });
    }
    enterLobby();
  } catch (error) {
    status.textContent = "Could not join: room unavailable or full.";
    console.error(error);
  }
}

function enterLobby(): void {
  if (!room) return;
  setScreen("lobby");
  lobbyStatus.textContent = "Connecting to lobby...";
  document.querySelector<HTMLElement>("#lobbyCode")!.textContent = room.state?.roomCode || room.roomId;

  room.onStateChange((state) => {
    document.querySelector<HTMLElement>("#lobbyCode")!.textContent = state.roomCode || room?.roomId;
    if (state.phase === "lobby") refreshLobby(state);
    if (state.phase === "playing" && (gameRoot.style.display === "none" || results.style.display === "grid")) {
      if (phaserGame) setScreen("game");
      else startGame(state);
    }
    arenaScene?.sync(state);
    if (state.phase === "finished" && results.style.display !== "grid") showResults(state);
  });
  room.onError((code, message) => {
    lobbyStatus.textContent = `Error ${code}: ${message || "Connection lost"}`;
  });
  refreshLobby(room.state);
}

function refreshLobby(state: StateLike | undefined): void {
  if (!room || !state?.players) return;
  const list = document.querySelector<HTMLElement>("#playerList")!;
  list.innerHTML = "";
  state.players.forEach((player: PlayerLike) => {
    const row = document.createElement("div");
    row.className = "player-row";
    row.innerHTML = `<strong>${escapeHtml(player.name)}</strong><span>${player.ready ? "Ready" : "Not ready"}</span>`;
    list.append(row);
  });
  const playerCount = state.players.size;
  lobbyStatus.textContent = playerCount < GAME_CONFIG.minPlayers
    ? `Waiting for players · ${playerCount}/${GAME_CONFIG.minPlayers} minimum`
    : `${playerCount} / ${GAME_CONFIG.maxPlayers} players · Ready to start`;
}

function escapeHtml(value: string): string {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function startGame(state: StateLike): void {
  setScreen("game");
  if (!phaserGame) {
    arenaScene = new ArenaScene();
    phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: "game",
      width: GAME_CONFIG.arenaWidth,
      height: GAME_CONFIG.arenaHeight,
      backgroundColor: "#17142d",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: arenaScene,
    });
  }
  arenaScene?.sync(state);
}

function showResults(state: StateLike): void {
  results.style.display = "grid";
  const winner = state.players.get(state.winnerId);
  document.querySelector<HTMLElement>("#winner")!.textContent = winner ? `${winner.name} wins the game!` : "Game tied!";
  const finalScores = document.querySelector<HTMLElement>("#finalScores")!;
  finalScores.innerHTML = "";
  [...state.players.entries()].sort((a, b) =>
    b[1].roundsWon - a[1].roundsWon || b[1].score - a[1].score || b[1].health - a[1].health,
  ).forEach(([id, player]) => {
    const row = document.createElement("div");
    row.className = "player-row";
    row.innerHTML = `<strong>${escapeHtml(player.name)}</strong><span>${player.roundsWon} rounds · Level ${player.score}</span>`;
    if (id === state.winnerId) row.style.border = "2px solid #ffb84d";
    finalScores.append(row);
  });
}

document.querySelector("#quick")?.addEventListener("click", () => connect("quick"));
document.querySelector("#create")?.addEventListener("click", () => connect("create"));
document.querySelector("#join")?.addEventListener("click", () => connect("join"));
document.querySelector("#settingsOpen")?.addEventListener("click", () => setSettingsOpen(true));
document.querySelector("#settingsGame")?.addEventListener("click", () => setSettingsOpen(true));
document.querySelector("#settingsClose")?.addEventListener("click", () => setSettingsOpen(false));
document.querySelectorAll<HTMLButtonElement>(".bind-action").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (!action || !["up", "down", "left", "right", "shoot"].includes(action)) return;
    pendingBinding = action as ControlAction;
    settingsStatus.textContent = "Press a key. Press Escape to cancel.";
    renderControlBindings();
  });
});

document.querySelector("#ready")?.addEventListener("click", () => {
  ready = !ready;
  room?.send("player:ready", { ready });
  document.querySelector<HTMLElement>("#ready")!.textContent = ready ? "Not Ready" : "Ready";
});

document.querySelector("#start")?.addEventListener("click", () => room?.send("match:start", {}));

document.querySelector("#leave")?.addEventListener("click", async () => {
  await room?.leave();
  room = null;
  setScreen("home");
});

document.querySelector("#menu")?.addEventListener("click", async () => {
  await room?.leave();
  room = null;
  results.style.display = "none";
  setScreen("home");
});

document.querySelector("#playAgain")?.addEventListener("click", () => {
  ready = false;
  room?.send("match:start", {});
  results.style.display = "none";
});

