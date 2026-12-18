"""Create a separate, packed Blender source scene for the 15 new portraits.
Run only in a clean background session. Does not touch SolarSystem.blend.
"""
import math
from pathlib import Path
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from terrain import COMETS, PALETTES, Terrain, H, W

ROOT = Path(__file__).resolve().parents[1]


def packed(name, data, directory, normal=False):
    # The numerical albedo already uses display-space colours. Write both maps
    # without a view transform, then tag the packed image according to its use.
    img = bpy.data.images.new(name, W, H, alpha=False, float_buffer=True, is_data=True)
    pixels = np.ones((H, W, 4), dtype='f')
    pixels[:, :, :3] = np.clip(data[::-1], 0, 1)
    img.pixels.foreach_set(pixels.ravel())
    dest = Path(directory) / (name + '.jpg')
    img.file_format = 'JPEG'
    img.filepath_raw = str(dest)
    img.save(quality=93 if normal else 94)
    bpy.data.images.remove(img)
    tex = bpy.data.images.load(str(dest))
    tex.colorspace_settings.name = 'Non-Color' if normal else 'sRGB'
    tex.pack()
    tex.filepath = '//textures/small-worlds/' + dest.name
    return tex


def material(surface):
    name = surface.key
    mat = bpy.data.materials.new(name + ' · terrain')
    tree = mat.node_tree
    shader = tree.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = .94
    with tempfile.TemporaryDirectory() as directory:
        source = tree.nodes.new('ShaderNodeTexImage')
        source.image = packed(name, surface.albedo, directory)
        source.location = -700, 340
        tree.links.new(source.outputs['Color'], shader.inputs['Base Color'])
        if name != 'titan':
            slopes = tree.nodes.new('ShaderNodeTexImage')
            slopes.image = packed(name+'_slopes', surface.normals(), directory, True)
            slopes.location = -700, -40
            normal = tree.nodes.new('ShaderNodeNormalMap')
            normal.location = -340, -40
            tree.links.new(slopes.outputs['Color'], normal.inputs['Color'])
            tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
    return mat


