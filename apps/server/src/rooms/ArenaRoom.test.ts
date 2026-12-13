import { describe, expect, it } from "vitest";
import { GAME_CONFIG, getArenaLayout } from "@magik/shared";
import { ArenaState, Player, Projectile, selectRespawnPosition } from "./ArenaRoom.js";

describe("arena room state", () => {
  it("starts in the lobby with an empty score", () => {
    const state = new ArenaState();
    expect(state.phase).toBe("lobby");
    expect(state.timeRemaining).toBe(45);
    expect(state.round).toBe(1);
    expect(state.players.size).toBe(0);
  });

  it("creates players and projectiles with expected defaults", () => {
    const player = new Player();
    const projectile = new Projectile();
    expect(player.health).toBe(3);
    expect(player.alive).toBe(true);
    expect(player.score).toBe(0);
    expect(player.roundKills).toBe(0);
    expect(player.roundsWon).toBe(0);
    expect(projectile.life).toBe(1.5);
  });

  it("chooses respawn positions throughout the arena instead of only at perimeter spawns", () => {
    const layout = getArenaLayout(1);
    const spawn = selectRespawnPosition(layout, [], () => 0.5);

    expect(spawn).toEqual({ x: layout.width / 2, y: layout.height / 2 });
    expect(layout.spawns).not.toContainEqual(spawn);
  });

  it("keeps respawns clear of obstacles in every round layout", () => {
    for (let round = 1; round <= GAME_CONFIG.totalRounds; round++) {
      const layout = getArenaLayout(round);
      const spawn = selectRespawnPosition(layout, [], () => 0.5);

      expect(spawn.x).toBeGreaterThanOrEqual(GAME_CONFIG.playerRadius);
      expect(spawn.x).toBeLessThanOrEqual(layout.width - GAME_CONFIG.playerRadius);
      expect(spawn.y).toBeGreaterThanOrEqual(GAME_CONFIG.playerRadius);
      expect(spawn.y).toBeLessThanOrEqual(layout.height - GAME_CONFIG.playerRadius);
      for (const wall of layout.obstacles) {
        const nearestX = Math.max(wall.x, Math.min(spawn.x, wall.x + wall.w));
        const nearestY = Math.max(wall.y, Math.min(spawn.y, wall.y + wall.h));
        expect(Math.hypot(spawn.x - nearestX, spawn.y - nearestY)).toBeGreaterThanOrEqual(GAME_CONFIG.playerRadius);
      }
    }
  });

  it("rejects wall collisions and keeps respawns away from living players", () => {
    const layout = {
      width: 200,
      height: 200,
      obstacles: [{ x: 80, y: 80, w: 40, h: 40 }],
      spawns: [{ x: 30, y: 30 }],
    };
    const player = new Player();
    player.x = 100;
    player.y = 100;
    const randomValues = [0.5, 0.5, 0.1, 0.1];
    const spawn = selectRespawnPosition(layout, [player], () => randomValues.shift() ?? 0.1);

    expect(spawn).toEqual({ x: 37.6, y: 37.6 });
    expect(Math.hypot(player.x - spawn.x, player.y - spawn.y)).toBeGreaterThanOrEqual(80);
    expect(Math.hypot(80 - spawn.x, 80 - spawn.y)).toBeGreaterThanOrEqual(GAME_CONFIG.playerRadius);
  });
});
