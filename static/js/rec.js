/* F8 · REC — probit de recessão contra o paper e os mercados de previsão */
(function () {
  'use strict';
  const { $, pct, num, C } = M;
  M.pages.rec = {
    async mount(v) {
      const D = await M.api('/api/rec');
      v.innerHTML = M.kpis([['Recessão nos EUA em 12 meses', pct(D.p, 0), 'yel', `probit · IC 90% ${pct(D.lo, 0)} a ${pct(D.hi, 0)}`],
        ['Paper Mercurius', '15%', 'amb', 'recessão puxada pela IA'], ['Polymarket', '31%', 'mut', 'até o fim de 2027'],
        ['Amostra', `${D.n} meses`, 'mut', `${D.events} com recessão à frente · último ${D.month}`]]) +
        M.panel(1, 'Probabilidade de recessão em 12 meses', 'probit mensal desde 1990 · faixas = recessões do NBER', '<div class="chart lg" id="rcH"></div>', 'c8') +
        M.panel(2, 'Comparação', 'probabilidade de recessão nos EUA', '<div class="chart" id="rcB"></div>', 'c4') +
        M.panel(3, 'Coeficientes', 'erros-padrão Newey-West com 12 defasagens', `<div class="tw"><table><tr><th>Variável</th><th>Coeficiente</th><th>Erro NW</th><th>z</th><th>Hoje</th></tr>${D.coef.map(c =>
          `<tr><td class="nm">${c.n}</td><td>${num(c.b)}</td><td>${num(c.se)}</td><td>${num(c.z, 1)}</td><td class="amb">${c.hoje}</td></tr>`).join('')}</table></div>
          <p class="note">Rótulo: algum mês de recessão do NBER nos 12 meses seguintes. Com só quatro recessões na amostra o intervalo é largo, e o modelo não vê canais novos como o crédito privado.</p>`, 'c12');
      const x = D.fit.map(p => p.time), y = D.fit.map(p => p.value * 100);
      M.plot($('rcH'), [{ type: 'scatter', mode: 'lines', x, y, fill: 'tozeroy', fillcolor: 'rgba(74,108,247,.15)', line: { color: C.amber, width: 2 }, hovertemplate: '%{x|%b %Y}<br>%{y:.0f}%<extra></extra>' },
        { type: 'scatter', mode: 'markers', x: [x[x.length - 1]], y: [D.p * 100], marker: { size: 11, color: C.ink, line: { color: '#0A1124', width: 2 } }, hovertemplate: 'hoje %{y:.0f}%<extra></extra>' }],
      { xaxis: M.ax({ type: 'date' }), yaxis: M.ax({ range: [0, 100], ticksuffix: '%' }),
        shapes: D.bands.map(([a, b]) => ({ type: 'rect', xref: 'x', yref: 'paper', x0: a, x1: b, y0: 0, y1: 1, fillcolor: 'rgba(141,151,174,.18)', line: { width: 0 }, layer: 'below' })) });
      const vv = [...D.views].sort((a, b) => a[1] - b[1]);
      M.plot($('rcB'), [{ type: 'bar', orientation: 'h', y: vv.map(r => r[0]), x: vv.map(r => r[1]),
        marker: { color: vv.map(r => r[0].startsWith('Probit') ? C.ink : r[0].startsWith('Mercurius') ? C.amber : '#5A6580') },
        text: vv.map(r => Math.round(r[1]) + '%'), textposition: 'outside', textfont: { color: '#E8ECF5' }, cliponaxis: false, hovertemplate: '%{y}: %{x:.0f}%<extra></extra>' }],
      { xaxis: M.ax({ range: [0, Math.max(45, D.p * 100 + 12)], ticksuffix: '%' }), yaxis: M.ax({ automargin: true, tickfont: { color: '#E8ECF5', size: 11 } }), margin: { l: 10, r: 30, t: 10, b: 36 }, bargap: .35 });
    },
  };
})();
