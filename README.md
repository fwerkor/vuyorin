# VUYORIN · 雾曜纪

Browser-native open-world exploration in a shared online multiplayer world. Three.js/WebGL, deterministic procedural terrain, Rapier movement and vehicle physics, and Auctor OIDC accounts.

## Play

Open `https://vuyorin.fwerkor.com` and sign in with FWERKOR to enter the shared online world. Gameplay requires an authenticated connection; there is no local single-player mode.

- WASD: move; mouse: look; Shift: sprint; Space: jump/handbrake.
- V: first/third person. F: enter or leave a stationary drivable car or the Mirror Lake boat.
- M: world map. Click a landmark to set a bearing. Exploration has no forced quest order.
- W/S accelerate/brake/reverse in a car; A/D steer. Cars have sprung wheels and terrain contact.
- At the Whisper Pine grass airstrip, F boards the shared fixed-wing airplane. W/S accelerate on the runway and slow down, A/D steer in the air, and E descends. Brake after touchdown before F disembarks. The airstrip is available on the map.
- At the Red Canyon work site, F enters the shared excavator. W/S drive the tracks, A/D adjust the bucket, E lowers the boom, and Q scoops or unloads the shared stone batch. Stop before operating. Carry the stone to the marked dump area and press Q again.
- Beside the Whisper Pine lodge, F mounts the shared motorcycle. W/S accelerate and reverse, A/D steer, Space brakes, and F dismounts when stopped. V switches riding and cockpit cameras.
- At the Whisper Pine lodge helipad, F boards the shared helicopter. Space increases collective lift, E descends, W/S move forward/back, and A/D turn the rudder. V switches between exterior follow and cockpit views. Land and stop before F disembarks.
- The Mirror Lake north jetty has a side gangway to the larger shared exploration ship. W/S control its heavy propulsion, A/D steer, Space moors, C switches bridge/deck views, and F disembarks at the jetty after stopping.
- Choose **镜湖北岸码头** on the map and follow the northern jetty to the moored boat. F boards the boat; W/S control the motor, A/D steer the rudder, Space applies mooring braking, and F disembarks at the jetty or a shallow shore. V switches between the close driving view and cockpit view. Deep-water disembarking is rejected. One driver owns the shared boat; disconnect releases it.
- Shorelines use damp mineral bands, pebble fields and real waterline placement; forest clearings include leaf litter and locally coloured ground cover. The jetty has mooring cleats, fenders and a gangway handrail, while the canyon work area has wheel ruts, spoil, cones and retaining timbers. These details are instanced per chunk and batched with the existing renderer.
- The quality button cycles automatic effects, low, balanced and high detail. The default and automatic modes preserve native render resolution, native DPR, PBR materials, shadows and post-processing. Static city/vehicle meshes are merged by material and shadow state without removing vertices or dynamic parts; repeated facade textures are shared. Explicit LOW is an opt-in budget mode with reduced effects. `?quality=low` starts in that tier directly.

## Local development

Node.js 22+:

```sh
npm ci
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Set the OIDC values in `.env` to test the shared world. Production runs `npm run build && npm start` on port 3000.

## Current world

The continuous 12.288 × 12.288 km (approximately 151 km²) text-defined continent contains the existing Azure Coast harbor city and a northern frontier. The frontier includes forests, meadow, Mirror Lake and its basin, wetlands, eroded canyon, mountain roads, observation structures and a snowline terminus. Six new regions have local landmarks and five have additional drivable vehicles.

Terrain, routes, navigation, visual ground and collision read shared functions. Terrain is generated in a worker at three detail levels. Vegetation and architectural details are batched by chunk; distant tiles are cheaper. Ocean and lake surfaces are separate. New surfaces, clothing, vegetation, geometry and engine audio are generated from code; no binary map/model downloads are required.

The Whisper Pine lodge has an accessible south doorway, furnished timber room and a bedside rest point. E beside the bed records a rest note in the local exploration journal without changing shared-world time. The Azure Coast retains the adapted Tokyo Shinjuku building/road vectors from MLIT Project PLATEAU. See [data credits](client/public/royale/credits.html). Only the Aurelia hotel has the existing authored multi-floor interior; frontier buildings currently have exterior architecture and selected accessible observation decks, not full room interiors.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

The suite covers movement, authoritative multiplayer, physical vehicles, world boundaries, terrain normals, cross-region roads, lake basins and accessible observation decks. Public `?showcase=mirror&clean=1`, `whisper`, `canyon`, `summit`, `wetland`, `avatar`, `coast`, and `avenue` cameras are read-only art-direction aids; they do not grant server authority.

See [architecture](docs/architecture.md), [world streaming](docs/world-streaming.md), [deployment](docs/deployment.md), and [the iteration roadmap](docs/roadmap.md).

## Scope and license

This is an early continental foundation, not a claim of AAA visual or content parity. Priorities for subsequent iterations are listed in the roadmap. Original source is MIT. External reference HTML/assets with unconfirmed reuse rights are not redistributed.
