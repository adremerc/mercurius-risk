"""Coletor de manchetes de mercado (RSS/Atom públicos).

Somente manchete, fonte, horário, link e, quando o próprio feed fornece uma
descrição curta, um resumo de até ~200 caracteres sem HTML. Nunca acessa as
páginas dos artigos nem texto integral.

Uso:  python -m mterm.news
"""
from __future__ import annotations

import gzip
import hashlib
import html
import json
import re
import ssl
import sys
import time
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
import zlib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html.entities import name2codepoint
from pathlib import Path
from typing import Callable

UA = "Mozilla/5.0 (MercuriusTerminal)"
TIMEOUT = 10
MAX_ITEMS = 300
SUMMARY_LEN = 200
CACHE = Path.home() / ".mercurius" / "news.json"

_GN = "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q="
_CNBC = "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id="

# Feeds testados e funcionando (dez/2026). Chaves opcionais:
#   section       rótulo da editoria (só para logs/contagem)
#   tier          1 = mais reputada (preferida na deduplicação), padrão 2
#   tz            offset em horas para datas sem fuso (padrão 0 = UTC)
#   max_age_hours janela própria (feeds de baixa frequência, ex. bancos centrais)
#   gn_source     feed via Google News: só aceita itens cujo <source> é este
#   no_summary    ignora <description> (ex. Google News, que só repete o título)
FEEDS: list[dict] = [
    # --- Global ---------------------------------------------------------------
    {"source": "Reuters (via Google News)", "section": "Markets",
     "url": _GN + "site:reuters.com+(markets+OR+economy+OR+stocks+OR+Fed)+when:2d",
     "lang": "en", "region": "Global", "tier": 1, "gn_source": "Reuters", "no_summary": True},
    {"source": "Reuters (via Google News)", "section": "Business",
     "url": _GN + "site:reuters.com/business+when:2d",
     "lang": "en", "region": "Global", "tier": 1, "gn_source": "Reuters", "no_summary": True},
    {"source": "Reuters (via Google News)", "section": "Brazil",
     "url": _GN + "site:reuters.com+(Brazil+OR+Brasil+OR+Petrobras+OR+Ibovespa)+when:2d",
     "lang": "en", "region": "Brasil", "tier": 1, "gn_source": "Reuters", "no_summary": True},
    {"source": "WSJ (via Google News)", "section": "Markets",
     "url": _GN + "site:wsj.com+(markets+OR+economy+OR+stocks)+when:2d",
     "lang": "en", "region": "Global", "tier": 1, "gn_source": "WSJ", "no_summary": True},
    {"source": "Bloomberg", "section": "Markets", "url": "https://feeds.bloomberg.com/markets/news.rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "Bloomberg", "section": "Economics", "url": "https://feeds.bloomberg.com/economics/news.rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "Bloomberg", "section": "Technology", "url": "https://feeds.bloomberg.com/technology/news.rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "Financial Times", "section": "Markets", "url": "https://www.ft.com/markets?format=rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "Financial Times", "section": "Global Economy", "url": "https://www.ft.com/global-economy?format=rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "Financial Times", "section": "Technology", "url": "https://www.ft.com/technology?format=rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "Financial Times", "section": "Companies", "url": "https://www.ft.com/companies?format=rss",
     "lang": "en", "region": "Global", "tier": 1},
    {"source": "The Economist", "section": "Finance & economics",
     "url": "https://www.economist.com/finance-and-economics/rss.xml", "lang": "en", "region": "Global", "tier": 1},
    {"source": "CNBC", "section": "Top News", "url": _CNBC + "100003114", "lang": "en", "region": "Global"},
    {"source": "CNBC", "section": "Economy", "url": _CNBC + "20910258", "lang": "en", "region": "Global"},
    {"source": "CNBC", "section": "Finance", "url": _CNBC + "10000664", "lang": "en", "region": "Global"},
    {"source": "CNBC", "section": "Technology", "url": _CNBC + "19854910", "lang": "en", "region": "Global"},
    {"source": "CNBC", "section": "Investing", "url": _CNBC + "15839069", "lang": "en", "region": "Global"},
    {"source": "CNBC", "section": "Earnings", "url": _CNBC + "10001147", "lang": "en", "region": "Global"},
    {"source": "MarketWatch", "section": "Top Stories",
     "url": "https://feeds.content.dowjones.io/public/rss/mw_topstories", "lang": "en", "region": "Global"},
    {"source": "MarketWatch", "section": "Bulletins",
     "url": "https://feeds.content.dowjones.io/public/rss/mw_bulletins", "lang": "en", "region": "Global"},
    {"source": "Yahoo Finance", "section": "S&P 500 headlines",
     "url": "https://finance.yahoo.com/rss/headline?s=%5EGSPC", "lang": "en", "region": "Global"},
    {"source": "Investing.com", "section": "Stock market",
     "url": "https://www.investing.com/rss/news_25.rss", "lang": "en", "region": "Global"},
    {"source": "Seeking Alpha", "section": "Market Currents",
     "url": "https://seekingalpha.com/market_currents.xml", "lang": "en", "region": "Global"},
    {"source": "BBC", "section": "Business", "url": "https://feeds.bbci.co.uk/news/business/rss.xml",
     "lang": "en", "region": "Global"},
    {"source": "The Guardian", "section": "Business", "url": "https://www.theguardian.com/business/rss",
     "lang": "en", "region": "Global"},
    # --- Brasil ---------------------------------------------------------------
    {"source": "Valor Econômico", "url": "https://valor.globo.com/rss/valor/",
     "lang": "pt", "region": "Brasil", "tier": 1},
    {"source": "Valor Econômico", "section": "Finanças", "url": "https://valor.globo.com/rss/valor/financas/",
     "lang": "pt", "region": "Brasil", "tier": 1},
    {"source": "Valor Econômico", "section": "Empresas", "url": "https://valor.globo.com/rss/valor/empresas/",
     "lang": "pt", "region": "Brasil", "tier": 1},
    {"source": "Estadão", "section": "Economia",
     "url": "https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/economia/",
     "lang": "pt", "region": "Brasil", "tier": 1},
    {"source": "Folha", "section": "Mercado", "url": "https://feeds.folha.uol.com.br/mercado/rss091.xml",
     "lang": "pt", "region": "Brasil", "tier": 1},
    {"source": "InfoMoney", "url": "https://www.infomoney.com.br/feed/", "lang": "pt", "region": "Brasil"},
    {"source": "Investing.com Brasil", "url": "https://br.investing.com/rss/news.rss", "lang": "pt", "region": "Brasil"},
    {"source": "Money Times", "url": "https://www.moneytimes.com.br/feed/", "lang": "pt", "region": "Brasil"},
    {"source": "Exame", "url": "https://exame.com/feed/", "lang": "pt", "region": "Brasil", "tz": -3},
    {"source": "G1", "section": "Economia", "url": "https://g1.globo.com/rss/g1/economia/",
     "lang": "pt", "region": "Brasil"},
    {"source": "Brazil Journal", "url": "https://braziljournal.com/feed/", "lang": "pt", "region": "Brasil"},
    {"source": "Seu Dinheiro", "url": "https://www.seudinheiro.com/feed/", "lang": "pt", "region": "Brasil"},
    # --- Cripto ---------------------------------------------------------------
    {"source": "CoinDesk", "url": "https://www.coindesk.com/arc/outboundfeeds/rss/", "lang": "en", "region": "Cripto"},
    {"source": "The Block", "url": "https://www.theblock.co/rss.xml", "lang": "en", "region": "Cripto"},
    {"source": "Cointelegraph", "url": "https://cointelegraph.com/rss", "lang": "en", "region": "Cripto"},
    {"source": "Decrypt", "url": "https://decrypt.co/feed", "lang": "en", "region": "Cripto"},
    {"source": "Bloomberg", "section": "Crypto", "url": "https://feeds.bloomberg.com/crypto/news.rss",
     "lang": "en", "region": "Cripto", "tier": 1},
    {"source": "Investing.com Brasil", "section": "Cripto", "url": "https://br.investing.com/rss/news_301.rss",
     "lang": "pt", "region": "Cripto"},
    # --- Bancos centrais / reguladores ----------------------------------------
    {"source": "Federal Reserve", "url": "https://www.federalreserve.gov/feeds/press_all.xml",
     "lang": "en", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 7},
    {"source": "Banco Central do Brasil", "section": "Notícias",
     "url": "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias",
     "lang": "pt", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 7},
    {"source": "Banco Central do Brasil", "section": "Atas do Copom",
     "url": "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/atascopom",
     "lang": "pt", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 30},
    {"source": "Banco Central do Brasil", "section": "Focus",
     "url": "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/focus",
     "lang": "pt", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 8},
    {"source": "ECB", "url": "https://www.ecb.europa.eu/rss/press.html",
     "lang": "en", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 7},
    {"source": "Bank of England", "url": "https://www.bankofengland.co.uk/rss/news",
     "lang": "en", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 7},
    {"source": "SEC", "url": "https://www.sec.gov/news/pressreleases.rss",
     "lang": "en", "region": "Bancos centrais", "tier": 1, "max_age_hours": 24 * 7},
]

