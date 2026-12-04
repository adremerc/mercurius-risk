"""Gera api/news.json para o site (roda no GitHub Actions a cada 5 min, 24 horas por dia).

Só manchete, fonte, hora e link de cada feed RSS público; nenhum texto de matéria é copiado.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import noticias_fontes as news  # noqa: E402

out = Path(sys.argv[1] if len(sys.argv) > 1 else "api/news.json")
items = news.fetch(max_age_hours=24, log=print)
if not items:
    print("Nenhuma manchete coletada; mantendo o arquivo atual")
    sys.exit(0)
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(dict(items=items[:300], at=datetime.now(timezone.utc).isoformat(timespec="seconds")),
                          ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{len(items)} manchetes gravadas em {out}")
