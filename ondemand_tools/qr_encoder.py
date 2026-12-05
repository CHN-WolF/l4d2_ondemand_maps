# -*- coding: utf-8 -*-
"""
Minimal Pure-Python QR Code Generator (Byte mode, ECC Level L, V1..V10).
"""

from __future__ import annotations

# (version, total_codewords, ec_codewords_per_block, num_blocks_g1, data_cw_g1, num_blocks_g2, data_cw_g2)
_QR_SPECS = [
    (1, 26, 7, 1, 19, 0, 0),
    (2, 44, 10, 1, 34, 0, 0),
    (3, 70, 15, 1, 55, 0, 0),
    (4, 100, 20, 1, 80, 0, 0),
    (5, 134, 26, 1, 108, 0, 0),
    (6, 172, 18, 2, 68, 0, 0),
    (7, 196, 20, 2, 78, 0, 0),
    (8, 242, 24, 2, 97, 0, 0),
    (9, 292, 30, 2, 116, 0, 0),
    (10, 346, 18, 2, 68, 2, 69),
]

_ALIGNMENT_POSITIONS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
}

_GF_EXP = [0] * 512
_GF_LOG = [0] * 256
_x = 1
for _i in range(255):
    _GF_EXP[_i] = _x
    _GF_LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _GF_EXP[_i] = _GF_EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]


def _rs_generator(degree: int) -> list[int]:
    g = [1]
    for i in range(degree):
        ng = [0] * (len(g) + 1)
        factor = _GF_EXP[i]
        for j, coef in enumerate(g):
            ng[j] ^= coef
            ng[j + 1] ^= _gf_mul(coef, factor)
        g = ng
    return g


def _rs_remainder(data: list[int], degree: int) -> list[int]:
    gen = _rs_generator(degree)
    res = data[:] + [0] * degree
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(len(gen)):
                res[i + j] ^= _gf_mul(gen[j], coef)
    return res[len(data):]


