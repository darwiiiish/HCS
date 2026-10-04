"""Export the artist's Blender scene to the GLB that build_stable_ring.py reads.

Usage:
    blender -b <scene.blend> --python tool/export_stable_source.py -- <out.glb>

This is step one of two. It only gets the artist's scene out of Blender; the
scene graph the app actually needs -- a horse per occupied bay and a clip each --
is then assembled by tool/build_stable_ring.py.

It exists because the export settings are not the exporter's defaults, and
getting one of them wrong is not obvious in Blender. It is quiet damage that
only shows up in the app:

  use_renderable       The scene keeps the pre-mobile originals (Horse_Stable,
                       Horse_Stable_OLD, MidnightHorse) beside the decimated
                       ones, switched off for render only. Without this the app
                       ships both copies -- three times the geometry, drawn
                       inside each other.

  export_image_format  JPEG. The textures are 2K, and as PNG they alone come to
                       26MB against 4.7MB as JPEG. That is the difference
                       between a ~35MB and a ~11MB asset in the APK.

                       It applies to the baked maps too, normal maps
                       included, and JPEG is a lossy codec being asked to
                       carry directions rather than colours. If the stone
                       ever shows blotchy lighting across a flat wall,
                       this is the setting to suspect before the bake.

  export_apply         The dressing is modelled with modifiers (arrays of
                       pillars, the scattered hay and grain). Unapplied, those
                       props export as the handful of faces they are authored
                       from.

  export_cameras       Env_Camera frames the Blender render. The app rigs its
                       own camera on whichever bay the member is looking at
                       (lib/screens/horse_selection_screen.dart) and
                       model-viewer ignores a camera that arrives in a file, so
                       this one would be dead weight.

  export_lights        The Env_* lamps are how the yard is lit, and they are
                       the only lighting the app can be given: a .glb carries
                       no world, so without them model-viewer has nothing but
                       its environment image -- an even studio light -- to show
                       the yard by, which is what made it read flat and cool on
                       the phone beside a render. glTF carries them as
                       KHR_lights_punctual, model-viewer's three.js shades with
                       them, and the watt-to-candela conversion is the glTF
                       spec's, so the intensities the artist set come through
                       as authored.

  export_import_       COMPAT. This one is the difference between a lit
  convert_lighting_    yard and a white screen. The default, SPEC,
  mode                 converts Blender's watts into the photometric units
                       the glTF spec asks for, which multiplies them by 683
                       lumens per watt: Env_SunShaft leaves Blender at
                       9000W and arrives as 489,163 candela. model-viewer's
                       three.js has no photometric calibration to undo that
                       with -- it takes the number as a plain linear
                       intensity and calls 1.0 white -- so every lit surface
                       in the yard clipped, and the stalls, the horse and
                       the walls all came through flat white with black
                       edges, looking for all the world like broken
                       textures.

                       COMPAT divides by that same 683, which leaves watts
                       over 4*pi. That is exactly the quantity Blender
                       itself lights with: irradiance P / (4*pi*d^2) at a
                       distance d, and three.js reads a light's intensity
                       as irradiance / d^2. So the two end up doing the
                       same arithmetic, and the app and the render agree.

                       Note what that does not include. three.js does not raise
                       shadow maps for lights that arrive in a file, so the
                       lamps light the yard but cast nothing, and the
                       volumetric haze and god rays they are rendered through
                       in EEVEE have no glTF equivalent at all (see EFFECT_ONLY
                       in build_stable_ring.py). Matching a render past that
                       point means baking it into the textures rather than
                       lighting it live.

Before exporting it also bakes the dressing's procedural shading down to
textures the exporter can carry -- see `bake_procedural_shading`. That is what
puts the brick pattern on the stone walls in the app instead of the single grey
they average to.

Prints the figures worth checking after an export: the asset's size, the maps
baked, and the Env_* props and lamps found, so a prop, a light or a texture that
failed to export is visible here rather than by its absence on the screen.

Nothing here is saved back: the scene is edited in memory, in a headless Blender
that exits straight afterwards, so the artist's .blend is never touched.
"""
import base64
import os
import struct
import sys
import tempfile
import zlib

