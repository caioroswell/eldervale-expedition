#!/usr/bin/env python3
"""
Auto-slice all Eldervale RPG Google Docs icon sheet ZIP archives.

Reads every `.zip` in `assets/raw_docs/` (ignoring `.docx` and other files),
parses the embedded HTML to pair each ARK / section heading and bullet list
with its PNG/JPG sheet in `images/`, slices 3x2 grids (or Nx1 UI strips) in
reading order, flood-fills the dark slate background (#161E27 / dark gray) to
transparency, trims and centers each icon, and exports crisp 64x64 PNGs to
`assets/icons/<category>/`.
"""

from __future__ import annotations

import io
import re
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DOCS_DIR = REPO_ROOT / "assets" / "raw_docs"
OUT_ICONS_DIR = REPO_ROOT / "assets" / "icons"

OUT_SIZE = 64
CATEGORY_OUT_SIZES: dict[str, int] = {
    "resource_nodes": 256,
}
ICON_PAD = 4                 # 4px margin on 64x64 (scaled proportionally for larger sizes)
FLOOD_THRESH = 28            # Max Manhattan-like RGB distance for ImageDraw.floodfill
EMPTY_CELL_MIN_PIXELS = 40   # Cells with fewer opaque pixels than this are skipped


class DocEventParser(HTMLParser):
    """Lightweight HTML parser that extracts an ordered stream of headings,
    paragraphs, list items, and <img> sources from a Google Docs HTML export."""

    BLOCK_TAGS = {"h1", "h2", "h3", "h4", "p", "li"}

    def __init__(self) -> None:
        super().__init__()
        self.events: list[tuple[str, str]] = []
        self._cur_tag: str | None = None
        self._buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "img":
            src = dict(attrs).get("src") or ""
            if src:
                self.events.append(("IMG", src))
        elif tag in self.BLOCK_TAGS:
            self._cur_tag = tag
            self._buf = []

    def handle_data(self, data: str) -> None:
        if self._cur_tag is not None:
            self._buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == self._cur_tag:
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if text:
                self.events.append((tag.upper(), text))
            self._cur_tag = None
            self._buf = []


def slugify(text: str) -> str:
    """Convert a label into a clean lowercase ASCII snake_case filename stem."""
    repl = {
        "æ": "ae", "ø": "oe", "å": "aa",
        "Æ": "ae", "Ø": "oe", "Å": "aa",
    }
    for k, v in repl.items():
        text = text.replace(k, v)
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "_", text).strip("_")
    return text or "icon"


def section_slug_from_heading(heading: str) -> str:
    """Prefer an English parenthetical label in a heading, e.g.
    '1. Malm (Ores)' -> 'ores', 'Tunge Kapper (Heavy Cloaks)' -> 'heavy_cloaks'."""
    cleaned = re.sub(r"^\d+\.\s*", "", heading).strip()
    m = re.search(r"\(([^)]+)\)", cleaned)
    if m:
        inner = m.group(1)
        # Drop trailing notes like '— Melee' or '/ Scout Hoods'
        inner = re.split(r"[—/]", inner)[0].strip()
        if (
            inner
            and not re.fullmatch(r"t\d+[–-]t\d+", inner, re.I)
            and not inner.lower().startswith("alternative")
        ):
            return slugify(inner)
    cleaned = re.sub(r"\([^)]*\)", "", cleaned)
    cleaned = re.sub(r"\bark\s*\d+\b[:\s–-]*", "", cleaned, flags=re.I)
    cleaned = re.split(r"[—–]", cleaned)[0].strip()
    return slugify(cleaned)


def parse_tier(text: str) -> int | None:
    """Extract tier number 1..8 from a bullet line like 'T1 – ...' or 'Tier 7 (...)'."""
    m = re.search(r"\b(?:T|Tier\s*)([1-8])\b", text, re.I)
    return int(m.group(1)) if m else None


