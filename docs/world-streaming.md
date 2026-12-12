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
and motion. Each 50 ms tick advances all active vehicles together through
six rigid-body steps. Each 1,510 kg car has a lower hull, upper cabin,
four independent ground rays, damped springs, load-limited tire forces
and rear handbrake. Steering changes the direction of the front tire
forces. Wheel rays query terrain. The chassis handles impact against
obstacles. Cars can leave the urban terrace and drive the mountain pass.

The camera, rear mirror, exterior body, avatar collision proxy and wheel
meshes use the replicated chassis pose and suspension state. Steering
and head look are independent. The driver sees a sealed footwell,
bulkheads and rear bench. Snapshots arrive at 10 Hz, with capped
extrapolation and shortest-arc quaternion interpolation.
