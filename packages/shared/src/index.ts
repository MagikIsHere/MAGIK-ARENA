export const GAME_CONFIG = {
  arenaWidth: 960,
  arenaHeight: 600,
  playerRadius: 22,
  playerSpeed: 190,
  maxPlayers: 8,
  minPlayers: 2,
  totalRounds: 5,
  roundDurationSeconds: 45,
  roundIntermissionSeconds: 5,
  maxHealth: 3,
  projectileSpeed: 520,
  projectileRadius: 7,
  projectileDamage: 1,
  attackCooldownSeconds: 0.55,
  respawnDelaySeconds: 2,
} as const;

export type MatchPhase = "lobby" | "playing" | "intermission" | "finished";

export interface ArenaObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ArenaSpawn {
  x: number;
  y: number;
}

export interface ArenaLayout {
  width: number;
  height: number;
  obstacles: readonly ArenaObstacle[];
  spawns: readonly ArenaSpawn[];
}

export const ARENA_LAYOUTS: readonly ArenaLayout[] = [
  {
    width: 960,
    height: 600,
    obstacles: [
      { x: 330, y: 170, w: 150, h: 44 },
      { x: 480, y: 386, w: 150, h: 44 },
      { x: 190, y: 350, w: 44, h: 150 },
      { x: 726, y: 100, w: 44, h: 150 },
    ],
    spawns: [
      { x: 100, y: 100 }, { x: 860, y: 100 }, { x: 100, y: 500 }, { x: 860, y: 500 },
      { x: 480, y: 80 }, { x: 480, y: 520 }, { x: 80, y: 300 }, { x: 880, y: 300 },
    ],
  },
  {
    width: 1080,
    height: 680,
    obstacles: [
      { x: 350, y: 150, w: 160, h: 40 }, { x: 570, y: 490, w: 160, h: 40 },
      { x: 170, y: 300, w: 44, h: 150 }, { x: 866, y: 210, w: 44, h: 150 },
      { x: 450, y: 295, w: 180, h: 36 }, { x: 300, y: 485, w: 110, h: 34 },
      { x: 670, y: 170, w: 95, h: 34 },
    ],
    spawns: [
      { x: 90, y: 90 }, { x: 990, y: 90 }, { x: 90, y: 590 }, { x: 990, y: 590 },
      { x: 540, y: 80 }, { x: 540, y: 600 }, { x: 80, y: 340 }, { x: 1000, y: 340 },
    ],
  },
  {
    width: 1200,
    height: 760,
    obstacles: [
      { x: 400, y: 140, w: 180, h: 40 }, { x: 620, y: 580, w: 180, h: 40 },
      { x: 210, y: 330, w: 44, h: 170 }, { x: 946, y: 260, w: 44, h: 170 },
      { x: 490, y: 300, w: 170, h: 40 }, { x: 650, y: 410, w: 40, h: 170 },
      { x: 300, y: 580, w: 150, h: 34 }, { x: 780, y: 150, w: 150, h: 34 },
      { x: 420, y: 490, w: 90, h: 35 }, { x: 690, y: 280, w: 90, h: 35 },
      { x: 540, y: 210, w: 38, h: 105 }, { x: 540, y: 450, w: 38, h: 105 },
    ],
    spawns: [
      { x: 90, y: 90 }, { x: 1110, y: 90 }, { x: 90, y: 670 }, { x: 1110, y: 670 },
      { x: 600, y: 80 }, { x: 600, y: 680 }, { x: 80, y: 380 }, { x: 1120, y: 380 },
    ],
  },
  {
    width: 1320,
    height: 840,
    obstacles: [
      { x: 450, y: 140, w: 200, h: 40 }, { x: 690, y: 660, w: 200, h: 40 },
      { x: 180, y: 360, w: 44, h: 190 }, { x: 1096, y: 270, w: 44, h: 190 },
      { x: 525, y: 330, w: 185, h: 40 }, { x: 700, y: 430, w: 40, h: 180 },
      { x: 330, y: 670, w: 160, h: 36 }, { x: 830, y: 160, w: 160, h: 36 },
      { x: 440, y: 510, w: 100, h: 36 }, { x: 790, y: 290, w: 100, h: 36 },
      { x: 590, y: 205, w: 40, h: 100 }, { x: 590, y: 535, w: 40, h: 100 },
      { x: 300, y: 230, w: 130, h: 36 }, { x: 890, y: 585, w: 130, h: 36 },
      { x: 995, y: 470, w: 40, h: 100 }, { x: 285, y: 510, w: 40, h: 100 },
    ],
    spawns: [
      { x: 90, y: 90 }, { x: 1230, y: 90 }, { x: 90, y: 750 }, { x: 1230, y: 750 },
      { x: 660, y: 80 }, { x: 660, y: 760 }, { x: 80, y: 420 }, { x: 1240, y: 420 },
    ],
  },
  {
    width: 1440,
    height: 920,
    obstacles: [
      { x: 500, y: 120, w: 230, h: 42 }, { x: 710, y: 760, w: 230, h: 42 },
      { x: 160, y: 400, w: 48, h: 220 }, { x: 1230, y: 300, w: 48, h: 220 },
      { x: 570, y: 330, w: 200, h: 40 }, { x: 770, y: 470, w: 40, h: 200 },
      { x: 360, y: 740, w: 180, h: 38 }, { x: 900, y: 170, w: 180, h: 38 },
      { x: 440, y: 560, w: 120, h: 38 }, { x: 880, y: 300, w: 120, h: 38 },
      { x: 690, y: 200, w: 40, h: 120 }, { x: 690, y: 600, w: 40, h: 120 },
      { x: 290, y: 250, w: 140, h: 36 }, { x: 1010, y: 650, w: 140, h: 36 },
      { x: 1080, y: 490, w: 44, h: 120 }, { x: 316, y: 550, w: 44, h: 120 },
      { x: 540, y: 235, w: 40, h: 90 }, { x: 860, y: 605, w: 40, h: 90 },
      { x: 1060, y: 240, w: 90, h: 38 }, { x: 310, y: 680, w: 90, h: 38 },
    ],
    spawns: [
      { x: 90, y: 90 }, { x: 1350, y: 90 }, { x: 90, y: 830 }, { x: 1350, y: 830 },
      { x: 720, y: 80 }, { x: 720, y: 840 }, { x: 80, y: 460 }, { x: 1360, y: 460 },
    ],
  },
];

export function getArenaLayout(round: number): ArenaLayout {
  const index = Math.min(ARENA_LAYOUTS.length - 1, Math.max(0, Math.floor(round) - 1));
  return ARENA_LAYOUTS[index];
}

export interface PlayerInput {
  seq: number;
  x: number;
  y: number;
}

export interface AttackInput {
  seq: number;
  aimX: number;
  aimY: number;
}
