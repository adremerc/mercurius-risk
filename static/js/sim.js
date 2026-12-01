/* F3 · SIM — Monte Carlo estrutural com superfície de risco */
(function () {
  'use strict';
  const { $, pct, num, C } = M;
  /* Os 4 cenários de 2027 (Tabela 2 do paper, mais um cenário de aceleração). */
  const SC = [
    { n: 'Aceleração', cor: '#3CC3B5', capex: '+35% a +70%', mult: '+35%', eco: 'A IA acelera e os labs multiplicam a receita', mkt: 'Fornecedores e memória sobem; múltiplos se recuperam' },
    { n: 'Desaceleração ordenada', cor: '#5AA9FF', capex: '+10% a +25%', mult: '+5%', eco: 'PIB de 1,5% a 2,2%; desemprego até 4,4%', mkt: 'Bolsa de lado; fornecedores abaixo das grandes; uma ou duas reestruturações de dívida' },
    { n: 'Freio c/ estresse de crédito', cor: '#D23015', capex: '0% a −15%', mult: '−10%', eco: 'PIB de 0,5% a 1,5%; desemprego de 4,5% a 5%', mkt: 'Ações de IA −20% a −30%; high yield acima de 5 pp; Oracle perde o grau de investimento' },
    { n: 'Recessão puxada pela IA', cor: '#FF4B4B', capex: '−30% a −40%', mult: '−26%', eco: 'PIB negativo; desemprego acima de 5,5%', mkt: 'S&P −25% ou mais; default de um neocloud grande; perdas no crédito privado' }];
  /* Visões prontas: pesos dos 4 cenários + premissas. */
  const VIEWS = [
    { id: 'merc', n: 'Base Mercurius', p: [0, 50, 35, 15], cp: 10, amp: 1.25,
      d: 'A visão do paper: desaceleração ordenada é o mais provável, com 35% de freio e 15% de recessão puxada pela IA.' },
    { id: 'mkt', n: 'Mercados de previsão', p: [0, 45, 24, 31], cp: 10, amp: 1.25,
      d: 'Recessão no nível que Polymarket e JPMorgan precificam: cerca de 30% até o fim de 2027.' },
    { id: 'otim', n: 'Tese otimista', p: [55, 35, 8, 2], cp: 10, amp: 1.25,
      d: 'A IA acelera: capex sobe 35% a 70% e os múltiplos se recuperam. Freio e recessão quase descartados.' },
    { id: 'sev', n: 'Estresse severo', p: [0, 15, 40, 45], cp: 15, amp: 1.75,
      d: 'Freio e recessão dominam, e o preço de chips e memória cai junto (amplificador 1,75×), como no ciclo de memória de 2022–23.' }];
  const MET = [['loss', 'Perda > 30% na cesta'], ['crwv', 'Default CoreWeave'], ['orcl', 'Default Oracle'], ['nvda', 'Nvidia cai > 50%']];
  const st = { p: [0, 50, 35, 15], cp: 10, amp: 1.25, metric: 'loss', view: 'merc', d: null, res: {} };
  const q = v => `acc=${v.p[0]}&ord=${v.p[1]}&fre=${v.p[2]}&rec=${v.p[3]}&cp=${v.cp / 100}&amp=${v.amp}`;

  function mix(p) {
    const tot = p.reduce((a, b) => a + b, 0) || 1;
    return `<div class="mix">${p.map((x, i) => x ? `<i style="width:${100 * x / tot}%;background:${SC[i].cor}" title="${SC[i].n} ${Math.round(100 * x / tot)}%"></i>` : '').join('')}</div>
      <div class="mixl">${p.map((x, i) => x ? `<span><i style="background:${SC[i].cor}"></i>${Math.round(100 * x / tot)}%</span>` : '').join('')}</div>`;
  }
  function cards() {
    $('simCards').innerHTML = VIEWS.map(v => {
      const r = st.res[v.id];
      return `<button type="button" class="card ${st.view === v.id ? 'on' : ''}" data-v="${v.id}">
        <span class="ct">${v.n}</span><span class="cd">${v.d}</span>${mix(v.p)}
        <span class="cr">${r ? `<span><b class="neg">${pct(r.stats.loss, 0)}</b> perda &gt; 30%</span><span><b class="${M.cls(r.stats.med)}">${pct(r.stats.med, 0, true)}</b> mediana</span><span><b class="neg">${pct(r.stats.var95, 0)}</b> VaR 95%</span>` : '<span class="mut">calculando…</span>'}</span>
      </button>`;
    }).join('') + (st.view === 'custom' ? `<div class="card on custom"><span class="ct">Personalizado</span>${mix(st.p)}<span class="cd">capex no preço ${st.cp > 0 ? '+' : ''}${st.cp}% · amplificador ${num(st.amp, 2)}×</span></div>` : '');
    document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => pick(b.dataset.v));
  }
  function pick(id) {
    const v = VIEWS.find(x => x.id === id);
    Object.assign(st, { view: id, p: v.p.slice(), cp: v.cp, amp: v.amp });
    cards(); refreshCtl();
    if (st.res[id]) { st.d = st.res[id]; render(); } else run();
  }
  function controls() {
    const tot = st.p.reduce((a, b) => a + b, 0) || 1;
    return `<div class="ctl">${SC.map((s, i) => `<div><label for="p${i}"><span><i class="sw" style="background:${s.cor}"></i>${s.n}</span><output>${Math.round(100 * st.p[i] / tot)}%</output></label><input id="p${i}" type="range" min="0" max="100" step="1" value="${st.p[i]}"></div>`).join('')}
      <div><label for="cp">Crescimento do capex já no preço<output>${st.cp > 0 ? '+' : ''}${st.cp}%</output></label><input id="cp" type="range" min="-20" max="40" step="5" value="${st.cp}"></div>
      <div><label for="amp">Amplificador de preço dos chips<output>${num(st.amp, 2)}×</output></label><input id="amp" type="range" min="1" max="2.5" step="0.25" value="${st.amp}"></div></div>
      <p class="note">“Capex já no preço” é o crescimento que o mercado já desconta; só a surpresa contra ele move os lucros. O amplificador aplica a queda de preço de chips e memória quando o capex decepciona.</p>`;
  }
  const custom = () => { st.view = 'custom'; cards(); refreshCtl(true); runD(); };
  function bind() {
    SC.forEach((_, i) => { $('p' + i).oninput = e => { st.p[i] = +e.target.value; custom(); }; });
    $('cp').oninput = e => { st.cp = +e.target.value; custom(); };
    $('amp').oninput = e => { st.amp = +e.target.value; custom(); };
  }
  function refreshCtl(keepFocus) {
    const id = keepFocus && document.activeElement ? document.activeElement.id : null;
    $('simCtl').innerHTML = controls(); bind();
    if (id && $(id)) $(id).focus();
  }
  const runD = M.debounce(() => run(), 350);
  async function run() {
    $('simBusy').textContent = 'recalculando…';
    st.d = await M.api('/api/sim?' + q(st));
    $('simBusy').textContent = '';
    render();
  }
  function legend() {
    return `<div class="tw"><table><tr><th>Cenário</th><th>Capex de IA em 2027</th><th>Múltiplo das ações de IA</th><th style="text-align:left">Economia</th><th style="text-align:left">Mercados</th></tr>${SC.map(s =>
      `<tr><td class="nm"><i class="sw" style="background:${s.cor}"></i><b>${s.n}</b></td><td>${s.capex}</td><td>${s.mult}</td><td class="nm mut">${s.eco}</td><td class="nm mut">${s.mkt}</td></tr>`).join('')}</table></div>
      <p class="note">Cenários da Tabela 2 do paper Mercurius, mais um cenário de aceleração. Cada trajetória sorteia um cenário pelos pesos da visão escolhida, um crescimento de capex dentro da faixa e uma variação de múltiplo. O lucro dos fornecedores responde com a alavancagem operacional do teste de estresse; neoclouds e Oracle seguem o modelo de Merton.</p>`;
  }
  function surface() {
    const s = st.d.surf, Z = s.z[st.metric];
    const cen = s.cen.map(c => {
      const ix = s.x.reduce((b, x, i) => Math.abs(x - c.x) < Math.abs(s.x[b] - c.x) ? i : b, 0);
      const iy = s.y.reduce((b, y, i) => Math.abs(y - c.y) < Math.abs(s.y[b] - c.y) ? i : b, 0);
      return Object.assign({ z: Z[iy][ix] }, c);
    });
    const tot = st.p.reduce((a, b) => a + b, 0) || 1;
    M.plot($('simS'), [{ type: 'surface', x: s.x, y: s.y, z: Z, colorscale: M.RISK, cmin: 0, cmax: 100, showscale: false, opacity: .97,
      contours: { z: { show: true, usecolormap: false, color: 'rgba(232,232,232,.35)', width: 1, start: 10, end: 90, size: 10, project: { z: true } } },
      lighting: { ambient: .75, diffuse: .6, specular: .15, roughness: .8 },
      hovertemplate: 'capex %{x:.0f}%<br>múltiplo %{y:.0f}%<br>P = %{z:.0f}%<extra></extra>' },
    { type: 'scatter3d', mode: 'markers+text', x: cen.map(c => c.x), y: cen.map(c => c.y), z: cen.map(c => c.z + 4),
      text: cen.map(c => `${c.name.split(' ')[0]} ${Math.round(100 * c.p / tot)}%`), textposition: 'top center', textfont: { color: '#E8E8E8', size: 11 },
      marker: { size: 5, color: '#E8E8E8' }, hoverinfo: 'text' }],
    { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: { bgcolor: '#0B0B0B', camera: { eye: { x: -1.55, y: -1.55, z: .85 } }, aspectratio: { x: 1.2, y: 1.1, z: .7 },
      xaxis: { title: 'Capex 2027 (%)', color: '#8A8A8A', gridcolor: '#222' }, yaxis: { title: 'Múltiplo (%)', color: '#8A8A8A', gridcolor: '#222' },
      zaxis: { title: 'P (%)', range: [0, 100], color: '#8A8A8A', gridcolor: '#222' } } });
    const dmax = Math.max(...s.dens.flat());
    M.plot($('simC'), [{ type: 'contour', x: s.x, y: s.y, z: Z, colorscale: M.RISK, zmin: 0, zmax: 100,
      contours: { coloring: 'heatmap', showlabels: true, labelfont: { color: '#E8E8E8', size: 10 }, start: 10, end: 90, size: 10 }, line: { color: 'rgba(232,232,232,.25)', width: .6 },
      colorbar: { thickness: 10, outlinewidth: 0, ticksuffix: '%', tickfont: { color: '#8A8A8A' } }, hovertemplate: 'capex %{x:.0f}% · múltiplo %{y:.0f}%<br>P = %{z:.0f}%<extra></extra>' },
    { type: 'contour', x: s.x, y: s.y, z: s.dens, showscale: false, contours: { coloring: 'none', start: dmax * .2, end: dmax, size: dmax / 4 }, line: { color: '#E8E8E8', width: 1.4, dash: 'dash' }, hoverinfo: 'skip' },
    { type: 'scatter', mode: 'markers+text', x: cen.map(c => c.x), y: cen.map(c => c.y), text: cen.map(c => c.name), textposition: 'top center', textfont: { color: '#E8E8E8', size: 11 },
      marker: { size: 9, color: '#E8E8E8', line: { color: '#0B0B0B', width: 2 } }, hovertemplate: '%{text}<extra></extra>' },
    { type: 'scatter', mode: 'lines', x: [s.cp, s.cp], y: [s.y[0], s.y[s.y.length - 1]], line: { color: C.blue, width: 1.5, dash: 'dot' }, hoverinfo: 'skip' }],
    { xaxis: M.ax({ title: 'Crescimento do capex em 2027 (%) · pontilhado azul = já no preço', ticksuffix: '%' }), yaxis: M.ax({ title: 'Variação do múltiplo (%)', ticksuffix: '%' }), margin: { l: 60, r: 10, t: 10, b: 48 } });
  }
  function hist() {
    const h = st.d.hist, mids = h.edges.slice(0, -1).map((e, i) => (e + h.edges[i + 1]) / 2 * 100);
    const cols = { 'Aceleração': C.teal, 'Desaceleração ordenada': C.blue, 'Freio c/ estresse de crédito': '#D23015', 'Recessão puxada pela IA': C.red };
    const var95 = -st.d.stats.var95 * 100;
    M.plot($('simH'), h.series.map(s => ({ type: 'bar', x: mids, y: s.counts, name: `${s.name} (mediana ${pct(s.med, 0, true)})`, marker: { color: cols[s.name] || C.amber },
      hovertemplate: s.name + '<br>%{x:.0f}%: %{y} trajetórias<extra></extra>' })),
    { barmode: 'stack', bargap: .05, showlegend: true, legend: { orientation: 'h', y: 1.14, font: { color: '#9A9A9A' } },
      xaxis: M.ax({ title: 'Retorno da cesta em 12 meses (%)', range: [-95, 160], ticksuffix: '%' }), yaxis: M.ax({ title: 'Trajetórias' }),
      shapes: [{ type: 'line', x0: var95, x1: var95, yref: 'paper', y0: 0, y1: 1, line: { color: C.ink, width: 1.2, dash: 'dot' } }],
      annotations: [{ x: var95, yref: 'paper', y: .97, text: 'VaR 95%', showarrow: false, xanchor: 'left', xshift: 4, font: { color: '#E8E8E8', size: 11 } }], margin: { l: 56, r: 10, t: 40, b: 44 } });
  }
  function render() {
    const s = st.d.stats;
    $('simK').innerHTML = M.kpis([['P(perda > 30%)', pct(s.loss, 1), 'neg', '12 meses · cesta de 19 ações'], ['VaR 95%', pct(s.var95, 1), 'neg', 'perda'],
      ['Expected shortfall 97,5%', pct(s.es, 1), 'neg', 'média dos 2,5% piores'], ['Retorno mediano', pct(s.med, 1, true), M.cls(s.med), ''], ['P(retorno > 0)', pct(s.pos, 0), 'amb', '']]);
    $('simMet').innerHTML = MET.map(([k, l]) => `<button type="button" data-m="${k}" class="${st.metric === k ? 'on' : ''}">${l}</button>`).join('');
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.metric = b.dataset.m; render(); });
    surface(); hist();
    const g = { sup: C.blue, hyp: C.teal, weak: C.red };
    $('simB').innerHTML = st.d.names.map(r => `<span class="amb"><b>${r.t}</b></span><div class="b"><i style="width:${r.big * 100}%;background:${g[r.g]}"></i></div>
      <span>${pct(r.big, 0)}</span><span class="${r.dflt == null ? 'mut' : 'neg'}">${r.dflt == null ? '' : 'default ' + pct(r.dflt, 0)}</span>`).join('');
  }

  M.pages.sim = {
    async mount(v) {
      v.innerHTML = M.panel(1, 'Escolha uma visão para 2027', 'clique em um cartão · os resultados já vêm calculados',
          `<div class="cards" id="simCards"></div>
           <details class="adv" ${M.STATIC ? 'hidden' : ''}><summary>Personalizar pesos e premissas</summary><div id="simCtl"></div></details><p class="note" id="simBusy"></p>`, 'c12') +
        `<div id="simK" style="grid-column:span 12"></div>` +
        M.panel(2, 'Superfície de risco', 'arraste para girar', '<div class="chart lg" id="simS"></div>', 'c6', '<span id="simMet" class="tools"></span>') +
        M.panel(3, 'Mapa topográfico', 'curvas de nível · tracejado = onde os cenários põem a probabilidade', '<div class="chart lg" id="simC"></div>', 'c6') +
        M.panel(4, 'Distribuição do retorno em 12 meses', '20 mil trajetórias, empilhadas por cenário', '<div class="chart" id="simH"></div>', 'c8') +
        M.panel(5, 'Chance de cair mais de 50%', 'azul fornecedores · verde-água hiperescaladoras · vermelho elos fracos', '<div class="bars" id="simB"></div>', 'c4') +
        M.panel(6, 'O que cada cenário significa', 'Tabela 2 do paper Mercurius', legend(), 'c12');
      st.res = {};
      cards(); refreshCtl();
      // calcula as 4 visões de uma vez; os cartões mostram os resultados lado a lado
      await Promise.all(VIEWS.map(async x => { try { st.res[x.id] = await M.api('/api/sim?' + q(x)); cards(); } catch (e) {} }));
      if (st.view !== 'custom') pick(st.view); else run();
    },
  };
})();