def parse_ui_strip_id(text: str) -> str | None:
    """Extract exact ID from UI strip bullet like 'Nr. 1 fra venstre (loadout_presets)'."""
    m = re.search(r"Nr\.\s*\d+.*?\(([a-z0-9_]+)\)", text, re.I)
    return m.group(1).lower() if m else None


def parse_doc_sheets(html: str) -> list[dict[str, Any]]:
    """Pair every <img> in the document with its section context and ordered cell names."""
    parser = DocEventParser()
    parser.feed(html)
    events = parser.events

    sheets: list[dict[str, Any]] = []
    current_h1 = ""
    current_sub = ""
    pending_ark = ""
    pending_p_section = ""

    i = 0
    while i < len(events):
        typ, val = events[i]

        if typ == "H1":
            if re.match(r"^Ark\s+\d+", val, re.I):
                pending_ark = val
            else:
                current_h1 = val
                current_sub = ""
                pending_ark = ""
            i += 1
            continue

        if typ == "H2":
            if re.match(r"^Ark\s+\d+", val, re.I):
                pending_ark = val
            else:
                # Named sub-heading (e.g. 'Scout Hoods – Ranged (...)' or 'Spejderhætter – Ark 3')
                pending_ark = val
                if not re.search(r"\bArk\s+\d+\b", val, re.I):
                    current_sub = val
            i += 1
            continue

        if typ in ("H3", "P"):
            # Short standalone section labels (e.g. 'Buer', 'Stave' in sheets_weapons)
            if len(val) <= 35 and not val.startswith(("|", "(", "#", "-", "/", ".")):
                pending_p_section = val
            i += 1
            continue

        if typ == "IMG":
            img_src = val
            ark_heading = pending_ark
            pending_ark = ""

            # Look ahead until the next IMG or major H1 section for ARK heading, bullets, or table
            bullets: list[str] = []
            table_ids: list[str] = []
            strip_order: list[str] = []

            j = i + 1
            while j < len(events):
                ntyp, nval = events[j]
                if ntyp == "IMG":
                    break
                if ntyp == "H1":
                    if re.match(r"^Ark\s+\d+", nval, re.I) and not bullets:
                        ark_heading = nval
                        j += 1
                        continue
                    break
                if ntyp == "H2":
                    if not bullets:
                        ark_heading = nval
                        if not re.search(r"\bArk\s+\d+\b", nval, re.I):
                            current_sub = nval
                        j += 1
                        continue
                    break
                if ntyp == "LI":
                    bullets.append(nval)
                elif ntyp == "P":
                    # Markdown table row with backtick ID (e.g. sheets_resource_nodes)
                    if nval.startswith("|") and "`" in nval:
                        m_id = re.search(r"\(`([a-z0-9_]+)`\)", nval)
                        if m_id:
                            table_ids.append(m_id.group(1))
                    # Explicit UI strip order hint
                    m_ord = re.search(r"venstre mod højre:\s*([^.)]+)", nval, re.I)
                    if m_ord:
                        strip_order = [slugify(x) for x in m_ord.group(1).split(",") if x.strip()]
                j += 1

            # Determine section slug for this sheet
            if current_sub:
                sec_slug = section_slug_from_heading(current_sub)
            elif current_h1:
                sec_slug = section_slug_from_heading(current_h1)
            elif ark_heading:
                sec_slug = section_slug_from_heading(ark_heading)
            elif pending_p_section:
                sec_slug = slugify(pending_p_section)
            else:
                sec_slug = "sheet"

            # Build ordered cell names
            cell_names: list[str] = []
            if table_ids:
                cell_names = table_ids
            elif strip_order:
                cell_names = strip_order
            elif bullets:
                ui_ids = [parse_ui_strip_id(b) for b in bullets]
                if all(ui_ids):
                    cell_names = [u for u in ui_ids if u]
                else:
                    for idx, b in enumerate(bullets):
                        tier = parse_tier(b)
                        if tier is not None:
                            cell_names.append(f"{sec_slug}_t{tier}")
                        else:
                            cell_names.append(f"{sec_slug}_{idx + 1}")

            sheets.append({
                "src": img_src,
                "section": sec_slug,
                "ark": ark_heading or current_h1 or pending_p_section,
                "names": cell_names,
            })
            i = j
            continue

        i += 1

    return sheets