def sculpt(surface):
    """Sculpt a continuous shell. Weld both poles and share a single UV seam."""
    key = surface.key
    detailed = key in COMETS or key in ('phobos', 'deimos', 'mimas')
    nx, ny = (160, 96) if detailed else (128, 72)
    v, u = np.mgrid[0:ny+1, 0:nx]
    lat, lon = math.pi*(.5-v/ny), 2*math.pi*(u/nx-.5)
    x, y, z = np.cos(lat)*np.sin(lon), np.sin(lat), np.cos(lat)*np.cos(lon)
    # Low-frequency relief belongs to the silhouette, fine relief to the normal map.
    samples = np.zeros_like(lat)
    for i in (-4, -1, 1, 4):
        for j in (-4, -1, 1, 4):
            samples += surface.height[(v*H//ny+i).clip(0, H-1), (u*W//nx+j) % W]/16
    rough = samples*(.007 if key in COMETS else .0045 if detailed else .00062)
    if key == 'phobos':
        x, y, z = 1.12*x, .82*y+.045*x*z, .92*z+.065*x
        rough += .045*np.sin(5*x+2*y)*np.cos(3*z-y)
    elif key == 'deimos':
        x, y, z = 1.16*x+.08*z*y, .82*y+.078*x, .89*z-.05*x*y
        rough += .036*np.cos(5*y+2*x)*np.sin(3*z-x)
    elif key == 'halley':
        # Elongated with a shallow saddle, broad blunt end, asymmetric underside.
        x, y, z = 1.23*x, .67*y+.086*np.cos(4*x), .63*z
        rough += .072*np.sin(4*x+2*y)*np.cos(3*z)
    elif key == 'hale-bopp':
        # Interpretative shape. No spacecraft-resolved surface for this nucleus.
        x, y, z = 1.03*x+.13*y, .89*y-.10*z, .88*z
        rough += .071*np.sin(4*z+2*x)*np.cos(5*y-3*x)
    elif key == '67p':
        # Shape the lobes on either side of the narrow neck. Offset their centres
        # in both Y and Z so the silhouette remains distinctive in profile.
        waist = 1-.59*np.exp(-((x+.174)*4.4)**2)
        profile = (.77+.115*x)*waist
        y = y*profile - .233*np.tanh((x+.14)*5)+.059*np.cos(7*x)
        z = z*profile*.91 + .116*np.tanh((x+.16)*5)
        x = x*1.19+.025*y*z
        rough += .037*np.sin(6*y+2*x)*np.cos(5*z-x)
    elif key == 'mimas':
        y *= .94
    vertices = np.stack((x, -z, y), axis=-1)*(1+rough[:, :, None])
    vertices[0] = vertices[0].mean(axis=0)
    vertices[-1] = vertices[-1].mean(axis=0)
    if detailed and key != 'mimas':
        vertices *= 1.08 / np.linalg.norm(vertices, axis=2).max()
    coords = np.vstack((vertices[0, 0], vertices[1:-1].reshape(-1, 3), vertices[-1, 0]))

    def index(i, j):
        if j == 0:
            return 0
        if j == ny:
            return len(coords)-1
        return 1 + (j-1)*nx + i % nx

    faces, uvs = [], []
    for j in range(ny):
        for i in range(nx):
            cell = [(i,j), (i,j+1), (i+1,j+1), (i+1,j)]
            if j == 0:
                cell.pop()
            if j == ny-1:
                cell.pop(2)
            faces.append(tuple(index(a,b) for a,b in cell))
            for a,b in cell:
                uvs.extend(((a if 0<b<ny else i+.5)/nx, 1-b/ny))
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata(coords.tolist(), [], faces, shade_flat=False)
    mesh.uv_layers.new().data.foreach_set('uv', np.array(uvs, dtype='f'))
    mesh.update()
    return mesh


def lightbox(scene):
    """F12 gives an orthographic, labelled contact sheet without browser effects.
    Camera, lights and labels live on the root, outside the GLB collections.
    """
    def add(name, data, point):
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = point
        obj.hide_set(True)
        return obj

    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 1
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1900, 1160
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new('Space')
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.001, .003, .008, 1)
    cam = bpy.data.cameras.new('Overview')
    cam.type = 'ORTHO'
    cam.ortho_scale = 13.85
    scene.camera = add('Overview', cam, (0, -19, -.09))
    scene.camera.rotation_euler.x = math.pi/2
    for name, direction, energy, colour in [
        ('Sunlight', (-.83, -1, .55), 4.6, (1, .97, .93)),
        ('Bounce', (.78, -.65, -.18), .4, (.67, .76, 1)),
        ('Rim', (.83, .9, .34), 2.1, (.67, .81, 1))
    ]:
        lamp = bpy.data.lights.new(name, 'SUN')
        lamp.energy = energy
        lamp.angle = .125
        lamp.color = colour
        obj = add(name, lamp, Vector(direction)*8)
        obj.rotation_euler = (-Vector(direction)).to_track_quat('-Z','Y').to_euler()
    ink = bpy.data.materials.new('Captions')
    shader = ink.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (0,0,0,1)
    shader.inputs['Emission Color'].default_value = (.32,.52,.68,1)
    shader.inputs['Emission Strength'].default_value = 1
    for name in PALETTES:
        curve = bpy.data.curves.new(name+' ID', type='FONT')
        curve.body = name.upper()
        curve.align_x = 'CENTER'
        curve.size = .137
        curve.space_character = 1.38
        curve.materials.append(ink)
        point = bpy.data.objects[name].location + Vector((0, -1.4, -1.26))
        tag = add(name+' ID', curve, point)
        tag.rotation_euler.x = math.pi/2
        tag.visible_shadow = False


def build(path):
    if not bpy.app.background or bpy.data.filepath or path.exists():
        raise RuntimeError('Use a clean background process and an unused output path.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for i, name in enumerate(PALETTES):
        print('Building', name, flush=True)
        surface = Terrain(name)
        obj = bpy.data.objects.new(name, sculpt(surface))
        obj.data.materials.append(material(surface))
        group = bpy.data.collections.new(name)
        scene.collection.children.link(group)
        group.objects.link(obj)
        obj.location = (2.7*(i%5-2), 0, 2.7*(1-i//5))
    lightbox(scene)
    # Atlas preview in the source file. The browser exports only the collections.
    for space in (a.spaces.active for a in bpy.context.screen.areas if a.type == 'VIEW_3D'):
        space.shading.color_type = 'TEXTURE'
        space.region_3d.view_distance = 14
        space.region_3d.view_rotation = (2**-.5,2**-.5,0,0)
        space.region_3d.view_perspective = 'ORTHO'
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)


if __name__ == '__main__':
    path = ROOT/'SmallWorlds.blend'
    if '--' in sys.argv:
        path = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    build(path)
