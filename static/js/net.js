/* F5 · NET — árvore geradora mínima das correlações, em grafo interativo */
(function () {
  'use strict';
  const { $, pct, num, C } = M;
  let D = null, sim = null, gL, gN, nodes = [], W = 800, H = 540, play = null, cur = -1, charts = [];
  function tip() {
    let t = $('netTip');
    if (!t) { t = document.createElement('div'); t.id = 'netTip'; t.className = 'tip'; t.hidden = true; document.body.appendChild(t); }
    return t;
  }
  const color = n => n.g === 'cred' ? C.violet : n.frag == null ? '#6B7590' : d3.interpolateRgbBasis(['#6F93DB', '#C9CFDD', '#EE8F92', '#E5484D'])(n.frag / 100);

  function init() {
    const el = $('netG'); W = el.clientWidth || 800;
    const svg = d3.select(el).append('svg').attr('viewBox', [0, 0, W, H]).attr('width', '100%').attr('height', H).attr('role', 'img').attr('aria-label', 'Árvore geradora mínima');
    gL = svg.append('g'); gN = svg.append('g');
    sim = d3.forceSimulation()
      .force('link', d3.forceLink().id(d => d.id).distance(l => 22 + 120 * Math.sqrt(Math.max(0, 2 * (1 - l.rho)))).strength(1))
      .force('charge', d3.forceManyBody().strength(-220)).force('x', d3.forceX(W / 2).strength(.05)).force('y', d3.forceY(H / 2).strength(.07))
      .force('collide', d3.forceCollide(d => d.r + 10))
      .on('tick', () => {
        nodes.forEach(n => { n.x = Math.max(20, Math.min(W - 60, n.x)); n.y = Math.max(20, Math.min(H - 20, n.y)); });
        gL.selectAll('line').attr('x1', d => d.source.x).attr('y1', d => d.source.y).attr('x2', d => d.target.x).attr('y2', d => d.target.y);
        gN.selectAll('g.n').attr('transform', d => `translate(${d.x},${d.y})`);
      });
  }
  async function frame(i) {
    cur = (i + D.n) % D.n;
    const f = await M.api('/api/net/frame?i=' + cur);
    $('netI').value = cur;
    $('netO').textContent = `${f.date} · ${f.nodes.length} ativos · árvore ${num(f.tl, 3)} · absorção ${pct(f.ar, 0)} · ρ fracos × crédito ${num(f.wc)}`;
    const old = new Map(nodes.map(n => [n.id, n]));
    nodes = f.nodes.map(n => Object.assign(old.get(n.id) || { x: W / 2 + (Math.random() - .5) * 120, y: H / 2 + (Math.random() - .5) * 120 }, n,
      { r: 6 + 12 * Math.min(1, (n.vol || .4) / 1.6) }));
    const links = f.edges.map(e => ({ source: e.a, target: e.b, rho: e.rho }));
    gL.selectAll('line').data(links, d => d.source + '-' + d.target).join('line')
      .attr('stroke', d => d3.interpolateRgb('#2A3760', '#4A6CF7')(Math.max(0, d.rho))).attr('stroke-opacity', .85).attr('stroke-width', d => .8 + 4 * Math.max(0, d.rho));
    const g = gN.selectAll('g.n').data(nodes, d => d.id).join(en => { const x = en.append('g').attr('class', 'n').style('cursor', 'grab'); x.append('path'); x.append('text'); return x; });
    g.select('path').attr('d', d => d.g === 'cred' ? `M${-d.r},${-d.r}h${2 * d.r}v${2 * d.r}h${-2 * d.r}z` : d3.symbol(d3.symbolCircle, Math.PI * d.r * d.r)())
      .attr('fill', color).attr('stroke', '#0A1124').attr('stroke-width', 2);
    g.select('text').text(d => d.id).attr('dx', d => d.r + 4).attr('dy', 4).attr('fill', '#E8ECF5').attr('font-family', 'Roboto, Arial, sans-serif').attr('font-size', 11)
      .attr('paint-order', 'stroke').attr('stroke', '#0A1124').attr('stroke-width', 3);
    g.on('mousemove', (ev, d) => {
      const t = tip(); t.hidden = false; t.style.left = ev.clientX + 14 + 'px'; t.style.top = ev.clientY + 14 + 'px';
      const nb = f.edges.filter(e => e.a === d.id || e.b === d.id).map(e => `${e.a === d.id ? e.b : e.a} ρ ${num(e.rho)}`).join('<br>');
      t.innerHTML = `<b style="color:#4A6CF7">${d.id}</b> ${d.n}<br>${d.frag != null ? 'fragilidade ' + d.frag + '<br>' : ''}vol GARCH ${pct(d.vol, 0)}<br>${nb}`;
    }).on('mouseleave', () => { tip().hidden = true; })
      .call(d3.drag().on('start', (e, d) => { if (!e.active) sim.alphaTarget(.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; }).on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));
    sim.nodes(nodes); sim.force('link').links(links); sim.alpha(.6).restart();
    charts.forEach(c => c._items[0].series.setMarkers([{ time: D.dates[cur], position: 'aboveBar', color: C.ink, shape: 'arrowDown' }]));
  }
  M.pages.net = {
    async mount(v) {
      D = await M.api('/api/net'); nodes = []; charts = [];
      if (play) { clearInterval(play); play = null; }
      v.innerHTML = M.panel(1, 'Rede de contágio · árvore geradora mínima', 'cor = fragilidade do paper · quadrado = crédito privado · tamanho = vol GARCH · arraste os nós',
        `<div class="ctl" style="margin-bottom:8px"><div style="grid-column:1/-1"><label for="netI">Janela de 120 pregões <output id="netO">–</output></label><input type="range" id="netI" min="0" max="${D.n - 1}" value="${D.n - 1}"></div></div><div id="netG"></div>`,
        'c8', '<button type="button" id="netPlay">▶ Animar</button>') +
        M.panel(2, 'Comprimento da árvore', 'menor = mercado mais sincronizado', '<div class="chart sm" id="netTl"></div>', 'c4') +
        M.panel(3, 'Razão de absorção', '3 fatores · 17 ativos fixos', '<div class="chart sm" id="netAr"></div>', 'c6') +
        M.panel(4, 'ρ elos fracos × crédito privado', 'Blackstone, Apollo, Ares, Blue Owl e HYG', '<div class="chart sm" id="netWc"></div>', 'c6');
      init();
      charts = [M.tsChart($('netTl'), [{ name: 'árvore', data: D.tl, color: C.ink }], x => M.num(x, 3)),
        M.tsChart($('netAr'), [{ name: 'absorção', data: D.ar, color: C.amber, kind: 'area' }], M.pctFmt),
        M.tsChart($('netWc'), [{ name: 'ρ médio', data: D.wc, color: C.violet }], x => M.num(x, 2))];
      $('netI').oninput = M.debounce(e => frame(+e.target.value), 120);
      $('netPlay').onclick = () => {
        if (play) { clearInterval(play); play = null; $('netPlay').textContent = '▶ Animar'; return; }
        $('netPlay').textContent = '❚❚ Pausar';
        let i = cur >= D.n - 1 ? 0 : cur;
        play = setInterval(() => {
          if (!document.getElementById('netG')) { clearInterval(play); play = null; return; }
          i = Math.min(D.n - 1, i + 4); frame(i);
          if (i >= D.n - 1) { clearInterval(play); play = null; $('netPlay').textContent = '▶ Animar'; }
        }, 450);
      };
      await frame(D.n - 1);
    },
  };
})();
