# VUYORIN · 雾曜纪

Browser-native, open-source, multiplayer world exploration. Three.js/WebGL, custom procedural environments, authoritative WebSocket server, and Auctor (account.fwerkor.com) OIDC SSO.

> Port Royale is a multiplayer exploration build.

## Local development

Requirements: Node.js 22+.

```sh
npm ci
cp .env.example .env
# Set PUBLIC_BASE_URL, OIDC_ISSUER, OIDC_CLIENT_ID in .env
npm run dev
```

Open http://localhost:5173. Register http://localhost:3000/auth/callback as an allowed redirect URI for local OIDC testing. The Vite proxy forwards API and WS calls to port 3000. For production, `npm run build && npm start` serves the built site on port 3000.

## Features

- 3.936 × 3.936 km bounded world with worker-generated terrain and three levels of detail.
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
and [asset pipeline](docs/world-streaming.md). Press F near a parked car to enter. W accelerates and S brakes before reversing.
A/D steers, Space applies the handbrake and F exits once stationary.
Look around the cabin with the mouse. When moving, the view returns to
center after 1.35 seconds without mouse input. Two vehicles are
parked behind the plaza spawn. Press M then 9 to navigate to the mountain
pass. A northbound car is parked near the bottom of the climb. The observation wheel is scenery. Only the hotel has accessible interiors.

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
