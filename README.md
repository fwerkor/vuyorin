# VUYORIN · 雾曜纪

Browser-native, open-source, multiplayer world exploration. Three.js/WebGL, custom procedural environments, authoritative WebSocket server, and Auctor (account.fwerkor.com) OIDC SSO.

> Azure Coast is a multiplayer exploration build.

## Local development

Requirements: Node.js 20+ (Node 18 works for the currently pinned Vite 5 toolchain).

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

### Azure Coast

The 3.936 km square world contains a 1,792 × 840 m urban terrace. The
authoritative layout combines the original downtown parcel IDs with new
coastal neighborhoods, foothills, a park and a mountain road. The city has
932 building parcels, including the redesigned central landmarks. Cars are
parked scenery. The seafront observation wheel is decorative.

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

The immutable map tile requests carry the Azure cache key. Ship the freshly
baked world, client and server together. Earlier builds of the client must
be refreshed when the snapshot schema changes.