# --------------------------------------------------------------------------- #
# Tags e tickers (regex com limite de palavra; prefixo "=" = sensível a caixa)
# --------------------------------------------------------------------------- #
_TAGS: dict[str, list[str]] = {
    "IA": [r"=AI", r"=A\.I\.", r"artificial intelligence", r"intelig[êe]ncia artificial", r"=IA",
           r"generative", r"generativa", r"LLMs?", r"ChatGPT", r"Nvidia", r"OpenAI", r"Anthropic",
           r"data ?cent(?:er|re)s?", r"chips?", r"chipmakers?", r"semiconductors?", r"semicondutor(?:es)?",
           r"GPUs?", r"CoreWeave", r"Oracle", r"TSMC", r"Broadcom", r"hyperscalers?", r"xAI", r"DeepSeek"],
    "Fed/Juros": [r"=Fed", r"Federal Reserve", r"FOMC", r"Powell", r"rate cuts?", r"rate hikes?",
                  r"interest rates?", r"juros", r"Copom", r"Selic", r"Banco Central", r"=BC", r"=BCE", r"=ECB",
                  r"Treasury yields?", r"yields?", r"Galípolo", r"Warsh", r"Hassett", r"central bank"],
    "Brasil": [r"Ibovespa", r"=B3", r"=BRL", r"real brasileiro", r"Petrobras", r"=Vale(?! do\b| a pena\b)",
               r"VALE3", r"PETR4", r"Lula", r"Haddad", r"Brasil", r"Brazil", r"Brazilian", r"brasileir[oa]s?",
               r"Tesouro Nacional", r"Planalto", r"Congresso"],
    "Cripto": [r"bitcoin", r"=BTC", r"ether", r"ethereum", r"crypto(?:currenc(?:y|ies))?", r"cripto(?:moedas?)?",
               r"criptoativos?", r"stablecoins?", r"blockchain", r"Coinbase", r"=IBIT", r"Solana", r"XRP",
               r"tokeniza[çc][ãa]o", r"tokenization"],
    "Crédito": [r"high[- ]yield", r"junk bonds?", r"private credit", r"cr[ée]dito privado", r"defaults?",
                r"calotes?", r"debt", r"d[íi]vidas?", r"deb[êe]ntures?", r"credit markets?", r"credit spreads?",
                r"leveraged loans?", r"recupera[çc][ãa]o judicial", r"bankruptcy", r"fal[êe]ncia", r"Chapter 11",
                r"corporate bonds?"],
    "Big tech": [r"Apple", r"Microsoft", r"Alphabet", r"Google", r"Amazon", r"=Meta(?! de\b| fiscal\b| da\b| do\b)",
                 r"Tesla", r"Nvidia", r"Magnificent Seven", r"Big Techs?"],
    "Commodities": [r"oil", r"crude", r"petr[óo]leo", r"=Brent", r"=WTI", r"=OPEC\+?", r"=Opep\+?", r"gold",
                    r"ouro", r"iron ore", r"min[ée]rio", r"copper", r"cobre", r"commodit(?:y|ies|ys|ies)",
                    r"silver", r"natural gas", r"soja", r"soybeans?"],
    "Macro": [r"inflation", r"=CPI", r"=PCE", r"=PIB", r"=GDP", r"payrolls?", r"jobs report", r"jobless",
              r"unemployment", r"desemprego", r"infla[çc][ãa]o", r"=IPCA", r"tariffs?", r"tarifas?",
              r"recession", r"recess[ãa]o", r"fiscal", r"arcabou[çc]o", r"retail sales", r"=PMI"],
}

