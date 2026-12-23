# White Reef plant-asset study: permission and exact inputs

The reference Halcyon code is Bill Chan’s MIT-licensed repository at
d06d15dec5c768d45397845dc627915f17f7150b, see
https://github.com/billpwchan/halcyon/blob/d06d15dec5c768d45397845dc627915f17f7150b/LICENSE .
That code licence is **not** the model licence.

The original plants are © PlantCatalog: Christmas palm (19),
https://sketchfab.com/3d-models/c8d3fe57d9d44ba08e8b828c2c00aeb6 ,
and Alexander palm (15),
https://sketchfab.com/3d-models/14b08e6a079c4c81b33a9cdcdf349338 .
Halcyon's exact pinned asset ledger records both under Creative Commons
Attribution 4.0 International:
https://github.com/billpwchan/halcyon/blob/d06d15dec5c768d45397845dc627915f17f7150b/CREDITS.md#models .
License: https://creativecommons.org/licenses/by/4.0/ . Redistribution
requires retaining this attribution, license links and description of adaptations.

Downloaded only these published anonymous files, not the archive:
- https://halcyon.billpwchan.art/assets/flora/palm_a.m.glb (Christmas palm, 909,392 B).
- https://halcyon.billpwchan.art/assets/flora/palm_d.m.glb (Alexander palm, 437,100 B).
- https://halcyon.billpwchan.art/assets/flora/palm_d.glb (desktop reference only, not in runtime).

Adaptations: Halcyon’s mobile two LOD variants were decoded offline with the
project’s installed Three.js Meshopt/Basis decoder. Four KTX2 atlases per
species were converted to PNG; texture coordinates were clipped at source
atlas repeating seams and baked to portable ordinary GLB, preserving alpha,
geometry positions/normals, and original surface image identity. Applied a
small alpha cutoff and normal strength calibration; no downloaded code,
external decoder, or new game dependency is required by the shipped GLB.
Both high and low geometry sets are editable via the separate Blender file.
The exact upstream and derived bytes are listed in their SHA-256 manifests.

Terrain reference (not imported): Halcyon’s standalone massif pipeline
scales actual Ōlomana USGS 3DEP 1 m lidar relief uniformly while preserving
slope, fills a documented lowland gap using USGS 1/3 arc-second elevation,
then blends low relief into a synthetic coastal plain. See
https://github.com/billpwchan/halcyon/blob/d06d15dec5c768d45397845dc627915f17f7150b/scripts/massif.mjs .
No downloaded terrain, gameplay heightfield, navigation rule or collider has been added.

For this game candidate, the additional near/far mapping and bank layout are
original. Twenty-five possible supplemental roots are limited to two dry
groves; keep the 56 original planted locations. At distance only the leaf
crown is baked from the real materials/geometry in fixed azimuth/elevation
stills, while the portable low-LOD **stem remains 3D** in the original game
ground. No new model colliders, paths or gameplay records.

## White Reef western dry bank (independent near-shore preview)
The existing portable two pieces of LOD1 mesh per plant species are re-instanced
at a small stand of newly surveyed dry roots on the western bank, outside the
legal car/flight envelope and inside already non-navigable dry bed. Existing
vegetation and materials retain their credits; new foliage does not use atlas
baked billboards. No new licensing terms or downloads.
