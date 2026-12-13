import { Client, Room } from "colyseus";
import { MapSchema, Schema, type } from "@colyseus/schema";
import { GAME_CONFIG, getArenaLayout, type ArenaLayout, type ArenaSpawn, type AttackInput, type MatchPhase, type PlayerInput } from "@magik/shared";

export class Player extends Schema {
  @type("string") name = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") health: number = GAME_CONFIG.maxHealth;
  @type("number") score = 0;
  @type("number") roundKills = 0;
  @type("number") roundsWon = 0;
  @type("number") color = 0;
  @type("boolean") ready = false;
  @type("boolean") alive = true;
  @type("boolean") connected = true;
  @type("number") respawnAt = 0;
  @type("number") lastAttackAt = -10;
}

export class Projectile extends Schema {
  @type("string") id = "";
  @type("string") ownerId = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") vx = 0;
  @type("number") vy = 0;
  @type("number") life = 1.5;
}

function circleIntersectsRect(cx: number, cy: number, radius: number, rect: { x: number; y: number; w: number; h: number }): boolean {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  return Math.hypot(cx - nearestX, cy - nearestY) < radius;
}

export function selectRespawnPosition(
  layout: ArenaLayout,
  livingPlayers: readonly Pick<Player, "x" | "y">[],
  random: () => number = Math.random,
): ArenaSpawn {
  const radius = GAME_CONFIG.playerRadius;
  const isValid = (spawn: ArenaSpawn, checkPlayerDistance = true): boolean =>
    spawn.x >= radius &&
    spawn.x <= layout.width - radius &&
    spawn.y >= radius &&
    spawn.y <= layout.height - radius &&
    !layout.obstacles.some((wall) => circleIntersectsRect(spawn.x, spawn.y, radius, wall)) &&
    (!checkPlayerDistance || livingPlayers.every((other) => Math.hypot(other.x - spawn.x, other.y - spawn.y) >= 80));

  for (let attempt = 0; attempt < 100; attempt++) {
    const spawn = {
      x: radius + random() * (layout.width - radius * 2),
      y: radius + random() * (layout.height - radius * 2),
    };
    if (isValid(spawn)) return spawn;
  }

  const safePositions: ArenaSpawn[] = [];
  const unoccupiedPositions: ArenaSpawn[] = [];
  for (let y = radius; y <= layout.height - radius; y += radius) {
    for (let x = radius; x <= layout.width - radius; x += radius) {
      const spawn = { x, y };
      if (!isValid(spawn, false)) continue;
      safePositions.push(spawn);
      if (isValid(spawn)) unoccupiedPositions.push(spawn);
    }
  }

  const candidates = unoccupiedPositions.length > 0 ? unoccupiedPositions : safePositions;
  if (candidates.length > 0) return candidates[Math.floor(random() * candidates.length)];

  const safeSpawns = layout.spawns.filter((spawn) => isValid(spawn, false));
  const fallback = safeSpawns.find((spawn) => isValid(spawn)) ?? safeSpawns[0];
  if (fallback) return fallback;

  throw new Error("Cannot find a wall-free respawn position in the arena.");
}

export class ArenaState extends Schema {
  @type("string") phase: MatchPhase = "lobby";
  @type("number") timeRemaining: number = GAME_CONFIG.roundDurationSeconds;
  @type("number") countdown = 0;
  @type("number") round = 1;
  @type("string") roomCode = "";
  @type("string") winnerId = "";
  @type("string") roundWinnerId = "";
  @type({ map: Player }) players = new MapSchema<Player>();
  @type({ map: Projectile }) projectiles = new MapSchema<Projectile>();
  @type("number") tick = 0;
}

const colors = [0x7c5cff, 0xff5c8a, 0xffb84d, 0x49c6e5, 0x69d391, 0xf06292, 0x5aa9ff, 0xff7a45];

export class ArenaRoom extends Room<{ state: ArenaState }> {
  maxClients = GAME_CONFIG.maxPlayers;
  private elapsed = 0;
  private projectileId = 0;
  private playerInputs = new Map<string, { seq: number; x: number; y: number }>();

  onCreate(options: { roomCode?: string }): void {
    this.state = new ArenaState();
    this.state.roomCode = this.roomId;
    this.autoDispose = true;

    this.onMessage("player:ready", (client, message: unknown) => {
      if (!this.isObject(message) || typeof message.ready !== "boolean") return;
      const player = this.state.players.get(client.sessionId);
      if (player && this.state.phase === "lobby") player.ready = message.ready;
    });

    this.onMessage("player:input", (client, message: unknown) => {
      const input = message as Partial<PlayerInput>;
      if (!this.isObject(input) || typeof input.seq !== "number" || !Number.isSafeInteger(input.seq) || typeof input.x !== "number" || typeof input.y !== "number") return;
      if (!Number.isFinite(input.x) || !Number.isFinite(input.y)) return;
      if (Math.abs(input.x) > 1 || Math.abs(input.y) > 1) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.connected || !player.alive || this.state.phase !== "playing") return;
      const previous = this.playerInputs.get(client.sessionId);
      if (previous && input.seq <= previous.seq) return;
      const magnitude = Math.hypot(input.x, input.y);
      const nx = magnitude > 0 ? input.x / magnitude : 0;
      const ny = magnitude > 0 ? input.y / magnitude : 0;
      this.playerInputs.set(client.sessionId, { seq: input.seq, x: nx, y: ny });
    });