_TICKERS: dict[str, list[str]] = {
    "NVDA": [r"Nvidia", r"=NVDA"],
    "MSFT": [r"Microsoft", r"=MSFT"],
    "GOOGL": [r"Alphabet", r"Google", r"=GOOGL?"],
    "AMZN": [r"Amazon", r"=AMZN"],
    "META": [r"=Meta(?! de\b| fiscal\b| da\b| do\b)", r"Facebook", r"=META"],
    "AAPL": [r"Apple", r"=AAPL"],
    "TSLA": [r"Tesla", r"=TSLA"],
    "ORCL": [r"Oracle", r"=ORCL"],
    "CRWV": [r"CoreWeave", r"=CRWV"],
    "AMD": [r"=AMD"],
    "AVGO": [r"Broadcom", r"=AVGO"],
    "TSM": [r"TSMC", r"Taiwan Semiconductor", r"=TSM"],
    "MU": [r"Micron"],
    "ANT": [r"Anthropic"],
    "SPCX": [r"SpaceX", r"=SPCX"],
    "PLTR": [r"Palantir", r"=PLTR"],
    "PETR4": [r"Petrobras", r"=PETR[34]"],
    "VALE3": [r"=Vale(?! do\b| a pena\b)", r"=VALE3?"],
    "IBIT": [r"=IBIT", r"spot bitcoin ETFs?", r"bitcoin ETFs?", r"ETFs? de bitcoin"],
    "BTC": [r"bitcoin", r"=BTC"],
}