import bpy
from mathutils import Matrix

if '--' not in sys.argv:
    sys.exit('export_stable_source: pass the output path after --')
OUT = sys.argv[sys.argv.index('--') + 1]

# Side of the square texture baked for each prop-and-material pair -- pair,
# not material: the dressing shares its materials between props (the wood of
# the barrels is the wood of the saddle racks) and each prop is baked over its
# own UVs, so this is paid nearer twenty-five times than the fourteen
# procedural materials suggest. At 1024 that is a few MB of JPEG on top of an
# 11MB asset. 512 quarters it and is still enough for dressing standing a few
# metres behind a stall.
BAKE_SIZE = 1024

# Props that need more than that, by object name. Env_StoneWalls is one mesh
# wrapped right round the yard rather than a bucket in a corner: at 1024 the
# whole ring shares one map and a brick is left about eight pixels across,
# which is a smear where the .blend has mortar courses. The same stone on
# the trough tools is a few faces and does not need it.
BAKE_SIZE_OVERRIDES = {'Env_StoneWalls': 2048}

# An area light's watts are radiated over the hemisphere it faces, where a
# point light spreads the same watts over the whole sphere, so a point
# standing in for one lands roughly half as much light on what it faces.
# This is the factor that puts that back. It is an approximation of a shape
# glTF cannot describe, so treat it as the knob to turn if the fill reads
# wrong in the app rather than as a constant with a right value.
AREA_TO_POINT_WATTS = 2.0

# Pixels of bleed painted past the edge of every UV island. Without it, JPEG's
# blocking and the renderer's mipmaps both sample the empty background just
# outside an island, which reads as a dark seam running across a wall.
BAKE_MARGIN = 8

# Name of the UV map smart-projected for a prop whose own map cannot hold a
# bake; see `uvs_fit_a_bake`.
BAKE_UV_MAP = 'BakeUV'

# The horse actions the app plays, and the only ones that leave Blender; see
# `stage_horse_clips`. build_stable_ring.py splits each into one clip per bay,
# and lib/models/horse.dart asks for them by those names.
HORSE_ACTIONS = ('Idle_Loop', 'Greeting_Owner', 'Nudge', 'Rear_Up')


def measure_base_colour(material, tmpdir, size=64):
    """The average colour a material's Base Color network actually produces.

    This is the fallback for a material that cannot be baked (see
    `bake_procedural_shading`), and was once how every procedural
    material was exported.

    Rather than reading the shader and working out what it must come to, this
    asks Blender: the network feeding Base Color is re-pointed at an Emission
    shader on a flat square, which is then rendered head-on. Emission is unlit,
    so with the standard view transform every pixel *is* the colour that network
    evaluates to, and the mean over the square is the material's average colour.
    The render is written as OpenEXR so the values come back linear, which is
    the space glTF's `baseColorFactor` wants.

    This is measured rather than inferred because inferring it is too easy to
    get wrong. The stone wall multiplies a dark brick pattern by a noise; read
    as an ordinary blend it comes out at 0.34, four times too light, and the
    walls reach the app near white. Measuring costs one 64x64 render per
    material and cannot make that class of mistake, whatever the artist builds
    the shader from.
    """
    mat = material.copy()
    tree = mat.node_tree
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    base = bsdf.inputs['Base Color']

    emission = tree.nodes.new('ShaderNodeEmission')
    emission.inputs['Strength'].default_value = 1.0
    if base.is_linked:
        tree.links.new(base.links[0].from_socket, emission.inputs['Color'])
    else:
        emission.inputs['Color'].default_value = base.default_value
    for link in list(output.inputs['Surface'].links):
        tree.links.remove(link)
    tree.links.new(emission.outputs['Emission'], output.inputs['Surface'])

    scene = bpy.data.scenes.new('measure')
    mesh = bpy.data.meshes.new('swatch')
    mesh.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)],
                     [], [(0, 1, 2, 3)])
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for i, co in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = co
    swatch = bpy.data.objects.new('swatch', mesh)
    swatch.data.materials.append(mat)
    scene.collection.objects.link(swatch)

    camera_data = bpy.data.cameras.new('measure')
    camera_data.type = 'ORTHO'
    camera_data.ortho_scale = 2.0          # exactly covers the 2x2 square
    camera = bpy.data.objects.new('measure', camera_data)
    camera.location = (0, 0, 5)
    scene.collection.objects.link(camera)
    scene.camera = camera

    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_depth = '32'
    scene.view_settings.view_transform = 'Standard'   # no tone mapping
    scene.render.filepath = os.path.join(tmpdir, f'{material.name}.exr')
    bpy.ops.render.render(write_still=True, scene=scene.name)

    image = bpy.data.images.load(scene.render.filepath)
    pixels = list(image.pixels)
    count = len(pixels) // 4
    colour = tuple(sum(pixels[i * 4 + c] for i in range(count)) / count
                   for c in range(3))

    bpy.data.images.remove(image)
    bpy.data.scenes.remove(scene)
    bpy.data.materials.remove(mat)
    return colour


