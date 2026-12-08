/* ESTUDOS · análises pontuais da equipe (cada estudo é um objeto em ESTUDOS) */
(function () {
  'use strict';
  const { $, pct, num, esc, C } = M;
  const COR = { TUDO11: C.amber, VWRA11: C.blue, IVVB11: C.grey };

  /* ------------------------------------------------------------ estudo 1: TUDO11 × VWRA11 × IVVB11 */
  const E1 = {
    id: 'tudo11', data: '08/12/2026', titulo: 'TUDO11 × VWRA11 × IVVB11',
    resumo: 'O ETF global da Itaú comparado ao VWRA11 (da carteira) e ao IVVB11',
    ficha: [
      ['Gestora', 'BlackRock (iShares)', 'Investo', 'Itaú Asset'],
      ['Índice', 'S&P 500 (só EUA)', 'FTSE All-World (grandes e médias)', 'FTSE Global All Cap (grandes, médias e pequenas)'],
      ['Empresas no fundo', '~500', '~3.600', '~6.400 a 7.400'],
      ['Países', '1 (EUA)', '~49', '49'],
      ['ETF de base', 'IVV (EUA)', 'Vanguard FTSE All-World UCITS (Irlanda)', 'Vanguard FTSE Global All-Cap UCITS (Irlanda)'],
      ['Custo total ao ano', '~0,23%', '~0,44% (0,30% + 0,14% do ETF de base)', '~0,24–0,25% (0,17% + 0,07% do ETF de base)'],
      ['Na B3 desde', '2014', '30/09/2025', '19/11/2026'],
      ['Patrimônio', '~R$ 7 bi', '~R$ 197 mi', '~R$ 12 mi'],
      ['Cotistas', '—', '~10,4 mil', '~270'],
      ['Liquidez', 'Muito alta', 'Média', 'Baixa'],
    ],
    custo: { IVVB11: 0.23, TUDO11: 0.245, VWRA11: 0.44 },
    top10: [['Apple', 4.74, 4.19], ['NVIDIA', 4.55, 4.02], ['Microsoft', 3.69, 3.26], ['Amazon', 2.22, 1.96], ['TSMC', 1.68, 1.49],
      ['Alphabet A', 1.58, 1.63], ['Broadcom', 1.44, 1.28], ['Meta', 1.29, 1.14], ['Alphabet C', 1.23, null], ['Tesla', 1.11, 0.98], ['Eli Lilly', null, 0.95]],
    paises: [['EUA', 62.8, 62.9], ['Japão', 5.9, 5.9], ['Taiwan', 3.3, 3.3], ['Reino Unido', 3.3, 3.3], ['Canadá', 3.1, 3.1],
      ['China', 2.3, 2.5], ['Coreia do Sul', 2.3, 2.2], ['Suíça', 2.1, 2.0], ['França', 1.9, 1.8], ['Alemanha', 1.8, 1.7]],
    setores: [['Tecnologia', 35.3, 32.4], ['Financeiro', 18.2, 18.1], ['Saúde', 8.9, 8.8], ['Indústria', 8.7, 9.0]],
    fontes: [
      ['ETFs Brasil · TUDO11', 'https://www.etfsbrasil.com.br/etfs/tudo11'], ['ETFs Brasil · VWRA11', 'https://www.etfsbrasil.com.br/etfs/vwra11'],
      ['ETFs Brasil · IVVB11', 'https://www.etfsbrasil.com.br/etfs/ivvb11'], ['justETF · VWRA', 'https://www.justetf.com/en/etf-profile.html?isin=IE00BK5BQT80'],
      ['justETF · VALL (base do TUDO11)', 'https://www.justetf.com/en/etf-profile.html?isin=IE000VAHT5T0'],
      ['Vanguard UK · FTSE All-World', 'https://www.vanguard.co.uk/professional/product/etf/equity/9679/ftse-all-world-ucits-etf-usd-accumulating'],
      ['InvestEngine · taxa de 0,07% do Global All-Cap', 'https://blog.investengine.com/vanguard-global-all-cap-etf-0-07-guide/'],
      ['Inter Invest · TUDO11', 'https://interinvest.inter.co/macroeconomia/etfs/tudo11-invista-simultaneamente-em-cerca-de-98pct-do-mercado-acionario-global'],
      ['Money Report · lançamento do TUDO11', 'https://www.moneyreport.com.br/negocios/itau-asset-apresenta-tudo11-etf-global-com-exposicao-a-7-mil-empresas-em-uma-unica-aplicacao/'],
      ['Funds Society · lançamento do VWRA11', 'https://www.fundssociety.com/br/news/investo-lanca-vwra11-etf-com-exposicao-a-49-paises-e-vantagens-tributarias/'],
      ['TradingView/Seeking Alpha · Anthropic na MSCI e na FTSE', 'https://www.tradingview.com/news/seekingalpha:b7d90774a094b:0-anthropic-to-join-msci-large-cap-ftse-global-indexes-after-nasdaq-debut/'],
      ['FTSE Russell · FAQ de entrada rápida de IPOs', 'https://www.lseg.com/content/dam/ftse-russell/en_us/documents/policy-documents/ftse-faq-document-ipo-fast-entry-market-consultation-results.pdf'],
      ['Motley Fool · S&P 500 e Anthropic', 'https://www.fool.com/investing/2026/11/17/will-your-s-and-p-500-index-fund-be-forced-to-buy-anthropic-here-s-what-the-rules-say/'],
      ['CNBC · IPO da Anthropic', 'https://www.cnbc.com/2026/11/18/anthropic-ipo-ai-offering-price.html'],
    ],
  };
  const ESTUDOS = [E1];

  const lista = items => `<ul class="nlist">${items.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const tabela = (cab, rows) => `<div class="tw"><table><tr>${cab.map((c, i) => `<th${i ? '' : ' style="text-align:left"'}>${c}</th>`).join('')}</tr>` +
    rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? '' : 'nm'}" style="${i ? 'white-space:normal' : ''}">${c == null ? '–' : c}</td>`).join('')}</tr>`).join('') + '</table></div>';

  function barrasPar(el, rows, nomes, cores, suf = '%', h = false) {
    const cats = rows.map(r => r[0]);
    const tr = nomes.map((n, j) => ({ type: 'bar', name: n, orientation: h ? 'h' : 'v', marker: { color: cores[j] },
      x: h ? rows.map(r => r[j + 1]) : cats, y: h ? cats : rows.map(r => r[j + 1]),
      text: rows.map(r => r[j + 1] == null ? '' : num(r[j + 1], 1) + suf), textposition: 'outside', textfont: { size: 10, color: '#BDBDBD' },
      hovertemplate: `${n}<br>%{${h ? 'y' : 'x'}}: %{${h ? 'x' : 'y'}:.2f}${suf}<extra></extra>`, cliponaxis: false }));
    M.plot(el, tr, { barmode: 'group', bargap: 0.25, showlegend: true, legend: { orientation: 'h', y: 1.1, font: { color: '#BDBDBD' } },
      xaxis: M.ax(h ? { showticklabels: false, showgrid: false } : {}), yaxis: M.ax(h ? { autorange: 'reversed' } : { showticklabels: false, showgrid: false }),
      margin: { l: h ? 90 : 20, r: 30, t: 30, b: 40 } });
  }

  async function render1(v) {
    const e = E1;
    v.innerHTML =
      M.panel('A', 'Principal diferença', 'resumo do estudo', lista([
        '<b>Carteira</b>: cerca de 90% do TUDO11 é a mesma carteira do VWRA11. A diferença é uma fatia de ~9–10% em milhares de empresas pequenas, que o VWRA11 não tem.',
        '<b>Custo</b>: o TUDO11 custa ~0,24–0,25% ao ano no total; o VWRA11, ~0,44%. Em 20 anos, a diferença de ~0,2 ponto ao ano tira ~3,7% do valor final.',
        '<b>Tamanho e histórico</b>: o VWRA11 tem ~R$ 197 milhões e mais de um ano de B3; o TUDO11 tem ~R$ 12 milhões e três semanas, com liquidez baixa.',
        '<b>Países</b>: praticamente idênticos (EUA ~63% nos dois). <b>Setores</b>: o TUDO11 tem ~3 pontos a menos em tecnologia.',
        '<b>IVVB11</b> é outra coisa: só EUA, ~500 empresas, mais concentrado em big techs e com o ETF de base nos EUA (imposto de 30% sobre dividendos, contra ~15% na Irlanda).',
      ]), 'c12') +
      M.panel('B', 'Desempenho desde a estreia do TUDO11', '<span id="e1base"></span>', '<div class="chart sm" id="e1perf"></div>', 'c6') +
      M.panel('C', 'Custo total ao ano', 'taxa do ETF brasileiro + taxa do ETF de base', '<div class="chart sm" id="e1custo"></div>', 'c6') +
      M.panel('D', 'Ficha comparativa', 'dados das fontes em 07–08/12/2026', tabela(['', 'IVVB11', 'VWRA11', 'TUDO11'], e.ficha), 'c12') +
      M.panel('E', '10 maiores posições', 'ETFs da Vanguard de base, 31/10/2026 · % da carteira', '<div class="chart lg" id="e1top"></div>', 'c6') +
      M.panel('F', 'Países', '% da carteira, 31/10/2026', '<div class="chart lg" id="e1pais"></div>', 'c6') +
      M.panel('G', 'Setores', '% da carteira, 31/10/2026', '<div class="chart sm" id="e1set"></div>', 'c6') +
      M.panel('H', 'Número de empresas', 'no índice e no fundo (amostragem)', tabela(['', 'Índice', 'Fundo'], [
        ['VWRA11 · FTSE All-World', '~4.200', '~3.600'], ['TUDO11 · FTSE Global All Cap', '~10.100', '~6.400 a 7.400']]) +
        `<p class="note">Os dois fundos compram uma amostra representativa do índice. O TUDO11 tem ~3 mil empresas a mais, mas elas somam só ~9% do peso: cada uma é uma fração mínima da carteira. No top 10, cada gigante pesa ~12% menos no TUDO11 (20,9% contra 23,5% no total).</p>`, 'c6') +
      M.panel('I', 'Anthropic nos índices', 'ANT na Nasdaq desde 19/11/2026', tabela(['ETF', 'Tem Anthropic?', 'Quando'], [
        ['VWRA11 (FTSE All-World)', 'Vai ter', 'a partir de 21/12/2026'], ['TUDO11 (FTSE Global All Cap)', 'Vai ter', 'a partir de 21/12/2026'],
        ['IVVB11 (S&P 500)', 'Não', 'no mínimo nov/2027']]) + lista([
        '<b>Entrada rápida</b>: a FTSE Russell inclui IPOs muito grandes antes da revisão trimestral. A Anthropic entra no All-World e no Global Large Cap; o Global All Cap contém o Large Cap.',
        '<b>S&P 500</b>: exige 12 meses de bolsa e lucro contábil positivo (últimos 4 trimestres e o mais recente). A Anthropic teve prejuízo contábil em 2026.',
        '<b>Peso</b>: perto de 0,1% da carteira, porque o índice pondera só as ações em circulação (~5% vendidas no IPO). Deve subir com o fim do lock-up.',
        '<b>Atenção</b>: em 08/12, tesoureiros de cinco estados americanos pediram à Nasdaq e à FTSE Russell o adiamento da inclusão. A data de 21/12 ainda não mudou.',
      ]), 'c12') +
      M.panel('J', 'Como o TUDO11 funciona', 'It Now FTSE Global All Cap · CNPJ 69.693.816/0001-44', lista([
        'Aplica no Vanguard FTSE Global All-Cap UCITS ETF (VALL/VALU, Irlanda), que segue o FTSE Global All Cap: ~98% do mercado de ações investível do mundo.',
        'Não paga dividendos: o que as empresas distribuem é reinvestido no fundo.',
        'Sem proteção cambial: real valorizado reduz o retorno; real desvalorizado aumenta.',
        'Custo: 0,17% da Itaú + 0,07% da Vanguard = 0,24% (divulgado como 0,25%). A soma é dedução a partir das duas taxas; confirmar na lâmina.',
        'Auditoria: PwC. Índice ponderado por valor de mercado e rebalanceado a cada trimestre.',
      ]), 'c6') +
      M.panel('K', 'Tributação e cuidados', 'pessoa física', lista([
        '15% de IR sobre o lucro na venda, recolhido por DARF até o último dia útil do mês seguinte. Sem isenção de R$ 20 mil e sem come-cotas.',
        'Declaração: Bens e Direitos, grupo 07, código 09 (Fundos de Índice). Confirmar o código do DARF com o contador.',
        'Histórico curto: ainda não dá para medir quanto o ETF se descola do índice.',
        'Fundo pequeno e pouco negociado: usar ordem limitada e olhar a diferença entre compra e venda.',
        'Quem já tem IVVB11 repete boa parte da posição em EUA (~63% do TUDO11).',
      ]), 'c6') +
      M.panel('L', 'Fontes', 'consultadas em 07–08/12/2026', `<div class="nfontes">${e.fontes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`).join('')}</div>
        <p class="note">Estudo informativo, não é recomendação de investimento. Dados de carteira dos ETFs da Vanguard de base em 31/10/2026; demais dados conforme as fontes na data de consulta.</p>`, 'c12');

    // gráficos
    const comp = e.custo;
    M.plot($('e1custo'), [{ type: 'bar', x: Object.keys(comp), y: Object.values(comp), marker: { color: Object.keys(comp).map(k => COR[k]) },
      text: Object.values(comp).map(x => num(x, 2) + '%'), textposition: 'outside', textfont: { color: '#E8E8E8' }, cliponaxis: false,
      hovertemplate: '%{x}: %{y:.2f}% ao ano<extra></extra>' }],
    { yaxis: M.ax({ showticklabels: false, showgrid: false, range: [0, 0.55] }), xaxis: M.ax(), margin: { l: 20, r: 20, t: 20, b: 36 } });
    barrasPar($('e1top'), e.top10, ['VWRA11', 'TUDO11'], [COR.VWRA11, COR.TUDO11], '%', true);
    barrasPar($('e1pais'), e.paises, ['VWRA11', 'TUDO11'], [COR.VWRA11, COR.TUDO11], '%', true);
    barrasPar($('e1set'), e.setores, ['VWRA11', 'TUDO11'], [COR.VWRA11, COR.TUDO11], '%', false);
    try {
      const d = await M.api('/api/estudo/etfs');
      $('e1base').textContent = `base 100 em ${d.base} (primeiro pregão do TUDO11 com cotação no Yahoo) · até ${d.etfs.TUDO11.data}`;
      M.tsChart($('e1perf'), ['TUDO11', 'VWRA11', 'IVVB11'].map(k => ({ name: `${k} ${pct(d.etfs[k].ret, 1, true)}`, data: d.etfs[k].serie, color: COR[k], w: k === 'TUDO11' ? 2.4 : 1.6 })));
    } catch (err) {
      $('e1perf').innerHTML = '<p class="note">Cotações indisponíveis agora.</p>';
    }
  }

  let atual = E1.id;
  M.pages.estudos = {
    async mount(v) {
      v.innerHTML = M.panel('ES', 'Estudos', 'análises pontuais da equipe · escolha um estudo',
        `<div class="cards" id="esList">${ESTUDOS.map(e => `<button type="button" class="card ${e.id === atual ? 'on' : ''}" data-es="${e.id}">
           <span class="ct">${e.titulo}</span><span class="cd">${e.resumo}</span><span class="cr"><span>${e.data}</span></span></button>`).join('')}</div>`, 'c12') +
        '<div id="esView" style="grid-column:span 12;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px"></div>';
      document.querySelectorAll('[data-es]').forEach(b => b.onclick = () => { atual = b.dataset.es; M.go('estudos'); });
      await render1($('esView'));
    },
  };
})();
