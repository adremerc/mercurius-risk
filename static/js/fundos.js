/* FUNDOS — a carteira contra as principais gestoras, o universo de multimercados da CVM e fundos globais */
(function () {
  'use strict';
  const { $, pct, num, cls, C } = M;
  let D = null, chart = null, on = new Set();
  const GCOL = { Mercurius: C.amber, Referência: '#8D97AE', Banco: C.blue, Independente: C.violet, 'Global (em R$)': C.teal };
  const BASE = [['carteira', 'Carteira Mercurius', C.amber, 'area'], ['mediana', 'Mediana dos multimercados', '#B8C0D2'], ['q75', '75º percentil', '#5A6580'], ['q25', '25º percentil', '#5A6580'],
    ['cdi', 'CDI', '#8D97AE'], ['ibov', 'Ibovespa', C.red]];
  const short = r => r.brand ? `<b>${r.brand}</b> <span class="mut">${M.esc(r.name.length > 58 ? r.name.slice(0, 56) + '…' : r.name)}</span>` : `<b>${r.name}</b>`;

  function drawChart() {
    if (chart) { try { chart.remove(); } catch (e) {} M.charts = M.charts.filter(c => c !== chart); }
    const specs = BASE.map(([k, n, c, kind]) => ({ name: n, data: D.series[k], color: c, kind: kind || 'line', w: k.startsWith('q') ? 1 : k === 'carteira' ? 2 : 1.6, style: k.startsWith('q') ? 2 : 0 }));
    let i = 0;
    on.forEach(k => { const r = D.rows.find(x => x.key === k); if (r && D.series[k]) specs.push({ name: r.brand || r.name, data: D.series[k], color: M.PALETTE[(i++ % 6) + 2], w: 1.8 }); });
    chart = M.tsChart($('fdC'), specs);
  }
  function table() {
    const rows = [...D.rows].sort((a, b) => b.tot - a.tot);
    const yrs = Object.keys(D.rows[0].years).sort();
    $('fdT').innerHTML = `<tr><th>#</th><th>Fundo</th><th>Grupo</th><th>Retorno</th><th>Ao ano</th><th>% do CDI</th><th>Vol</th><th>Sharpe</th><th>Queda máx.</th><th>ρ c/ carteira</th>${yrs.map(y => `<th>${y}</th>`).join('')}<th>No gráfico</th></tr>` +
      rows.map((r, i) => `<tr style="${r.key === 'carteira' ? 'background:#111B3A' : ''}"><td class="mut">${i + 1}</td><td class="nm">${short(r)}</td>
        <td><span class="pill" style="color:${GCOL[r.group] || '#8D97AE'};border-color:#2A3760">${r.group}</span></td>
        <td class="${cls(r.tot)}"><b>${pct(r.tot, 1, true)}</b></td><td>${pct(r.cagr, 1, true)}</td><td class="${r.pcdi > 1 ? 'pos' : 'neg'}">${pct(r.pcdi, 0)}</td>
        <td>${pct(r.vol, 1)}</td><td class="${r.sharpe > 0 ? 'pos' : 'neg'}">${num(r.sharpe)}</td><td class="neg">${pct(r.maxdd, 1)}</td><td class="mut">${r.corr == null ? '–' : num(r.corr)}</td>
        ${yrs.map(y => `<td class="${cls(r.years[y])}">${pct(r.years[y], 1, true)}</td>`).join('')}
        <td>${['carteira', 'cdi', 'ibov', 'mediana'].includes(r.key) ? '' : `<button type="button" class="btn ${on.has(r.key) ? 'on' : ''}" data-k="${r.key}">${on.has(r.key) ? '−' : '+'}</button>`}</td></tr>`).join('');
    document.querySelectorAll('#fdT [data-k]').forEach(b => { b.onclick = () => { const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); table(); drawChart(); }; });
  }
  function scatter() {
    const S = D.scatter, R = D.rows;
    const traces = [{ type: 'scatter', mode: 'markers', name: `${D.n} multimercados`, x: S.vol.map(v => v * 100), y: S.cagr.map(v => v * 100),
      marker: { size: 4, color: 'rgba(141,151,174,.28)' }, hovertemplate: 'multimercado<br>vol %{x:.1f}% · %{y:.1f}% a.a.<extra></extra>' }];
    ['Banco', 'Independente', 'Global (em R$)', 'Referência'].forEach(g => {
      const rr = R.filter(r => r.group === g);
      if (rr.length) traces.push({ type: 'scatter', mode: 'markers+text', name: g, x: rr.map(r => r.vol * 100), y: rr.map(r => r.cagr * 100),
        text: rr.map(r => r.brand || r.name), textposition: 'top center', textfont: { size: 10, color: '#B8C0D2' },
        marker: { size: 10, color: GCOL[g], line: { color: '#0A1124', width: 1.5 } }, hovertemplate: '%{text}<br>vol %{x:.1f}% · %{y:.1f}% a.a.<extra></extra>' });
    });
    const me = R.find(r => r.key === 'carteira');
    traces.push({ type: 'scatter', mode: 'markers+text', name: 'Carteira Mercurius', x: [me.vol * 100], y: [me.cagr * 100], text: ['Mercurius'], textposition: 'middle right',
      textfont: { color: C.amber, size: 13 }, marker: { symbol: 'star', size: 22, color: C.amber, line: { color: '#0A1124', width: 2 } }, hovertemplate: 'Carteira Mercurius<br>vol %{x:.1f}% · %{y:.1f}% a.a.<extra></extra>' });
    M.plot($('fdS'), traces, { showlegend: true, legend: { orientation: 'h', y: 1.08 }, xaxis: M.ax({ title: 'volatilidade anualizada (%)', range: [0, 30] }),
      yaxis: M.ax({ title: 'retorno anualizado desde jan/2024 (%)', range: [-10, 40] }), margin: { l: 60, r: 10, t: 30, b: 48 } });
  }
  M.pages.fundos = {
    async mount(v) {
      D = await M.api('/api/funds'); chart = null;
      const p = D.pctl, me = D.rows.find(r => r.key === 'carteira');
      const flag = D.rows.filter(r => r.group === 'Banco' || r.group === 'Independente');
      const pos = [...flag, me].sort((a, b) => b.tot - a.tot).findIndex(r => r.key === 'carteira') + 1;
      v.innerHTML = M.kpis([['Retorno desde jan/2024', pct(me.tot, 1, true), 'pos', `${pct(me.pcdi, 0)} do CDI`],
        ['Melhor que, em retorno', pct(p.tot, 0), p.tot > .5 ? 'pos' : 'neg', `dos ${p.n.toLocaleString('pt-BR')} multimercados abertos`],
        ['Melhor que, em Sharpe', pct(p.sharpe, 0), p.sharpe > .5 ? 'pos' : 'neg', 'retorno por unidade de risco'],
        ['Queda máxima menor que', pct(p.maxdd, 0), p.maxdd > .5 ? 'pos' : 'neg', 'dos multimercados'],
        ['Entre as gestoras de referência', `${pos}º de ${flag.length + 1}`, 'amb', 'por retorno total']]) +
        M.panel(1, 'Desempenho acumulado', 'base 100 em 02/01/2024 · faixa tracejada = 25º a 75º percentil dos multimercados · use + na tabela para pôr um fundo no gráfico', '<div class="chart lg" id="fdC"></div>', 'c12') +
        M.panel(2, 'Carteira × principais gestoras', `ordenado por retorno · cotas oficiais da CVM até ${D.asof}`, '<div class="tw"><table id="fdT"></table></div>', 'c12') +
        M.panel(3, 'Risco × retorno', 'cada ponto cinza é um multimercado aberto · estrela = Mercurius', '<div class="chart lg" id="fdS"></div>', 'c7') +
        M.panel(4, 'Como a comparação é feita', '', `<p class="note" style="margin-top:0"><b>Fundos brasileiros:</b> cotas diárias oficiais do Informe Diário da CVM, já líquidas de taxa de administração e de performance. Para cada gestora entra o seu maior multimercado aberto (por patrimônio) com cota contínua desde janeiro de 2024; ficam de fora fundos de crédito privado, previdência, exclusivos e espelhos.</p>
          <p class="note"><b>Universo:</b> todos os ${D.n.toLocaleString('pt-BR')} multimercados abertos com mais de R$ 50 milhões e 50 cotistas e cota contínua no período. Só entram fundos que sobreviveram até hoje, o que favorece o universo (viés de sobrevivência).</p>
          <p class="note"><b>Globais:</b> ETFs e fundos americanos convertidos para reais pelo dólar do dia.</p>
          <p class="note"><b>Carteira:</b> ETFs com as próprias taxas embutidas no preço, sem taxa de gestão por cima. Um fundo cobra de 1% a 2% ao ano mais performance: compare olhando para isso.</p>
          <p class="note">Período curto (desde jan/2024) e de real fraco: a parte da carteira no exterior ganhou com o dólar.</p>`, 'c5');
      table(); drawChart(); scatter();
    },
  };
})();
