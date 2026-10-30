"""Gera os PNGs do modelo ER a partir do schema.prisma, legíveis quando inseridos num documento Word.

Uso: python3 gerar_pngs.py   (gera os arquivos na mesma pasta deste script)
Requer Pillow e a fonte Liberation Sans.
"""
import os
import re

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA = os.path.join(HERE, "..", "schema.prisma")
OUTDIR = HERE

# ---------------- leitura do schema ----------------
src = open(SCHEMA, encoding="utf-8").read()
models, enums = {}, {}
for kind, name, body in re.findall(r"^(model|enum)\s+(\w+)\s*\{(.*?)^\}", src, re.S | re.M):
    lines = [ln.split("//")[0].strip() for ln in body.splitlines()]
    lines = [ln for ln in lines if ln]
    if kind == "enum":
        enums[name] = lines
        continue
    phys, fields = name, []
    for ln in lines:
        if ln.startswith("@@"):
            m = re.match(r'@@map\("(\w+)"\)', ln)
            if m:
                phys = m.group(1)
            continue
        parts = ln.split(None, 2)
        fields.append((parts[0], parts[1], parts[2] if len(parts) > 2 else ""))
    models[name] = {"phys": phys, "fields": fields}


def base_type(t):
    return t.rstrip("?").removesuffix("[]")


REL_LABEL = {"ClienteDoEvento": "cliente", "AutorDoHistorico": "autor", "AutorDoDocumento": "autor",
             "RegistradoPor": "registrado por", "FornecedorDoItem": "fornecedor"}
HUB_PRIORITY = ["Organizacao", "Usuario", "Evento"]
M2M = "__m2m__"  # N:N liga as tabelas (cabeçalho), não uma coluna

tables, rels = {}, []
for name, m in models.items():
    fk_cols = set()
    for fname, ftype, attrs in m["fields"]:
        if base_type(ftype) not in models:
            continue
        rname = re.search(r'@relation\(\s*"(\w+)"', attrs)
        rname = rname.group(1) if rname else None
        cols = re.search(r"fields:\s*\[(\w+)\]", attrs)
        if cols:
            col = cols.group(1)
            fk_cols.add(col)
            col_attrs = next(a for f, _, a in m["fields"] if f == col)
            child_one = "@unique" in col_attrs
            rels.append(dict(child=name, col=col, parent=base_type(ftype), pcol="id", m2m=False,
                             child_one=child_one, nullable=ftype.endswith("?"),
                             label="1:1" if child_one else REL_LABEL.get(rname, "")))
        elif ftype.endswith("[]"):
            # N:N implícita: o outro modelo também tem uma lista apontando para este, com o mesmo nome de relação
            other = base_type(ftype)
            for f2, t2, a2 in models[other]["fields"]:
                r2 = re.search(r'@relation\(\s*"(\w+)"', a2)
                if t2 == f"{name}[]" and (r2.group(1) if r2 else None) == rname and name < other:
                    a, b = name, other
                    if any(h in (a, b) for h in HUB_PRIORITY):
                        hub = next(h for h in HUB_PRIORITY if h in (a, b))
                        a, b = (b, a) if a == hub else (a, b)
                    rels.append(dict(child=a, col=M2M, parent=b, pcol=M2M, m2m=True, child_one=False,
                                     nullable=False,
                                     label="responsáveis (N:N)" if rname == "ResponsaveisDaTarefa" else "N:N"))
    rows = []
    for fname, ftype, attrs in m["fields"]:
        if base_type(ftype) in models:
            continue
        key = ("PK" if "@id" in attrs else
               "FK,UQ" if fname in fk_cols and "@unique" in attrs else
               "FK" if fname in fk_cols else
               "UQ" if "@unique" in attrs else "")
        rows.append((key, fname, ftype))
    rows.sort(key=lambda r: 0 if r[0] == "PK" else 1 if r[0].startswith("FK") else 2)
    tables[name] = (m["phys"], rows)

