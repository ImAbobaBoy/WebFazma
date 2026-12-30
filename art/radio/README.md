# Tesseron TR-204

The game loads `web/assets/tr-204.glb`. The two scenes share a 2048 px colour atlas and 1024 px normal and ORM maps. The 168 × 94 × 58 mm enclosure measurements include the rubber feet and exclude controls, raised handle and aerial. The front drawing sets the direction of the aerial.

## Build from the repository root

1. Install the authoring dependencies with `npm ci --prefix art/emf`. The packer shares the existing glTF validator.
2. Run `python art/radio/finish.py` with NumPy, Pillow and Windows Arial and Arial Narrow fonts installed.
3. Run `node art/radio/pack.mjs` to build both meshes, validate the result and write the game asset.
4. Optionally run `blender --background --factory-startup --python art/radio/blend.py` to import the two scenes into a packed Blender file.
5. Run `node radio-test.cjs` with the game test dependencies installed for captures in Edge.

In the glTF material extras, channel 0 selects the housing, 1 the tuning glass, 2 the power switch and 3 the pilot lamp. The game shader in `web/emf.mjs` draws the moving needle and lights using the individual item's timing. The Blender import shows the unpowered materials.
