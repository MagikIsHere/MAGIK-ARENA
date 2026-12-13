# Magik Arena

Magik Arena is a top-down, real-time multiplayer browser game built with TypeScript, Phaser, Colyseus and Vite.

**[Play Magik Arena](https://magik-arena.netlify.app)**

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.png" alt="Magik Arena home screen and match rules" width="49%">
  <img src="docs/screenshots/gameplay.png" alt="Magik Arena gameplay with two players" width="49%">
</p>

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer

## Local development

```powershell
npm install
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:2567
- Health: http://localhost:2567/health

Open two browser windows and create/join the same room code to test multiplayer.

## Scripts

- `npm run dev` - run client and server in watch mode
- `npm run build` - build every workspace
- `npm run test` - run unit tests
- `npm run lint` - type-check every workspace

## Room flow

1. Enter a nickname.
2. Choose **Quick Play** or **Create Room**.
3. Share the lobby room code for direct joining.
4. Host starts the match when at least two players are present.
5. Move with the configured keys. Aim and attack with the mouse, or use the configured shoot key to auto-aim at the nearest opponent.
6. Open **Controls & Settings** on the home screen or **Controls** in-game to remap movement and shooting keys. Bindings are saved in that browser.

## Match rules

- A player is eliminated after 3 hits and respawns after a short delay.
- A game has 5 rounds of 45 seconds each, with a 5-second intermission.
- The player with the most kills wins each round; remaining health breaks a tie.
- The player with the most round wins takes the game; total kills break a tie.
- Each elimination adds 1 to the player's Level for the whole game. Level is not increased for individual hits.
- Each round expands the arena and adds more obstacles.

## Configuration

Copy `.env.example` to `.env` for local server settings. For production, the client
uses `VITE_SERVER_URL` when it is set; `https://` is automatically changed to `wss://`.
When it is unset, local development uses port `2567` on the current hostname.

## Deploying online

The client is a static Vite site and the Colyseus room server must run as a Node web
service. The included `render.yaml` deploys the server to Render, and `netlify.toml`
configures the client build for Netlify.

1. Push the project to a private GitHub repository. Do not commit `.env` or credentials.
2. In Render, create a Blueprint from that repository and deploy the `magik-arena-server`
   web service defined in `render.yaml`. Copy its public URL, such as
   `https://magik-arena-server.onrender.com`.
3. In Netlify, import the same repository as a site. It reads the build and publish
   settings from `netlify.toml`.
4. In the Netlify site environment variables, set `VITE_SERVER_URL` to the Render URL.
   The production build will connect to it over secure WebSockets.
5. In Render's environment settings, set `ALLOWED_ORIGIN` to the Netlify site URL,
   then redeploy the server.
6. Share the Netlify URL with your friend. Create a room and send them its room code.

The Render free web service may sleep when idle, so the first connection after a quiet
period can take longer while it starts.

## Validation

Before deployment, verify:

- Two browser windows can join the same room and see movement
- Movement is blocked by arena walls
- Server cooldown, damage, health and scoring behave consistently
- Disconnecting one player does not crash the room
- Full and invalid-room joins return safe errors
- Staging builds and health checks pass
