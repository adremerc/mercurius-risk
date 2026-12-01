/* F6 · VOL — terreno de volatilidade GJR-GARCH e regimes de Hamilton */
(function () {
  'use strict';
  const { $, pct, num, C } = M;
  let D = null, view3d = false;
  function terrain() {
    const common = { x: D.x, y: D.y, z: D.z, colorscale: M.VOLSC, hovertemplate: '%{y}<br>%{x}<br>vol %{z:.0f}%<extra></extra>' };
    if (view3d) {
      M.plot($('volT'), [Object.assign({ type: 'surface', cmin: 15, cmax: 200, showscale: false, lighting: { ambient: .8, diffuse: .5, specular: .1 } }, common)],
        { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: { bgcolor: '#0A1124', camera: { eye: { x: -.9, y: -2.1, z: 1.1 } }, aspectratio: { x: 1.8, y: 1, z: .45 },
          xaxis: { color: '#8D97AE', gridcolor: '#18233F', title: '' }, yaxis: { color: '#8D97AE', gridcolor: '#18233F', title: '', tickfont: { size: 9 } },
          zaxis: { color: '#8D97AE', gridcolor: '#18233F', title: 'vol %', range: [0, 260] } } });
    } else {
      M.plot($('volT'), [Object.assign({ type: 'heatmap', zmin: 15, zmax: 180, colorbar: { thickness: 10, outlinewidth: 0, ticksuffix: '%', tickfont: { color: '#8D97AE' } } }, common)],
        { xaxis: M.ax({ type: 'date' }), yaxis: M.ax({ automargin: true, autorange: 'reversed', tickfont: { color: '#E8ECF5', size: 11 } }), margin: { l: 150, r: 10, t: 10, b: 36 } });
    }
  }
  M.pages.vol = {
    async mount(v) {
      D = await M.api('/api/vol');
      const p = D.params;
      v.innerHTML = M.panel(1, 'Terreno de volatilidade', 'GJR-GARCH(1,1)-t · empresas do índice de fragilidade, da mais frágil (topo) à menos frágil', '<div class="chart lg" id="volT"></div>', 'c12',
        '<button type="button" data-v="2d" class="on">Mapa de calor</button><button type="button" data-v="3d">Relevo 3D</button>') +
        M.panel(2, 'Regime de estresse', 'probabilidade suavizada · Markov de Hamilton, cesta fixa de 10 ações', '<div class="chart" id="volR"></div>', 'c8') +
        M.panel(3, 'Parâmetros dos regimes', '', `<div class="tw"><table><tr><th></th><th>Calmo</th><th>Estresse</th></tr>
          <tr><td class="nm">Vol anualizada</td><td>${pct(p.vol[0], 0)}</td><td class="neg">${pct(p.vol[1], 0)}</td></tr>
          <tr><td class="nm">Retorno médio a.a.</td><td>${pct(p.mu[0], 0, true)}</td><td>${pct(p.mu[1], 0, true)}</td></tr>
          <tr><td class="nm">Permanência diária</td><td>${pct(p.stay[0], 1)}</td><td>${pct(p.stay[1], 1)}</td></tr>
          <tr><td class="nm">Duração esperada</td><td>${num(p.dur[0], 0)} pregões</td><td>${num(p.dur[1], 0)} pregões</td></tr>
          <tr><td class="nm">Probabilidade hoje</td><td>${pct(1 - p.now, 0)}</td><td class="neg"><b>${pct(p.now, 0)}</b></td></tr></table></div>
          <p class="note">Estimado por máxima verossimilhança em ${p.n.toLocaleString('pt-BR')} retornos diários. Regimes de estresse duram em média ${num(p.dur[1], 0)} pregões.</p>`, 'c4') +
        M.panel(4, 'Queda desde o pico', 'mesma cesta', '<div class="chart sm" id="volD"></div>', 'c12');
      terrain();
      document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view3d = b.dataset.v === '3d'; document.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); terrain(); });
      M.tsChart($('volR'), [{ name: 'P(estresse)', data: D.regime.map(x => ({ time: x.time, value: x.value * 100 })), color: C.amber, kind: 'area' }], M.pctFmt);
      M.tsChart($('volD'), [{ name: 'Cesta', data: D.basket, color: C.red, kind: 'under' }], M.pctFmt);
    },
  };
})();
