"""Package the extension into dist/zhijian-wenku8-v<version>.zip (manifest at the zip root)."""
from pathlib import Path
import json
import zipfile

ROOT = Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
VERSION = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))["version"]
OUT = ROOT / "dist" / f"zhijian-wenku8-v{VERSION}.zip"
OUT.parent.mkdir(parents=True, exist_ok=True)

with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as zf:
    for path in sorted(EXT.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(EXT)
        if rel.parts and rel.parts[0] in {"_metadata", ".git"}:
            continue
        zf.write(path, rel.as_posix())
    for extra in ("README.md", "LICENSE"):
        path = ROOT / extra
        if path.exists():
            zf.write(path, extra)

print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
