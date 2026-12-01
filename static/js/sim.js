/* F3 · SIM — Monte Carlo estrutural com superfície de risco */
(function () {
  'use strict';
  const { $, pct, num, C } = M;
  /* Os 4 cenários de 2027 (Tabela 2 do paper, mais um cenário de aceleração). */
  const SC = [
    { n: 'Aceleração', cor: '#8FA9FF', capex: '+35% a +70%', mult: '+35%', eco: 'A IA acelera e os labs multiplicam a receita', mkt: 'Fornecedores e memória sobem; múltiplos se recuperam' },
    { n: 'Desaceleração ordenada', cor: '#4A6CF7', capex: '+10% a +25%', mult: '+5%', eco: 'PIB de 1,5% a 2,2%; desemprego até 4,4%', mkt: 'Bolsa de lado; fornecedores abaixo das grandes; uma ou duas reestruturações de dívida' },
    { n: 'Freio c/ estresse de crédito', cor: '#B8C0D2', capex: '0% a −15%', mult: '−10%', eco: 'PIB de 0,5% a 1,5%; desemprego de 4,5% a 5%', mkt: 'Ações de IA −20% a −30%; high yield acima de 5 pp; Oracle perde o grau de investimento' },
    { n: 'Recessão puxada pela IA', cor: '#E5484D', capex: '−30% a −40%', mult: '−26%', eco: 'PIB negativo; desemprego acima de 5,5%', mkt: 'S&P −25% ou mais; default de um neocloud grande; perdas no crédito privado' }];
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
    document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { tourSet(false); pick(b.dataset.v); });
  }
  function pick(id, auto) {
    if (auto) tourBar();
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
  const custom = () => { tourSet(false); st.view = 'custom'; cards(); refreshCtl(true); runD(); };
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
  /* ---------- animação: superfície que gira sozinha e tour automático pelas visões ---------- */
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // começa olhando do canto de baixo risco: a "parede" de risco sobe ao fundo
  const RISK3D = [[0, '#121E44'], [0.15, '#182A60'], [0.35, '#213C95'], [0.55, '#2E4BC4'], [0.75, '#4A6CF7'], [0.9, '#9DB2FF'], [1, '#EEF2FA']];
  const rot = { th: 0.75, r: 2.05, z: 0.8, hold: 0, raf: 0, last: 0, drawn: 0, el: null };
  const TOUR_MS = 9000;
  const tour = { on: !RM, timer: 0 };
  const FLOOR = -45;  // a nuvem de probabilidade fica num piso abaixo da superfície, como uma sombra
  const BLUE = [[0, '#0A1124'], [0.25, '#1A2547'], [0.6, '#56637F'], [1, '#C9D2E8']];  // nuvem dos cenários em cinza-claro, contra a superfície azul
  const eye = () => ({ x: rot.r * Math.cos(rot.th), y: rot.r * Math.sin(rot.th), z: rot.z });
  const smooth = Z => Z.map((row, i) => row.map((_, j) => {  // filtro 1-2-1: tira o ruído do Monte Carlo
    let s = 0, w = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const v = Z[i + a] && Z[i + a][j + b];
      if (v == null) continue;
      const k = (a ? 1 : 2) * (b ? 1 : 2); s += v * k; w += k;
    }
    return s / w;
  }));
  const norm = D => { const m = Math.max(...D.flat()) || 1; return D.map(r => r.map(v => v / m)); };
  function spin(ts) {
    const el = rot.el;
    if (!el || !el.isConnected) { rot.raf = 0; return; }
    const dt = rot.last ? Math.min(ts - rot.last, 100) : 0; rot.last = ts;
    if (!document.hidden && ts > rot.hold && el._fullLayout) {
      rot.th += dt * 0.00011;  // ~6° por segundo
      if (ts - rot.drawn > 40) { rot.drawn = ts; Plotly.relayout(el, { 'scene.camera.eye': eye() }); }
    }
    rot.raf = requestAnimationFrame(spin);
  }
  function startSpin(el) {
    if (RM || rot.el === el) return;
    rot.el = el;
    const grab = () => { rot.hold = Infinity; };
    const free = () => { rot.hold = performance.now() + 4000; };  // volta a girar 4 s depois que a pessoa solta
    el.addEventListener('pointerdown', grab); el.addEventListener('pointerup', free); el.addEventListener('pointerleave', () => { if (rot.hold === Infinity) free(); });
    el.addEventListener('wheel', () => { rot.hold = performance.now() + 4000; }, { passive: true });
    el.on('plotly_relayout', e => {  // continua girando a partir de onde a pessoa deixou a câmera
      const c = e['scene.camera'];
      if (c && c.eye) { rot.th = Math.atan2(c.eye.y, c.eye.x); rot.r = Math.hypot(c.eye.x, c.eye.y); rot.z = c.eye.z; }
    });
    if (!rot.raf) rot.raf = requestAnimationFrame(spin);
  }
  function tourBar() {
    const b = $('simTourBar'), btn = $('simTour');
    if (btn) { btn.textContent = tour.on ? 'Pausar tour' : 'Tour automático'; btn.classList.toggle('on', tour.on); }
    if (!b) return;
    b.style.transition = 'none'; b.style.width = '0%';
    if (tour.on) { void b.offsetWidth; b.style.transition = `width ${TOUR_MS}ms linear`; b.style.width = '100%'; }
  }
  function tourStep() {
    if (!$('simCards')) { clearInterval(tour.timer); tour.timer = 0; return; }
    const i = VIEWS.findIndex(v => v.id === st.view);
    pick(VIEWS[(i + 1) % VIEWS.length].id, true);
  }
  function tourSet(on) {
    tour.on = on; clearInterval(tour.timer); tour.timer = 0;
    if (on) tour.timer = setInterval(tourStep, TOUR_MS);
    tourBar();
  }

  function scen(s, Z) {
    const tot = st.p.reduce((a, b) => a + b, 0) || 1;
    return s.cen.map((c, k) => {
      const ix = s.x.reduce((b, x, i) => Math.abs(x - c.x) < Math.abs(s.x[b] - c.x) ? i : b, 0);
      const iy = s.y.reduce((b, y, i) => Math.abs(y - c.y) < Math.abs(s.y[b] - c.y) ? i : b, 0);
      const sc = SC.find(x => x.n === c.name) || SC[k] || SC[0];
      return Object.assign({ z: Z[iy][ix], w: c.p / tot, cor: sc.cor, short: c.name.split(' ')[0] }, c);
    });
  }
  function surface() {
    const s = st.d.surf, Z = smooth(s.z[st.metric]), D = norm(s.dens);
    const cen = scen(s, Z);
    const elS = $('simS');
    const top = 126;
    cen.forEach((c, k) => { c.lz = Math.min(top - 4, c.z + 20 + 6 * k); });  // rótulo logo acima do ponto, em alturas diferentes
    const stems = cen.map(c => ({ type: 'scatter3d', mode: 'lines', x: [c.x, c.x], y: [c.y, c.y], z: [c.z + 1, c.lz - 3],
      line: { color: c.cor, width: 3 }, opacity: c.w > 0 ? .9 : .25, hoverinfo: 'skip' }));
    M.plot(elS, [
      { type: 'surface', x: s.x, y: s.y, z: s.y.map(() => s.x.map(() => FLOOR)), surfacecolor: D, cmin: 0, cmax: 1, colorscale: BLUE, showscale: false,
        lighting: { ambient: 1, diffuse: 0, specular: 0 }, hoverinfo: 'skip' },
      { type: 'surface', x: s.x, y: s.y, z: Z, colorscale: RISK3D, cmin: 0, cmax: 100, showscale: false,
        contours: { z: { show: true, usecolormap: false, color: 'rgba(255,255,255,.22)', width: 1, start: 10, end: 90, size: 10, highlightcolor: '#E8ECF5' },
          x: { highlight: false }, y: { highlight: false } },
        lighting: { ambient: .6, diffuse: .7, specular: .12, roughness: .85, fresnel: .1 }, lightposition: { x: 1e4, y: 6e3, z: 9e3 },
        hovertemplate: 'capex %{x:.0f}%<br>múltiplo %{y:.0f}%<br>P = %{z:.0f}%<extra></extra>' },
      ...stems,
      { type: 'scatter3d', mode: 'markers', x: cen.map(c => c.x), y: cen.map(c => c.y), z: cen.map(c => c.z + 1),
        marker: { size: cen.map(c => 5 + 9 * c.w), color: cen.map(c => c.cor), line: { color: '#FFFFFF', width: 1 } },
        text: cen.map(c => `${c.name} · peso ${Math.round(100 * c.w)}% · P ${Math.round(c.z)}%`), hovertemplate: '%{text}<extra></extra>' },
      { type: 'scatter3d', mode: 'text', x: cen.map(c => c.x), y: cen.map(c => c.y), z: cen.map(c => c.lz),
        text: cen.map(c => `<b>${c.short}</b> ${Math.round(100 * c.w)}%`), textfont: { color: cen.map(c => c.w > 0 ? '#FFFFFF' : '#5A6580'), size: 12 }, hoverinfo: 'skip' },
      // fio do piso até o ponto do cenário: liga a sombra azul à superfície
      { type: 'scatter3d', mode: 'lines', x: cen.flatMap(c => [c.x, c.x, null]), y: cen.flatMap(c => [c.y, c.y, null]), z: cen.flatMap(c => [FLOOR, c.z, null]),
        line: { color: 'rgba(232,236,245,.35)', width: 2, dash: 'dot' }, hoverinfo: 'skip' }],
    { margin: { l: 0, r: 0, t: 0, b: 0 },
      scene: { bgcolor: '#0A1124', dragmode: 'turntable', camera: { eye: eye(), up: { x: 0, y: 0, z: 1 } }, aspectratio: { x: 1.3, y: 1.15, z: 1.0 },
        xaxis: { title: { text: 'Capex 2027 (%)', font: { size: 11 } }, color: '#6B7590', gridcolor: '#16213F', showbackground: false, zeroline: false, ticksuffix: '%', spikesides: false },
        yaxis: { title: { text: 'Múltiplo (%)', font: { size: 11 } }, color: '#6B7590', gridcolor: '#16213F', showbackground: false, zeroline: false, ticksuffix: '%', spikesides: false },
        zaxis: { title: { text: 'P (%)', font: { size: 11 } }, range: [FLOOR, top], tickvals: [0, 25, 50, 75, 100], color: '#6B7590', gridcolor: '#16213F',
          showbackground: false, zeroline: false, spikesides: false } } });
    startSpin(elS);
    topo(s, Z, D, cen);
  }

  /* mapa topográfico: curvas da probabilidade do evento + nuvem clara dos cenários, que desliza quando a visão muda */
  const OFF = { 'Aceleração': [-46, -38], 'Desaceleração ordenada': [44, -46], 'Freio c/ estresse de crédito': [-64, -44], 'Recessão puxada pela IA': [58, 36] };
  let densShown = null, tweenId = 0;
  function topo(s, Z, D, cen) {
    const el = $('simC');
    const from = densShown && densShown.length === D.length ? densShown : D;
    const ann = cen.map(c => {
      const o = OFF[c.name] || [40, -40];
      return { x: c.x, y: c.y, ax: o[0], ay: o[1], text: `<b>${c.name}</b><br>peso ${Math.round(100 * c.w)}% · P ${Math.round(c.z)}%`, showarrow: true, arrowhead: 0,
        arrowwidth: 1.2, arrowcolor: c.cor, font: { color: c.w > 0 ? '#E8ECF5' : '#5A6580', size: 11 }, align: 'left', bgcolor: 'rgba(10,17,36,.82)',
        bordercolor: c.w > 0 ? c.cor : '#2A3760', borderwidth: 1, borderpad: 4, opacity: c.w > 0 ? 1 : .55 };
    });
    ann.push({ x: s.cp, y: s.y[s.y.length - 1], yanchor: 'bottom', text: 'já no preço', showarrow: false, font: { color: C.blue, size: 10 } });
    M.plot(el, [
      { type: 'contour', x: s.x, y: s.y, z: Z, colorscale: M.RISK, zmin: 0, zmax: 100,
        contours: { coloring: 'heatmap', showlabels: true, labelfont: { color: 'rgba(255,255,255,.8)', size: 10 }, start: 10, end: 90, size: 10 },
        line: { color: 'rgba(255,255,255,.2)', width: .7, smoothing: 1.2 },
        colorbar: { thickness: 8, outlinewidth: 0, ticksuffix: '%', tickfont: { color: '#6B7590', size: 10 }, len: .9 },
        hovertemplate: 'capex %{x:.0f}% · múltiplo %{y:.0f}%<br>P = %{z:.0f}%<extra></extra>' },
      { type: 'contour', x: s.x, y: s.y, z: from, zmin: 0, zmax: 1, showscale: false, hoverinfo: 'skip',
        colorscale: [[0, 'rgba(232,236,245,0)'], [0.25, 'rgba(232,236,245,0.10)'], [0.6, 'rgba(232,236,245,0.32)'], [1, 'rgba(232,236,245,0.6)']],
        contours: { coloring: 'fill', start: .12, end: 1, size: .22 }, line: { color: 'rgba(232,236,245,.55)', width: 1, smoothing: 1.3 } },
      { type: 'scatter', mode: 'lines', x: [s.cp, s.cp], y: [s.y[0], s.y[s.y.length - 1]], line: { color: C.blue, width: 1.3, dash: 'dot' }, hoverinfo: 'skip' },
      { type: 'scatter', mode: 'markers', x: cen.map(c => c.x), y: cen.map(c => c.y),
        marker: { size: cen.map(c => 8 + 16 * c.w), color: cen.map(c => c.cor), opacity: .95, line: { color: '#FFFFFF', width: 1.5 } },
        text: cen.map(c => c.name), hovertemplate: '%{text}<extra></extra>' }],
    { xaxis: M.ax({ title: 'Crescimento do capex em 2027 (%)', ticksuffix: '%', showgrid: false }), yaxis: M.ax({ title: 'Variação do múltiplo (%)', ticksuffix: '%', showgrid: false }),
      margin: { l: 60, r: 10, t: 18, b: 48 }, annotations: ann });
    // desliza a nuvem clara da visão anterior para a nova
    const id = ++tweenId, t0 = performance.now(), dur = RM ? 0 : 900;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = now => {
      if (id !== tweenId || !el.isConnected) return;
      const t = dur ? Math.min(1, (now - t0) / dur) : 1, k = ease(t);
      const z = D.map((r, i) => r.map((v, j) => from[i][j] + (v - from[i][j]) * k));
      Plotly.restyle(el, { z: [z] }, [1]);
      densShown = z;
      if (t < 1) requestAnimationFrame(step);
    };
    if (from !== D) requestAnimationFrame(step); else densShown = D;
  }
  function hist() {
    const h = st.d.hist, mids = h.edges.slice(0, -1).map((e, i) => (e + h.edges[i + 1]) / 2 * 100);
    const cols = { 'Aceleração': C.teal, 'Desaceleração ordenada': C.blue, 'Freio c/ estresse de crédito': '#B8C0D2', 'Recessão puxada pela IA': C.red };
    const var95 = -st.d.stats.var95 * 100;
    M.plot($('simH'), h.series.map(s => ({ type: 'bar', x: mids, y: s.counts, name: `${s.name} (mediana ${pct(s.med, 0, true)})`, marker: { color: cols[s.name] || C.amber },
      hovertemplate: s.name + '<br>%{x:.0f}%: %{y} trajetórias<extra></extra>' })),
    { barmode: 'stack', bargap: .05, showlegend: true, legend: { orientation: 'h', y: 1.14, font: { color: '#8D97AE' } },
      xaxis: M.ax({ title: 'Retorno da cesta em 12 meses (%)', range: [-95, 160], ticksuffix: '%' }), yaxis: M.ax({ title: 'Trajetórias' }),
      shapes: [{ type: 'line', x0: var95, x1: var95, yref: 'paper', y0: 0, y1: 1, line: { color: C.ink, width: 1.2, dash: 'dot' } }],
      annotations: [{ x: var95, yref: 'paper', y: .97, text: 'VaR 95%', showarrow: false, xanchor: 'left', xshift: 4, font: { color: '#E8ECF5', size: 11 } }], margin: { l: 56, r: 10, t: 40, b: 44 } });
  }
  function render() {
    const s = st.d.stats;
    $('simK').innerHTML = M.kpis([['P(perda > 30%)', pct(s.loss, 1), 'neg', '12 meses · cesta de 19 ações'], ['VaR 95%', pct(s.var95, 1), 'neg', 'perda'],
      ['Expected shortfall 97,5%', pct(s.es, 1), 'neg', 'média dos 2,5% piores'], ['Retorno mediano', pct(s.med, 1, true), M.cls(s.med), ''], ['P(retorno > 0)', pct(s.pos, 0), 'amb', '']]);
    $('simMet').innerHTML = MET.map(([k, l]) => `<button type="button" data-m="${k}" class="${st.metric === k ? 'on' : ''}">${l}</button>`).join('');
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.metric = b.dataset.m; render(); });
    surface(); hist();
    const g = { sup: C.amber, hyp: C.teal, weak: C.red };
    $('simB').innerHTML = st.d.names.map(r => `<span class="amb"><b>${r.t}</b></span><div class="b"><i style="width:${r.big * 100}%;background:${g[r.g]}"></i></div>
      <span>${pct(r.big, 0)}</span><span class="${r.dflt == null ? 'mut' : 'neg'}">${r.dflt == null ? '' : 'default ' + pct(r.dflt, 0)}</span>`).join('');
  }

  M.pages.sim = {
    async mount(v) {
      rot.el = null; densShown = null;
      v.innerHTML = M.panel(1, 'Escolha uma visão para 2027', 'o tour passa pelas 4 visões sozinho · clique em um cartão para fixar',
          `<div class="cards" id="simCards"></div>
           <div style="height:2px;background:#16213F;margin:10px 0 2px;overflow:hidden"><i id="simTourBar" style="display:block;height:100%;width:0;background:#4A6CF7"></i></div>
           <details class="adv" ${M.STATIC ? 'hidden' : ''}><summary>Personalizar pesos e premissas</summary><div id="simCtl"></div></details><p class="note" id="simBusy"></p>`, 'c12',
          '<span class="tools"><button type="button" id="simTour"></button></span>') +
        `<div id="simK" style="grid-column:span 12"></div>` +
        M.panel(2, 'Superfície de risco', 'gira sozinha · arraste para girar · sombra no piso = onde os cenários põem o peso', '<div class="chart lg" id="simS"></div>', 'c6', '<span id="simMet" class="tools"></span>') +
        M.panel(3, 'Mapa topográfico', 'curvas = chance do evento · nuvem clara = peso dos cenários · pontilhado = capex já no preço', '<div class="chart lg" id="simC"></div>', 'c6') +
        M.panel(4, 'Distribuição do retorno em 12 meses', '20 mil trajetórias, empilhadas por cenário', '<div class="chart" id="simH"></div>', 'c8') +
        M.panel(5, 'Chance de cair mais de 50%', 'azul fornecedores · azul-claro hiperescaladoras · vermelho elos fracos', '<div class="bars" id="simB"></div>', 'c4') +
        M.panel(6, 'O que cada cenário significa', 'Tabela 2 do paper Mercurius', legend(), 'c12');
      st.res = {};
      cards(); refreshCtl();
      // calcula as 4 visões de uma vez; os cartões mostram os resultados lado a lado
      await Promise.all(VIEWS.map(async x => { try { st.res[x.id] = await M.api('/api/sim?' + q(x)); cards(); } catch (e) {} }));
      if (st.view !== 'custom') pick(st.view); else run();
      $('simTour').onclick = () => tourSet(!tour.on);
      tourSet(tour.on && st.view !== 'custom');
    },
  };
})();
