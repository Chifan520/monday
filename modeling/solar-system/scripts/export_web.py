"""Export a saved SolarSystem.blend. Does not write back to the source scene."""
import sys
from pathlib import Path
import base64
import shutil
import bpy

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'exports'
OUT.mkdir(exist_ok=True)
web = Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv else None
if web:
    web.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(ROOT/'textures/2k_stars_milky_way.jpg',web/'sky.jpg')

scene = bpy.context.scene
for c in scene.collection.children:
    c.hide_viewport = False
    c.hide_render = False
bpy.context.view_layer.update()
for group in scene.collection.children:
    bpy.ops.object.select_all(action='DESELECT')
    for part in group.objects:
        part.select_set(True)
        # Remove atlas playback only in this background process. The browser
        # animates the rest meshes on its own clock, including after a pause.
        part.animation_data_clear()
        for modifier in list(part.modifiers):
            if modifier.name.startswith("Atlas · "):
                part.modifiers.remove(modifier)
        part.location = part.rotation_euler = (0,0,0)
        part.scale = (1,1,1)
    bpy.context.view_layer.update()
    dest = OUT / f'{group.name}.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(dest),export_format='GLB', use_selection=True, export_animations=False,
        export_cameras=False,export_lights=False,export_yup=True,export_image_format='AUTO',
        export_copyright='Planet maps: Solar System Scope, CC BY 4.0; https://www.solarsystemscope.com/textures/')
    if web:
        # One payload per LOD. Script transport works from file:// without an HTTP server.
        data=base64.b64encode(dest.read_bytes()).decode('ascii')
        script = f'SolarAssets.receive("{group.name}", "{data}");\n'
        (web/(dest.name+'.js')).write_text(script,encoding='ascii')
    print(group.name, dest.stat().st_size)
