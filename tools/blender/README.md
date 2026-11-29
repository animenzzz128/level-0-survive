# Blender build scripts

Every 3D model in `public/assets/models/` is built by a script here, so the scripts are the source and the `.glb`
files are build output. What each model must contain is in
[docs/design/art/model-contract.md](../../docs/design/art/model-contract.md); what it should look like is in the
[art bible](../../docs/design/art/art-bible.md) and its [concepts](../../docs/design/art/concepts/README.md).

Blender 4.5 LTS. On Windows:

```bash
BLENDER="/c/Program Files/Blender Foundation/Blender 4.5/blender.exe"
"$BLENDER" --background --factory-startup --python tools/blender/build_props.py
"$BLENDER" --background --factory-startup --python tools/blender/inspect_glb.py -- public/assets/models/props.glb
node tools/compress_models.mjs props
```

The last step compresses the file the game ships:
- Meshopt for geometry, morph targets and animation;
- WebP for textures.

It runs glTF Transform through npx, so there is nothing to install. Run it last: Blender's importer, and so
`inspect_glb.py`, can't read a compressed file. It skips files that are already compressed, and writes the shipped
size into the report as `bytes_compressed`.

| Script | Output |
|---|---|
| `build_props.py` | `props.glb`: pickups, furniture, doors, exit door, troffer, landmarks, decor |
| `build_skin_stealer_scan.py` | `ent_skin_stealer.glb` (v2): the Hunyuan3D scan in `sources/` fitted to the rig, painted from the concept views |
| `build_skin_stealer.py` | the v1 Skin-Stealer, all from primitives. Still the source of its rig, clips, stolen-face mask and bottle, which `build_skin_stealer_scan.py` imports; run on its own, it writes the v1 model over v2 |
| `build_howler_scan.py` | `ent_howler.glb` (v2): the Hunyuan3D scan fitted to the rig, painted from the concept views |
| `build_howler.py` | the v1 Howler, all from primitives. Still the source of its rig, clips and sockets, which `build_howler_scan.py` imports; run on its own, it writes the v1 model over v2 |
| `build_smiler_scan.py` | `ent_smiler.glb` (v2): the Hunyuan3D scan fitted to the rig, with the v1 glowing face |
| `build_smiler.py` | the v1 Smiler, all from primitives. Still the source of its rig, clips, sockets and face mesh, which `build_smiler_scan.py` imports; run on its own, it writes the v1 model over v2 |
| `build_viewmodel.py` | `vm_pistol.glb` |

- `sources/`: scan meshes from an image-to-3D model, made by `tools/hunyuan/generate.py`; how and under which
  licence is in [tools/hunyuan/README.md](../hunyuan/README.md).
- `common.py`: scene reset, materials, generated textures, sockets, export, preview render.
- `inspect_glb.py`: re-imports a `.glb` and writes `reports/<name>.json` (nodes, triangles, materials, bones, clips,
  bounds) to check against the contract.
- `previews/`: one render per model for review.

Like all art in this repository, the scripts' output is CC BY-SA 3.0 and the scripts themselves are GPL-3.0-or-later
(see `CREDITS.md`).
