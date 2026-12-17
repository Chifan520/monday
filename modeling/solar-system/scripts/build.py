"""Build the editable, packed solar atlas with Blender 5.3 in factory/background mode."""
import math
import random
import sys
from pathlib import Path
from runpy import run_path
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "SolarSystem.blend"
CACHE = ROOT / ".cache"
CACHE.mkdir(exist_ok=True)
if SOURCE.exists() and "--replace" not in sys.argv:
    raise RuntimeError("Source exists. Export edits with export_web.py or explicitly pass -- --replace.")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Solar atlas"
rng = random.Random(730)
TAU = 2 * math.pi

def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def make(name, verts, faces, uvs, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if uvs:
        layer = mesh.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", np.asarray(uvs, dtype='f').ravel())
    for p in mesh.polygons:
        p.use_smooth = True
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    group.objects.link(obj)
    return obj

def image(key, small=False):
    ext = "png" if key == "saturn_ring_alpha" else "tif" if key.endswith("_map") else "jpg"
    path = ROOT / "textures" / f"2k_{key}.{ext}"
    if small and ext == "jpg":
        size = 512 if key in ("sun", "earth_daymap", "jupiter") else 256
        dest = CACHE / (key + ".jpg")
        temp = bpy.data.images.load(str(path))
        temp.scale(size, size//2)
        temp.filepath_raw = str(dest)
        temp.file_format = 'JPEG'
        temp.save(quality=88)
        bpy.data.images.remove(temp)
        path = dest
    im = bpy.data.images.load(str(path), check_existing=True)
    if key.endswith("_map"):
        im.colorspace_settings.name = 'Non-Color'
    return im

def material(key, tex=None, small=False):
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    p = nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value = .82
    def texture(name, y=200):
        node = nodes.new("ShaderNodeTexImage")
        node.image = image(name, small)
        node.location = (-850, y)
        return node
    if not tex:
        p.inputs["Base Color"].default_value = (.19,.15,.12,1)
        if key.startswith("prominence"):
            p.inputs["Emission Color"].default_value = (1,.115,.008,1)
            p.inputs["Emission Strength"].default_value = 3
        return mat
    albedo = texture(tex)
    link(albedo.outputs[0], p.inputs["Base Color"])
    if tex == "saturn_ring_alpha":
        link(albedo.outputs["Alpha"], p.inputs["Alpha"])
        mat.surface_render_method = 'BLENDED'
    if tex == "earth_clouds":
        p.inputs["Base Color"].default_value = (1,1,1,1)
        link(albedo.outputs[0], p.inputs["Alpha"])
        mat.surface_render_method = 'BLENDED'
    if tex == "sun":
        link(albedo.outputs[0], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = 1.04
    if tex == "earth_daymap" and not small:
        # Night lights and normals travel with the high-res glTF as standard PBR slots.
        link(texture("earth_nightmap", -120).outputs[0], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = .45
        normal = nodes.new('ShaderNodeNormalMap')
        normal.location = (-470, -500)
        link(texture("earth_normal_map",-460).outputs[0], normal.inputs["Color"])
        link(normal.outputs[0], p.inputs["Normal"])
        inv = nodes.new('ShaderNodeInvert')
        inv.location = (-460,-800)
        inv.inputs['Fac'].default_value = .8
        link(texture("earth_specular_map",-780).outputs[0], inv.inputs["Color"])
        link(inv.outputs[0],p.inputs["Roughness"])
    return mat

def globe(key, mat, segments, polar=1, radius=1, relief=0):
    # Split the UV seam in loop data only. The poles are single shared vertices.
    n, m = segments, segments//2
    u, v = np.meshgrid(np.arange(n)/n, np.arange(1,m)/m)
    lon, lat = TAU*(u-.5), math.pi*(v-.5)
    vertices = np.stack((np.sin(lon)*np.cos(lat), -np.cos(lon)*np.cos(lat), np.sin(lat)), axis=-1)
    if relief:
        # Illustrative, deterministic uplift and crater rims. These are not a height survey.
        x,y,z = vertices.transpose(2,0,1)
        h = (.28*np.sin(12*x+3*np.sin(6*z))*np.cos(15*y-3*z) +
             .12*np.sin(27*z-4*x)*np.cos(35*x+12*y) + .08*np.cos(56*y+9*z))
        if key in ("moon","mercury"):
            for i in range(150):
                a, s = rng.uniform(0,TAU), rng.uniform(-1,1)
                c = math.sqrt(1-s*s)
                d = np.sqrt(np.maximum(0,2-2*(x*c*math.cos(a)+y*c*math.sin(a)+z*s)))/rng.uniform(.024,.095)
                h += .45*np.exp(-((d-1)*5)**2) - .66*np.exp(-(d*1.5)**2)
        if key == 'mars':
            h += .8*np.exp(-((u-.13)**2+(v-.60)**2)*1300)
        vertices *= 1 + (relief*h)[:,:,None]
    vertices[:,:,2] *= polar
    vtx = [(0,0,-radius*polar)] + (radius*vertices.reshape(-1,3)).tolist() + [(0,0,radius*polar)]
    faces, uv = [], []
    def idx(i,j):
        if j==0: return 0
        if j==m: return len(vtx)-1
        return 1+(j-1)*n+(i%n)
    for j in range(m):
        for i in range(n):
            a, b, c, d = idx(i,j), idx(i+1,j), idx(i+1,j+1), idx(i,j+1)
            l, r, bot, top = i/n, (i+1)/n, j/m, (j+1)/m
            if j == 0:
                faces.append((a,c,d))
                uv.extend([((l+r)/2,bot),(r,top),(l,top)])
            elif j == m-1:
                faces.append((a,b,c))
                uv.extend([(l,bot),(r,bot),((l+r)/2,top)])
            else:
                faces.append((a,b,c,d))
                uv.extend([(l,bot),(r,bot),(r,top),(l,top)])
    return make(key,vtx,faces,uv,mat)

def rings(name, small):
    # Separate translucent bands, with a true gap between the B and A rings.
    verts, faces, uv = [], [], []
    n = 96 if small else 320
    for u0,u1 in [(0,.31),(.31,.683),(.704,.934),(.94,.983)]:
        base = len(verts)
        for i in range(n):
            a=TAU*i/n
            for u in (u0,u1):
                r = 1.17 + u*1.2
                verts.append((r*math.cos(a),r*math.sin(a),0))
        for i in range(n):
            a,b = base+2*i,base+2*((i+1)%n)
            faces.append((a,a+1,b+1,b))
            uv.extend([(u0,.2),(u1,.2),(u1,.8),(u0,.8)])
    return make(name,verts,faces,uv,material(name,"saturn_ring_alpha"))

def prominences(name):
    # A bundle of tapering magnetic arcs rooted in the photosphere, joined for one draw.
    verts, faces = [], []
    for i in range(32):
        a,lat = TAU*i/32, rng.uniform(-1.31,1.31)
        up = Vector((math.sin(a)*math.cos(lat),-math.cos(a)*math.cos(lat),math.sin(lat)))
        tt = Vector((math.cos(a),math.sin(a),0))
        bb = up.cross(tt)
        height = rng.uniform(.024,.125)
        for strand in range(3):
            base = len(verts)
            for j in range(17):
                t = math.pi*j/16
                h = .989+height*math.sin(t)*(1-.11*strand)
                path = h*up+height*(.56*math.cos(t)+.29*math.sin(t))*tt+.006*strand*bb
                normal = math.sin(t)*up+math.cos(t)*tt
                for k in range(4):
                    verts.append(path+(.0013+.0008*math.cos(t)**2)*(normal*math.cos(k*TAU/4)+bb*math.sin(k*TAU/4)))
                if j:
                    for k in range(4):
                        p,q = base+4*(j-1)+k,base+4*(j-1)+(k+1)%4
                        faces.append((p,p+4,q+4,q))
    return make(name,verts,faces,[],material(name))
# collection, map, polar ratio, relief, position (art-directed for the contact sheet), scale
bodies = {
    'sun': ('sun',1,0,(-9.5,0,0),2.6),
    'mercury': ('mercury',1,.009,(-5.5,0,1.6),.65),
    'venus': ('venus_atmosphere',1,0,(-2.7,0,1.6),.92),
    'earth': ('earth_daymap',.997,0,(.3,0,1.6),1),
    'moon': ('moon',1,.011,(2.0,0,1.6),.39),
    'mars': ('mars',.994,.008,(4.1,0,1.6),.81),
    'jupiter': ('jupiter',.935,0,(-4.1,0,-1.55),1.67),
    'saturn': ('saturn',.902,0,(1.0,0,-1.55),1.23),
    'uranus': ('uranus',.977,0,(7.25,0,1.6),1.04),
    'neptune': ('neptune',.983,0,(6.5,0,-1.55),1.0)
}
for small in (True, False):
    suffix = '_low' if small else ''
    if small:
        group = collection('overview')
    for key,(tex,ratio,strength,pos,scale) in bodies.items():
        if not small:
            group = collection(key)
        name = key + suffix
        segs = (48 if key=='sun' else 32 if key in ('saturn','jupiter') else 24) if small else 128
        obj = globe(name,material(name,tex,small),segs,ratio,relief=0 if small else strength)
        parts = [obj]
        if key=='saturn':
            parts.append(rings('rings' + suffix,small))
        if not small and key=='earth':
            parts.append(globe('clouds',material('clouds','earth_clouds'),96,ratio,1.009))
        if not small and key=='sun':
            parts.append(prominences('prominences'))
        for part in parts:
            part.location = pos
            part.scale = (scale,)*3
            if key == 'saturn':
                part.rotation_euler = (math.radians(19),math.radians(-22),0)
            if key == 'earth':
                part.rotation_euler = (.12,.31,-1.58)
    if small:
        for i in range(3):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
            rock = bpy.context.object
            for c in list(rock.users_collection): c.objects.unlink(rock)
            group.objects.link(rock)
            rock.name = f'rock{i}'
            rock.data.materials.append(material(rock.name))
            for pt in rock.data.vertices:
                pt.co *= rng.uniform(.82,1.12)
                pt.co.x *= (.82,1.16,.87)[i]
                pt.co.z *= (.67,.79,.96)[i]
        group.hide_render = True
        group.hide_viewport = True

# The saved scene has a camera-ready contact sheet. Export keeps each mesh in unit space.
bpy.ops.object.camera_add(location=(-1.85,-34,.35))
camera = bpy.context.object
camera.name = "Atlas · orthographic"
camera.rotation_euler = (Vector((-1.85,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 22.5
scene.camera = camera
for direction, energy, color in [((-.56,-.77,.42),4.3,(1,.96,.9)),((.58,.7,.1),2.7,(.55,.76,1)),((.44,-.50,.2),.32,(.62,.7,1))]:
    bpy.ops.object.light_add(type='SUN', location=(0,0,7))
    light = bpy.context.object
    light.rotation_euler = Vector(direction).to_track_quat('Z','Y').to_euler()
    light.data.energy = energy
    light.data.color = color
    light.data.use_shadow = False
scene.world = bpy.data.worlds.new('Deep space')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.001,.002,.008,1)
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.render.resolution_x,scene.render.resolution_y=1920,720
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath='//exports/atlas.png'
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.region_3d.view_perspective = 'CAMERA'
        view.overlay.show_overlays=False
        view.shading.type='SOLID'
        view.shading.color_type='TEXTURE'
        view.shading.light='STUDIO'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=None
run_path(str(ROOT / 'scripts' / 'animate.py'))['animate'](scene)
bpy.ops.file.pack_all()
for im in bpy.data.images:
    if im.packed_file:
        im.filepath_raw='//' + str(Path(im.filepath).relative_to(ROOT))
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE),compress=True)