def principled_of(material):
    """The Principled BSDF a material is built on, or None if it has no shader.

    Env_GodRay and Env_HazeVolume stand for EEVEE effects and are built from
    emission and volume nodes. They have no Principled, are never baked here,
    and are dropped outright by tool/build_stable_ring.py.
    """
    if material is None or not material.use_nodes:
        return None
    return next((n for n in material.node_tree.nodes
                 if n.type == 'BSDF_PRINCIPLED'), None)


def has_image_upstream(socket, seen=None):
    """True if any image texture feeds this socket, however far back.

    A network built on the artist's own maps is one the exporter can already
    carry, whatever it does with them on the way: the ground's stone is four
    2K maps through a mix node and reaches the app as those maps. Baking it
    would only resample real textures down to one smaller one, and cost it
    its tiling. Only networks made purely of procedural nodes need a bake.
    """
    if seen is None:
        seen = set()
    for link in socket.links:
        node = link.from_node
        if node.name in seen:
            continue
        seen.add(node.name)
        if node.type in {'TEX_IMAGE', 'TEX_ENVIRONMENT'}:
            return True
        if any(has_image_upstream(i, seen) for i in node.inputs):
            return True
    return False


def is_procedural(material):
    """True if Base Color comes from a network the exporter cannot carry."""
    bsdf = principled_of(material)
    if bsdf is None:
        return False          # Env_GodRay/Env_HazeVolume: effects, dropped
    base = bsdf.inputs['Base Color']
    if not base.is_linked:
        return False          # already a flat colour the exporter carries
    return not has_image_upstream(base)


def uvs_fit_a_bake(obj):
    """Whether obj's active UV map can hold a baked texture.

    A bake writes each face into the part of the image its UVs cover, so the
    map has to lie inside the 0-1 square and actually cover some of it. Two
    kinds of map in the .blend fail that, and both came through to the app as
    black: the pillars are unwrapped at one UV unit per metre, running from -6
    to +6, so the bake filled only the corner of the image that fell inside
    0-1 and every other face wrapped round onto unbaked black; and several
    props (the rose trellis, the pots and plants, the saddle racks) have every
    UV on one point, so the bake had nowhere to write at all.
    """
    layer = obj.data.uv_layers.active
    if layer is None or not len(layer.data):
        return False
    area = 0.0
    for poly in obj.data.polygons:
        uvs = [layer.data[i].uv for i in poly.loop_indices]
        for u, v in uvs:
            if not (-0.001 <= u <= 1.001 and -0.001 <= v <= 1.001):
                return False
        area += abs(sum(uvs[i - 1][0] * uvs[i][1] - uvs[i][0] * uvs[i - 1][1]
                        for i in range(len(uvs)))) / 2
    return area > 0.01