    this.onMessage("player:attack", (client, message: unknown) => {
      const attack = message as Partial<AttackInput>;
      if (!this.isObject(attack) || !Number.isInteger(attack.seq) || typeof attack.aimX !== "number" || typeof attack.aimY !== "number") return;
      if (!Number.isFinite(attack.aimX) || !Number.isFinite(attack.aimY)) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.alive || this.state.phase !== "playing") return;
      if (this.elapsed - player.lastAttackAt < GAME_CONFIG.attackCooldownSeconds) return;

      const dx = attack.aimX - player.x;
      const dy = attack.aimY - player.y;
      const length = Math.hypot(dx, dy);
      if (length < 1) return;
      player.lastAttackAt = this.elapsed;
      const projectile = new Projectile();
      projectile.id = `${client.sessionId}-${++this.projectileId}`;
      projectile.ownerId = client.sessionId;
      projectile.x = player.x + (dx / length) * 30;
      projectile.y = player.y + (dy / length) * 30;
      projectile.vx = (dx / length) * GAME_CONFIG.projectileSpeed;
      projectile.vy = (dy / length) * GAME_CONFIG.projectileSpeed;
      this.state.projectiles.set(projectile.id, projectile);
    });

    this.onMessage("match:start", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (player && client.sessionId === this.state.players.entries().next().value?.[0]) {
        this.startMatch();
      }
    });

    this.setSimulationInterval(() => this.update(), 1000 / 30);
  }

  onJoin(client: Client, options: { name?: string }): void {
    if (this.state.phase !== "lobby") {
      client.leave(4001);
      return;
    }

    const name = this.validName(options.name);
    const player = new Player();
    player.name = name;
    player.color = colors[this.clients.length - 1] ?? colors[0];
    player.ready = false;
    const spawn = getArenaLayout(1).spawns[this.clients.length - 1] ?? getArenaLayout(1).spawns[0];
    player.x = spawn.x;
    player.y = spawn.y;
    this.state.players.set(client.sessionId, player);
    this.playerInputs.set(client.sessionId, { seq: -1, x: 0, y: 0 });
  }

  onLeave(client: Client): void {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = false;
    this.state.players.delete(client.sessionId);
    this.playerInputs.delete(client.sessionId);
  }

  private validName(value: unknown): string {
    if (typeof value !== "string") return "Player";
    const clean = value.trim().replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 16);
    return clean || "Player";
  }

  private isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }

  private startMatch(): void {
    if (this.state.phase !== "lobby" && this.state.phase !== "finished") return;
    const players = [...this.state.players.entries()];
    if (players.length < 2) return;
    this.state.round = 1;
    this.state.roundWinnerId = "";
    this.state.winnerId = "";
    for (const [sessionId, player] of players) {
      player.score = 0;
      player.roundKills = 0;
      player.roundsWon = 0;
      player.ready = false;
      this.playerInputs.set(sessionId, { seq: -1, x: 0, y: 0 });
    }
    this.elapsed = 0;
    this.beginRound();
  }

  private update(): void {
    if (this.state.phase === "intermission") {
      this.state.countdown = Math.max(0, this.state.countdown - 1 / 30);
      if (this.state.countdown === 0) {
        this.state.round++;
        this.beginRound();
      }
      return;
    }
    if (this.state.phase !== "playing") return;
    this.elapsed += 1 / 30;
    this.state.tick++;
    this.state.timeRemaining = Math.max(0, GAME_CONFIG.roundDurationSeconds - this.elapsed);

    for (const [sessionId, player] of this.state.players.entries()) {
      if (player.alive) {
        const input = this.playerInputs.get(sessionId);
        if (input) this.movePlayer(player, input.x * GAME_CONFIG.playerSpeed / 30, input.y * GAME_CONFIG.playerSpeed / 30);
      }
      if (!player.alive && player.respawnAt > 0 && this.elapsed >= player.respawnAt) {
        this.respawn(player);
      }
    }

    for (const projectile of [...this.state.projectiles.values()]) {
      projectile.x += projectile.vx / 30;
      projectile.y += projectile.vy / 30;
      projectile.life -= 1 / 30;
      const layout = getArenaLayout(this.state.round);

      if (projectile.life <= 0 || projectile.x < 0 || projectile.x > layout.width || projectile.y < 0 || projectile.y > layout.height) {
        this.state.projectiles.delete(projectile.id);
        continue;
      }
      if (layout.obstacles.some((wall) => circleIntersectsRect(projectile.x, projectile.y, GAME_CONFIG.projectileRadius, wall))) {
        this.state.projectiles.delete(projectile.id);
        continue;
      }

      for (const [sessionId, target] of this.state.players.entries()) {
        if (sessionId === projectile.ownerId || !target.alive) continue;
        if (Math.hypot(projectile.x - target.x, projectile.y - target.y) <= GAME_CONFIG.playerRadius + GAME_CONFIG.projectileRadius) {
          this.applyDamage(projectile.ownerId, sessionId, target);
          this.state.projectiles.delete(projectile.id);
          break;
        }
      }
    }

    if (this.state.timeRemaining <= 0) this.endRound();
  }

  private applyDamage(attackerId: string, targetId: string, target: Player): void {
    target.health -= GAME_CONFIG.projectileDamage;
    if (target.health <= 0) {
      target.health = 0;
      target.alive = false;
      target.respawnAt = this.elapsed + GAME_CONFIG.respawnDelaySeconds;
      const attacker = this.state.players.get(attackerId);
      if (attacker) {
        attacker.score++;
        attacker.roundKills++;
      }
      this.broadcast("player:eliminated", { attackerId, targetId });
    } else {
      this.broadcast("player:damaged", { attackerId, targetId, health: target.health });
    }
  }

  private respawn(player: Player): void {
    const layout = getArenaLayout(this.state.round);
    const livingPlayers = [...this.state.players.values()].filter((other) => other.alive && other !== player);
    const spawn = selectRespawnPosition(layout, livingPlayers);
    player.x = spawn.x;
    player.y = spawn.y;
    player.health = GAME_CONFIG.maxHealth;
    player.alive = true;
    player.respawnAt = 0;
  }

  private movePlayer(player: Player, dx: number, dy: number): void {
    const layout = getArenaLayout(this.state.round);
    const nextX = Math.max(GAME_CONFIG.playerRadius, Math.min(layout.width - GAME_CONFIG.playerRadius, player.x + dx));
    const nextY = Math.max(GAME_CONFIG.playerRadius, Math.min(layout.height - GAME_CONFIG.playerRadius, player.y + dy));
    if (!layout.obstacles.some((wall) => circleIntersectsRect(nextX, nextY, GAME_CONFIG.playerRadius, wall))) {
      player.x = nextX;
      player.y = nextY;
    }
  }

  private beginRound(): void {
    const layout = getArenaLayout(this.state.round);
    const players = [...this.state.players.entries()];
    players.forEach(([sessionId, player], index) => {
      const spawn = layout.spawns[index] ?? layout.spawns[0];
      player.x = spawn.x;
      player.y = spawn.y;
      player.health = GAME_CONFIG.maxHealth;
      player.roundKills = 0;
      player.alive = true;
      player.respawnAt = 0;
      player.lastAttackAt = -10;
      this.playerInputs.set(sessionId, { seq: -1, x: 0, y: 0 });
    });
    this.elapsed = 0;
    this.state.countdown = 0;
    this.state.timeRemaining = GAME_CONFIG.roundDurationSeconds;
    this.state.roundWinnerId = "";
    this.state.projectiles.clear();
    this.state.phase = "playing";
  }

  private endRound(): void {
    const ranked = [...this.state.players.entries()].sort(
      (a, b) => b[1].roundKills - a[1].roundKills || b[1].health - a[1].health,
    );
    const first = ranked[0];
    const second = ranked[1];
    const isDraw = first && second &&
      first[1].roundKills === second[1].roundKills &&
      first[1].health === second[1].health;
    this.state.roundWinnerId = first && !isDraw ? first[0] : "";
    if (this.state.roundWinnerId) {
      const winner = this.state.players.get(this.state.roundWinnerId);
      if (winner) winner.roundsWon++;
    }

    this.broadcast("round:ended", {
      round: this.state.round,
      winnerId: this.state.roundWinnerId,
      roundKills: Object.fromEntries(ranked.map(([id, player]) => [id, player.roundKills])),
    });
    this.state.projectiles.clear();

    if (this.state.round >= GAME_CONFIG.totalRounds) {
      this.endMatch();
      return;
    }

    this.state.phase = "intermission";
    this.state.countdown = GAME_CONFIG.roundIntermissionSeconds;
    for (const [sessionId] of this.state.players.entries()) {
      this.playerInputs.set(sessionId, { seq: -1, x: 0, y: 0 });
    }
  }

  private endMatch(): void {
    const ranked = [...this.state.players.entries()].sort(
      (a, b) => b[1].roundsWon - a[1].roundsWon || b[1].score - a[1].score || b[1].health - a[1].health,
    );
    const first = ranked[0];
    const second = ranked[1];
    const isDraw = first && second &&
      first[1].roundsWon === second[1].roundsWon &&
      first[1].score === second[1].score &&
      first[1].health === second[1].health;
    this.state.phase = "finished";
    this.state.countdown = 0;
    this.state.winnerId = first && !isDraw ? first[0] : "";
    this.broadcast("match:ended", {
      winnerId: this.state.winnerId,
      scores: Object.fromEntries(ranked.map(([id, player]) => [id, {
        name: player.name,
        level: player.score,
        roundsWon: player.roundsWon,
        health: player.health,
      }])),
    });
  }
}
