import { describe, expect, it } from "vitest";
import { ARENA_LAYOUTS, GAME_CONFIG } from "./index.js";

describe("game configuration", () => {
  it("uses a playable 2-8 player arena", () => {
    expect(GAME_CONFIG.minPlayers).toBe(2);
    expect(GAME_CONFIG.maxPlayers).toBe(8);
  });

  it("defines five timed rounds and a three-hit elimination rule", () => {
    expect(GAME_CONFIG.totalRounds).toBe(5);
    expect(GAME_CONFIG.roundDurationSeconds).toBe(45);
    expect(GAME_CONFIG.maxHealth / GAME_CONFIG.projectileDamage).toBe(3);
    expect(GAME_CONFIG.attackCooldownSeconds).toBeGreaterThan(0);
  });

  it("expands the arena and adds obstacles each round", () => {
    expect(ARENA_LAYOUTS).toHaveLength(GAME_CONFIG.totalRounds);
    for (let index = 1; index < ARENA_LAYOUTS.length; index++) {
      expect(ARENA_LAYOUTS[index].width).toBeGreaterThan(ARENA_LAYOUTS[index - 1].width);
      expect(ARENA_LAYOUTS[index].height).toBeGreaterThan(ARENA_LAYOUTS[index - 1].height);
      expect(ARENA_LAYOUTS[index].obstacles.length).toBeGreaterThan(ARENA_LAYOUTS[index - 1].obstacles.length);
    }
  });
});
