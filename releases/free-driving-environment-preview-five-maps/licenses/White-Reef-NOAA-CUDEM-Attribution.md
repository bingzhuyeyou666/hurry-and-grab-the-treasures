# White Reef landform study: NOAA NCEI CUDEM

Data credit: NOAA National Centers for Environmental Information (NCEI), *NOAA NCEI 1/9 Arc-second Digital Elevation Models (DEMs) for the Hawaiian Islands*, 2021v1. The official catalog and tile metadata describe elevations in metres relative to the local mean sea-level datum; horizontal coordinates are WGS 84. This is a stylized fit to a fictional island and not a shoreline, survey or navigation product.

- NOAA NCEI dataset metadata: https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem:299919
- Official tile metadata: https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NCEI_ninth_Topobathy_Hawaii_9428/stac/tiles/ncei19_n21x50_w157x75_2021v1.json
- GeoTIFF: https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NCEI_ninth_Topobathy_Hawaii_9428/tiles/ncei19_n21x50_w157x75_2021v1.tif
- Data license identifier: `NLPL` (No Limit Public License), as supplied in the official tile STAC metadata. NOAA disclaimer and dataset-use conditions are available through the metadata link. No NOAA endorsement is implied. The notice applies to the elevation samples, not any unrelated pictures, assets, textures or code.
- Used a WGS 84 subwindow `(-157.742, 21.376, -157.646, 21.304)`, read via HTTP ranges and resampled to 768 × 620 by GDAL. The subwindow GeoTIFF was 1,704,697 bytes, SHA-256 `55b2258b76235bc72b2383dc0a7b9198d345f5abb8dff6051b83cb42eea666cf`; V1 source description preserves SHA-256 of the original tile's STAC JSON `22924e7ed4873fdf4e49e3ecc8fb56f62ad264164db0e3f28b46e6251515a3e3`.
- Derived chips: select an offshore landform and separate all-submerged shelf from that one crop. Smooth in raster space to fit the game's coarser render grid, bilinearly sample a rescaled/rotated footprint and quantize the derived values at 1/32 m. Only White Reef visual terrain is affected. The actual road/airstrip, shoreline zero line, navigation, collision, canonical seabed, Ultra-Water depth/FFT, and chase rules still use their original data.

## 五图合并范围
只使用此官方样本的原始干岸/地形高程，保留原署名。单图样板提到的远处水下显示床和近岸湿带位移均未进入五图；原物理/渲染水深不替换。完整原样本仅由独立来源留档，不当作运行时海床。
## Separate western dry-shore composition
This adjacent study is not new NOAA data and does not alter the previously
sealed east-cape terrain. The western hills and small chalk-hued rock exposures
reuse actual portable LOD geometry Rock Face 02 (https://polyhaven.com/a/rock_face_02)
from Dario Barresi (photography) and Rico Cilliers (processing), Poly Haven
CC0 (https://polyhaven.com/license), exactly the existing valley-rock-mid.glb.
Rock relief is reshaped with the donor UV and normal map retained, seated in
the original white reef dry terrain, and does not represent a re-survey of any
real island. Shapes never enter original underwater triangles or legal driver
space, and real navigation beacons, road, actual collisions, water depth,
shoreline/water and recovery rules stay unchanged. The actual near-shore and
cast-shadow comparisons are Blender static renders with matched substitute
water and illumination, not native WebGL/FFT gameplay images. See the
separate PlantCatalog CC BY 4.0 notice for true three-dimensional palms.