def detect_bg_color(cell: Image.Image) -> tuple[int, int, int]:
    """Estimate the solid dark slate background color from the cell's border pixels."""
    rgb = cell.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    samples = (
        [px[x, 0] for x in range(0, w, 4)]
        + [px[x, h - 1] for x in range(0, w, 4)]
        + [px[0, y] for y in range(0, h, 4)]
        + [px[w - 1, y] for y in range(0, h, 4)]
    )
    rs = sorted(p[0] for p in samples)
    gs = sorted(p[1] for p in samples)
    bs = sorted(p[2] for p in samples)
    mid = len(samples) // 2
    return (rs[mid], gs[mid], bs[mid])


def remove_bg_and_fit(cell: Image.Image, out_size: int = OUT_SIZE) -> Image.Image | None:
    """Flood-fill the dark slate background to transparency, trim, and center
    onto a crisp out_size x out_size RGBA canvas. Returns None if the cell is empty."""
    # Trim a 4px inset first to drop any dark grid-divider border lines on cell edges
    cw, ch = cell.size
    inset = 4 if min(cw, ch) > 32 else 0
    if inset:
        cell = cell.crop((inset, inset, cw - inset, ch - inset))

    bg = detect_bg_color(cell)
    rgba = cell.convert("RGBA")
    w, h = rgba.size

    # Pad by 1px with the detected background color so one floodfill from (0, 0)
    # reaches all 4 edges simultaneously in fast C code.
    padded = Image.new("RGBA", (w + 2, h + 2), (*bg, 255))
    padded.paste(rgba, (1, 1))
    ImageDraw.floodfill(padded, (0, 0), (0, 0, 0, 0), thresh=FLOOD_THRESH)
    cleaned = padded.crop((1, 1, w + 1, h + 1))

    # Check if cell has enough foreground pixels (skips empty trailing T7-T8 cells)
    alpha = cleaned.getchannel("A")
    bbox = alpha.getbbox()
    if not bbox:
        return None
    opaque_count = sum(alpha.histogram()[1:])
    if opaque_count < EMPTY_CELL_MIN_PIXELS:
        return None

    trimmed = cleaned.crop(bbox)
    tw, th = trimmed.size
    pad = round(out_size * ICON_PAD / OUT_SIZE)
    max_dim = out_size - 2 * pad
    scale = min(max_dim / tw, max_dim / th)
    nw = max(1, round(tw * scale))
    nh = max(1, round(th * scale))
    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    ox = (out_size - nw) // 2
    oy = (out_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def slice_grid_cells(im: Image.Image, expected_count: int) -> list[Image.Image]:
    """Slice either a horizontal Nx1 strip (e.g. UI icons) or a 3x2 grid in
    reading order (top-left -> top-center -> top-right -> bottom-left -> ...)."""
    w, h = im.size
    aspect = w / max(1, h)

    # Wide horizontal strip (e.g. 1999x401 = 5x1, 1999x500 = 4x1, 1999x333 = 6x1)
    if aspect >= 2.5:
        cols = expected_count if expected_count > 0 else max(1, round(aspect))
        cells = []
        for c in range(cols):
            x0 = round(c * w / cols)
            x1 = round((c + 1) * w / cols)
            cells.append(im.crop((x0, 0, x1, h)))
        return cells

    # Standard 3x2 grid
    cols, rows = 3, 2
    cells = []
    for r in range(rows):
        y0 = round(r * h / rows)
        y1 = round((r + 1) * h / rows)
        for c in range(cols):
            x0 = round(c * w / cols)
            x1 = round((c + 1) * w / cols)
            cells.append(im.crop((x0, y0, x1, y1)))
    return cells


def process_zip(zip_path: Path) -> tuple[int, list[str]]:
    """Process one Google Docs ZIP archive and return (exported_count, warnings)."""
    category = re.sub(r"^sheets_", "", zip_path.stem)
    out_size = CATEGORY_OUT_SIZES.get(category, OUT_SIZE)
    out_dir = OUT_ICONS_DIR / category
    out_dir.mkdir(parents=True, exist_ok=True)

    exported = 0
    warnings: list[str] = []
    used_names: dict[str, int] = {}

    with zipfile.ZipFile(zip_path, "r") as zf:
        names_in_zip = set(zf.namelist())
        html_files = [n for n in zf.namelist() if n.lower().endswith(".html")]
        if not html_files:
            return 0, [f"No .html file found in {zip_path.name}"]

        html = zf.read(html_files[0]).decode("utf-8", errors="replace")
        sheets = parse_doc_sheets(html)

        paired_imgs = {s["src"] for s in sheets}
        all_imgs = {
            n for n in names_in_zip
            if n.lower().startswith("images/")
            and n.lower().endswith((".png", ".jpg", ".jpeg", ".webp"))
        }
        for unreferenced in sorted(all_imgs - paired_imgs):
            warnings.append(f"Unreferenced image in archive: {unreferenced}")

        for sheet in sheets:
            src = sheet["src"]
            if src not in names_in_zip:
                warnings.append(f"Missing image referenced by HTML: {src}")
                continue
            if not sheet["names"]:
                warnings.append(f"Could not parse cell labels for {src} ({sheet['ark']})")
                continue

            try:
                im = Image.open(io.BytesIO(zf.read(src)))
                im.load()
            except Exception as exc:
                warnings.append(f"Failed to open {src}: {exc}")
                continue

            cells = slice_grid_cells(im, len(sheet["names"]))
            for idx, cell in enumerate(cells):
                # Skip trailing empty cells on partial (e.g. T7-T8) sheets
                if idx >= len(sheet["names"]):
                    continue
                icon = remove_bg_and_fit(cell, out_size=out_size)
                if icon is None:
                    warnings.append(f"Skipped empty cell {idx} in {src} (expected {sheet['names'][idx]})")
                    continue

                stem = sheet["names"][idx]
                count = used_names.get(stem, 0) + 1
                used_names[stem] = count
                filename = f"{stem}.png" if count == 1 else f"{stem}_{count}.png"
                icon.save(out_dir / filename, format="PNG", optimize=True)
                exported += 1

    return exported, warnings


def main() -> int:
    if not RAW_DOCS_DIR.is_dir():
        print(f"Error: raw docs directory not found: {RAW_DOCS_DIR}", file=sys.stderr)
        return 1

    zip_files = sorted(p for p in RAW_DOCS_DIR.iterdir() if p.is_file() and p.suffix.lower() == ".zip")
    ignored = sorted(p.name for p in RAW_DOCS_DIR.iterdir() if p.is_file() and p.suffix.lower() != ".zip")

    if not zip_files:
        print(f"No .zip archives found in {RAW_DOCS_DIR}")
        return 1

    total_exported = 0
    all_warnings: list[tuple[str, str]] = []

    print(f"Slicing {len(zip_files)} archive(s) from {RAW_DOCS_DIR.relative_to(REPO_ROOT)} -> {OUT_ICONS_DIR.relative_to(REPO_ROOT)}/\n")
    if ignored:
        print(f"Ignored non-zip files: {', '.join(ignored)}\n")

    for zp in zip_files:
        count, warns = process_zip(zp)
        total_exported += count
        cat = re.sub(r"^sheets_", "", zp.stem)
        size = CATEGORY_OUT_SIZES.get(cat, OUT_SIZE)
        print(f"  {zp.name:<34} -> assets/icons/{cat + '/':<22} {count:3d} PNGs ({size}x{size})")
        for w in warns:
            all_warnings.append((zp.name, w))

    print(f"\nTotal exported: {total_exported} PNGs")
    if all_warnings:
        print(f"\nSkipped / warnings ({len(all_warnings)}):")
        for zname, msg in all_warnings:
            print(f"  [{zname}] {msg}")
    else:
        print("Skipped / warnings: none")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
