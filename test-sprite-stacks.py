"""Verify the voxel baker against a hand-stacked, unrotated reference."""
import json
import runpy
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent
baker = runpy.run_path(str(root / "build-sprite-atlases.py"))
size = baker["SIZE"]
ax, ay = baker["ANCHOR"]
radius = baker["RADIUS"]
spec = json.loads((root/"dist/assets/atlas.json").read_text(encoding="utf-8"))
count = 0
for name in ("sakuya", "tenshi"):
    volume = baker["sculpt"](name, 0, (20, 60, 120))
    for spacing in (0, 1, 2):
        reference = Image.new("RGBA", (size, size))
        for z, layer in enumerate(volume):
            reference.alpha_composite(Image.fromarray(layer), (ax-radius, ay-radius-z*spacing))
        actual = baker["project"](volume, 0, squash=1, spacing=spacing)
        assert np.array_equal(actual, reference), (name, spacing)

    with Image.open(root / "dist" / "assets" / f"{name}-attack.png") as atlas:
        cells, clips = baker["clip_layout"](name)
        assert spec["characters"][name] == clips
        assert atlas.size == (len(cells)*size, 9*size)
        count += len(cells)*9
        for row in range(9):
            for col in range(len(cells)):
                cell = atlas.crop((size*col, size*row, size*(col+1), size*(row+1)))
                left, top, right, bottom = cell.getbbox()
                assert min(left, top, size-right, size-bottom) >= 1, (name,row,col)
print(f"Verified flat composite, lift spacing, weapon clips and borders of {count} atlas cells.")
for name, modes in (("sakuya", 2), ("tenshi", 3)):
    with Image.open(root / "dist/assets" / f"{name}-movement.png") as sheet:
        assert sheet.size == (modes*8*size,8*156)
        for mode in range(modes):
            for row in range(8):
                poses = set()
                for step in range(8):
                    x, y = (mode*8+step)*size,row*156
                    sprite = sheet.crop((x,y,x+size,y+size))
                    left,top,right,bottom = sprite.getbbox()
                    assert min(left,top,size-right,size-bottom) >= 1,(name,mode,row,step)
                    assert sheet.crop((x,y+size,x+size,y+156)).getbbox()
                    poses.add(sprite.tobytes())
                assert len(poses) >= 4,(name,mode,row)
print("Verified 320 directional walking, running and mounted sprites and their leg layers.")
