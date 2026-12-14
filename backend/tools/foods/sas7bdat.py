import struct

META_PAGES = (0, 512, 640, 1024, 0x4000)
DATA_PAGE = 256
MIXED_PAGES = (512, 640)

ROW_SIZE = b"\xf7\xf7\xf7\xf7"
COLUMN_TEXT = b"\xfd\xff\xff\xff"
COLUMN_ATTRS = b"\xfc\xff\xff\xff"
COLUMN_NAMES = b"\xff\xff\xff\xff"


def unpack_rle(src, size):
    out = bytearray()
    i = 0
    while i < len(src) and len(out) < size:
        op, low = src[i] & 0xF0, src[i] & 0x0F
        i += 1
        if op == 0x00:
            n = src[i] + 64 + low * 256
            out += src[i + 1:i + 1 + n]
            i += 1 + n
        elif op == 0x40:
            n = low * 256 + src[i] + 18
            out += bytes([src[i + 1]]) * n
            i += 2
        elif op in (0x60, 0x70):
            out += (b" " if op == 0x60 else b"\0") * (low * 256 + src[i] + 17)
            i += 1
        elif 0x80 <= op <= 0xB0:
            n = low + {0x80: 1, 0x90: 17, 0xA0: 33, 0xB0: 49}[op]
            out += src[i:i + n]
            i += n
        elif op == 0xC0:
            out += bytes([src[i]]) * (low + 3)
            i += 1
        elif op >= 0xD0:
            out += {0xD0: b"@", 0xE0: b" ", 0xF0: b"\0"}[op] * (low + 2)
        else:
            raise ValueError(f"unknown command {op:#x}")
    return bytes(out)


class Reader:
    def __init__(self, path):
        with open(path, "rb") as f:
            self.b = f.read()
        if self.b[37] != 1:
            raise ValueError("only little endian files are supported")
        self.wide = self.b[32] == 0x33
        self.word = 8 if self.wide else 4
        shift = 4 if self.b[35] == 0x33 else 0
        self.head = self.int32(196 + shift)
        self.page = self.int32(200 + shift)
        self.pages = self.size(204 + shift)
        self.texts, self.names, self.attrs, self.raw = [], [], [], []
        self.row_len = self.rows = self.mixed = 0

    def int32(self, at):
        return struct.unpack_from("<i", self.b, at)[0]

    def size(self, at):
        return struct.unpack_from("<q" if self.wide else "<i", self.b, at)[0]

    def short(self, at):
        return struct.unpack_from("<H", self.b, at)[0]

    def records(self):
        for p in range(self.pages):
            self.read_page(self.head + p * self.page)
        columns = [self.texts[i][o:o + n].decode("latin1") for i, o, n in self.names]
        for raw in self.raw:
            row = {}
            for column, (at, n, kind) in zip(columns, self.attrs):
                cell = raw[at:at + n]
                if kind == 1:
                    row[column] = struct.unpack("<d", b"\0" * (8 - n) + cell)[0]
                else:
                    row[column] = cell.rstrip(b" \0").decode("latin1")
            yield row

    def read_page(self, at):
        bits = 32 if self.wide else 16
        pointer = 24 if self.wide else 12
        kind, blocks, parts = (self.short(at + bits + k) for k in (0, 2, 4))
        if kind in META_PAGES:
            for s in range(parts):
                q = at + bits + 8 + s * pointer
                offset, n, packing = self.size(q), self.size(q + self.word), self.b[q + 2 * self.word]
                if n and packing != 1:
                    self.read_part(at + offset, n, packing)
        if kind == DATA_PAGE:
            self.read_rows(at + bits + 8, blocks)
        elif kind in MIXED_PAGES:
            start = bits + 8 + parts * pointer
            self.read_rows(at + start + (-start % 8), min(self.rows, self.mixed))

    def read_rows(self, start, n):
        for r in range(min(n, self.rows - len(self.raw))):
            self.raw.append(self.b[start + r * self.row_len:start + (r + 1) * self.row_len])

    def read_part(self, at, n, packing):
        body, w = self.b[at:at + n], self.word
        if packing == 4:
            self.raw.append(body if n == self.row_len else unpack_rle(body, self.row_len))
            return
        mark = body[:4]
        if mark == b"\0\0\0\0":
            mark = body[4:8]
        elif self.wide and mark == COLUMN_NAMES and body[4:8] != COLUMN_NAMES:
            return
        if mark == ROW_SIZE:
            self.row_len, self.rows, self.mixed = (self.size(at + k * w) for k in (5, 6, 15))
        elif mark == COLUMN_TEXT:
            self.texts.append(body[w:])
        elif mark == COLUMN_ATTRS:
            for k in range((n - 2 * w - 12) // (w + 8)):
                v = at + w + 8 + k * (w + 8)
                self.attrs.append((self.size(v), self.int32(v + w), self.b[v + w + 6]))
        elif mark == COLUMN_NAMES:
            for k in range((n - 2 * w - 12) // 8):
                v = at + w + 8 + k * 8
                self.names.append((self.short(v), self.short(v + 2), self.short(v + 4)))


def read(path):
    return list(Reader(path).records())