def _compile(table: dict[str, list[str]]) -> list[tuple[str, re.Pattern]]:
    out = []
    for key, pats in table.items():
        ci = [p for p in pats if not p.startswith("=")]
        cs = [p[1:] for p in pats if p.startswith("=")]
        if ci:
            out.append((key, re.compile(r"(?<!\w)(?:" + "|".join(ci) + r")(?!\w)", re.IGNORECASE)))
        if cs:
            out.append((key, re.compile(r"(?<!\w)(?:" + "|".join(cs) + r")(?!\w)")))
    return out


_TAG_RX = _compile(_TAGS)
_TICKER_RX = _compile(_TICKERS)


def _match(rx: list[tuple[str, re.Pattern]], text: str) -> list[str]:
    seen: list[str] = []
    for key, pat in rx:
        if key not in seen and pat.search(text):
            seen.append(key)
    return seen


def tag(title: str, summary: str = "", region: str = "") -> tuple[list[str], list[str]]:
    """(tags, tickers) a partir de título + resumo."""
    text = f"{title} {summary}"
    tags = _match(_TAG_RX, text)
    if region == "Cripto" and "Cripto" not in tags:
        tags.append("Cripto")
    order = list(_TAGS)
    return sorted(tags, key=order.index), _match(_TICKER_RX, text)


# --------------------------------------------------------------------------- #
# HTTP + parsing
# --------------------------------------------------------------------------- #
def _ssl_context() -> ssl.SSLContext:
    try:  # certifi resolve cadeias incompletas (ECB, G1) no Windows
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


_CTX = _ssl_context()


