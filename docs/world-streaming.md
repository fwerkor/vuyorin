# VUYORIN World Streaming v1

## World ownership and authorship

All playable map content is **pre-baked before deployment**, versioned, and bounded.

- World v1 covers `-1968..1968 m` on each horizontal axis, about **3.936 × 3.936 km** (15.49 km²).
- Terrain tiles are **96 × 96 m**; 41 × 41 = **1,681** immutable tiles.
- The world is authored from deterministic elevation/biome functions and a checked-in static city plan (`shared/parcels.json`). No runtime client-side world generation is required.
- Each tile contains high-resolution 33 × 33 heights, RGB ground colors, and placed trees/rocks, serialized in a compact binary format.
- Buildings, roads, street furniture, the harbor, foliage and rock meshes are instantiated *from the authored world* for the requested LOD. Procedural mesh construction is distinct from online map generation.
- The server enforces the same strict world bounds and uses matching deterministic terrain/obstacle definitions for collision. A later version can replace the analytic server collision with baked signed-distance/heightfield caches, particularly for hand-sculpted regions.

## Bake once, stream as needed

```sh
npm ci
npm run bake:world
npm run typecheck
npm test
npm run build
npm start
```

The baker writes `client/public/world/v1/manifest.json` and `client/public/world/v1/{cx}_{cz}.bin`, then Vite copies them to `dist/world/v1/`. Generated map assets are intentionally excluded from the Git source tree, keeping commits reviewable. Release archives **must contain** the built `dist/world/v1/` folder.

Production clients request `/world/v1/{cx}_{cz}.bin` over normal HTTPS; the browser caches tiles. The terrain worker decodes and resamples each baked heightfield for different LODs. No player can influence map generation or terrain shape.

Never silently alter already published `v1` tiles; create `v2` assets and update the client when the map is revised. This is important because tile URLs are immutable and long-lived.

## Three-ring streaming

- **Near (0–2 tiles, about 192 m):** full-res terrain, detailed facades, plants, rocks and street features.
- **Middle (2–5 tiles, about 480 m):** downsampled terrain and less-detailed architecture and plants.
- **Far (5–9 tiles, about 864 m):** silhouette terrain and massing only.

Only three tile fetches are active at a time. A single worker decodes binary payloads off the render thread. On unloading a chunk, all tile-specific geometry and instance buffers are disposed. The scene keeps a bounded set of tiles, regardless of map area.

## Port Royale city sources

MLIT Project PLATEAU, Tokyo Shinjuku 2025. See [attribution, processing
notice and material sources](../client/public/royale/credits.html).
The two dataset URLs are pinned from https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets.
The packaged assets are in git. No network APIs are required during play.

Run these optional Python scripts from an empty cache directory. Set S to
the absolute path of scripts/royale. Use a virtual environment with requests,
DracoPy, numpy, pyproj, scipy, shapely 2, Pillow, mercantile and mapbox-vector-tile.

```sh
for step in download roads build streets materials; do
  python "$S/$step.py" || exit 1
done
```

Build extracts ground outlines and heights. Street-facing architecture is
constructed from those outlines in client/metropolis.ts. The independent
shopfront and upper floor sections are drawn in client/facades.ts. A
clockwise XZ winding keeps storefront lettering readable from outside.
The source mesh atlases are no longer shipped.

The shared parking order is also the vehicle ID order. The server sends
changes to the parking defaults and assigns at most one driver per car.
Driving is restricted to the flat urban terrace. Reverse and turning are
kinematic with Rapier overlap checks at steps of 20 cm or less.
