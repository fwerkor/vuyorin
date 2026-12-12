# VUYORIN · 雾曜纪

Browser-native, open-source, multiplayer world exploration. Three.js/WebGL, custom procedural environments, authoritative WebSocket server, and Auctor (account.fwerkor.com) OIDC SSO.

> Port Royale is a multiplayer exploration build.

## Local development

Requirements: Node.js 22+.

```sh
npm ci
npm run bake:world
npm run assets:fetch
npm run assets:architecture
npm run assets:halo
cp .env.example .env
# Set PUBLIC_BASE_URL, OIDC_ISSUER, OIDC_CLIENT_ID in .env
npm run dev
```

Open http://localhost:5173. Register http://localhost:3000/auth/callback as an allowed redirect URI for local OIDC testing. The Vite proxy forwards API and WS calls to port 3000. For production, `npm run build && npm start` serves the built site on port 3000.

## Features

- Pre-baked 3.936 × 3.936 km bounded world, 1,681 static map tiles, HTTPS tile streaming and three-tier LOD.
- Fixed, detailed harbor-city layout with multiple architectural styles, mountain/forest biomes and client/server shared collisions.
- Auctor SSO using OIDC Authorization Code + PKCE; login is required to move or connect.
- Multiplayer avatars, server-authoritative movement, client smoothing, proximity snapshots.
- Health endpoint `/api/health`, unit tests and basic deployment documentation.

See [architecture](docs/architecture.md), [world streaming](docs/world-streaming.md), and [deployment](docs/deployment.md).

## License
MIT for original code in this repository. **The external 几猫 HTML and its assets are not redistributed**, because no reuse license has been confirmed.

### Port Royale

The 3.936 km square world contains a 2,176 × 1,300 m urban terrace.
The city uses adapted Tokyo Shinjuku building footprints, heights and road
geometry from MLIT Project PLATEAU. The coastline, hotel grounds and
coastal arterial are fictional. See [data credits](client/public/royale/credits.html)
and [asset pipeline](docs/world-streaming.md). Press F near a parked car to enter. W/S accelerates or reverses,
A/D steers, Space brakes and F exits once stationary. Two vehicles are
parked behind the plaza spawn. The observation wheel is scenery. Only the hotel has accessible interiors.

Move with WASD, sprint with Shift and jump with Space. M opens a north-up
district chart. Keys 1–9 select a destination. The arrow gives a direct
bearing, so walk around obstacles using the streets. Sign-in is required.
Previews such as /?showcase=coast&clean=1 and /?showcase=avenue&clean=1
are fixed cameras.

Walk north from the promenade into the Aurelia hotel. The lift is in the
rear right corner. Press E at the landing if the lift is away. Walk inside
and press 1, 2 or 3 for the lobby, gallery or level 18 lounge. One server
state controls all passengers, the landing doors and the cabin. Wait for
arrival before requesting another trip. A blocked threshold prevents departure.

The immutable map tile requests carry the royale1 cache key. Ship the freshly
baked world, client and server together. Earlier builds of the client must
be refreshed when the snapshot schema changes.