def pin_shader_uvs(obj, uv_name):
    """Make every Texture Coordinate > UV in obj's materials read `uv_name`.

    That output reads whichever map is active for rendering, which the bake
    is about to move to the smart-projected one. The wall's brick pattern is a
    function of its own UVs, so left alone it would be evaluated over the
    smart-projected atlas: the brick courses come out as a sheet of separate
    stones, one island each, instead of the tiled wall the artist built.
    """
    for slot in obj.material_slots:
        tree = slot.material.node_tree if slot.material else None
        if tree is None:
            continue
        for link in list(tree.links):
            node = link.from_node
            if node.type == 'TEX_COORD' and link.from_socket.name == 'UV':
                uv = tree.nodes.new('ShaderNodeUVMap')
                uv.uv_map = uv_name
                tree.links.new(uv.outputs['UV'], link.to_socket)


def prepare_for_bake(obj):
    """Leave obj the one selected object, modifiers applied, with a UV map.

    Modifiers are applied first because the export applies them too
    (export_apply), and a bake has to be of the mesh that ships. The dressing
    is modelled with arrays and scatters, and a procedural texture is evaluated
    in object or world space: baked before the array is applied, every pillar
    the array makes would carry the pattern of the pillar it was copied from,
    stone for stone.

    Where the artist's UV map cannot hold a bake (see `uvs_fit_a_bake`), or
    there is none, a fresh one is smart-projected beside it and made active,
    which is the map Cycles bakes into. Its layout does not have to be pretty,
    only complete: nothing is painted on these by hand afterwards. The
    artist's map is left in place for any image texture already using it.

    Returns the name of the fresh map, which the baked textures must then be
    wired to explicitly, or None when the bake uses the artist's own.
    """
    if bpy.context.object is not None and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    obj.hide_viewport = False
    try:
        obj.hide_set(False)
    except RuntimeError:
        pass                  # not in the view layer; the bake will say so
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if obj.modifiers:
        bpy.ops.object.convert(target='MESH')
    if uvs_fit_a_bake(obj):
        return None
    original = obj.data.uv_layers.active
    if original is not None:
        pin_shader_uvs(obj, original.name)
    layer = obj.data.uv_layers.new(name=BAKE_UV_MAP)
    obj.data.uv_layers.active = layer
    layer.active_render = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')
    return BAKE_UV_MAP        # not layer.name: the edit-mode round trip above
                              # leaves `layer` pointing at freed memory


def new_texture(material, name, size, colourspace, uv_map=None):
    """A new image texture node, made active so a bake will write into it.

    With `uv_map`, the node reads through that UV map by name rather than
    through whichever map is first, so the exporter writes the one the bake
    was made on.
    """
    image = bpy.data.images.new(name, size, size, alpha=False)
    image.colorspace_settings.name = colourspace
    tree = material.node_tree
    node = tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    node.label = name
    if uv_map is not None:
        uv = tree.nodes.new('ShaderNodeUVMap')
        uv.uv_map = uv_map
        tree.links.new(uv.outputs['UV'], node.inputs['Vector'])
    node.select = True
    tree.nodes.active = node
    return node


