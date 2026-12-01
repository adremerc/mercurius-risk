/* F4 · TOPO — homologia persistente (Gidea & Katz) */
(function () {
  'use strict';
  const { $, num, C } = M;
  let D = null, mode = 'raw', idx = -1, ch1 = null, ch2 = null, s1 = null;

  async function pick(i) {
    idx = i;
    const w = await M.api(`/api/topo/window?i=${i}&mode=${mode}`);
    $('tdaI').value = (i + D.n) % D.n;
    $('tdaO').textContent = `${w.date} · ${w.h1.length} laços · L¹ = ${w.L1 == null ? '–' : w.L1.toExponential(2).replace('.', ',')}`;
    const mx = Math.max(...w.h0, ...w.h1.map(p => p[1]), 1e-9) * 1.05;
    const pers = w.h1.map(p => p[1] - p[0]), pmax = Math.max(...pers, 1e-12);
    M.plot($('tdaDg'), [{ type: 'scatter', mode: 'lines', x: [0, mx], y: [0, mx], line: { color: '#5A6580', dash: 'dot', width: 1 }, hoverinfo: 'skip' },
      { type: 'scatter', mode: 'markers', name: 'H₀ componentes', x: w.h0.map(() => 0), y: w.h0, marker: { symbol: 'diamond', size: 7, color: C.amber }, hovertemplate: 'H₀ morre em %{y:.4f}<extra></extra>' },
      { type: 'scatter', mode: 'markers', name: 'H₁ laços', x: w.h1.map(p => p[0]), y: w.h1.map(p => p[1]),
        marker: { size: pers.map(p => 7 + 22 * p / pmax), color: C.teal, line: { color: '#0A1124', width: 1.5 } }, hovertemplate: 'H₁ nasce %{x:.4f} · morre %{y:.4f}<extra></extra>' }],
    { showlegend: true, legend: { orientation: 'h', y: 1.1 }, xaxis: M.ax({ title: 'nascimento', range: [-mx * .03, mx] }), yaxis: M.ax({ title: 'morte', range: [0, mx] }), margin: { l: 60, r: 10, t: 30, b: 44 } });
    const sel = w.h1.map((p, j) => [p, pers[j]]).sort((a, b) => b[1] - a[1]).slice(0, 24).sort((a, b) => a[0][0] - b[0][0]);
    M.plot($('tdaBc'), sel.map(([p, q], j) => ({ type: 'scatter', mode: 'lines', x: [p[0], p[1]], y: [j, j], line: { color: M.ramp(q, 0, pmax, ['#1C3480', '#B8C0D2', '#EE8F92', '#9DB2FF']), width: 6 },
      hovertemplate: `nasce ${p[0].toFixed(4)} · morre ${p[1].toFixed(4)}<extra></extra>` })),
    { xaxis: M.ax({ title: 'escala da filtração' }), yaxis: M.ax({ showticklabels: false }), margin: { l: 20, r: 10, t: 10, b: 44 } });
    const lo = Math.min(...w.h1.map(p => p[0]), 0), hi = Math.max(...w.h1.map(p => p[1]), 1e-9);
    const gx = Array.from({ length: 200 }, (_, k) => lo + (hi - lo) * k / 199);
    const lam = [0, 1, 2, 3].map(() => []);
    gx.forEach(x => { const v = w.h1.map(p => Math.max(0, Math.min(x - p[0], p[1] - x))).sort((a, b) => b - a); lam.forEach((l, k) => l.push(v[k] || 0)); });
    const lc = [C.ink, '#9DB2FF', C.amber, '#5A6580'];
    M.plot($('tdaLs'), lam.map((l, k) => ({ type: 'scatter', mode: 'lines', x: gx, y: l, name: 'λ' + (k + 1), fill: 'tozeroy', line: { color: lc[k], width: 1.6 },
      fillcolor: `rgba(229,72,77,${0.18 - 0.035 * k})`, hovertemplate: 'λ' + (k + 1) + ' = %{y:.5f}<extra></extra>' })),
    { showlegend: true, legend: { orientation: 'h', y: 1.1 }, xaxis: M.ax({ title: 'escala da filtração' }), yaxis: M.ax({ title: 'λₖ' }), margin: { l: 60, r: 10, t: 30, b: 44 } });
    if (s1) s1.setMarkers([{ time: D.dates[(i + D.n) % D.n], position: 'aboveBar', color: C.ink, shape: 'arrowDown', text: 'janela' }]);
  }
  function series() {
    if (ch1) { try { ch1.remove(); } catch (e) {} M.charts = M.charts.filter(c => c !== ch1); }
    ch1 = M.tsChart($('tdaL1'), [{ name: mode === 'raw' ? 'L¹ nuvem bruta' : 'L¹ nuvem padronizada', data: mode === 'raw' ? D.L1 : D.L1s, color: C.amber, kind: 'area' }],
      v => v.toExponential(1).replace('.', ','), { log: true });
    s1 = ch1._items[0].series;
    ch1.subscribeClick(p => {
      if (!p.time) return;
      const t = typeof p.time === 'string' ? p.time : `${p.time.year}-${String(p.time.month).padStart(2, '0')}-${String(p.time.day).padStart(2, '0')}`;
      let j = D.dates.findIndex(d => d >= t); if (j < 0) j = D.n - 1; pick(j);
    });
    ch1.timeScale().subscribeVisibleTimeRangeChange(r => { if (r && ch2) try { ch2.timeScale().setVisibleRange(r); } catch (e) {} });
  }
  M.pages.topo = {
    async mount(v) {
      D = await M.api('/api/topo'); ch1 = ch2 = s1 = null;
      const s = D.stats;
      v.innerHTML = M.kpis([['ρ L¹ bruto × vol 20d seguinte', num(s.r_raw), 'amb', 'Spearman'], ['ρ L¹ padronizado × vol futura', num(s.r_std), 'amb', ''],
        ['ρ vol passada × vol futura', num(s.r_past), 'mut', 'referência'], ['ρ parcial L¹ | vol passada', num(s.r_part), s.r_part > .2 ? 'pos' : 'neg', 'o que a topologia acrescenta'],
        ['L¹ hoje', 'p' + Math.round(s.pct * 100), 'amb', 'percentil desde 2018']]) +
        M.panel(1, 'Norma L¹ da paisagem de persistência H₁', 'janelas de 50 pregões, 10 ações · clique no gráfico para escolher a janela', '<div class="chart" id="tdaL1"></div>', 'c12',
          '<button type="button" data-md="raw" class="on">Bruta</button><button type="button" data-md="std">Padronizada (só forma)</button>') +
        M.panel(2, 'Queda desde o pico', 'mesma cesta, mesmo período', '<div class="chart sm" id="tdaDD"></div>', 'c12') +
        M.panel(3, 'Janela selecionada', '', `<div class="ctl"><div style="grid-column:1/-1"><label for="tdaI">Janela <output id="tdaO">–</output></label><input type="range" id="tdaI" min="0" max="${D.n - 1}" value="${D.n - 1}"></div></div>`, 'c12') +
        M.panel(4, 'Diagrama de persistência', 'longe da diagonal = feição persistente', '<div class="chart" id="tdaDg"></div>', 'c4') +
        M.panel(5, 'Barcode H₁', 'os 24 laços mais persistentes', '<div class="chart" id="tdaBc"></div>', 'c4') +
        M.panel(6, 'Paisagem de persistência', 'λ₁ a λ₄ · a área total é a norma L¹', '<div class="chart" id="tdaLs"></div>', 'c4') +
        `<section class="panel c12"><div class="pb note">${s.r_part > .2 ? 'O sinal topológico acrescenta informação além da volatilidade passada.' :
          `<b>Leitura honesta:</b> nesta amostra, a norma L¹ antecipa pouco a volatilidade dos 20 pregões seguintes. A volatilidade passada prevê melhor (ρ ${num(s.r_past)}) e o L¹ padronizado acrescenta só ${num(s.r_part)} de correlação parcial. Vale como leitura de forma do mercado, não como gatilho isolado.`}</div></section>`;
      series();
      ch2 = M.tsChart($('tdaDD'), [{ name: 'Cesta', data: D.dd, color: C.red, kind: 'under' }], M.pctFmt);
      document.querySelectorAll('[data-md]').forEach(b => b.onclick = () => {
        mode = b.dataset.md; document.querySelectorAll('[data-md]').forEach(x => x.classList.toggle('on', x === b)); series(); pick(idx);
      });
      $('tdaI').oninput = M.debounce(e => pick(+e.target.value), 150);
      await pick(D.n - 1);
    },
  };
})();