# ---------------- estilo ----------------
DOMAINS = {
    "Pessoas e organizações": ("#dae8fc", "#6c8ebf", ["Usuario", "Organizacao", "UsuarioOrganizacao"]),
    "Evento": ("#d5e8d4", "#82b366", ["Evento", "ParticipanteEvento", "HistoricoEvento"]),
    "Itens contratados e aditivos": ("#e1d5e7", "#9673a6", ["ItemEvento", "Aditivo", "AlteracaoItemAditivo"]),
    "Planejamento e documentos": ("#ffe6cc", "#d79b00", ["Cronograma", "Tarefa", "Documento"]),
    "Financeiro": ("#f8cecc", "#b85450", ["Pagamento"]),
    "Catálogo e estoque": ("#b0e3e6", "#0e8088", ["Servico", "ItemEstoque", "MovimentacaoEstoque"]),
}
color_of = {t: (f, s) for _, (f, s, ts) in DOMAINS.items() for t in ts}
missing = set(tables) - set(color_of)
assert not missing, f"Modelos sem domínio definido: {missing}"
EDGE_COLOR = {"Usuario": "#2b6cb0", "Evento": "#2f855a", "Organizacao": "#c05621"}
EDGE_DEFAULT = "#555555"
HIGHLIGHT = "#fff1b8"

FONT_DIR = "/usr/share/fonts/liberation-sans-fonts/"
SS = 6          # px por unidade ao desenhar (supersampling)
OUT_S = 3       # px por unidade no PNG final
FONT_U = 12     # fonte do corpo, em unidades
ROW_H, HEAD_H, SEG = 24, 44, 30
COL_GAP, V_GAP = 120, 34
PT_PER_UNIT = 9 / FONT_U   # alvo: corpo em 9 pt
CM_PER_UNIT = PT_PER_UNIT / 72 * 2.54
PORTRAIT = (16.0, 24.7)    # área útil de uma A4 com margens ABNT
LANDSCAPE = (24.7, 15.5)

_fonts = {}


def font(size, bold=False, italic=False):
    key = (size, bold, italic)
    if key not in _fonts:
        style = {(False, False): "Regular", (True, False): "Bold", (False, True): "Italic",
                 (True, True): "BoldItalic"}[(bold, italic)]
        _fonts[key] = ImageFont.truetype(f"{FONT_DIR}LiberationSans-{style}.ttf", int(size * SS))
    return _fonts[key]


def text_w(s, size, bold=False, italic=False):
    return font(size, bold, italic).getlength(s) / SS


def table_cols(name, rows=None):
    rows = rows or tables[name][1]
    kw = max(text_w(k, 10, True) for k, _, _ in rows) + 14
    nw = max(text_w(n, FONT_U, True) for _, n, _ in rows) + 16
    tw = max(text_w(t, FONT_U - 1) for _, _, t in rows) + 14
    hw = max(text_w(name, 13, True), text_w(f"({tables[name][0]})", 10)) + 24
    total = max(kw + nw + tw, hw)
    return kw, nw, total - kw - nw


class Box:
    """Tabela numa figura. kind: full (todas as colunas) | partial (colunas escolhidas) |
    stub (só o id) | name (só o nome). highlight: colunas com fundo destacado."""

    def __init__(self, name, kind, x, y, fields=None, highlight=()):
        self.name, self.kind, self.x, self.y = name, kind, x, y
        self.highlight = set(highlight)
        if kind == "name":
            self.w, self.rows, self.hh = text_w(name, 15, True) + 18, [], 46
        else:
            self.rows = (tables[name][1] if kind == "full" else
                         [r for r in tables[name][1] if r[1] in fields] if kind == "partial" else
                         tables[name][1][:1])
            if kind == "stub":
                self.w = max(text_w(name, 13, True) + 24, 170)
            else:
                self.cols = table_cols(name, self.rows)
                self.w = sum(self.cols)
            self.hh = HEAD_H
        self.h = self.hh + ROW_H * len(self.rows) + (ROW_H * 0.8 if kind in ("stub", "partial") else 0)

    def anchor_y(self, field):
        if field == M2M:
            return self.y + (self.h - 9 if self.kind == "name" else self.hh / 2)
        names = [r[1] for r in self.rows]
        if field in names:
            return self.y + self.hh + names.index(field) * ROW_H + ROW_H / 2
        return self.y + self.hh / 2


