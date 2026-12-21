# HF placed skylight, R53
Only in the original three-island first-city corridor. Uses the positions,
orientations, transformed footprint, foot and roof height of the 18 *installed*
R21 district meshes. A finite XY illumination atlas bounds the influence.
The deterministic CPU bake integrates sixteen horizontal horizons across three
receiver levels. A second directional term uses the existing sky's azimuth and
evaluates its elevation at render time; the 3 neighboring directions only set
a soft edge. This is an oriented-envelope local approximation, not a full
geometry path trace. We make no new lights, models, render passes or directives
to the other maps. The atlas is a linear data texture, not a graded screenshot.
The ground reuses its original terrain material, normal, old shadow and weather;
the town Lambert material separately attenuates direct and indirect diffuse
before the accepted R32 numerical weather path. Nothing changes the asphalt
edges, new R52 walking strips, markers, vehicles, collisions, or mission rules.

Technical references, not reused code or assets:
- [Epic CPU Lightmass](https://dev.epicgames.com/documentation/unreal-engine/cpu-lightmass-global-illumination?application_version=4.27), precomputing scene-dependent local occlusion.
- [Google Filament Materials](https://google.github.io/filament/main/materials.html), diffuse ambient access is not a multiplier for direct sun.
- [Unity lightmapping settings](https://docs.unity3d.com/es/current/Manual/LightingBakedAmbientOcclusion.html), limiting radius to preserve small contact shadows.
- Private visual target observed at 15.15, 18.20 and 22.10s; not distributed or used as source assets.

No new third-party asset. The existing district keeps its James Ray Cock /
Poly Haven CC0 author/source records. See the original coastal district sources.