def _get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={
        "User-Agent": UA, "Accept-Encoding": "gzip, deflate",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5"})
    with urllib.request.urlopen(req, timeout=TIMEOUT, context=_CTX) as r:
        data = r.read(8 * 1024 * 1024)
        enc = (r.headers.get("Content-Encoding") or "").lower()
    if "gzip" in enc or data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    elif "deflate" in enc:
        data = zlib.decompress(data)
    return data


_ENTITY = re.compile(rb"&(?!#\d+;|#x[0-9a-fA-F]+;|(?:amp|lt|gt|quot|apos);)([A-Za-z][A-Za-z0-9]*;)?")
_CTRL = re.compile(rb"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def _sanitize(data: bytes) -> bytes:
    """Conserta XML 'quase válido' comum em feeds: entidades HTML e '&' soltos."""
    def fix(m: re.Match) -> bytes:
        name = m.group(1)
        if name:
            cp = name2codepoint.get(name[:-1].decode("ascii", "ignore"))
            if cp is not None:
                return b"&#%d;" % cp
            return b"&amp;" + name
        return b"&amp;"
    return _ENTITY.sub(fix, _CTRL.sub(b"", data))


def _parse_xml(data: bytes) -> ET.Element:
    data = data.lstrip(b"\xef\xbb\xbf \t\r\n")
    try:
        return ET.fromstring(data)
    except ET.ParseError:
        return ET.fromstring(_sanitize(data))


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def _child(el: ET.Element, *names: str) -> ET.Element | None:
    for name in names:
        for ch in el:
            if _local(ch.tag) == name:
                return ch
    return None


def _text(el: ET.Element | None) -> str:
    if el is None:
        return ""
    return "".join(el.itertext()).strip()


def _parse_date(raw: str, tz_hours: float = 0) -> datetime | None:
    raw = (raw or "").strip()
    if not raw:
        return None
    dt = None
    try:
        dt = parsedate_to_datetime(raw)
    except (TypeError, ValueError, IndexError):
        pass
    if dt is None:
        s = raw.replace("Z", "+00:00") if raw.endswith("Z") else raw
        try:
            dt = datetime.fromisoformat(s)
        except ValueError:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone(timedelta(hours=tz_hours)))
    return dt.astimezone(timezone.utc)


_TAG_HTML = re.compile(r"<[^>]+>")
_WS = re.compile(r"\s+")


def clean(s: str) -> str:
    """Remove HTML/entidades e normaliza espaços."""
    s = html.unescape(_TAG_HTML.sub(" ", s or ""))
    return _WS.sub(" ", html.unescape(s)).strip()


def _summary(raw: str, title: str) -> str:
    s = clean(raw)
    if not s or len(s) < 20:
        return ""
    nt, ns = _norm_title(title), _norm_title(s)
    if ns == nt or ns.startswith(nt) and len(ns) - len(nt) < 25:
        return ""
    if len(s) > SUMMARY_LEN:
        cut = s[:SUMMARY_LEN].rsplit(" ", 1)[0].rstrip(" ,;:-")
        s = cut + "…"
    return s


def _norm_title(t: str) -> str:
    t = unicodedata.normalize("NFKD", t.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return _WS.sub(" ", re.sub(r"[^\w\s]", " ", t)).strip()


def _item_id(link: str, title: str) -> str:
    return hashlib.sha1((link or title).encode("utf-8")).hexdigest()[:16]


def parse_feed(data: bytes, feed: dict, now: datetime) -> list[dict]:
    """Converte RSS 2.0 / RSS 1.0 / Atom em itens normalizados."""
    root = _parse_xml(data)
    entries = [el for el in root.iter() if _local(el.tag) in ("item", "entry")]
    out = []
    tz_hours = feed.get("tz", 0)
    for el in entries:
        title = clean(_text(_child(el, "title")))
        if not title:
            continue
        if feed.get("gn_source"):
            src = _text(_child(el, "source"))
            if src and src.lower() != feed["gn_source"].lower():
                continue
            suffix = f" - {src or feed['gn_source']}"
            if title.endswith(suffix):
                title = title[: -len(suffix)].strip()
        link_el = _child(el, "link")
        link = ""
        if link_el is not None:
            link = (link_el.text or "").strip()
            if not link:  # Atom: <link rel="alternate" href=...>
                links = [ch for ch in el if _local(ch.tag) == "link"]
                alt = [ch for ch in links if ch.get("rel", "alternate") == "alternate"] or links
                link = (alt[0].get("href") or "").strip() if alt else ""
        if not link:
            g = _child(el, "guid", "id")
            if g is not None and (g.text or "").startswith("http"):
                link = g.text.strip()
        date_raw = _text(_child(el, "pubdate", "published", "updated", "date", "issued"))
        ts = _parse_date(date_raw, tz_hours) or now
        if ts > now + timedelta(minutes=10):
            ts = now
        summary = ""
        if not feed.get("no_summary"):
            summary = _summary(_text(_child(el, "description", "summary")), title)
        tags, tickers = tag(title, summary, feed["region"])
        out.append({
            "id": _item_id(link, title),
            "title": title,
            "source": feed["source"],
            "link": link,
            "ts": ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "lang": feed["lang"],
            "region": feed["region"],
            "summary": summary,
            "tags": tags,
            "tickers": tickers,
            "_tier": feed.get("tier", 2),
            "_feed": _feed_name(feed),
        })
    return out


def _feed_name(feed: dict) -> str:
    return f"{feed['source']} / {feed['section']}" if feed.get("section") else feed["source"]


# --------------------------------------------------------------------------- #
# API pública
# --------------------------------------------------------------------------- #
def fetch(max_age_hours: float = 48, log: Callable[[str], None] | None = print,
          feeds: list[dict] | None = None, max_items: int = MAX_ITEMS,
          stats: dict | None = None) -> list[dict]:
    """Baixa todos os feeds em paralelo e devolve manchetes deduplicadas, mais novas primeiro.

    `stats` (opcional) recebe {nome_do_feed: nº de itens brutos ou 'erro: ...'}.
    """
    log = log or (lambda _m: None)
    feeds = FEEDS if feeds is None else feeds
    now = datetime.now(timezone.utc).replace(microsecond=0)

    def one(feed: dict) -> tuple[dict, list[dict] | None, str]:
        try:
            return feed, parse_feed(_get(feed["url"]), feed, now), ""
        except Exception as e:  # um feed quebrado não derruba os demais
            return feed, None, f"{type(e).__name__}: {str(e)[:120]}"

    items: list[dict] = []
    with ThreadPoolExecutor(max_workers=16) as ex:
        for feed, got, err in ex.map(one, feeds):
            name = _feed_name(feed)
            if got is None:
                log(f"[news] falhou {name}: {err}")
                if stats is not None:
                    stats[name] = f"erro: {err}"
                continue
            limit = now - timedelta(hours=feed.get("max_age_hours", max_age_hours))
            fresh = [it for it in got if datetime.fromisoformat(it["ts"].replace("Z", "+00:00")) >= limit]
            if not got:
                log(f"[news] {name}: feed vazio")
            if stats is not None:
                stats[name] = len(fresh)
            items.extend(fresh)

    # deduplica por título normalizado: prefere fonte mais reputada, depois a mais antiga
    best: dict[str, dict] = {}
    for it in items:
        key = _norm_title(it["title"])
        cur = best.get(key)
        if cur is None or (it["_tier"], it["ts"]) < (cur["_tier"], cur["ts"]):
            best[key] = it
    # mesma URL em feeds diferentes (ex. editorias do Valor)
    by_id: dict[str, dict] = {}
    for it in best.values():
        cur = by_id.get(it["id"])
        if cur is None or (it["_tier"], it["ts"]) < (cur["_tier"], cur["ts"]):
            by_id[it["id"]] = it
    out = _balanced(list(by_id.values()), max_items)
    for it in out:
        it.pop("_tier", None)
        it.pop("_feed", None)
    return out


def _balanced(items: list[dict], max_items: int) -> list[dict]:
    """Aplica o teto em rodízio por fonte (as N mais novas de cada uma), para que
    fontes de alto volume (ex. Valor) não expulsem as demais; fontes tier 1 recebem
    cota ~1,5x maior. Saída por data desc."""
    by_src: dict[str, list[dict]] = {}
    for it in items:
        by_src.setdefault(it["source"], []).append(it)
    ranked = []
    for lst in by_src.values():
        lst.sort(key=lambda x: x["ts"], reverse=True)
        ranked.extend((i * (0.67 if it["_tier"] == 1 else 1.0), it) for i, it in enumerate(lst))
    ranked.sort(key=lambda r: (r[0], r[1]["_tier"]))
    keep = [it for _, it in ranked[:max_items]]
    return sorted(keep, key=lambda x: x["ts"], reverse=True)


def save(items: list[dict], path: Path | str = CACHE) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "items": items}
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(path)
    return path


def load(path: Path | str = CACHE) -> list[dict]:
    path = Path(path)
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return data.get("items", []) if isinstance(data, dict) else data


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    t0 = time.time()
    stats: dict = {}
    items = fetch(stats=stats)
    dt = time.time() - t0
    p = save(items)
    print(f"\n{len(items)} manchetes em {dt:.1f}s -> {p}\n")
    print("Itens por feed (após filtro de idade, antes da deduplicação):")
    for name, n in stats.items():
        print(f"  {str(n):>5}  {name}")
    per_src: dict[str, int] = {}
    for it in items:
        per_src[it["source"]] = per_src.get(it["source"], 0) + 1
    print("\nItens finais por fonte:")
    for src, n in sorted(per_src.items(), key=lambda kv: -kv[1]):
        print(f"  {n:>5}  {src}")
    print("\n15 mais recentes:")
    for it in items[:15]:
        tags = ",".join(it["tags"] + it["tickers"])
        print(f"  {it['ts'][5:16].replace('T', ' ')}  [{it['source']}] {it['title'][:110]}" + (f"  ({tags})" if tags else ""))
