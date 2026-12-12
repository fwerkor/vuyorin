# World geometry and rendering

The repository contains the map as text. The browser reads the parcel,
road and fixture coordinates bundled with the client. It builds building
geometry in client/metropolis.ts and draws individual facade sections from
client/facades.ts. All surfaces, foliage, signs, instruments, clouds, water
and lighting are constructed from geometry, drawing commands or shader math.
The engine sound is synthesized in Web Audio. No texture, model, audio or
binary terrain downloads are required.

The terrain worker generates 96 m squares using the same elevation and
scenery functions as the server. Three distance bands use 32, 16 or 8
segments per edge. Mesh arrays transfer from the worker to the renderer.
If workers are unavailable the main thread runs the same generator.

The build uses the checked-in JSON vectors. The optional scripts in
scripts/royale document how to regenerate the Shinjuku subset from the
MLIT data catalog. They are outside the build and are unnecessary for
deployment. See the [source notice](../client/public/royale/credits.html).

## Cars

Parking order defines vehicle IDs. The server owns occupancy, collision
and motion. Each 50 ms tick is subdivided into steps of at most 10 ms
with shorter sweeps at high speeds. Steering controls front wheel angle.
The brake acts against longitudinal motion and the handbrake reduces rear
lateral grip. Cars remain constrained to the urban terrace.

The camera tracks the driver's seat. Mouse angles stay local. Only bounded
yaw is sent to the server. Snapshots arrive at 10 Hz. The renderer follows
the shortest angle and caps extrapolation at 100 ms.
