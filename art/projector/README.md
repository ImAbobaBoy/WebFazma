# L-96

The 96 × 82 mm case is modelled in millimetres. Deployed height is 98.34 mm.
The side LEDs and forward foot extend past the case. The GLB contains the
standing and folded poses, each with a common vertex stream for the housing,
lens and indicator. The runtime binds one material and one mesh per unit.
The projected spots use one instanced draw per active unit.

The 2K color atlas, 1K normal map and 1K occlusion / roughness / metallic
atlas are embedded in the GLB. The game controls the beam and lens in
web/projector.mjs and web/emf.mjs. The Blender file also has a separate
powered scene with emission for material preview.

## Rebuild

Run from the repository root with Node.js, Python, NumPy and Pillow. The shared
validator comes from `npm install --prefix art/emf`. The Blender step is optional.

```sh
python art/projector/finish.py
node art/projector/pack.mjs
blender -b --factory-startup --python-exit-code 1 --python art/projector/blend.py
node projector-test.cjs
```

The browser test drives a solo session with deterministic timing. It checks
placement, loss of power during interference, pickup, drop, a controlled
ghost passage, door occlusion and a simulated teammate.
