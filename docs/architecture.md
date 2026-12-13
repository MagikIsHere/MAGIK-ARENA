# Magik Arena Architecture

## Runtime

- The Vite client renders placeholder Phaser artwork and sends player intent.
- The Colyseus server owns room membership, movement, projectiles, health, scoring and matches.
- `@magik/shared` contains gameplay tuning and protocol-adjacent TypeScript types.

## Networking

The client sends `player:ready`, `player:input`, `player:attack` and `match:start`.
The server broadcasts schema-backed room state and lifecycle events.

Movement and attack inputs are bounded by server validation. Cooldowns, damage,
health, elimination and match results are calculated on the server only.

## Data

MVP player identity and match state are ephemeral. No database or personally
identifiable player data is stored.

## Deployment

Deploy `apps/client/dist` as static assets behind HTTPS. Run `apps/server` as a
persistent Node.js process behind WSS. Configure `PORT` and `ALLOWED_ORIGIN`,
and keep the health endpoint reachable for uptime monitoring.
