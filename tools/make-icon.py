# Draws Escalation's icon (ethernet-blue tile with a yellow ticket sticky note)
# and writes a multi-size .ico with PNG frames. Pure Python, no PIL.
import math, struct, sys, zlib

BLUE_TOP = (47, 86, 240)
BLUE_BOT = (23, 52, 170)
NOTE = (255, 216, 74)
FOLD = (214, 172, 40)
INK = (47, 37, 0)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def sd_round_rect(x, y, cx, cy, hw, hh, r):
    qx = abs(x - cx) - hw + r
    qy = abs(y - cy) - hh + r
    return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r


def sample(u, v):
    if sd_round_rect(u, v, 0.5, 0.5, 0.5, 0.5, 0.22) > 0:
        return (0, 0, 0, 0)
    col = lerp(BLUE_TOP, BLUE_BOT, v)
    # note: square from 0.22..0.78, bottom-right corner folded
    if 0.22 <= u <= 0.78 and 0.22 <= v <= 0.78:
        fu, fv = u - 0.78, v - 0.78   # both <= 0
        if fu + fv > -0.17:           # the corner is folded away: tile shows through
            return col + (255,)
        if fu > -0.17 and fv > -0.17:  # the folded flap
            return FOLD + (255,)
        col = NOTE
        for i, y in enumerate((0.36, 0.48, 0.60)):
            right = 0.66 if i < 2 else 0.52
            if 0.32 <= u <= right and abs(v - y) < 0.028:
                col = INK
    return col + (255,)


def render(size, ss=4):
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    r, g, b, a = sample((x + (sx + 0.5) / ss) / size, (y + (sy + 0.5) / ss) / size)
                    acc[0] += r * a; acc[1] += g * a; acc[2] += b * a; acc[3] += a
            a = acc[3] / (ss * ss)
            row += bytes([int(acc[0] / acc[3]), int(acc[1] / acc[3]), int(acc[2] / acc[3]), int(a)]) if a > 0 else bytes(4)
        rows.append(bytes(row))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b""))


def main(out):
    sizes = [16, 24, 32, 48, 64, 128, 256]
    pngs = [render(s) for s in sizes]
    header = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    entries, data = b"", b""
    for s, p in zip(sizes, pngs):
        entries += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(p), offset + len(data))
        data += p
    with open(out, "wb") as f:
        f.write(header + entries + data)
    with open(out.replace(".ico", ".png"), "wb") as f:
        f.write(pngs[-1])


if __name__ == "__main__":
    main(sys.argv[1])