def bake_pass(obj, bake_type, wanted, uv_map=None):
    """Bake obj once, every material in `wanted` writing its own texture.

    Cycles bakes an *object*, not a material: one pass shades every face and
    writes the result into the active image node of whichever material that
    face uses, and it will not start at all if a material on the object has no
    active image node. A prop with three materials -- the climbing roses are
    leaf, petal and trellis wood -- therefore has to be set up across all
    three at once: the ones being baked get the texture they keep, the rest
    get a 4px throwaway to satisfy the bake, and the prop is baked once rather
    than once per material.

    `wanted` maps a material name to (texture name, size, colourspace), and
    the kept nodes come back keyed the same way. `uv_map` is what
    `prepare_for_bake` returned.
    """
    keep, scratch, seen = {}, [], set()
    for slot in obj.material_slots:
        material = slot.material
        if material is None or material.name in seen:
            continue
        seen.add(material.name)
        if material.name in wanted:
            name, size, colourspace = wanted[material.name]
            keep[material.name] = new_texture(material, name, size,
                                              colourspace, uv_map)
        else:
            scratch.append((material, new_texture(
                material, material.name + '_Scratch', 4, 'Non-Color')))
    try:
        bpy.ops.object.bake(type=bake_type, margin=BAKE_MARGIN,
                            use_clear=True)
    finally:
        for material, node in scratch:
            image = node.image
            material.node_tree.nodes.remove(node)
            bpy.data.images.remove(image)
    for node in keep.values():
        # A generated image holds nothing the glTF exporter can write out
        # until it is packed.
        node.image.pack()
    return keep


def bake_base_colours(obj, targets, uv_map=None):
    """Bake what each target's Base Color network evaluates to, and plug it in.

    Baked through an Emission shader rather than with a diffuse bake, for the
    same reason `measure_base_colour` measures through one: emission is unlit,
    so the texture holds the colours the network produces and nothing of how
    the yard is lit. A diffuse bake would burn the lamps into the walls, which
    the app then lights again itself.

    Every surface is put back whatever happens, so a bake that fails leaves
    the materials as the artist built them and the caller can still fall back
    to flattening them.
    """
    restore, wanted = [], {}
    for material, size in targets:
        tree = material.node_tree
        bsdf = principled_of(material)
        output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
        surface = output.inputs['Surface']
        shader = surface.links[0].from_socket
        emission = tree.nodes.new('ShaderNodeEmission')
        emission.inputs['Strength'].default_value = 1.0
        tree.links.new(bsdf.inputs['Base Color'].links[0].from_socket,
                       emission.inputs['Color'])
        tree.links.remove(surface.links[0])
        tree.links.new(emission.outputs['Emission'], surface)
        restore.append((tree, surface, shader, emission))
        wanted[material.name] = (material.name + '_BaseColor', size, 'sRGB')
    try:
        nodes = bake_pass(obj, 'EMIT', wanted, uv_map)
    finally:
        for tree, surface, shader, emission in restore:
            for link in list(surface.links):
                tree.links.remove(link)
            tree.links.new(shader, surface)
            tree.nodes.remove(emission)

    for material, _ in targets:
        tree = material.node_tree
        base = principled_of(material).inputs['Base Color']
        for link in list(base.links):
            tree.links.remove(link)
        tree.links.new(nodes[material.name].outputs['Color'], base)


def bake_normals(obj, targets, uv_map=None):
    """Bake the targets' procedural bump down to tangent-space normal maps.

    This is what carries the relief of the brickwork, the mortar courses
    between the stones. glTF has a normal map slot and no concept of a bump
    node, so without this the walls arrive with their pattern but perfectly
    flat, lit as though it were printed on them.
    """
    wanted = {material.name: (material.name + '_Normal', size, 'Non-Color')
              for material, size in targets}
    nodes = bake_pass(obj, 'NORMAL', wanted, uv_map)
    for material, _ in targets:
        tree = material.node_tree
        bsdf = principled_of(material)
        normal_map = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(nodes[material.name].outputs['Color'],
                       normal_map.inputs['Color'])
        for link in list(bsdf.inputs['Normal'].links):
            tree.links.remove(link)
        tree.links.new(normal_map.outputs['Normal'], bsdf.inputs['Normal'])


def own_copy(material, obj):
    """Give obj its own copy of a material two props share.

    Each prop is baked over its own UVs, so two props baking into one shared
    image would each overwrite the other's work.
    """
    copy = material.copy()
    copy.name = material.name + '_' + obj.name
    for slot in obj.material_slots:
        if slot.material is material:
            slot.material = copy
    return copy