def layout_columns(columns, col_gap=COL_GAP, gap=V_GAP):
    """columns: lista de colunas; cada item é (nome, kind, espaço_extra_acima[, opções do Box])."""
    boxes, x = {}, 0
    for col in columns:
        y, col_boxes = 0, []
        for name, kind, extra, *opts in col:
            y += extra
            b = Box(name, kind, x, y, **(opts[0] if opts else {}))
            boxes[name] = b
            col_boxes.append(b)
            y += b.h + gap
        x += max(b.w for b in col_boxes) + col_gap
    return boxes


def figure_columns(boxes):
    xs = sorted({b.x for b in boxes.values()})
    return [(x, max(b.w for b in boxes.values() if b.x == x),
             sorted((b for b in boxes.values() if b.x == x), key=lambda b: b.y)) for x in xs]


def route(boxes, e, loop_side, cols):
    s, t = boxes[e["child"]], boxes[e["parent"]]
    y0, ye = s.anchor_y(e["col"]), t.anchor_y(e["pcol"])
    seg = e["seg"]
    if s.x == t.x:
        if loop_side(s) == "left":
            x = min(s.x, t.x) - seg
            return [(s.x, y0), (x, y0), (x, ye), (t.x, ye)], (-1, -1)
        x = max(s.x + s.w, t.x + t.w) + seg
        return [(s.x + s.w, y0), (x, y0), (x, ye), (t.x + t.w, ye)], (1, 1)
    if t.x > s.x:
        x0, xe, d0, de = s.x + s.w, t.x, 1, -1
    else:
        x0, xe, d0, de = s.x, t.x + t.w, -1, 1
    # colunas no caminho: a linha atravessa pelo vão entre tabelas mais próximo da sua altura
    via = []
    mids = [c for c in cols if min(s.x, t.x) < c[0] < max(s.x, t.x)]
    for cx, cw, bs in (mids if d0 > 0 else mids[::-1]):
        gaps = [bs[0].y - 30] + [(a.y + a.h + b.y) / 2 for a, b in zip(bs, bs[1:])] + [bs[-1].y + bs[-1].h + 30]
        gy = min(gaps, key=lambda g: abs(g - (y0 + ye) / 2))
        left, right = (cx - 20, gy), (cx + cw + 20, gy)
        via += [left, right] if d0 > 0 else [right, left]
    return [(x0, y0), (x0 + d0 * seg, y0), *via, (xe + de * seg, ye), (xe, ye)], (d0, de)


def build_edges(boxes, loop_side):
    cols = figure_columns(boxes)
    def shown(n):
        return boxes[n].kind in ("full", "partial", "name")

    # FK: só quando a tabela filha está completa; N:N: quando pelo menos um dos lados está completo
    edges = [dict(r) for r in rels
             if r["child"] in boxes and r["parent"] in boxes
             and (shown(r["child"]) or (r["m2m"] and shown(r["parent"])))]
    # pistas das voltas na mesma coluna: as mais curtas por dentro
    same = [e for e in edges if boxes[e["child"]].x == boxes[e["parent"]].x]
    same.sort(key=lambda e: abs(boxes[e["child"]].anchor_y(e["col"]) - boxes[e["parent"]].anchor_y(e["pcol"])))
    lanes = {}
    for e in same:
        k = (boxes[e["child"]].x, loop_side(boxes[e["child"]]))
        e["seg"] = SEG + 16 * lanes.get(k, 0)
        lanes[k] = lanes.get(k, 0) + 1
    for e in edges:
        e.setdefault("seg", SEG)
        e["pts"], e["dirs"] = route(boxes, e, loop_side, cols)
    for e in same:
        xs = [f["pts"][1][0] for f in same if f["pts"][0][0] == e["pts"][0][0]]
        e["outer_x"] = min(xs) if e["dirs"][0] < 0 else max(xs)
    return edges