def make_qr_matrix(text: str) -> list[list[bool]]:
    """Generate a standard QR code boolean matrix (True=dark) for the given text."""
    raw = text.encode("utf-8")
    spec = None
    for s in _QR_SPECS:
        ver, _tot, _ec, nb1, dc1, nb2, dc2 = s
        cap_cw = nb1 * dc1 + nb2 * dc2
        header_bits = 4 + (8 if ver <= 9 else 16)
        if header_bits + len(raw) * 8 <= cap_cw * 8:
            spec = s
            break
    if spec is None:
        raise ValueError("QR text too long")

    ver, _tot, ec_len, nb1, dc1, nb2, dc2 = spec
    cap_cw = nb1 * dc1 + nb2 * dc2

    bits: list[int] = []

    def push_bits(val: int, length: int) -> None:
        for shift in range(length - 1, -1, -1):
            bits.append((val >> shift) & 1)

    push_bits(0b0100, 4)  # Byte mode
    push_bits(len(raw), 8 if ver <= 9 else 16)
    for b in raw:
        push_bits(b, 8)
    term = min(4, cap_cw * 8 - len(bits))
    push_bits(0, term)
    while len(bits) % 8 != 0:
        bits.append(0)

    data_cw = []
    for i in range(0, len(bits), 8):
        byte_val = 0
        for b in bits[i:i + 8]:
            byte_val = (byte_val << 1) | b
        data_cw.append(byte_val)

    pad_bytes = [0xEC, 0x11]
    idx = 0
    while len(data_cw) < cap_cw:
        data_cw.append(pad_bytes[idx % 2])
        idx += 1

    blocks_data: list[list[int]] = []
    blocks_ec: list[list[int]] = []
    pos = 0
    for count, length in ((nb1, dc1), (nb2, dc2)):
        for _ in range(count):
            blk = data_cw[pos:pos + length]
            pos += length
            blocks_data.append(blk)
            blocks_ec.append(_rs_remainder(blk, ec_len))

    final_cw: list[int] = []
    max_d = max(len(b) for b in blocks_data)
    for i in range(max_d):
        for blk in blocks_data:
            if i < len(blk):
                final_cw.append(blk[i])
    for i in range(ec_len):
        for ec in blocks_ec:
            final_cw.append(ec[i])

    final_bits: list[int] = []
    for cw in final_cw:
        for shift in range(7, -1, -1):
            final_bits.append((cw >> shift) & 1)

    size = ver * 4 + 17
    mat = [[False] * size for _ in range(size)]
    is_func = [[False] * size for _ in range(size)]

    def set_func(r: int, c: int, val: bool) -> None:
        mat[r][c] = val
        is_func[r][c] = True

    def draw_finder(r0: int, c0: int) -> None:
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                r, c = r0 + dr, c0 + dc
                if 0 <= r < size and 0 <= c < size:
                    dark = (0 <= dr <= 6 and 0 <= dc <= 6) and (
                        dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4)
                    )
                    set_func(r, c, dark)

    draw_finder(0, 0)
    draw_finder(0, size - 7)
    draw_finder(size - 7, 0)

    # Timing patterns
    for i in range(8, size - 8):
        dark = (i % 2 == 0)
        set_func(6, i, dark)
        set_func(i, 6, dark)

    # Alignment patterns (only skip finder corners, never skip (6, mid)/(mid, 6) on V7..V10)
    apos = _ALIGNMENT_POSITIONS.get(ver, [])
    for ar in apos:
        for ac in apos:
            if (ar <= 8 and ac <= 8) or (ar <= 8 and ac >= size - 9) or (ar >= size - 9 and ac <= 8):
                continue
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    dark = (abs(dr) == 2 or abs(dc) == 2 or (dr == 0 and dc == 0))
                    set_func(ar + dr, ac + dc, dark)

    # Reserve format info areas + dark module
    for i in range(9):
        if not is_func[8][i]:
            set_func(8, i, False)
        if not is_func[i][8]:
            set_func(i, 8, False)
    for i in range(size - 8, size):
        set_func(8, i, False)
    for i in range(size - 7, size):
        set_func(i, 8, False)
    set_func(size - 8, 8, True)

    if ver >= 7:
        for i in range(6):
            for j in range(3):
                set_func(i, size - 11 + j, False)
                set_func(size - 11 + j, i, False)

    # Place data bits
    bit_idx = 0
    up = True
    col = size - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if up else range(size)
        for row in rows:
            for dc in (0, -1):
                c = col + dc
                if not is_func[row][c]:
                    b = final_bits[bit_idx] if bit_idx < len(final_bits) else 0
                    bit_idx += 1
                    mat[row][c] = bool(b)
        up = not up
        col -= 2

    # Apply mask 0: (r + c) % 2 == 0
    for r in range(size):
        for c in range(size):
            if not is_func[r][c] and ((r + c) % 2 == 0):
                mat[r][c] = not mat[r][c]

    # Format info for ECC L (01) + Mask 0 (000) -> data = 01000, BCH + mask 0x5412 -> 111011111000100
    fmt_bits = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0]
    coords1 = [(8, 0), (8, 1), (8, 2), (8, 3), (8, 4), (8, 5), (8, 7), (8, 8), (7, 8), (5, 8), (4, 8), (3, 8), (2, 8), (1, 8), (0, 8)]
    coords2 = [(size - 1, 8), (size - 2, 8), (size - 3, 8), (size - 4, 8), (size - 5, 8), (size - 6, 8), (size - 7, 8), (8, size - 8), (8, size - 7), (8, size - 6), (8, size - 5), (8, size - 4), (8, size - 3), (8, size - 2), (8, size - 1)]
    for i, b in enumerate(fmt_bits):
        r1, c1 = coords1[i]
        r2, c2 = coords2[i]
        mat[r1][c1] = bool(b)
        mat[r2][c2] = bool(b)

    # Version info for V7..V10
    if ver >= 7:
        v_rem = ver << 12
        gen_v = 0x1F25
        for shift in range(5, -1, -1):
            if (v_rem >> (shift + 12)) & 1:
                v_rem ^= (gen_v << shift)
        v_bits = (ver << 12) | v_rem
        for i in range(18):
            bit = bool((v_bits >> i) & 1)
            a, b = i // 3, size - 11 + (i % 3)
            mat[a][b] = bit
            mat[b][a] = bit

    return mat
