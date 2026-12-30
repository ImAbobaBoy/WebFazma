# Folio

The production GLB contains two mesh poses in millimetre-derived coordinates.
Scene 0 is the closed notebook. Scene 1 is the open spread. The ink appears
only on the top leaf. The two states of that leaf occupy corresponding UV
regions half an atlas apart. The game selects the pose using the item's setup
flag and develops the ink over two seconds from the shared writing timestamp.

The original illustration in ink.png was generated for this item. It is
baked into the albedo alongside the procedural binding and paper. Only
the packed GLB is served to clients.

Run from the repository root with Node.js, Python, NumPy and Pillow.
Install the shared validator with `npm install --prefix art/emf` if needed.

```sh
python art/book/finish.py
node art/book/pack.mjs
blender -b --factory-startup --python-exit-code 1 --python art/book/blend.py
node book-test.cjs
```

The optional Blender step produces Folio.blend with packed textures and
separate closed, blank and marked scenes. The browser test uses the project's
test browser, positions the ghost beside the deployed notebook and controls
its next random choice to exercise the writing action.
