/* F7 · FRAG — o índice de fragilidade do paper contra o mercado; Merton × CDS; Nvidia × capex */
(function () {
  'use strict';
  const { $, pct, num, C } = M;
  M.pages.frag = {
    async mount(v) {
      const D = await M.api('/api/frag');
      const r = D.rho, nv = D.nv;
      v.innerHTML = M.kpis([['ρ fragilidade × queda desde o pico', num(r.dd.r), 'pos', `IC95 ${num(r.dd.lo)}–${num(r.dd.hi)} · p ${num(r.dd.p, 3)}`],
        ['ρ fragilidade × vol GARCH', num(r.vol.r), 'pos', `IC95 ${num(r.vol.lo)}–${num(r.vol.hi)} · p ${num(r.vol.p, 3)}`],
        ['ρ fragilidade × perda nos piores dias', num(r.mes.r), 'pos', `IC95 ${num(r.mes.lo)}–${num(r.mes.hi)} · p ${num(r.mes.p, 3)}`],
        ['Elasticidade receita NVDA / capex', num(nv.b), 'amb', `paper 1,47 · desde 2024 ${num(nv.b24)}`]]) +
        M.panel(1, 'Fragilidade do paper × queda desde a máxima de 12 meses', '18 empresas do Gráfico 11 · tamanho = vol GARCH', '<div class="chart" id="frS"></div>', 'c7') +
        M.panel(2, 'Correlação de Spearman com o índice', 'ponto = ρ · barra = IC 95% (bootstrap, 4.000 reamostragens)', '<div class="chart" id="frF"></div>', 'c5') +
        M.panel(3, 'O índice contra o mercado', 'ordenado pela fragilidade', `<div class="tw"><table><tr><th>Empresa</th><th>Fragilidade</th><th>Do pico 12m</th><th>Vol GARCH</th><th>Perda nos 5% piores dias</th></tr>${D.rows.map(x =>
          `<tr><td class="nm">${x.n}</td><td><b style="color:${M.ramp(x.frag, 0, 100)}">${x.frag}</b></td><td class="neg">${pct(x.dd, 0)}</td><td>${pct(x.vol, 0)}</td><td class="neg">${pct(x.mes, 1)}</td></tr>`).join('')}</table></div>
          <p class="note">O índice foi feito só com balanços e ordena o risco quase como o mercado. p-valores por permutação, bicaudais, n = 18.</p>`, 'c5') +
        M.panel(4, 'Merton/KMV × CDS', 'dívida da Tabela 1 · valor de mercado · vol realizada de 1 ano', `<div class="tw"><table><tr><th></th><th>Valor de mercado</th><th>Dívida</th><th>σ ação</th><th>σ ativos</th><th>Dist. default 1a</th><th>PD 1a</th><th>PD 5a</th><th>CDS 5a</th></tr>${D.mer.map(m =>
          `<tr><td class="tk">${m.t}</td><td>US$ ${num(m.E, 1)} bi</td><td>US$ ${num(m.D, 1)} bi</td><td>${pct(m.sE, 0)}</td><td>${pct(m.sV, 0)}</td><td>${num(m.dd1)}σ</td>
           <td class="${m.pd1 > .1 ? 'neg' : ''}">${pct(m.pd1, 1)}</td><td class="${m.pd5 > .3 ? 'neg' : ''}">${pct(m.pd5, 0)}</td><td class="yel">${m.cds ? pct(m.cds_pd, 0) + ' (' + m.cds + ' pb)' : '–'}</td></tr>`).join('')}</table></div>
          <p class="note">PD 5 anos neutra ao risco, comparável ao CDS (λ = spread/(1−40%)). PD 1 ano: ativo abaixo de 60% da dívida em 12 meses.</p>`, 'c7') +
        M.panel(5, 'Receita da Nvidia × capex das cinco grandes', 'log-log · 1T23 a 3T26 · valores dos Gráficos 1 e 7 do paper', '<div class="chart" id="frN"></div>', 'c12');
      const t = D.rows;
      M.plot($('frS'), [{ type: 'scatter', mode: 'markers+text', x: t.map(x => x.frag), y: t.map(x => x.dd * 100), text: t.map(x => x.t), textposition: t.map((_, i) => i % 2 ? 'bottom center' : 'top center'),
        textfont: { color: '#B8C0D2', size: 10 }, marker: { size: t.map(x => 9 + Math.min(18, x.vol * 10)), color: t.map(x => ({ sup: C.blue, hyp: C.teal, weak: C.red })[x.g]), line: { color: '#0A1124', width: 2 } },
        hovertemplate: '%{text}<br>fragilidade %{x}<br>queda %{y:.0f}%<extra></extra>' }],
      { xaxis: M.ax({ title: 'índice de fragilidade (paper)', range: [-6, 108] }), yaxis: M.ax({ title: 'queda desde a máxima de 12m', ticksuffix: '%' }), margin: { l: 60, r: 10, t: 10, b: 48 } });
      const rows = [['Queda desde o pico', r.dd], ['Vol GARCH', r.vol], ['Perda nos piores dias', r.mes]];
      M.plot($('frF'), [{ type: 'scatter', mode: 'markers', y: rows.map(x => x[0]), x: rows.map(x => x[1].r),
        error_x: { type: 'data', symmetric: false, array: rows.map(x => x[1].hi - x[1].r), arrayminus: rows.map(x => x[1].r - x[1].lo), color: '#9DB2FF', thickness: 2, width: 6 },
        marker: { size: 13, color: C.amber, line: { color: '#0A1124', width: 2 } }, hovertemplate: '%{y}<br>ρ = %{x:.2f}<extra></extra>' }],
      { xaxis: M.ax({ range: [-.2, 1.05], title: 'ρ de Spearman', zeroline: true }), yaxis: M.ax({ autorange: 'reversed', tickfont: { color: '#E8ECF5', size: 12 } }), margin: { l: 170, r: 10, t: 10, b: 48 } });
      const lx = nv.capex.map(Math.log), ly = nv.rev.map(Math.log), n = lx.length, mx = lx.reduce((a, b) => a + b) / n, my = ly.reduce((a, b) => a + b) / n;
      const a = my - nv.b * mx, xl = [30, 250];
      M.plot($('frN'), [{ type: 'scatter', mode: 'lines', x: xl, y: xl.map(x => Math.exp(a + nv.b * Math.log(x))), line: { color: '#9DB2FF', dash: 'dot', width: 2 }, name: `ajuste · elasticidade ${num(nv.b)}`, hoverinfo: 'skip' },
        { type: 'scatter', mode: 'markers+text', x: nv.capex, y: nv.rev, text: nv.q, textposition: 'top left', textfont: { color: '#8D97AE', size: 10 },
          marker: { size: 10, color: C.amber, line: { color: '#0A1124', width: 2 } }, name: 'trimestres', hovertemplate: '%{text}<br>capex US$ %{x} bi<br>Nvidia US$ %{y} bi<extra></extra>' }],
      { showlegend: true, legend: { orientation: 'h', y: 1.08 }, xaxis: M.ax({ type: 'log', title: 'capex das cinco, US$ bi' }), yaxis: M.ax({ type: 'log', title: 'receita da Nvidia, US$ bi' }), margin: { l: 60, r: 10, t: 30, b: 48 } });
    },
  };
})();