def bake_procedural_shading():
    """Give every procedurally shaded Env_* material a texture to export.

    The dressing is shaded with noises, colour ramps and brick patterns, which
    Blender evaluates per pixel at render time and glTF has no way to express.
    The exporter does not bake them: it writes no base colour at all, which in
    glTF means white, and the yard used to reach the app as a white mass.

    That was first answered by measuring what each network averaged to and
    writing out that one colour, which cured the whiteness and cost nothing --
    and is why the stone walls arrived in the app as a single flat grey while
    in Blender they are courses of brick. So the networks are baked instead:
    Base Color to a texture, and the bump behind it to a normal map where
    there is one. It is the same shading the artist works with, resolved once
    at BAKE_SIZE (or BAKE_SIZE_OVERRIDES) rather than per pixel.

    Anything that cannot be baked falls back to the flat average colour:
    poorer than a texture, but one prop's UVs failing should not put a white
    wall in the app. Both outcomes are reported per material by the caller.
    """
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 1        # emission and normal bakes carry no noise
    scene.render.bake.use_selected_to_active = False

    baked, flattened = [], []
    props = [o for o in scene.objects
             if o.type == 'MESH' and o.name.startswith('Env_')
             and not o.hide_render]
    with tempfile.TemporaryDirectory() as tmpdir:
        for obj in props:
            targets, seen = [], set()
            for slot in obj.material_slots:
                material = slot.material
                if material is None or material.name in seen:
                    continue
                seen.add(material.name)
                if not is_procedural(material):
                    continue
                size = BAKE_SIZE_OVERRIDES.get(obj.name, BAKE_SIZE)
                if material.users > 1:
                    material = own_copy(material, obj)
                targets.append((material, size))
            if not targets:
                continue

            try:
                uv_map = prepare_for_bake(obj)
                bake_base_colours(obj, targets, uv_map)
                bumped = [(material, size) for material, size in targets
                          if principled_of(material).inputs['Normal'].is_linked]
                if bumped:
                    bake_normals(obj, bumped, uv_map)
                has_normal = {material.name for material, _ in bumped}
                for material, size in targets:
                    maps = ['base colour']
                    if material.name in has_normal:
                        maps.append('normal')
                    baked.append((material.name, obj.name, size, maps))
            except Exception as error:
                # A bake fails for a dozen reasons -- a mesh with no faces, an
                # unwrap that will not run headless, an image too big to
                # allocate -- and none of them is worth losing the whole
                # export over while the measured colour is still there to fall
                # back on.
                for material, _ in targets:
                    colour = measure_base_colour(material, tmpdir)
                    base = principled_of(material).inputs['Base Color']
                    for link in list(base.links):
                        material.node_tree.links.remove(link)
                    base.default_value = (colour[0], colour[1], colour[2], 1.0)
                    flattened.append((material.name, colour, error))
    return baked, flattened


def world_environment_uri():
    """The scene's world as a data URI for model-viewer's environment-image.

    A .glb cannot carry a world, and model-viewer lights a scene with an
    image whatever else is in it: left unset it uses a bright studio rig of
    its own, which drowns the lanterns and is the wrong colour besides. The
    yard's world is a flat colour, so the image that says exactly that is
    8x4 pixels of it, small enough to live inline in the Dart.

    Printed for reference only. The app no longer uses the .blend's world:
    three.js has no bounce light, so _kEnvironmentImage in
    lib/screens/horse_selection_screen.dart is a brighter sky-to-floor
    gradient standing in for it. See that constant before pasting this in.

    Returns (linear colour, data URI, clipped), where `clipped` says the
    world is brighter than an 8-bit sRGB image can hold -- at which point
    it needs a real .hdr rather than this.
    """
    world = bpy.context.scene.world
    node = None
    if world is not None and world.use_nodes:
        node = next((n for n in world.node_tree.nodes
                     if n.type == 'BACKGROUND'), None)
    if node is None:
        return None, None, False
    strength = node.inputs['Strength'].default_value
    linear = tuple(c * strength
                   for c in node.inputs['Color'].default_value[:3])
    clipped = any(c > 1.0 for c in linear)

    def srgb_byte(value):
        value = min(max(value, 0.0), 1.0)
        encoded = (value * 12.92 if value <= 0.0031308
                   else 1.055 * value ** (1 / 2.4) - 0.055)
        return round(encoded * 255)

    def chunk(kind, payload):
        body = kind + payload
        return (struct.pack('>I', len(payload)) + body
                + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF))

    width, height = 8, 4
    rgb = bytes(srgb_byte(c) for c in linear)
    raw = b''.join(b'\x00' + rgb * width for _ in range(height))
    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height,
                                        8, 2, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw, 9))
           + chunk(b'IEND', b''))
    uri = 'data:image/png;base64,' + base64.b64encode(png).decode('ascii')
    return linear, uri, clipped


