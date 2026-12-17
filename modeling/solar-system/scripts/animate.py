"""Add a looping native preview to a static atlas. No file writes or frame handlers."""
import math
import bpy
from mathutils import Matrix


def animate(scene):
    # Keep transforms editable. Compose spin about the *local* pole, including
    # for the tilted Earth/cloud and Saturn/ring pairs.
    turns = {
        "sun": 1, "prominences": 1, "mercury": 1, "venus": -1,
        "earth": 1, "clouds": 2, "moon": 1, "mars": 1,
        "jupiter": 2, "saturn": 2, "rings": 2, "uranus": -1, "neptune": 1,
    }
    models = {name: scene.objects[name] for name in turns}
    if any(obj.animation_data for obj in models.values()):
        raise RuntimeError("Atlas already animated. Existing actions were left intact.")

    duration = 60 * scene.render.fps
    scene.frame_start, scene.frame_end = 1, duration
    scene.frame_set(1)

    for name, obj in models.items():
        start = obj.rotation_euler.copy()
        for i in range(121):
            angle = math.tau * turns[name] * i / 120
            rotation = start.to_matrix() @ Matrix.Rotation(angle, 3, 'Z')
            obj.rotation_euler = rotation.to_euler('XYZ', obj.rotation_euler)
            obj.keyframe_insert(data_path="rotation_euler", frame=1+duration*i/120)

    # Advect alternating belts without deforming the planet's silhouette.
    # The UV modifier operates in Blender UV coordinates (V is up).
    for name in ("jupiter", "saturn", "venus", "neptune", "uranus", "clouds"):
        obj = models[name]
        bands = obj.vertex_groups.new(name="Jet streams")
        storm = obj.vertex_groups.new(name="Great Red Spot") if name == "jupiter" else None
        for vertex in obj.data.vertices:
            x, y, z = vertex.co
            strength = .5 + .5 * math.sin(28*z + 1.3*math.sin(14*z))
            if storm:
                u = .5 + math.atan2(x, -y)/math.tau
                v = .5 + math.asin(max(-1, min(1, z/.935)))/math.pi
                r = math.hypot((u-.3667)/.0245, (v-.386)/.026)
                if r < 1.25:
                    storm.add([vertex.index], min(1, (1.25-r)*2), 'REPLACE')
                    strength = 0
            if strength:
                bands.add([vertex.index], strength, 'REPLACE')
        jet = obj.modifiers.new("Atlas · zonal winds", 'UV_WARP')
        jet.vertex_group = bands.name
        for i in range(121):
            jet.offset[0] = .009 * math.sin(i*math.tau/12)
            jet.keyframe_insert(data_path="offset", index=0, frame=1+duration*i/120)
        if storm:
            flow = obj.modifiers.new("Atlas · vortex", 'UV_WARP')
            flow.center = (.3667, .386)
            flow.vertex_group = storm.name
            for i in (0, 1):
                flow.rotation = i * 6 * math.tau
                flow.keyframe_insert(data_path="rotation", frame=1+duration*i)

    # Casting towards a unit sphere changes loop height while the feet
    # stay below the solar surface. Keep the underlying mesh unchanged.
    arcs = models["prominences"]
    for side in (-1, 1):
        region = arcs.vertex_groups.new(name="Coronal loops " + str(side))
        for v in arcs.data.vertices:
            region.add([v.index], max(0, min(1, .5+side*v.co.x*1.7)), 'REPLACE')
        cast = arcs.modifiers.new("Atlas · plasma " + str(side), 'CAST')
        cast.vertex_group = region.name
        cast.use_radius_as_size = False
        cast.size = 1
        for i in range(241):
            cast.factor = .52 * math.sin(i*math.tau*(15+side)/240)
            cast.keyframe_insert(data_path="factor", frame=1+duration*i/240)
    # Use linear interpolation explicitly on the generated actions. In
    # background mode the UI's default interpolation can still be Bezier.
    for obj in models.values():
        strip = obj.animation_data.action.layers[0].strips[0]
        for bag in strip.channelbags:
            for curve in bag.fcurves:
                for point in curve.keyframe_points:
                    point.interpolation = 'LINEAR'
    scene.frame_set(1)


if __name__ == "__main__":
    animate(bpy.context.scene)