def label_pos(e):
    lbl = e["label"]
    if not lbl:
        return None
    pts = e["pts"]
    if "outer_x" in e:      # volta na mesma coluna: rótulo por fora da pista mais externa
        a, b = pts[1], pts[2]
        t = 0.3 + 0.35 * ((e["seg"] - SEG) / 16 % 2)
        w = text_w(lbl, 10, italic=True) + 6
        return lbl, e["outer_x"] + e["dirs"][0] * (w / 2 + 3), a[1] + (b[1] - a[1]) * t, w
    a, b = (pts[2], pts[3]) if len(pts) > 4 else (pts[1], pts[2])
    return lbl, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, text_w(lbl, 10, italic=True) + 6


# ---------------- desenho ----------------
class Canvas:
    def __init__(self, w, h):
        self.img = Image.new("RGB", (int(w * SS), int(h * SS)), "white")
        self.d = ImageDraw.Draw(self.img)

    def rect(self, x, y, w, h, fill=None, outline=None, width=1.6):
        if fill:
            self.d.rectangle([x * SS, y * SS, (x + w) * SS, (y + h) * SS], fill=fill)
        if outline:
            self.line([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], outline, width)

    def line(self, pts, color, width=1.5):
        self.d.line([(p[0] * SS, p[1] * SS) for p in pts], fill=color, width=max(1, int(width * SS)), joint="curve")

    def text(self, x, y, s, size, color="#000000", bold=False, italic=False, anchor="lm"):
        self.d.text((x * SS, y * SS), s, fill=color, font=font(size, bold, italic), anchor=anchor)

    def circle(self, cx, cy, r, color, width=1.4):
        self.d.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], fill="white",
                       outline=color, width=int(width * SS))

    def save(self, path, width_cm):
        out = self.img.resize((self.img.width * OUT_S // SS, self.img.height * OUT_S // SS), Image.LANCZOS)
        dpi = round(out.width / (width_cm / 2.54))
        out.save(path, dpi=(dpi, dpi), optimize=True)
        return out.size, dpi


def draw_box(c, b):
    fill, stroke = color_of[b.name]
    c.rect(b.x, b.y, b.w, b.h, fill="#ffffff")
    c.rect(b.x, b.y, b.w, b.hh, fill=fill)
    if b.kind == "name":
        c.text(b.x + b.w / 2, b.y + b.hh / 2, b.name, 15, bold=True, anchor="mm")
        c.rect(b.x, b.y, b.w, b.h, outline=stroke)
        return
    c.text(b.x + b.w / 2, b.y + 15, b.name, 13, bold=True, anchor="mm")
    c.text(b.x + b.w / 2, b.y + 32, f"({tables[b.name][0]})", 10, color="#444444", anchor="mm")
    c.line([(b.x, b.y + b.hh), (b.x + b.w, b.y + b.hh)], stroke, 1.2)
    kw, nw, _ = b.cols if b.kind != "stub" else (36, b.w - 36, 0)
    for i, (key, fname, ftype) in enumerate(b.rows):
        ry = b.y + b.hh + i * ROW_H + ROW_H / 2
        if fname in b.highlight:
            c.rect(b.x + 1, ry - ROW_H / 2 + 1, b.w - 2, ROW_H - 2, fill=HIGHLIGHT)
        is_pk = key.startswith("PK")
        c.text(b.x + 7, ry, key, 10, bold=True)
        c.text(b.x + kw + 4, ry, fname, FONT_U, bold=is_pk, italic=("FK" in key and not is_pk))
        if is_pk:
            c.line([(b.x + kw + 4, ry + 7), (b.x + kw + 4 + text_w(fname, FONT_U, True), ry + 7)], "#000000", 0.8)
        if b.kind != "stub":
            c.text(b.x + kw + nw, ry, ftype, FONT_U - 1, color="#555555")
            last_pk = is_pk and (i + 1 == len(b.rows) or not b.rows[i + 1][0].startswith("PK"))
            if last_pk:
                yl = b.y + b.hh + (i + 1) * ROW_H
                c.line([(b.x, yl), (b.x + b.w, yl)], "#999999", 0.8)
    if b.kind in ("stub", "partial"):
        c.text(b.x + b.w / 2, b.y + b.h - ROW_H * 0.45, "· · ·", FONT_U, color="#777777", anchor="mm")
    c.rect(b.x, b.y, b.w, b.h, outline=stroke)


def draw_marker(c, p, d, kind, color):
    """d = direção da linha saindo da tabela (+1 direita, -1 esquerda)."""
    x, y = p
    if kind == "many0":
        c.line([(x + d * 12, y), (x, y - 7)], color, 1.4)
        c.line([(x + d * 12, y), (x, y + 7)], color, 1.4)
        c.circle(x + d * 18, y, 4.2, color)
    elif kind == "one1":
        for o in (7, 12):
            c.line([(x + d * o, y - 7), (x + d * o, y + 7)], color, 1.4)
    elif kind == "one0":
        c.line([(x + d * 7, y - 7), (x + d * 7, y + 7)], color, 1.4)
        c.circle(x + d * 17, y, 4.2, color)


def edge_color(e):
    return EDGE_COLOR.get(e["parent"], EDGE_DEFAULT)


def draw_edges(c, edges, labels):
    for e in edges:
        c.line(e["pts"], edge_color(e), 1.5)
    for e in edges:
        (d0, de), pts = e["dirs"], e["pts"]
        draw_marker(c, pts[0], d0, "one0" if e["child_one"] else "many0", edge_color(e))
        end = "many0" if e["m2m"] else "one0" if e["nullable"] else "one1"
        draw_marker(c, pts[-1], de, end, edge_color(e))
    if labels:
        for e in edges:
            lp = label_pos(e)
            if lp:
                lbl, mx, my, w = lp
                c.rect(mx - w / 2, my - 7, w, 14, fill="#ffffff")
                c.text(mx, my, lbl, 10, color=edge_color(e), italic=True, anchor="mm")


def render(name, boxes, loop_side, max_w_cm, max_h_cm, labels=True, extra=None, pad=14):
    edges = build_edges(boxes, loop_side)
    lps = [lp for lp in (label_pos(e) for e in edges) if lp] if labels else []
    xs = [b.x for b in boxes.values()] + [p[0] for e in edges for p in e["pts"]] + [mx - w / 2 for _, mx, _, w in lps]
    xe = [b.x + b.w for b in boxes.values()] + [p[0] for e in edges for p in e["pts"]] + [mx + w / 2 for _, mx, _, w in lps]
    ex_w, ex_h = extra(None) if extra else (0, 0)
    minx, miny = min(xs) - pad - 22, min(b.y for b in boxes.values()) - pad
    maxx = max(max(xe) + 22, minx + ex_w) + pad
    body_bottom = max(b.y + b.h for b in boxes.values())
    maxy = body_bottom + pad + ex_h
    for b in boxes.values():
        b.x, b.y = b.x - minx, b.y - miny
    for e in edges:
        e["pts"] = [(p[0] - minx, p[1] - miny) for p in e["pts"]]
        if "outer_x" in e:
            e["outer_x"] -= minx
    W, H = maxx - minx, maxy - miny
    c = Canvas(W, H)
    draw_edges(c, edges, labels)
    for b in boxes.values():
        draw_box(c, b)
    if extra:
        extra((c, pad, body_bottom - miny + pad))
    scale = min(1.0, max_w_cm / (W * CM_PER_UNIT), max_h_cm / (H * CM_PER_UNIT))
    (pw, ph), dpi = c.save(os.path.join(OUTDIR, name), W * CM_PER_UNIT * scale)
    print(f"{name:38s} {W * CM_PER_UNIT * scale:5.1f} x {H * CM_PER_UNIT * scale:5.1f} cm  {dpi} dpi  "
          f"corpo {FONT_U * PT_PER_UNIT * scale:.1f} pt")


def left_if_first(boxes):
    xmin = min(b.x for b in boxes.values())
    return lambda b: "left" if b.x == xmin else "right"


def fig(name, columns, size=PORTRAIT):
    boxes = layout_columns(columns)
    render(name, boxes, left_if_first(boxes), *size)


# ---------------- figuras ----------------
F, S = "full", "stub"

fig("02-pessoas-e-organizacoes.png", [
    [("Usuario", F, 0), ("UsuarioOrganizacao", F, 10), ("Organizacao", F, 10)],
])
fig("03-evento.png", [
    [("Evento", F, 0)],
    [("Organizacao", S, 0), ("Usuario", S, 60)],
])
fig("04-participantes-e-historico.png", [
    [("ParticipanteEvento", F, 0), ("HistoricoEvento", F, 30)],
    [("Evento", S, 0), ("Usuario", S, 40), ("Organizacao", S, 40)],
])
fig("05-itens-e-aditivos.png", [
    [("ItemEvento", F, 0), ("Aditivo", F, 20)],
    [("Evento", S, 0), ("Servico", S, 20), ("Organizacao", S, 20), ("AlteracaoItemAditivo", F, 200)],
])
fig("06-planejamento-e-documentos.png", [
    [("Cronograma", F, 0), ("Tarefa", F, 20), ("Documento", F, 30)],
    [("Evento", S, 0), ("Usuario", S, 330)],
])
fig("07-financeiro.png", [
    [("Pagamento", F, 0)],
    [("Evento", S, 0), ("Usuario", S, 160)],
])
fig("08-catalogo-e-estoque.png", [
    [("Servico", F, 0), ("ItemEstoque", F, 20), ("MovimentacaoEstoque", F, 20)],
    [("Organizacao", S, 0), ("Usuario", S, 820)],
])



# ---- figuras de fluxo: colunas envolvidas destacadas, com legenda no rodapé ----
def figura_destaque(nome, columns, texto_legenda):
    boxes = layout_columns(columns)

    def legenda(arg):
        if arg is None:
            return 400, 26
        c, x0, y0 = arg
        c.rect(x0, y0, 30, 16, fill=HIGHLIGHT, outline="#c9b458", width=1)
        c.text(x0 + 38, y0 + 8, texto_legenda, 11)

    render(nome, boxes, left_if_first(boxes), *PORTRAIT, extra=legenda)


figura_destaque("11-contratos-aditivos-e-documentos.png", [
    [("Evento", "partial", 0, {
        "fields": ["id", "clienteId", "status", "contratoUrl", "contratoAssinadoUrl", "contratoAceitoEm"],
        "highlight": ["status", "contratoUrl", "contratoAssinadoUrl", "contratoAceitoEm"]}),
     ("Aditivo", F, 30, {"highlight": ["statusAnterior", "url", "assinadoUrl", "assinadoEm", "confirmadoEm"]}),
     ("Documento", F, 30, {"highlight": ["tipo", "url", "visibilidade"]})],
    [("Usuario", S, 330), ("Tarefa", S, 380)],
], "colunas usadas no fluxo de contratos e aditivos")

figura_destaque("12-pagamentos-e-documentos.png", [
    [("Pagamento", F, 0, {"highlight": ["registradoPorId", "status", "metodo", "dataPagamento",
                                        "comprovanteUrl", "dadosDoCartao"]}),
     ("Documento", "partial", 40, {
         "fields": ["id", "eventoId", "enviadoPorId", "nomeArquivo", "tipo", "url", "visibilidade", "criadoEm"],
         "highlight": ["enviadoPorId", "nomeArquivo", "tipo", "url", "visibilidade"]})],
    [("Evento", S, 300), ("Usuario", S, 100)],
], "colunas envolvidas no pagamento das parcelas e no registro dos comprovantes")

# ---- visão geral (só nomes) ----
def overview():
    layout = [
        [("Tarefa", 0)],
        [("Documento", 90), ("HistoricoEvento", 160), ("Pagamento", 230), ("Cronograma", 300)],
        [("Usuario", 60), ("Evento", 230)],
        [("MovimentacaoEstoque", 0), ("UsuarioOrganizacao", 62), ("ParticipanteEvento", 124),
         ("ItemEvento", 248), ("Aditivo", 330)],
        [("ItemEstoque", 30), ("Organizacao", 110), ("Servico", 190), ("AlteracaoItemAditivo", 330)],
    ]
    boxes, x = {}, 0
    for col in layout:
        bs = [Box(n, "name", x, y) for n, y in col]
        boxes.update({b.name: b for b in bs})
        x += max(b.w for b in bs) + 72

    def legend(arg):
        if arg is None:
            return 1100, 154
        c, x0, y0 = arg
        y, xx = y0 + 8, x0
        for dom, (f, s, _) in DOMAINS.items():
            c.rect(xx, y - 9, 20, 18, fill=f, outline=s, width=1.2)
            c.text(xx + 26, y, dom, 14)
            xx += 26 + text_w(dom, 14) + 22
        y, xx = y + 34, x0
        for n, col in list(EDGE_COLOR.items()) + [("outras tabelas", EDGE_DEFAULT)]:
            c.line([(xx, y), (xx + 30, y)], col, 2)
            t = f"referência {n}"
            c.text(xx + 36, y, t, 14)
            xx += 36 + text_w(t, 14) + 24
        y, xx = y + 34, x0
        for kind, t in (("many0", "zero ou muitos"), ("one1", "exatamente um"), ("one0", "zero ou um")):
            c.line([(xx, y), (xx + 34, y)], "#333333", 1.4)
            draw_marker(c, (xx, y), 1, kind, "#333333")
            c.text(xx + 42, y, t, 14)
            xx += 42 + text_w(t, 14) + 30
        c.line([(xx, y), (xx + 60, y)], "#333333", 1.4)
        draw_marker(c, (xx, y), 1, "many0", "#333333")
        draw_marker(c, (xx + 60, y), -1, "many0", "#333333")
        c.text(xx + 68, y, "muitos-para-muitos (N:N)", 14)
        y, xx = y + 34, x0
        for chave, t in (("PK", "chave primária"), ("FK", "chave estrangeira"), ("UQ", "único")):
            c.text(xx, y, chave, 14, bold=True)
            t = f"= {t}"
            c.text(xx + text_w(chave, 14, bold=True) + 6, y, t, 14)
            xx += text_w(chave, 14, bold=True) + 6 + text_w(t, 14) + 30

    render("01-visao-geral.png", boxes, lambda b: "right", *LANDSCAPE, labels=False, extra=legend)


overview()


# ---- enums ----
def enums_png():
    bw, cols, gap = 250, 2, 24
    items = list(enums.items())
    rows = [items[i:i + cols] for i in range(0, len(items), cols)]
    row_h = [max(30 + 20 * len(v) + 10 for _, v in r) for r in rows]
    W = cols * bw + (cols - 1) * gap + 20
    H = sum(row_h) + gap * (len(rows) - 1) + 20
    c = Canvas(W, H)
    y = 10
    for r, rh in zip(rows, row_h):
        x = 10
        for name, values in r:
            h = 30 + 20 * len(values) + 10
            c.rect(x, y, bw, h, fill="#ffffff")
            c.rect(x, y, bw, 30, fill="#fff2cc")
            c.text(x + bw / 2, y + 15, f"«enum» {name}", 12, bold=True, anchor="mm")
            c.line([(x, y + 30), (x + bw, y + 30)], "#d6b656", 1.2)
            for i, v in enumerate(values):
                c.text(x + 10, y + 44 + i * 20, v, FONT_U)
            c.rect(x, y, bw, h, outline="#d6b656")
            x += bw + gap
        y += rh + gap
    scale = min(1.0, PORTRAIT[0] / (W * CM_PER_UNIT))
    c.save(os.path.join(OUTDIR, "09-enums.png"), W * CM_PER_UNIT * scale)
    print(f"{'09-enums.png':38s} {W * CM_PER_UNIT * scale:5.1f} x {H * CM_PER_UNIT * scale:5.1f} cm  "
          f"corpo {FONT_U * PT_PER_UNIT * scale:.1f} pt")


enums_png()

# ---- diagrama completo (apêndice em A3) ----
boxes = layout_columns([
    [("Tarefa", F, 240)],
    [("Documento", F, 150), ("HistoricoEvento", F, 0), ("Pagamento", F, 0), ("Cronograma", F, 0)],
    [("Usuario", F, 330), ("Evento", F, 0)],
    [("MovimentacaoEstoque", F, 0), ("UsuarioOrganizacao", F, 0), ("ParticipanteEvento", F, 0),
     ("ItemEvento", F, 110), ("Aditivo", F, 0)],
    [("ItemEstoque", F, 160), ("Organizacao", F, 0), ("Servico", F, 0), ("AlteracaoItemAditivo", F, 160)],
], col_gap=150, gap=50)
render("10-diagrama-completo-A3.png", boxes, lambda b: "right", 40.0, 27.7)
