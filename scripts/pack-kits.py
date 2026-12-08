"""Pack the Kenney models the city uses into three compact GLBs.

Usage: python3 -I scripts/pack-kits.py <dir with car/ com/ sub/ kits> <out dir> <ts catalogue path>

Each model's node transforms are baked in, tangents are dropped, all its parts are
merged into one mesh named after the model, and the kit's colour-map texture is
embedded. Kenney kits are CC0 (www.kenney.nl).
"""
import json
import os
import struct
import sys

import numpy as np

KITS = {
    "cars": ("car", ["sedan", "taxi", "suv", "van", "police", "hatchback-sports", "delivery", "race", "race-future", "ambulance", "firetruck", "garbage-truck", "truck"]),
    "shops": (
        "com",
        [f"building-{c}" for c in "abcdefgh"]
        + [f"building-skyscraper-{c}" for c in "abce"]
        + [f"low-detail-building-{c}" for c in "abcdefghijklm"],
    ),
    "houses": ("sub", [f"building-type-{c}" for c in "abcdfkmot"] + ["tree-large", "tree-small"]),
}

COMPONENTS = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read_glb(path):
    data = open(path, "rb").read()
    jlen = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20 : 20 + jlen])
    off = 20 + jlen
    blen = struct.unpack("<I", data[off : off + 4])[0]
    return doc, data[off + 8 : off + 8 + blen]


def accessor(doc, binary, index):
    a = doc["accessors"][index]
    view = doc["bufferViews"][a["bufferView"]]
    dtype = COMPONENTS[a["componentType"]]
    n = WIDTH[a["type"]]
    start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = view.get("byteStride", 0) or n * np.dtype(dtype).itemsize
    rows = []
    for i in range(a["count"]):
        rows.append(np.frombuffer(binary, dtype=dtype, count=n, offset=start + i * stride))
    return np.array(rows).reshape(a["count"], n)


def trs(node):
    if "matrix" in node:
        return np.array(node["matrix"], dtype=float).reshape(4, 4).T
    t = node.get("translation", [0, 0, 0])
    x, y, z, w = node.get("rotation", [0, 0, 0, 1])
    s = node.get("scale", [1, 1, 1])
    r = np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )
    m = np.eye(4)
    m[:3, :3] = r * np.array(s)
    m[:3, 3] = t
    return m


def merged(path):
    doc, binary = read_glb(path)
    pos, nor, uv, idx = [], [], [], []
    count = 0

    def visit(i, parent):
        nonlocal count
        node = doc["nodes"][i]
        m = parent @ trs(node)
        if "mesh" in node:
            for prim in doc["meshes"][node["mesh"]]["primitives"]:
                at = prim["attributes"]
                p = accessor(doc, binary, at["POSITION"]).astype(float)
                p = (np.c_[p, np.ones(len(p))] @ m.T)[:, :3]
                nm = accessor(doc, binary, at["NORMAL"]).astype(float) @ np.linalg.inv(m[:3, :3])
                nm /= np.linalg.norm(nm, axis=1, keepdims=True) + 1e-12
                t = accessor(doc, binary, at["TEXCOORD_0"]).astype(float)
                ix = accessor(doc, binary, prim["indices"]).ravel().astype(np.int64) if "indices" in prim else np.arange(len(p))
                pos.append(p), nor.append(nm), uv.append(t), idx.append(ix + count)
                count += len(p)
        for c in node.get("children", []):
            visit(c, m)

    for root in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        visit(root, np.eye(4))
    return np.vstack(pos), np.vstack(nor), np.vstack(uv), np.concatenate(idx)


def pack(kit_dir, names, png_path, out_path):
    blob = bytearray()
    views, accessors, meshes, nodes, sizes = [], [], [], [], {}

    def add_view(arr, target=None):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": arr.nbytes, **({"target": target} if target else {})})
        blob.extend(arr.tobytes())
        return len(views) - 1

    for name in names:
        p, n, t, ix = merged(os.path.join(kit_dir, "Models", "GLB format", f"{name}.glb"))
        lo, hi = p.min(0), p.max(0)
        sizes[name] = [round(float(v), 3) for v in hi - lo]
        attrs = {}
        for key, arr, typ in (("POSITION", p, "VEC3"), ("NORMAL", n, "VEC3"), ("TEXCOORD_0", t, "VEC2")):
            a = arr.astype(np.float32)
            acc = {"bufferView": add_view(a, 34962), "componentType": 5126, "count": len(a), "type": typ}
            if key == "POSITION":
                acc["min"], acc["max"] = [float(v) for v in lo], [float(v) for v in hi]
            accessors.append(acc)
            attrs[key] = len(accessors) - 1
        big = ix.max() > 65535
        ia = ix.astype(np.uint32 if big else np.uint16)
        accessors.append({"bufferView": add_view(ia, 34963), "componentType": 5125 if big else 5123, "count": len(ia), "type": "SCALAR"})
        meshes.append({"name": name, "primitives": [{"attributes": attrs, "indices": len(accessors) - 1, "material": 0}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1})

    png = np.frombuffer(open(png_path, "rb").read(), dtype=np.uint8)
    image_view = add_view(png)
    while len(blob) % 4:
        blob.append(0)

    doc = {
        "asset": {"version": "2.0", "generator": "github-skyline pack-kits (Kenney CC0)"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [{"name": "colormap", "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.8}}],
        "textures": [{"sampler": 0, "source": 0}],
        "samplers": [{"magFilter": 9728, "minFilter": 9728}],
        "images": [{"bufferView": image_view, "mimeType": "image/png"}],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    open(out_path, "wb").write(out)
    return sizes


def main(src, out, catalogue):
    os.makedirs(out, exist_ok=True)
    lines = []
    for file, (kit, names) in KITS.items():
        kit_dir = os.path.join(src, kit)
        png = os.path.join(kit_dir, "Models", "GLB format", "Textures", "colormap.png")
        sizes = pack(kit_dir, names, png, os.path.join(out, f"{file}.glb"))
        print(f"{file}.glb  {os.path.getsize(os.path.join(out, file + '.glb')) // 1024} KB")
        for name, s in sizes.items():
            lines.append(f'  "{name}": {{ file: "{file}", size: [{s[0]}, {s[1]}, {s[2]}] }},')
    ts = (
        "// Generated by scripts/pack-kits.py. Kenney kits, CC0 (www.kenney.nl).\n"
        "// Size is [width x, height y, depth z] at scale 1; every model's front faces +z.\n\n"
        'export type KitFile = "cars" | "shops" | "houses";\n\n'
        "export const KIT = {\n" + "\n".join(lines) + "\n} as const satisfies Record<string, { file: KitFile; size: readonly [number, number, number] }>;\n\n"
        "export type KitName = keyof typeof KIT;\n"
    )
    open(catalogue, "w").write(ts)


if __name__ == "__main__":
    main(*sys.argv[1:4])
