# V-124

The lens looks down −Z. The monitor opens on the operator's left. Its rotation
axis passes through (−31.7, 0, −29) mm and is parallel to Y. The game animates
the panel and the glass together. The final texture tile is a mask for the
recording indicator and battery. The scene image is supplied at runtime.

The GLB contains the close model (9,436 triangles) and the distant model
(3,040 triangles). Both use the same embedded color, packed occlusion / roughness /
metallic and normal maps. The five material channels are combined into one
indexed draw per camera by the game.

## Rebuilding from the repository root

Use Node.js, Python with NumPy and Pillow, and Windows Arial and Arial Narrow.
Install the validator in art/emf if it is missing.

```sh
npm install --prefix art/emf
python art/camera/finish.py
node art/camera/pack.mjs
```

To create the optional packed Blender file from the GLB, run
`blender -b --factory-startup --python-exit-code 1 --python art/camera/blend.py`.
Rotate the LCD around its local Z axis from 0 to 90 degrees to close it.
The game uses the GLB directly.

Run `node camera-test.cjs` with the project's browser test dependencies for
the pickup, hinge, live display, interference, tripod, video station and a
simulated teammate. The captured JPEGs stay local.
