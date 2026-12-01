/* F2 · IA — monitor da cadeia de IA */
(function () {
  'use strict';
  const { $, pct, num, cls, C } = M;
  let D = null;
  const GCOL = { FORNECEDOR: C.amber, HIPERESCALA: C.violet, 'ELO FRACO': C.red };

  function kpis() {
    const k = D.kpi;
    return M.kpis([['Perda > 30% na cesta · 12m', pct(k.loss), 'neg', 'Monte Carlo · cenários do paper'],
      ['Recessão EUA · 12m', pct(k.rec), 'yel', `probit · IC90 ${pct(k.rec_lo)}–${pct(k.rec_hi)} · paper 15%`],
      ['Default CoreWeave · 5a', pct(k.crwv), 'neg', `Merton · CDS embute ${pct(k.crwv_cds)}`],
      ['Regime de estresse', pct(k.regime), k.regime > .5 ? 'neg' : 'pos', `Hamilton · vol ${pct(k.vol_stress)} no estresse`],
      ['Sinal topológico L¹', 'p' + Math.round(k.tda * 100), 'amb', 'percentil desde 2018'],
      ['ρ fragilidade × queda', num(k.rho), 'pos', `Spearman · IC95 ${num(k.rho_lo)}–${num(k.rho_hi)}`]]);
  }
  function table() {
    return '<tr><th>Ticker</th><th>Nome</th><th>Grupo</th><th>Último</th><th>Dia</th><th>Do pico 12m</th><th>σ GARCH</th><th>σ 12m</th><th>β IA</th><th>Fragilidade</th><th>P(−50%) 12m</th><th>PD 1a</th><th>12 meses</th></tr>' +
      D.rows.map(r => `<tr><td class="tk"><a href="#des" data-t="${r.t}" class="destk" style="color:inherit;text-decoration:none">${r.t}</a></td><td class="nm">${r.n}</td>
        <td><span class="pill" style="color:${GCOL[r.g] || C.grey};border-color:#2A3760">${r.g}</span></td>
        <td class="${r.live ? 'live' : ''}">${num(r.px)}</td><td class="${cls(r.d)}">${pct(r.d, 1, true)}</td>
        <td><span class="rbar" style="width:${Math.max(1, -r.dd * 70)}px;background:${M.ramp(-r.dd, 0, .8, ['#5A6580', '#2E4BC4', '#E5484D'])}"></span>${pct(r.dd, 0)}</td>
        <td style="color:${M.ramp(r.vol, .2, 1.6, ['#8D97AE', '#4A6CF7', '#E5484D'])}">${pct(r.vol, 0)}</td><td class="mut">${pct(r.vol12, 0)}</td><td>${num(r.beta)}</td>
        <td><b style="color:${M.ramp(r.frag, 0, 100)}">${r.frag == null ? '–' : r.frag}</b></td>
        <td style="color:${M.ramp(r.big, 0, .8, ['#8D97AE', '#4A6CF7', '#E5484D'])}">${pct(r.big, 0)}</td>
        <td class="${r.pd1 > .1 ? 'neg' : 'mut'}">${r.pd1 == null ? '–' : pct(r.pd1, 1)}</td><td>${M.spark(r.spark)}</td></tr>`).join('');
  }
  const SCOL = { 'Laboratório de IA': C.ink, 'Espaço · xAI': C.ink, 'Big tech': C.teal, Semicondutor: C.amber, Nuvem: C.violet };
  function techTable() {
    const T = D.tech || [];
    return '<tr><th>Ticker</th><th>Nome</th><th>Setor</th><th>Último</th><th>Dia</th><th>No ano</th><th>Do pico 12m</th><th>Desde a estreia</th><th>σ anual</th><th>β IA</th><th>12 meses</th></tr>' +
      T.map(r => `<tr><td class="tk"><a href="#des" data-t="${r.t}" class="destk" style="color:inherit;text-decoration:none">${r.t}</a></td><td class="nm">${r.n}</td>
        <td><span class="pill" style="color:${SCOL[r.s] || C.grey};border-color:#2A3760">${r.s}</span></td>
        <td class="${r.live ? 'live' : ''}">${num(r.px)}</td><td class="${cls(r.d)}">${pct(r.d, 1, true)}</td>
        <td class="${cls(r.ytd)}">${pct(r.ytd, 0, true)}</td>
        <td><span class="rbar" style="width:${Math.max(1, -r.dd * 70)}px;background:${M.ramp(-r.dd, 0, .8, ['#5A6580', '#2E4BC4', '#E5484D'])}"></span>${pct(r.dd, 0)}</td>
        <td>${r.ipo ? `<span class="${cls(r.sipo)}">${pct(r.sipo, 0, true)}</span> <span class="mut">${r.ipo}</span>` : '<span class="mut">–</span>'}</td>
        <td style="color:${r.vol == null ? '' : M.ramp(r.vol, .2, 1.2, ['#8D97AE', '#4A6CF7', '#E5484D'])}">${r.vol == null ? '–' : pct(r.vol, 0)}${r.garch ? '' : '<span class="mut" title="sem histórico para GARCH: vol. realizada"> *</span>'}</td>
        <td>${r.beta == null ? '<span class="mut">–</span>' : num(r.beta)}</td><td>${M.spark(r.spark)}</td></tr>`).join('');
  }
  function bindDes() { document.querySelectorAll('.destk').forEach(a => a.onclick = e => { e.preventDefault(); M.desTicker = a.dataset.t; M.go('des'); }); }

  M.pages.ia = {
    async mount(v) {
      D = await M.api('/api/ia');
      const col = { red: C.red, yellow: C.yellow, amber: C.amber, grey: C.grey };
      v.innerHTML = `<div id="iaK" style="grid-column:span 12">${kpis()}</div>` +
        M.panel(1, 'Monitor da cadeia de IA', '19 ativos · ordenados pela fragilidade do paper · clique no ticker para a ficha', '<div class="tw"><table id="iaT"></table></div>', 'c9') +
        M.panel(2, 'Alertas', '', `<div class="alerts">${D.alerts.map(a => `<div style="border-color:${col[a[0]]}"><b>${a[1]}</b><span>${a[2]}</span></div>`).join('')}</div>`, 'c3') +
        M.panel(3, 'Regime de estresse', 'probabilidade suavizada · Markov de Hamilton', '<div class="chart sm" id="iaR"></div>', 'c4') +
        M.panel(4, 'Queda desde o pico', 'cesta fixa de 10 ações da cadeia', '<div class="chart sm" id="iaD"></div>', 'c4') +
        M.panel(5, 'Elos fracos', 'base 100 desde a estreia da CoreWeave (escala log)', '<div class="chart sm" id="iaW"></div>', 'c4') +
        M.panel(6, 'Big tech e estreias da IA', `${(D.tech || []).length} ativos · Anthropic (ANT) e SpaceX (SPCX) com retorno desde o IPO · * vol. realizada (pouco histórico para GARCH) · clique no ticker para a ficha`, '<div class="tw"><table id="iaX"></table></div>', 'c12');
      $('iaT').innerHTML = table(); $('iaX').innerHTML = techTable(); bindDes();
      M.tsChart($('iaR'), [{ name: 'P(estresse)', data: D.regime.map(x => ({ time: x.time, value: x.value * 100 })), color: C.amber, kind: 'area' }], M.pctFmt);
      M.tsChart($('iaD'), [{ name: 'Cesta', data: D.dd, color: C.red, kind: 'under' }], M.pctFmt);
      M.tsChart($('iaW'), Object.entries(D.weak).map(([k, d], i) => ({ name: k, data: d, color: M.PALETTE[i], w: 1.6 })), M.idxFmt, { log: true });
    },
    async onLive() { try { D = await M.api('/api/ia'); $('iaT').innerHTML = table(); $('iaX').innerHTML = techTable(); bindDes(); } catch (e) {} },
  };
})();
