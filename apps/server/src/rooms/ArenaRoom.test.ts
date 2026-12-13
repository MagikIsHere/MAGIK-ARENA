import { describe, expect, it } from "vitest";
import { ArenaState, Player, Projectile } from "./ArenaRoom.js";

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
});
