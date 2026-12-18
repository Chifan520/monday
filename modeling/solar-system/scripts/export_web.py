"""Export a saved SolarSystem or SmallWorlds atlas without modifying its source."""
import sys
from pathlib import Path
import base64
import tempfile
import bpy
from mathutils import Matrix


def clouds_to_color(mat):
    """Route grayscale cloud map to opaque Base Color so glTF embeds JPEG instead of RGBA PNG."""
    tree = mat.node_tree
    bsdf = tree.nodes['Principled BSDF']
    tex = next(n for n in tree.nodes if n.type == 'TEX_IMAGE')
    for link in list(bsdf.inputs['Alpha'].links):
        tree.links.remove(link)
    tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    mat.surface_render_method = 'DITHERED'


def small_world_layers(group):
    """Bake a single low atlas plus five distinct, decimated silhouettes.

    Access the packed albedo, not a second set of source maps. The atlas
    layout travels in the glTF extras so the web app needs no tile list.
    """
    import numpy as np
    with bpy.data.libraries.load(str(ROOT/'SmallWorlds.blend'), link=False) as (source, targets):
        targets.objects = sorted(source.collections)
    objects = targets.objects
    if len(objects) != 15 or any(obj is None for obj in objects):
        raise ValueError('SmallWorlds.blend must have fifteen named collections and meshes.')
    image = bpy.data.images.new('Minor worlds', 1024, 512, alpha=False)
    pixels = np.zeros((512, 1024, 4), dtype='f')
    for i, obj in enumerate(objects):
        bsdf = obj.active_material.node_tree.nodes['Principled BSDF']
        small = bsdf.inputs['Base Color'].links[0].from_node.image.copy()
        small.scale(248, 120)
        # Four pixels of wrapped padding horizontally and polar padding vertically.
        tile = np.array(small.pixels[:], dtype='f').reshape(120, 248, 4)
        x, y = i%4*256, (3-i//4)*128
        tile = np.pad(tile, ((0, 0), (4, 4), (0, 0)), mode='wrap')
        pixels[y:y+128, x:x+256] = np.pad(tile, ((4, 4), (0, 0), (0, 0)), mode='edge')
        bpy.data.images.remove(small)
    image.pixels.foreach_set(pixels.ravel())
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp)/'minor_atlas.jpg'
        image.filepath_raw = str(dest)
        image.file_format = 'JPEG'
        image.save(quality=89)
        packed = bpy.data.images.load(str(dest))
        packed.pack()
    mat = bpy.data.materials.new('Minor worlds')
    tree = mat.node_tree
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = packed
    tree.links.new(tex.outputs['Color'], tree.nodes['Principled BSDF'].inputs['Base Color'])
    tiles = ' '.join(obj.name for obj in objects)
    for obj in objects:
        if obj.name not in ('phobos', 'deimos', 'halley', 'hale-bopp', '67p'):
            continue
        low = bpy.data.objects.new(obj.name+'_low', obj.data.copy())
        low.data.materials.clear()
        low.data.materials.append(mat)
        group.objects.link(low)
        # Keep real silhouette differences down to a few pixels on the sky map.
        low.modifiers.new('Overview', 'DECIMATE').ratio = .009
        graph = bpy.context.evaluated_depsgraph_get()
        low.data = bpy.data.meshes.new_from_object(low.evaluated_get(graph))
        low.modifiers.clear()
        low['tiles'] = tiles


def overview_layers(group):
    """Derive light-weight copies from the saved detail layers in memory only."""
    def downsample(image):
        small = image.copy()
        small.scale(256, 128)
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / 'small.jpg'
            small.filepath_raw = str(dest)
            small.file_format = 'JPEG'
            small.save(quality=88)
            jpg = bpy.data.images.load(str(dest))
            jpg.name = image.name + '_low'
            jpg.pack()
        bpy.data.images.remove(small)
        return jpg

    # Reuse the low globe's UVs. Keep the cloud mask independent of the ground
    # and carry the matching night map in the standard glTF emissive slot.
    earth = group.objects['earth_low']
    if 'clouds_low' not in group.objects:
        clouds = bpy.data.objects.new('clouds_low', earth.data.copy())
        clouds.data.transform(Matrix.Scale(1.009, 4))
        clouds.active_material = bpy.data.objects['clouds'].active_material.copy()
        for node in clouds.active_material.node_tree.nodes:
            if node.type == 'TEX_IMAGE':
                node.image = downsample(node.image)
        clouds_to_color(clouds.active_material)
        group.objects.link(clouds)
    clouds_to_color(bpy.data.objects['clouds'].active_material)

    tree = earth.active_material.node_tree
    emission = tree.nodes['Principled BSDF'].inputs['Emission Color']
    if not emission.is_linked:
        source = bpy.data.objects['earth'].active_material.node_tree
        night = source.nodes['Principled BSDF'].inputs['Emission Color'].links[0].from_node
        node = tree.nodes.new('ShaderNodeTexImage')
        node.image = downsample(night.image)
        tree.links.new(node.outputs['Color'], emission)
        tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .45

    # Decimate the rest mesh, never the animated pose at the saved playhead.
    if 'prominences_low' not in group.objects:
        arcs = bpy.data.objects.new('prominences_low', bpy.data.objects['prominences'].data)
        group.objects.link(arcs)
        arcs.modifiers.new('Overview', 'DECIMATE').ratio = .22
        graph = bpy.context.evaluated_depsgraph_get()
        arcs.data = bpy.data.meshes.new_from_object(arcs.evaluated_get(graph))
        arcs.modifiers.clear()


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'exports'
OUT.mkdir(exist_ok=True)
web = Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv else None
if web:
    web.mkdir(exist_ok=True,parents=True)

scene = bpy.context.scene
for c in scene.collection.children:
    c.hide_viewport = False
    c.hide_render = False
bpy.context.view_layer.update()
main_atlas = 'overview' in scene.collection.children
if main_atlas:
    overview_layers(scene.collection.children['overview'])
    small_world_layers(scene.collection.children['overview'])
bpy.context.view_layer.update()
for group in scene.collection.children:
    if '--overview-only' in sys.argv and group.name != 'overview':
        continue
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
        export_extras=group.name == 'overview',
        export_copyright=('Planet maps: Solar System Scope, CC BY 4.0; https://www.solarsystemscope.com/textures/'
                          if main_atlas else 'monday / procedural geological illustration'))
    if web:
        # One payload per LOD. Script transport works from file:// without an HTTP server.
        data=base64.b64encode(dest.read_bytes()).decode('ascii')
        script = f'SolarAssets.receive("{group.name}", "{data}");\n'
        (web/(dest.name+'.js')).write_text(script,encoding='ascii')
    print(group.name, dest.stat().st_size)
