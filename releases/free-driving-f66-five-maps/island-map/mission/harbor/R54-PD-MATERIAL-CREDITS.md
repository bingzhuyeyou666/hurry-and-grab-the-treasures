# R54: original PD approach, handling pad and parked freight
Old R53 true driving proves that a red decorative box crossed the PD safety
rail and occupied the authentic available travel space. It was art, not a
physical obstacle; no playable road, collision, dock threshold, two cranes,
retained barriers, runway, voyage or camera is altered. The crane quay's
existing top mesh now changes surface where the work shifts from public
asphalt to concrete handling slabs. Cargo uses fitted real corner and door
geometry on the existing deck instead of featureless colored boxes.
The prior R24 water wall, R38 retaining/curb structure and R50 wooden landing
are untouched. The existing R53 city shadow remains unchanged; no second AO
effect, fullscreen grading or additional scene traversal.

- Source: [20 ft Shipping Container, v1 LOD2, tevy.dev](https://tevy.dev/models/shipping-container-20ft)
  under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Official pinned
  v1 SHA-256 `f6c819cd319d2893df7c89ff7fe6d756a8f47e63d76b6aaaa51647a77b040d66`.
  This pack derives from the portable R44 PNG variant included unchanged,
  SHA-256 `cfea25300a000258d49e236667eaaaed98556dcfd9747aceb5a513d01b92c91a`.
  Actual 664 triangles, source UVs and embedded low-color texture. Authoring
  changes: re-fit dimensions, place correctly, quantize at 16-bit, tint
  the original matte/light-weathered paint to working-port colors.
- Terminal slab uses existing [Poly Haven Concrete Floor 03](https://polyhaven.com/a/concrete_floor_03),
  CC0; no extra external texture requests. Previously cited Matterfield and
  Rob Tuytel source/paver sample; original scans and credits preserved.
- [Port of Los Angeles, Pier 400](https://portoflosangeles.org/references/2024-news-releases/news_071024_pier_400_expansion)
  and [official quay aerial view](https://portoflosangeles.org/business/terminals/container/apm-terminals-pacific),
  [PIANC terminal pavement guide](https://www.pianc.org/publication/design-and-maintenance-of-container-terminal-pavements/),
  and [Epic Physically Based Materials](https://dev.epicgames.com/documentation/en-us/unreal-engine/physically-based-materials-in-unreal-engine),
  inspiration and physical references only. No site imagery, company marks or
  private video frames are incorporated.
- Reproduce new geometry and atlas from shipped source with
  `node tools/r54-quay/bake-crate.mjs`. Cargo is part of the single existing
  quay mesh including its already optional small reflection proxy; no new pass.
