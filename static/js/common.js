/* Utilitários compartilhados: formatação, gráficos TradingView (séries no tempo) e Plotly (superfícies, mapas, barras). */
(function () {
  'use strict';
  const M = window.M = { pages: {}, charts: [], plots: [], live: null, data: {} };
  M.$ = id => document.getElementById(id);
  const NFc = {};
  M.NF = d => (NFc[d] = NFc[d] || new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
  M.pct = (x, d = 1, sign = false) => x == null || !isFinite(x) ? '–' : (sign && x > 0 ? '+' : '') + M.NF(d).format(x * 100) + '%';
  M.num = (x, d = 2) => x == null || !isFinite(x) ? '–' : M.NF(d).format(x);
  M.cls = x => x == null ? '' : (x > 0 ? 'pos' : x < 0 ? 'neg' : '');
  M.C = { amber: '#FFA028', red: '#FF4B4B', grey: '#8A8A8A', teal: '#3CC3B5', ink: '#E8E8E8', blue: '#5AA9FF', green: '#2BD46A',
          violet: '#B68CFF', yellow: '#FFD23F' };
  M.PALETTE = ['#FFA028', '#FF4B4B', '#5AA9FF', '#3CC3B5', '#2BD46A', '#B68CFF', '#E8E8E8', '#FFD23F'];
  M.idxFmt = v => M.NF(1).format(v);
  M.pctFmt = v => M.NF(1).format(v) + '%';
  M.esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Modo estático (site no GitHub Pages): cada rota da API vira um arquivo JSON gerado por mterm.build_site */
  M.STATIC = !!window.MERCURIUS_STATIC;
  M.url = p => M.STATIC ? 'api/' + p.replace(/^\/api\//, '').replace(/[\/?&=]/g, '_') + '.json' : p;
  M.api = async (path) => {
    for (let i = 0; ; i++) {  // 503 = servidor reiniciando ou recalculando: espera e tenta de novo
      const r = await fetch(M.url(path), { cache: 'no-store' });
      if (r.status === 503 && i < 60) { await new Promise(ok => setTimeout(ok, 2000)); continue; }
      const j = await r.json();
      if (!r.ok || j.error) throw new Error(j.error || ('HTTP ' + r.status));
      return j;
    }
  };

  /* painel padrão */
  M.panel = (n, title, sub, body, span = 'c12', tools = '') =>
    `<section class="panel ${span}"><div class="ph"><span class="n">${n}</span><h2>${title}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}${tools ? `<div class="tools">${tools}</div>` : ''}<button type="button" class="dl" title="Baixar este painel como imagem (PNG)" aria-label="Baixar como imagem">PNG</button></div><div class="pb">${body}</div></section>`;

  /* Baixar um painel como imagem: título + gráfico/tabela + rodapé da Mercurius */
  M.snap = async (sec, btn) => {
    if (!window.html2canvas) { alert('Não consegui carregar o gerador de imagens. Verifique a internet e recarregue a página.'); return; }
    const label = btn.textContent; btn.disabled = true; btn.textContent = 'gerando…';
    const id = 'snap' + Date.now();
    sec.dataset.snapid = id;
    try {
      // Plotly (inclusive o 3D em WebGL) vira PNG pelo próprio Plotly; o resto o html2canvas desenha
      const plots = [...sec.querySelectorAll('.js-plotly-plot')];
      const imgs = await Promise.all(plots.map(p => Plotly.toImage(p, { format: 'png', width: p.clientWidth, height: p.clientHeight, scale: 2 })));
      plots.forEach((p, i) => { p.dataset.snapimg = i; });
      // TradingView: a própria biblioteca tira a foto do gráfico (eixos inclusos); legenda e logo continuam por cima
      const lws = [...sec.querySelectorAll('[data-lw]')].filter(el => el.__lw);
      const lwImgs = lws.map(el => { try { return el.__lw.takeScreenshot().toDataURL('image/png'); } catch (e) { return null; } });
      lws.forEach((el, i) => { el.dataset.snaplw = i; });
      const wide = Math.max(sec.offsetWidth, ...[...sec.querySelectorAll('.tw')].map(t => t.scrollWidth + 24));
      const when = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
      // altura do conteúdo (o painel pode estar esticado para acompanhar o vizinho da mesma linha) + rodapé
      const ph = sec.querySelector('.ph'), pb = sec.querySelector('.pb');
      const tall = (ph ? ph.offsetHeight : 0) + (pb ? pb.offsetHeight : sec.offsetHeight) + 40;
      const canvas = await html2canvas(sec, { backgroundColor: '#0B0B0B', scale: 2, logging: false, useCORS: true,
        width: wide, height: tall, windowWidth: Math.max(document.documentElement.clientWidth, wide + 40),
        onclone: doc => {
          const c = doc.querySelector(`[data-snapid="${id}"]`);
          if (!c) return;
          c.style.width = wide + 'px'; c.style.height = 'auto';
          c.querySelectorAll('.dl').forEach(b => b.remove());
          c.querySelectorAll('.tw').forEach(t => { t.style.overflow = 'visible'; });
          c.querySelectorAll('[data-snapimg]').forEach(p => {
            const o = plots[+p.dataset.snapimg], img = doc.createElement('img');
            img.src = imgs[+p.dataset.snapimg]; img.style.cssText = `width:${o.clientWidth}px;height:${o.clientHeight}px;display:block`;
            p.innerHTML = ''; p.appendChild(img);
          });
          c.querySelectorAll('[data-snaplw]').forEach(el => {
            const i = +el.dataset.snaplw, o = lws[i], src = lwImgs[i], tv = el.querySelector('.tv-lightweight-charts');
            if (!src || !tv) return;
            const img = doc.createElement('img');
            img.src = src; img.style.cssText = `width:${o.clientWidth}px;height:${o.clientHeight}px;display:block`;
            tv.replaceWith(img);
          });
          const f = doc.createElement('div');
          f.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 12px;border-top:1px solid #1E1E1E;font:11px JetBrains Mono,Consolas,monospace;color:#6E6E6E';
          f.innerHTML = `<img src="static/img/logo-branco.png" style="height:18px;opacity:.75" alt=""><span>Mercurius Capital Research · ${when}</span>`;
          c.appendChild(f);
        } });
      const title = (sec.querySelector('h2') || {}).textContent || 'painel';
      const slug = title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      const a = document.createElement('a');
      a.download = `mercurius_${slug}_${ymd}.png`;
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      btn.textContent = 'Baixado';
    } catch (e) {
      console.error(e); btn.textContent = 'falhou';
    } finally {
      delete sec.dataset.snapid;
      sec.querySelectorAll('[data-snapimg]').forEach(p => { delete p.dataset.snapimg; });
      sec.querySelectorAll('[data-snaplw]').forEach(p => { delete p.dataset.snaplw; });
      setTimeout(() => { btn.disabled = false; btn.textContent = label; }, 1500);
    }
  };
  document.addEventListener('click', e => { const b = e.target.closest('.ph .dl'); if (b) M.snap(b.closest('.panel'), b); });
  /* Linha de indicadores compacta: valor em branco; verde/vermelho só quando o número é uma variação (+/−) */
  M.kpis = items => `<section class="kpis" style="grid-template-columns:repeat(${items.length},minmax(0,1fr))">` + items.map(x => {
    const v = String(x[1]), c = /^\+/.test(v) ? 'pos' : /^[−-]\d/.test(v) ? 'neg' : '';
    const s = String(x[3] || '').replace(/<[^>]+>/g, '');
    return `<div class="kpi" title="${M.esc(s)}"><div class="l">${x[0]}</div><div class="v ${c}">${v}</div><div class="s">${x[3] || ''}</div></div>`;
  }).join('') + '</section>';

  /* TradingView Lightweight Charts */
  M.mk = (el, fmt = M.idxFmt, opts = {}) => {
    const ch = LightweightCharts.createChart(el, Object.assign({ autoSize: true,
      layout: { background: { type: 'solid', color: '#0B0B0B' }, textColor: '#8A8A8A', fontFamily: 'JetBrains Mono, Consolas, monospace', fontSize: 11,
        attributionLogo: false },  // crédito ao TradingView fica no rodapé da página (licença Apache 2.0)
      grid: { vertLines: { color: '#151515' }, horzLines: { color: '#151515' } },
      rightPriceScale: { borderColor: '#2A2A2A', scaleMargins: { top: .12, bottom: .06 } },
      timeScale: { borderColor: '#2A2A2A', rightOffset: 4, fixLeftEdge: true, fixRightEdge: true },
      crosshair: { mode: LightweightCharts.CrosshairMode.Normal,
        vertLine: { color: '#FFA028', width: 1, style: 2, labelBackgroundColor: '#FFA028' },
        horzLine: { color: '#444', width: 1, style: 2, labelBackgroundColor: '#2A2A2A' } },
      localization: { locale: 'pt-BR', priceFormatter: fmt, dateFormat: 'dd/MM/yyyy' } }, opts));
    M.charts.push(ch);
    el.__lw = ch;  // para baixar como imagem (takeScreenshot)
    el.dataset.lw = '1';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const lg = document.createElement('img');
    lg.src = 'static/img/logo-branco.png'; lg.alt = ''; lg.className = 'mlogo';
    el.appendChild(lg);
    return ch;
  };
  M.line = (ch, data, color, w = 2, style = 0) => { const s = ch.addLineSeries({ color, lineWidth: w, lineStyle: style, priceLineVisible: false }); s.setData(data); return s; };
  M.area = (ch, data, color, alpha = .28) => {
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
    const s = ch.addAreaSeries({ lineColor: color, topColor: `rgba(${rgb(color)},${alpha})`, bottomColor: `rgba(${rgb(color)},0.02)`, lineWidth: 2, priceLineVisible: false });
    s.setData(data); return s;
  };
  M.under = (ch, data, color) => {
    const s = ch.addBaselineSeries({ baseValue: { type: 'price', price: 0 }, topLineColor: 'rgba(0,0,0,0)', topFillColor1: 'rgba(0,0,0,0)', topFillColor2: 'rgba(0,0,0,0)',
      bottomLineColor: color, bottomFillColor1: 'rgba(255,160,40,.04)', bottomFillColor2: color === M.C.red ? 'rgba(255,75,75,.35)' : 'rgba(255,160,40,.35)', lineWidth: 2, priceLineVisible: false });
    s.setData(data); return s;
  };
  M.legend = (ch, el, items, fmt) => {
    const draw = (vals, date) => {
      el.innerHTML = (date ? `<span class="dt">${date}</span>` : '') + items.map((it, i) =>
        `<span><i style="background:${it.color}"></i>${it.name} <b style="color:${it.color}">${vals[i] == null ? '–' : fmt(vals[i])}</b></span>`).join('');
    };
    const last = () => items.map(it => { const d = it.data; return d && d.length ? d[d.length - 1].value : null; });
    draw(last());
    ch.subscribeCrosshairMove(p => {
      if (!p || !p.time) { draw(last()); return; }
      const t = typeof p.time === 'string' ? p.time : `${p.time.year}-${String(p.time.month).padStart(2, '0')}-${String(p.time.day).padStart(2, '0')}`;
      const [y, m, d] = t.split('-');
      draw(items.map(it => { const v = p.seriesData.get(it.series); return v ? v.value : null; }), `${d}/${m}/${y}`);
    });
  };
  /* gráfico de linhas completo com legenda: specs = [{name,data,color,kind:'line'|'area'|'under',w,style}] */
  M.tsChart = (holder, specs, fmt = M.idxFmt, opts = {}) => {
    holder.innerHTML = '<div class="legend"></div>';
    const ch = M.mk(holder, fmt, opts);
    const items = specs.map(sp => {
      const s = sp.kind === 'area' ? M.area(ch, sp.data, sp.color) : sp.kind === 'under' ? M.under(ch, sp.data, sp.color) : M.line(ch, sp.data, sp.color, sp.w || 2, sp.style || 0);
      return { name: sp.name, color: sp.color, series: s, data: sp.data };
    });
    if (opts.log) ch.priceScale('right').applyOptions({ mode: LightweightCharts.PriceScaleMode.Logarithmic });
    ch.timeScale().fitContent();
    M.legend(ch, holder.querySelector('.legend'), items, fmt);
    ch._items = items;
    return ch;
  };

  /* Plotly com o tema do terminal */
  const AX = { gridcolor: '#171717', zerolinecolor: '#2A2A2A', linecolor: '#2A2A2A', tickfont: { color: '#8A8A8A' }, title: { font: { color: '#8A8A8A', size: 11 } } };
  M.ax = (extra = {}) => Object.assign({}, AX, extra, extra.title ? { title: Object.assign({}, AX.title, typeof extra.title === 'string' ? { text: extra.title } : extra.title) } : {});
  M.PL = (extra = {}) => Object.assign({ paper_bgcolor: '#0B0B0B', plot_bgcolor: '#0B0B0B',
    font: { family: 'JetBrains Mono, Consolas, monospace', color: '#9A9A9A', size: 11 }, margin: { l: 56, r: 16, t: 12, b: 44 },
    xaxis: M.ax(), yaxis: M.ax(), showlegend: false,
    hoverlabel: { bgcolor: '#141414', bordercolor: '#FFA028', font: { color: '#E8E8E8', family: 'JetBrains Mono, Consolas, monospace' } } }, extra);
  M.plot = (el, data, layout = {}) => { Plotly.react(el, data, M.PL(layout), { displayModeBar: false, responsive: true }); if (!M.plots.includes(el)) M.plots.push(el); };
  M.RISK = [[0, '#0B0B0B'], [0.15, '#2A0A06'], [0.35, '#7A160C'], [0.55, '#D23015'], [0.75, '#FF7A22'], [0.9, '#FFC35A'], [1, '#FFE29A']];
  M.VOLSC = [[0, '#060606'], [0.2, '#33230A'], [0.45, '#946313'], [0.7, '#E09A1F'], [0.88, '#FFD27E'], [1, '#FFF0C8']];

  M.spark = (values, w = 110, h = 26) => {
    if (!values || values.length < 2) return '';
    const lo = Math.min(...values), hi = Math.max(...values);
    const pts = values.map((y, i) => `${(i / (values.length - 1) * w).toFixed(1)},${(h - 2 - (y - lo) / (hi - lo || 1) * (h - 4)).toFixed(1)}`).join(' ');
    const up = values[values.length - 1] >= values[0];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${up ? M.C.green : M.C.red}" stroke-width="1.4"/></svg>`;
  };
  M.ramp = (v, lo, hi, cols = ['#5AA9FF', '#8FB0E0', '#E0A060', '#FF7A22', '#FF4B4B']) => {
    if (v == null || !isFinite(v)) return '#555';
    const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    return cols[Math.round(t * (cols.length - 1))];
  };
  M.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  M.clear = () => {
    M.charts.forEach(c => { try { c.remove(); } catch (e) {} }); M.charts = [];
    M.plots.forEach(p => { try { Plotly.purge(p); } catch (e) {} }); M.plots = [];
  };
  M.error = (view, e) => { view.innerHTML = `<section class="panel c12"><div class="pb neg">Não consegui carregar esta tela: ${M.esc(e.message || e)}</div></section>`; };
})();
