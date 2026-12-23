# Cloud Ridge geological and vegetation scenery study: source attributions

## Elevation: ©swisstopo
Federal Office of Topography swisstopo, *swissALTI3D*, dated 2019, downloaded as four fixed 2 metre Cloud Optimized GeoTIFF tiles, 1 km² per tile, LV95 / EPSG:2056, vertical reference LN02 / EPSG:5728. This is not a real navigable map; Swiss terrain patches are rescaled and blended into a fictional site's visual buffer.
- Product information: https://www.swisstopo.admin.ch/en/height-model-swissalti3d
- Open Government Data terms: https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices . Free processing, redistribution and commercial use with source indication under these terms. This is not attributed as Creative Commons; the required ©swisstopo credit is retained.
- Official catalog: https://data.geo.admin.ch/api/stac/v1/collections/ch.swisstopo.swissalti3d
- Fixed tile IDs: swissalti3d_2019_2576-1161, swissalti3d_2019_2576-1162, swissalti3d_2019_2577-1161, swissalti3d_2019_2577-1162 (each `_2_2056_5728.tif`). Fixed source SHA-256, in same order:
  - `ca016a4b86fadae09cde2ab6be1f8c01e946b79716d8054dad86d5fb7e2e27e1`
  - `0074c8e9153047fcfde9ea45ceb6e286d0df38d9762ac204653ff0ce8b68847b`
  - `b36582f84a3e19d125acc7d47506016ea29566028cf467f96c44d0c1d57d8b59`
  - `839a5e6ae57765cf6402d03cf0495d433a22e3089ce68adbd68ab19520f9ff30`
- Changes: averaged into a 512x512 inspection grid; smoothed with a 1.2-grid-cell Gaussian; extracted two distinct elevation profiles and quantized the derived values at 1/16 metre. Fit is limited to rendering outside the original physical supports, hull-accessible bed and aircraft envelope. The reservoir level, roads, collision, marker coordinates, player dynamics and original water shader are unchanged. No claim that trees mark surveyed species or locations.

## Firs and rock: Poly Haven CC0
- *Fir Sapling*, by Rico Cilliers (modelling) and Rob Tuytel (photography): https://polyhaven.com/a/fir_sapling ; official source manifest https://api.polyhaven.com/files/fir_sapling . CC0 1.0 per https://polyhaven.com/license .
- Used the real original 1K glTF geometry and textures; three original shapes are normalized to the same reference height and reduced in Blender. Material layers and original twig/branch silhouettes remain separate. Site rotations, stature and layout are fictional. The two mesh LODs are instantiated by distance; no new game collision bodies for those trees.
- Reuses the project's existing *Rock Face 02*, Dario Barresi, processed by Rico Cilliers: https://polyhaven.com/a/rock_face_02 ; same CC0 terms. Its base colour, roughness and normal maps are routed to a selected portion of the unaltered steep terrain triangles, and its existing scanned outcrop meshes stay in the authored scene. No new texture or third-party image download is needed for the rock.
