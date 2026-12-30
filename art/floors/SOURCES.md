# Station floors

Run `python art/floors/bake.py` from the project directory with NumPy, Pillow and Node installed. It reads station.mjs, packs a unique chart per zone and outputs station.webp (color), relief.webp (world normal X/Z and roughness) and charts.mjs. Commit these three together.

## Footstep sources

Kenney, [Impact Sounds](https://kenney.nl/assets/impact-sounds) and [RPG Audio](https://kenney.nl/assets/rpg-audio), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). OGG files from the [Kenney mirror](https://github.com/receptron/mulmocast-media/tree/main/soundeffects/kenney).

To rebuild the step bank, put these files in `art/floors/originals/` without subdirectories.

- RPG Audio — footstep00 through footstep09, dropLeather
- Impact Sounds — variants 000 through 004 of footstep_carpet, footstep_wood, footstep_concrete, footstep_grass, impactSoft_heavy, impactPlank_medium, impactWood_medium, impactPlate_heavy, impactMetal_heavy and impactGeneric_light

Run `node art/floors/decode.cjs` with the project test dependencies, then `python art/floors/mix.py`. The latter layers heel, sole, leather, material and short reflections. The runtime reads half-second slices from boots.wav in wood, concrete, tile, metal and earth order.
