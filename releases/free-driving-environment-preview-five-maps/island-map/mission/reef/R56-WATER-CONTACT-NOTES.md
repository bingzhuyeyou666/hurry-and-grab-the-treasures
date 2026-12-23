# R56 White Reef near-reef water response

The original east-shore CC0 art remains in place. No additional art,
simulation, map data, physics depth, control or render pass. A small one-time
RGBA data texture comes from the elevations and waterline crossings of the
previously shipped real east cape / nearby reef triangles. The same scene sun
projects illumination; an existing wave normal (slightly damped for reflected
light) tests a limited ray against a filtered vertical envelope of that mesh.
This is a local approximation, not full scene reflection/refraction, ray tracing
on the original full-quality asset or a change to the true shallow-water bed.
Existing fog/visibility remains the sole distance condition outside the affected
rock neighborhood. The light test is experimental and not a navigation marker.

Existing donor model and textures: [Rock Face 02, Dario Barresi / Rico Cilliers,
Poly Haven](https://polyhaven.com/a/rock_face_02), [CC0](https://polyhaven.com/license).
See R42 and R55 attribution records alongside this one. Nothing downloaded or
embedded for this work beyond the material already in the shipped game. General
ideas from [Unity HDRP’s local foam surfaces](https://unity.com/blog/engine-platform/new-hdrp-water-system-in-2022-lts-and-2023-1)
and [Epic’s separation of water lighting and absorption](https://dev.epicgames.com/documentation/unreal-engine/single-layer-water-shading-model-in-unreal-engine).
No code or assets from either engine, no private reference frames included.