def point_for_area_lights():
    """Stand a point light in for every area light, which glTF cannot carry.

    KHR_lights_punctual covers directional, point and spot lights, and the
    exporter drops an area light without saying so: the yard would arrive
    without Env_Fill, the cool light that lifts the stone out of the lantern
    warmth, and nothing in the app would show why.

    A point light in its place keeps that fill, and is wrong in two ways
    worth knowing: it spills behind itself where an area light only faces
    one way, and its falloff is that of a point rather than of a panel. See
    AREA_TO_POINT_WATTS for the brightness.
    """
    swapped = []
    for obj in bpy.context.scene.objects:
        if obj.type != 'LIGHT' or obj.hide_render:
            continue
        area = obj.data
        if area.type != 'AREA':
            continue
        point = bpy.data.lights.new(name=area.name + '_AsPoint',
                                    type='POINT')
        point.energy = area.energy * AREA_TO_POINT_WATTS
        point.color = area.color
        obj.data = point
        swapped.append((obj.name, area.energy, point.energy))
    return swapped


def materials_onto_meshes():
    """Move object-linked materials onto a mesh of the object's own.

    The six horses are one mesh in the .blend, each object overriding its
    material slot with its own coat (a slot linked to OBJECT rather than
    DATA). The glTF exporter does not follow that override: it writes the
    mesh's own material for every one of them, and all six horses reach the
    app in the Midnight horse's black coat. A copy of the mesh per object,
    carrying the object's material on the mesh itself, is something the
    exporter does carry.

    The copies stay identical geometry. So that they also export as identical
    bytes -- which tool/build_stable_ring.py relies on to store the horse once
    rather than six times -- an object whose transform relative to its parent
    is the identity bar float noise is set to exactly the identity: the
    exporter bakes that transform into a skinned mesh's vertices, and the
    rotations of the six armatures otherwise leave each copy a few ULPs apart.

    Returns the names of the objects moved over.
    """
    moved = []
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH' or obj.hide_render:
            continue
        if not any(slot.link == 'OBJECT' for slot in obj.material_slots):
            continue
        materials = [slot.material for slot in obj.material_slots]
        obj.data = obj.data.copy()
        for slot in obj.material_slots:
            slot.link = 'DATA'
        for index, material in enumerate(materials):
            obj.data.materials[index] = material
        moved.append(obj.name)

    identity = Matrix.Identity(4)
    for obj in bpy.context.scene.objects:
        if obj.parent is None:
            continue
        for attr in ('matrix_parent_inverse', 'matrix_basis'):
            m = getattr(obj, attr)
            if m != identity and all(abs(m[r][c] - identity[r][c]) < 1e-5
                                     for r in range(4) for c in range(4)):
                setattr(obj, attr, identity)
    return moved


