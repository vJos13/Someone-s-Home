"""Convierte los modelos del juego (FBX generados en Blender) a GLB para la web.
Solo LEE los FBX de Assets/; escribe en presentacion/public/models/.

Uso (desde la raíz del repositorio):
    blender -b --factory-startup --python presentacion/fuente-3d/tools/exportar_modelos.py
"""
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "presentacion", "fuente-3d", "public", "models")
A = os.path.join(ROOT, "Assets", "_Project")

CHARACTERS = ["Sam", "Emily", "Tammy", "LaCosa"]
PROPS = {
    "Casa": "Art/Models/Environment/Casa.fbx",
    "Columpio": "Art/Models/Environment/Columpio.fbx",
    "Pino_A": "Art/Models/Nature/Pino_A.fbx",
    "Pino_B": "Art/Models/Nature/Pino_B.fbx",
    "Pino_C": "Art/Models/Nature/Pino_C.fbx",
    "Alamo_A": "Art/Models/Nature/Alamo_A.fbx",
    "ArbolSeco_A": "Art/Models/Nature/ArbolSeco_A.fbx",
    "Roca_A": "Art/Models/Nature/Roca_A.fbx",
    "Roca_B": "Art/Models/Nature/Roca_B.fbx",
    "Roca_Plana": "Art/Models/Nature/Roca_Plana.fbx",
    "Tronco_Caido": "Art/Models/Nature/Tronco_Caido.fbx",
    "Cerca_Tramo": "Art/Models/Nature/Cerca_Tramo.fbx",
    "Poste_Luz": "Art/Models/Nature/Poste_Luz.fbx",
    "Juncos": "Art/Models/Nature/Juncos.fbx",
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def keep_lod0():
    """Los modelos de naturaleza traen LOD0..LODn; en la web basta el LOD0."""
    for o in list(bpy.data.objects):
        n = o.name.upper()
        if "_LOD" in n and "_LOD0" not in n:
            bpy.data.objects.remove(o, do_unlink=True)


def export(name, animations):
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_apply=True,
        export_animations=animations, export_animation_mode="ACTIONS",
        export_force_sampling=True, export_optimize_animation_size=True,
        export_draco_mesh_compression_enable=False,
    )
    print("GLB", name, os.path.getsize(path) // 1024, "KB")


os.makedirs(OUT, exist_ok=True)
for name in CHARACTERS:
    reset()
    bpy.ops.import_scene.fbx(filepath=os.path.join(A, "Resources", "Characters", f"{name}_Rig.fbx"))
    for act in bpy.data.actions:
        act.name = act.name.split("|")[-1]          # "Sam_Armature|Sam_Armature|Idle" -> "Idle"
    export(name, True)

for name, rel in PROPS.items():
    reset()
    bpy.ops.import_scene.fbx(filepath=os.path.join(A, rel))
    keep_lod0()
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.lower().startswith(("col_", "collider")):
            bpy.data.objects.remove(o, do_unlink=True)
    export(name, False)
