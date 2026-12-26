"""Batch tank coordinates and weathered materials for the scenic Blender builders."""

def bytes_to_rgb(h):
    return np.array(list(bytes.fromhex(h))) / 255.0


def pigment(name, hexcolor, grain=0.12, roughness=0.84, metallic=0.0, streaks=0.0):
    """Multi-scale weathered pigment with optional vertical rain-streaking."""
    c = np.array(bytes_to_rgb(hexcolor))
    n = np.zeros((512, 512))
    for f, w in [(8, 0.45), (32, 0.35), (128, 0.25), (256, 0.15)]:
        p = noise.normal(size=(f, f))
        for axis in (0, 1):
            p = np.apply_along_axis(
                lambda a: np.interp(
                    np.arange(512) * f / 512, np.arange(f + 1), np.r_[a, a[0]]
                ),
                axis,
                p,
            )
        n += p * w
    if streaks > 0:
        col = noise.normal(size=(1, 64))
        col = np.apply_along_axis(
            lambda a: np.interp(np.arange(512) * 64 / 512, np.arange(65), np.r_[a, a[0]]),
            1,
            col,
        )
        n += col * streaks
    m = material(name, (1, 1, 1), roughness, np.clip(c * (1 + n[:, :, None] * grain), 0, 1))
    m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = metallic
    return m


class WorldBatch(Surface):
    """Collects Three.js world-space faces (X right, Y up, Z front) into Blender Z-up (X, -Z, Y)."""

    def face(self, pts, uv=None):
        k = len(self.xyz)
        for i, p in enumerate(pts):
            x, y, z = p[0], p[1], p[2]
            self.xyz.append((x, -z, y))
            self.uv.append(uv[i] if uv else ((x + z * 0.45) * 1.45, (y + z * 0.35) * 1.45))
        self.faces.append(tuple(range(k, k + len(pts))))

    def finish(self, name, m):
        obj = super().finish(name, m)
        obj.data.polygons.foreach_set("use_smooth", [False] * len(obj.data.polygons))
        return obj


batches = {}


def part(name, m):
    return batches.setdefault((name, m), WorldBatch())


def wbox(b, x, y, z, w, h, d):
    p = [
        (x + i * w * 0.5, y + j * h * 0.5, z + k * d * 0.5)
        for k in (-1, 1)
        for j in (-1, 1)
        for i in (-1, 1)
    ]
    for f in [
        (0, 1, 3, 2),
        (4, 6, 7, 5),
        (0, 4, 5, 1),
        (2, 3, 7, 6),
        (0, 2, 6, 4),
        (1, 5, 7, 3),
    ]:
        b.face([p[idx] for idx in f])


def wtube(b, a, e, r, t=None, n=7):
    a, e = V(a), V(e)
    diff = e - a
    if diff.length < 1e-6:
        return
    l = diff.normalized()
    u = l.orthogonal().normalized()
    v = l.cross(u)
    r2 = r if t is None else t

    def ring(i):
        return u * cos(tau * i / n) + v * sin(tau * i / n)

    for i in range(n):
        j, k = ring(i), ring(i + 1)
        b.face([a + j * r, a + k * r, e + k * r2, e + j * r2])


def wstone(b, x, y, z, rx, ry, rz, n=12, rag=0.22):
    phase = R() * 6.28

    def p(i, j):
        a = tau * i / n
        t = pi * j / (n // 2)
        k = 1 + sin(t) * rag * (
            sin(a * 3 + t + phase) * 0.56
            + sin(a * 7 - t * 3) * 0.29
            + 0.24 * cos(a * 12 + t * 7)
        )
        return (
            x + rx * (cos(a) * sin(t) * k + 0.16 * cos(t)),
            y + ry * cos(t) * k,
            z + rz * sin(a) * sin(t) * k,
        )

    for i in range(n):
        for j in range(n // 2):
            q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]
            b.face(q[1:] if j == 0 else q[:3] if j == n // 2 - 1 else q)