def stage_horse_clips():
    """Puts every horse action the app plays on every horse, and nothing else.

    The .blend keeps more actions than the app uses -- Horse_Idle (the old
    idle, replaced by Idle_Loop), Idle_Loop_v1, Horse_Idle_BACKUP,
    Greeting_Owner_v1 -- and which one an armature has active is whatever the
    artist last previewed (usually Rear_Up on one horse, Idle_Loop on the
    rest). Left to the exporter, what reaches the app would follow that.
    Instead each armature gets one NLA track per HORSE_ACTIONS entry, named
    after it, and the export runs in NLA_TRACKS mode: exactly those clips,
    once each, named by action, for every horse. The rig is shared, so any
    horse can play any of them.
    """
    missing = [name for name in HORSE_ACTIONS if name not in bpy.data.actions]
    if missing:
        sys.exit(f'export_stable_source: no action named {", ".join(missing)} '
                 f'in the .blend')
    armatures = [o for o in bpy.context.scene.objects
                 if o.type == 'ARMATURE' and not o.hide_render]
    for arm in armatures:
        data = arm.animation_data or arm.animation_data_create()
        data.action = None
        for track in list(data.nla_tracks):
            data.nla_tracks.remove(track)
        for name in HORSE_ACTIONS:
            action = bpy.data.actions[name]
            track = data.nla_tracks.new()
            track.name = name
            strip = track.strips.new(name, int(action.frame_range[0]), action)
            if hasattr(strip, 'action_slot') and action.slots:
                strip.action_slot = action.slots[0]
    return [arm.name for arm in armatures]


staged_horses = stage_horse_clips()
world_colour, world_uri, world_clipped = world_environment_uri()
baked, flattened = bake_procedural_shading()
swapped_lights = point_for_area_lights()
object_materials = materials_onto_meshes()

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    use_renderable=True,
    export_image_format='JPEG',
    export_cameras=False,
    export_lights=True,
    export_import_convert_lighting_mode='COMPAT',
    export_yup=True,
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_apply=True,
)

dressing = sorted(o.name for o in bpy.context.scene.objects
                  if o.name.startswith('Env_') and o.type == 'MESH'
                  and not o.hide_render)
lamps = sorted(o.name for o in bpy.context.scene.objects
               if o.type == 'LIGHT' and not o.hide_render)
print(f'wrote {OUT}')
print(f'  {os.path.getsize(OUT):,} bytes')
print(f'  {len(dressing)} Env_* props: {", ".join(dressing)}')
print(f'  clips {", ".join(HORSE_ACTIONS)} on {len(staged_horses)} horses: '
      f'{", ".join(staged_horses)}')
if lamps:
    print(f'  {len(lamps)} lamps: {", ".join(lamps)}')
    for name, was, now in swapped_lights:
        print(f'    {name} is an area light, which glTF cannot carry: '
              f'exported as a point at {was:g}W x '
              f'{AREA_TO_POINT_WATTS:g} = {now:g}W')
else:
    print('  no lamps: the app will have only its environment image to light '
          'the yard with')
if object_materials:
    print(f'  {len(object_materials)} objects had their material on the object, '
          f'moved onto a mesh of their own: {", ".join(object_materials)}')
if world_uri is None:
    print('  no world: the app has nothing to stand in for the ambient')
else:
    print('  world (%.3f, %.3f, %.3f) -- paste into _kEnvironmentImage in'
          % world_colour)
    print('  lib/screens/horse_selection_screen.dart:')
    print(f'    {world_uri}')
    if world_clipped:
        print('    WARNING: brighter than an 8-bit image can hold; this '
              'world needs a real .hdr')
print(f'  {len(baked)} procedural materials baked:')
for name, prop, size, maps in baked:
    print(f'    {name:<28} on {prop:<20} {size:>4}px  {", ".join(maps)}')
if flattened:
    print(f'  {len(flattened)} could not be baked, and fall back to the '
          f'one colour they average to:')
    for name, colour, error in flattened:
        print(f'    {name:<28} ({colour[0]:.3f}, {colour[1]:.3f}, '
              f'{colour[2]:.3f})  {error}')
