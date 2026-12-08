/* F1 · CARTEIRA */
(function () {
  'use strict';
  const { $, pct, num, cls, C } = M;
  let D = null, cur = 'brl', range = 'ALL', perf = null;

  function kpis() {
    const L = M.live, m = D.metrics, b = m.ibov_brl, c = m.cart_brl, u = m.cart_usd, bu = m.ibov_usd;
    const t = L && L.port != null ? [pct(L.port, 2, true), cls(L.port), `Ibov ${L.ibov ? pct(L.ibov.d, 2, true) : '–'} · B3 ${L.b3 || '–'}`] : ['–', 'mut', 'aguardando cotações'];
    return M.kpis([['Carteira hoje', t[0], t[1], t[2]],
      ['R$ desde 2024', pct(c.tot, 1, true), c.tot > b.tot ? 'pos' : 'neg', `Ibovespa ${pct(b.tot, 1, true)}`],
      ['US$ desde 2024', pct(u.tot, 1, true), u.tot > bu.tot ? 'pos' : 'neg', `Ibovespa ${pct(bu.tot, 1, true)}`],
      ['Vol · Sharpe', `${pct(c.vol, 1)} · ${num(c.sharpe)}`, 'amb', `Ibov ${pct(b.vol, 1)} · ${num(b.sharpe)}`],
      ['Queda máxima', pct(c.maxdd, 1), 'neg', `Ibovespa ${pct(b.maxdd, 1)}`],
      ['VaR 99% 1 mês', pct(D.garch.var21, 1), 'neg', `GARCH · vol hoje ${pct(D.garch.vol, 1)}`],
      dolar()]);
  }
  /* dólar ao vivo (AwesomeAPI a cada 5 min, via index.html); sem ela, a cotação do terminal */
  function dolar() {
    const f = M.fxMelhor ? M.fxMelhor() : null;
    if (!f) return ['Dólar (USD/BRL)', '–', '', 'aguardando cotação'];
    const dia = f.pct != null ? `${pct(f.pct, 2, true)} no dia · ` : '';
    const faixa = f.hi ? `mín ${num(f.lo, 3)} · máx ${num(f.hi, 3)} · ` : '';
    return ['Dólar (USD/BRL)', 'R$ ' + num(f.bid, 3), '', `${dia}${faixa}${f.hora} · ${f.fonte}`];
  }
  function posTable() {
    const la = (M.live && M.live.assets) || {};
    return '<tr><th>ETF</th><th>Classe</th><th>Último</th><th>Dia</th><th>Peso / alvo</th><th>R$ desde 2024</th><th>US$</th><th>Vol</th><th>% do risco</th><th>β IA</th><th>12 meses</th></tr>' +
      D.positions.map(p => {
        const l = la[p.etf], px = l ? l.p : p.ultimo, d = l ? l.d : p.dia;
        const sp = D.series.assets[p.etf].slice(-252).filter((_, i) => i % 2 === 0).map(x => x.value);
        return `<tr><td class="tk">${p.etf}</td><td class="nm"><span class="reg ${p.reg}">${p.reg}</span>${p.nome}</td>
          <td class="${l ? 'live' : ''}">${num(px)}</td><td class="${cls(d)}">${pct(d, 2, true)}</td>
          <td>${pct(p.peso, 1)}<span class="mut"> / ${pct(p.alvo, 1)}</span></td>
          <td class="${cls(p.r_brl)}">${pct(p.r_brl, 0, true)}</td><td class="${cls(p.r_usd)}">${pct(p.r_usd, 0, true)}</td>
          <td>${pct(p.vol, 0)}</td><td><span class="rbar ${p.risco > 0.3 ? 'hot' : ''}" style="width:${Math.max(1, p.risco * 90)}px"></span>${pct(p.risco, 0)}</td>
          <td>${num(p.beta_ia)}</td><td>${M.spark(sp)}</td></tr>`;
      }).join('');
  }
  function setPerf() {
    const S = D.series, brl = cur === 'brl';
    const specs = [{ name: brl ? 'Carteira' : 'Carteira em US$', data: brl ? S.cart_brl : S.cart_usd, color: C.amber, kind: 'area' },
      { name: brl ? 'Ibovespa' : 'Ibovespa em US$', data: brl ? S.ibov_brl : S.ibov_usd, color: C.red },
      { name: brl ? 'CDI' : 'S&P 500', data: brl ? S.cdi : S.spx, color: brl ? C.grey : C.teal, style: brl ? 2 : 0, w: brl ? 1.5 : 2 }];
    if (perf) { try { perf.remove(); } catch (e) {} M.charts = M.charts.filter(c => c !== perf); }
    perf = M.tsChart($('ch_perf'), specs);
    applyRange();
  }
  function applyRange() {
    const s = D.series.cart_brl, last = s[s.length - 1].time, to = new Date(last);
    if (range === 'ALL') { perf.timeScale().fitContent(); return; }
    let from;
    if (range === 'YTD') from = new Date(to.getFullYear(), 0, 1); else { from = new Date(to); from.setMonth(from.getMonth() - { '1M': 1, '3M': 3, '6M': 6, '1A': 12 }[range]); }
    perf.timeScale().setVisibleRange({ from: from.toISOString().slice(0, 10), to: last });
  }
  function tools() {
    return `<button type="button" data-c="brl" class="${cur === 'brl' ? 'on' : ''}">R$</button><button type="button" data-c="usd" class="${cur === 'usd' ? 'on' : ''}">US$</button><span class="sep"></span>` +
      ['1M', '3M', '6M', 'YTD', '1A', 'ALL'].map(r => `<button type="button" data-r="${r}" class="${r === range ? 'on' : ''}">${r === 'ALL' ? 'Tudo' : r}</button>`).join('');
  }
  function bindTools() {
    document.querySelectorAll('#perfTools button').forEach(b => b.onclick = () => {
      if (b.dataset.c) { cur = b.dataset.c; setPerf(); } else { range = b.dataset.r; applyRange(); }
      $('perfTools').innerHTML = tools(); bindTools();
    });
  }
  function risk() {
    const rows = [...D.positions].sort((a, b) => b.risco - a.risco);
    const top = rows[0];
    const cc = D.corr.cols.map(c => c.replace('11', '').replace('39', ''));
    const col = v => v == null ? '#111' : v < 0 ? `rgba(43,212,106,${Math.min(.6, -v)})` : `rgba(255,${Math.round(160 - 100 * v)},40,${.12 + v * .6})`;
    return `<div class="rc">${rows.map(p => `<span class="amb"><b>${p.etf}</b></span>
        <div class="bar" title="risco ${pct(p.risco, 0)} · capital ${pct(p.peso, 0)}"><i style="width:${Math.max(0, p.risco) * 100}%;background:${p.risco > 0.3 ? C.red : C.amber}"></i><b style="left:${p.peso * 100}%"></b></div>
        <span>${pct(p.risco, 0)} <span class="mut">/ ${pct(p.peso, 0)}</span></span>`).join('')}</div>
      <p class="note">Barra = parcela do risco; traço branco = parcela do capital. <b>${top.etf}</b> é ${pct(top.peso, 0)} do capital e ${pct(top.risco, 0)} do risco.</p>
      <div class="tw" style="margin-top:12px"><table class="heat"><tr><th></th>${cc.map(c => `<th>${c}</th>`).join('')}</tr>${D.corr.rows.map((r, i) =>
        `<tr><td class="tk">${cc[i]}</td>${r.map(v => `<td style="background:${col(v)}">${num(v, 2)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }
  function metrics() {
    const m = D.metrics, cols = [['cart_brl', 'Carteira R$'], ['ibov_brl', 'Ibovespa R$'], ['cart_usd', 'Carteira US$'], ['ibov_usd', 'Ibovespa US$']];
    const rows = [['Retorno total', 'tot', 'p1s'], ['Retorno anualizado', 'cagr', 'p1s'], ['Volatilidade', 'vol', 'p1'], ['Sharpe (CDI / T-bill)', 'sharpe', 'n'],
      ['Sortino', 'sortino', 'n'], ['Queda máxima', 'maxdd', 'p1'], ['Calmar', 'calmar', 'n'], ['β ao Ibovespa', 'beta', 'nb'], ['Correlação c/ Ibovespa', 'corr', 'nb'],
      ['Tracking error', 'te', 'p1b'], ['Information ratio', 'ir', 'nb'], ['Captura na alta', 'up', 'p0b'], ['Captura na baixa', 'down', 'p0b'],
      ['Meses acima do Ibovespa', 'hit', 'p0b'], ['VaR 95% diário', 'var95', 'p2'], ['ES 97,5% diário', 'es975', 'p2'], ['Pior mês', 'worst_m', 'p1s'], ['Melhor mês', 'best_m', 'p1s']];
    const f = (v, t) => t.startsWith('p1') ? pct(v, 1, t.includes('s')) : t.startsWith('p0') ? pct(v, 0) : t === 'p2' ? pct(v, 2) : num(v);
    return '<div class="tw"><table><tr><th></th>' + cols.map(c => `<th>${c[1]}</th>`).join('') + '</tr>' + rows.map(r => '<tr><td class="nm">' + r[0] + '</td>' +
      cols.map(c => { const isB = c[0].startsWith('ibov') && r[2].endsWith('b'); return `<td class="${isB ? 'mut' : c[0].startsWith('cart') ? 'amb' : ''}">${isB ? '–' : f(m[c[0]][r[1]], r[2])}</td>`; }).join('') + '</tr>').join('') + '</table></div>';
  }
  function stress() {
    const b = D.beta, c = D.crash;
    return '<div class="tw"><table><tr><th>Cenário</th><th>Cesta IA</th><th>S&amp;P 500</th><th>Carteira R$</th><th>Carteira US$</th><th>Ibovespa R$</th></tr>' +
      D.stress.map(s => `<tr><td class="nm">${s.nome}${s.real ? ' <span class="amb">✓ realizado</span>' : ''}</td><td class="${cls(s.ia)}">${pct(s.ia, 0, true)}</td>
        <td>${s.spx == null ? '–' : pct(s.spx, 0, true)}</td><td class="${cls(s.brl)}">${pct(s.brl, 1, true)}</td><td class="${cls(s.usd)}">${pct(s.usd, 1, true)}</td>
        <td class="${cls(s.ibov)}">${pct(s.ibov, 1, true)}</td></tr>`).join('') + '</table></div>' +
      (b ? `<p class="note">Regressão semanal (Newey-West, ${b.n} semanas): em US$ β IA <b>${num(b.ia_usd)}</b> ± ${num(b.ia_se)}, β S&amp;P <b>${num(b.spx_usd)}</b>, R² ${num(b.r2)}. Em R$ o β IA cai para ${num(b.ia_brl)}: o real se desvaloriza no estresse e amortece.` +
        (c ? `<br>Crash realizado (${c.peak} → ${c.trough}): cesta IA ${pct(c.ai, 1, true)}, carteira <b>${pct(c.port_brl, 1, true)}</b> em R$ e ${pct(c.port_usd, 1, true)} em US$, Ibovespa ${pct(c.ibov, 1, true)}.` : '') +
        '<br>R² baixo: o estresse linear tende a subestimar a cauda.</p>' : '');
  }
  function boot12() {
    const h = D.boot.hist, c = D.boot.cdi;
    const rows = [['Mediana', 'med', 1, true], ['Pior 5%', 'p5', 1, true], ['Pior 1%', 'p1', 1, true], ['P(retorno &lt; 0)', 'neg', 1, false], ['P(perda &gt; 10%)', 'l10', 1, false], ['P(bater o CDI)', 'cdi', 0, false]];
    return `<div class="tw"><table><tr><th>12 meses, em R$</th><th>Histórico</th><th>Centrado no CDI (${pct(D.cdi_now, 1)})</th></tr>` +
      rows.map(r => `<tr><td class="nm">${r[0]}</td><td>${pct(h[r[1]], r[2], r[3])}</td><td class="amb">${pct(c[r[1]], r[2], r[3])}</td></tr>`).join('') + '</table></div>' +
      `<p class="note">5.000 caminhos com blocos de 21 pregões da própria carteira. A coluna centrada no CDI tira a sorte do período e é a referência.<br>GARCH: vol <b>${pct(D.garch.vol, 1)}</b> a.a.; VaR 99% de 1 dia ${pct(D.garch.var1, 2)} e de 1 mês <b>${pct(D.garch.var21, 1)}</b>.</p>`;
  }

  /* ---------- simulação "sem ETFs": mesma regra da carteira oficial (retornos diários, rebalanceamento mensal) ---------- */
  const SX = { ex: new Set(), modo: 'regiao', moeda: 'brl' };
  function pesosSem() {
    const pos = D.positions.filter(p => !SX.ex.has(p.etf));
    if (!pos.length) return null;
    const w = {};
    if (SX.modo === 'regiao') {  // mantém 50/50: o peso de quem sai fica com a mesma região
      const regs = ['BR', 'EXT'];
      const alvoReg = r => D.positions.filter(p => p.reg === r).reduce((a, p) => a + p.alvo, 0);
      const vivas = regs.filter(r => pos.some(p => p.reg === r));
      const sobra = regs.filter(r => !vivas.includes(r)).reduce((a, r) => a + alvoReg(r), 0);  // região inteira removida: vai para a outra
      vivas.forEach(r => {
        const ps = pos.filter(p => p.reg === r), tot = ps.reduce((a, p) => a + p.alvo, 0);
        const alvo = alvoReg(r) + sobra / vivas.length;
        ps.forEach(p => { w[p.etf] = alvo * p.alvo / tot; });
      });
    } else {
      const tot = pos.reduce((a, p) => a + p.alvo, 0);
      pos.forEach(p => { w[p.etf] = p.alvo / tot; });
    }
    return w;
  }
  function simular(w) {
    const dias = D.series.cart_brl.map(x => x.time);
    const px = {};
    Object.keys(w).forEach(k => { px[k] = new Map(D.series.assets[k].map(x => [x.time, x.value])); });
    let hold = {}; Object.keys(w).forEach(k => { hold[k] = w[k] * 100; });
    let mes = dias[0].slice(0, 7);
    const out = [];
    dias.forEach((d, i) => {
      if (d.slice(0, 7) !== mes) { const s = Object.values(hold).reduce((a, b) => a + b, 0); Object.keys(w).forEach(k => { hold[k] = w[k] * s; }); mes = d.slice(0, 7); }
      if (i > 0) Object.keys(w).forEach(k => { const a = px[k].get(dias[i - 1]), b = px[k].get(d); if (a && b) hold[k] *= b / a; });
      out.push({ time: d, value: Object.values(hold).reduce((a, b) => a + b, 0) });
    });
    return out;
  }
  function emUsd(s) {  // fator do dólar = carteira em US$ / carteira em R$ (mesma base de 02/01/2024)
    const f = new Map(D.series.cart_usd.map((x, i) => [x.time, x.value / D.series.cart_brl[i].value]));
    return s.map(x => ({ time: x.time, value: x.value * (f.get(x.time) || NaN) })).filter(x => isFinite(x.value));
  }
  function estat(s, cdi) {
    const v = s.map(x => x.value), r = v.slice(1).map((x, i) => x / v[i] - 1);
    const n = r.length, tot = v[v.length - 1] / v[0] - 1, m = r.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1));
    let pico = -Infinity, dd = 0; v.forEach(x => { pico = Math.max(pico, x); dd = Math.min(dd, x / pico - 1); });
    let sharpe = null;
    if (cdi) {
      const c = new Map(cdi.map(x => [x.time, x.value]));
      const ex = s.slice(1).map((x, i) => (x.value / s[i].value - 1) - ((c.get(x.time) / c.get(s[i].time) - 1) || 0));
      sharpe = ex.reduce((a, b) => a + b, 0) / n / sd * Math.sqrt(252);
    }
    const anos = {}; let ant = v[0];
    s.forEach((x, i) => { const y = x.time.slice(0, 4), prox = s[i + 1]; if (!prox || prox.time.slice(0, 4) !== y) { anos[y] = x.value / ant - 1; ant = x.value; } });
    return { tot, cagr: (1 + tot) ** (252 / n) - 1, vol: sd * Math.sqrt(252), sharpe, dd, anos };
  }
  function semEtf() {
    const btn = D.positions.map(p => `<button type="button" data-sx="${p.etf}" class="${SX.ex.has(p.etf) ? 'on' : ''}">${SX.ex.has(p.etf) ? '− ' : ''}${p.etf}</button>`).join('');
    return `<div class="tools" style="margin:0 0 10px;justify-content:flex-start">${btn}<span class="sep"></span>
        <button type="button" data-sm="regiao" class="${SX.modo === 'regiao' ? 'on' : ''}">Mantém 50/50</button>
        <button type="button" data-sm="prop" class="${SX.modo === 'prop' ? 'on' : ''}">Proporcional</button><span class="sep"></span>
        <button type="button" data-sc="brl" class="${SX.moeda === 'brl' ? 'on' : ''}">R$</button>
        <button type="button" data-sc="usd" class="${SX.moeda === 'usd' ? 'on' : ''}">US$</button></div>
      <div style="display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:14px">
        <div class="chart" id="ch_sem"></div><div class="tw" id="semT"></div></div>
      <p class="note" id="semN"></p>`;
  }
  let chSem = null;
  function desenharSem() {
    const el = $('ch_sem'); if (!el) return;
    const w = pesosSem(), usd = SX.moeda === 'usd';
    const atual = usd ? D.series.cart_usd : D.series.cart_brl, ibov = usd ? D.series.ibov_usd : D.series.ibov_brl;
    let sem = w ? simular(w) : null;
    if (sem && usd) sem = emUsd(sem);
    if (chSem) { try { chSem.remove(); } catch (e) {} M.charts = M.charts.filter(c => c !== chSem); }
    const specs = [{ name: 'Carteira atual', data: atual, color: C.amber, w: 2 }];
    if (sem && SX.ex.size) specs.push({ name: 'Sem ' + [...SX.ex].join(', '), data: sem, color: C.teal, w: 2 });
    specs.push({ name: 'Ibovespa', data: ibov, color: C.red, w: 1.3 });
    if (!usd) specs.push({ name: 'CDI', data: D.series.cdi, color: C.grey, w: 1.2, style: 2 });
    chSem = M.tsChart(el, specs);
    const cdi = usd ? null : D.series.cdi;
    const cols = [['Carteira atual', estat(atual, cdi)]];
    if (sem && SX.ex.size) cols.push(['Sem ' + [...SX.ex].join(', '), estat(sem, cdi)]);
    cols.push(['Ibovespa', estat(ibov, cdi)]);
    const anos = Object.keys(cols[0][1].anos);
    const lin = (rot, f) => `<tr><td class="nm">${rot}</td>${cols.map(([, e]) => `<td>${f(e)}</td>`).join('')}</tr>`;
    $('semT').innerHTML = `<table><tr><th></th>${cols.map(([n]) => `<th>${n}</th>`).join('')}</tr>` +
      lin('Retorno total', e => `<span class="${cls(e.tot)}">${pct(e.tot, 1, true)}</span>`) +
      lin('Ao ano', e => pct(e.cagr, 1, true)) +
      lin('Volatilidade', e => pct(e.vol, 1)) +
      lin('Sharpe (CDI)', e => e.sharpe == null ? '–' : num(e.sharpe)) +
      lin('Queda máxima', e => `<span class="neg">${pct(e.dd, 1)}</span>`) +
      anos.map(y => lin(y, e => `<span class="${cls(e.anos[y])}">${pct(e.anos[y], 1, true)}</span>`)).join('') + '</table>';
    const pesos = w ? Object.entries(w).map(([k, x]) => `${k} ${pct(x, 1)}`).join(' · ') : 'nenhum ETF selecionado';
    $('semN').innerHTML = SX.ex.size ? `<b>Pesos simulados:</b> ${pesos}. Mesma regra da carteira oficial: rebalanceamento mensal desde 02/01/2024. Simulação histórica, não recomendação.`
      : 'Clique em um ou mais ETFs para ver a carteira sem eles. "Mantém 50/50" redistribui o peso dentro da mesma região; "Proporcional" redistribui entre todos.';
  }
  function bindSem() {
    document.querySelectorAll('[data-sx]').forEach(b => b.onclick = () => {
      const k = b.dataset.sx; SX.ex.has(k) ? SX.ex.delete(k) : SX.ex.add(k);
      if (SX.ex.size >= D.positions.length) SX.ex.delete(k);  // ao menos um ETF fica
      $('semBox').innerHTML = semEtf(); bindSem(); desenharSem();
    });
    document.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => { SX.modo = b.dataset.sm; $('semBox').innerHTML = semEtf(); bindSem(); desenharSem(); });
    document.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { SX.moeda = b.dataset.sc; $('semBox').innerHTML = semEtf(); bindSem(); desenharSem(); });
  }
  M.simularSem = (ex, modo = 'regiao') => { const s0 = new Set(SX.ex), m0 = SX.modo; SX.ex = new Set(ex); SX.modo = modo; const w = pesosSem(); const r = simular(w); SX.ex = s0; SX.modo = m0; return { w, r }; };

  M.pages.carteira = {
    async mount(v) {
      D = await M.api('/api/cart'); perf = null;
      v.innerHTML = `<div id="cartK" style="grid-column:span 12">${kpis()}</div>` +
        M.panel(1, 'Desempenho', '', '<div class="chart" id="ch_perf"></div>', 'c8', `<span id="perfTools" class="tools">${tools()}</span>`) +
        M.panel(2, 'De onde vem o risco', 'contribuição de Euler · último ano', risk(), 'c4') +
        M.panel(3, 'Posições', '50% Brasil · 50% exterior · rebalanceamento mensal', `<div class="tw"><table id="posT">${posTable()}</table></div><p class="note" id="posN"></p>`, 'c12') +
        M.panel(4, 'Queda desde o pico', 'em reais', '<div class="chart sm" id="ch_dd"></div>', 'c6') +
        M.panel(5, 'Volatilidade anualizada', 'janela de 63 pregões e GJR-GARCH', '<div class="chart sm" id="ch_vol"></div>', 'c6') +
        M.panel(6, 'Risco e retorno', 'carteira × Ibovespa desde 02/01/2024', metrics(), 'c5') +
        M.panel(7, 'Estresse', 'cenários do paper e o crash da IA de 2026', stress(), 'c7') +
        M.panel(8, 'Próximos 12 meses', 'bootstrap em blocos de 21 pregões', boot12(), 'c12') +
        M.panel(9, 'Simular sem ETFs', 'como teria sido a carteira sem um ou mais ETFs, desde 02/01/2024', '<div id="semBox"></div>', 'c12');
      chSem = null; $('semBox').innerHTML = semEtf(); bindSem(); desenharSem();
      $('posN').innerHTML = '<b>Amarelo</b> = cotação ao vivo (Yahoo; B3 com ~15 min de atraso). IBIT39 ao vivo = IBIT × dólar.' + D.notes.map(n => `<br>${n}`).join('');
      bindTools(); setPerf();
      M.tsChart($('ch_dd'), [{ name: 'Carteira', data: D.series.dd_cart, color: C.amber, kind: 'under' }, { name: 'Ibovespa', data: D.series.dd_ibov, color: C.red, w: 1.5 }], M.pctFmt);
      M.tsChart($('ch_vol'), [{ name: 'Carteira', data: D.series.vol_cart, color: C.amber }, { name: 'Ibovespa', data: D.series.vol_ibov, color: C.red, w: 1.5 },
        { name: 'GARCH', data: D.series.vol_garch, color: C.ink, w: 1, style: 2 }], M.pctFmt);
    },
    onLive() { if (!D) return; const k = $('cartK'), t = $('posT'); if (k) k.innerHTML = kpis(); if (t) t.innerHTML = posTable(); },
  };
})();
