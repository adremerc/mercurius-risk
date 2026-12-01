/* F10 · DES — ficha de um ativo */
(function () {
  'use strict';
  const { $, pct, num, cls, C } = M;
  async function load(t) {
    const D = await M.api('/api/des?t=' + encodeURIComponent(t));
    M.desTicker = D.t;
    M.clear();
    $('dsH').innerHTML = `<span class="tk" style="background:#4A6CF7;color:#000;padding:2px 8px;font:700 15px var(--f-num)">${D.t}</span>
      <b style="font-size:18px;margin-left:10px">${D.n}</b>
      <span class="num ${D.live ? 'yel' : ''}" style="font-size:20px;margin-left:16px">${num(D.px)}</span>
      <span class="num ${cls(D.d)}" style="font-size:16px;margin-left:8px">${pct(D.d, 2, true)}</span>
      <span class="mut num" style="margin-left:16px">máx. 12m ${num(D.hi)} · queda ${pct(D.dd, 0)}</span>`;
    M.tsChart($('dsP'), [{ name: D.t, data: D.price, color: C.amber, kind: 'area' }]);
    if (D.vol.length) M.tsChart($('dsV'), [{ name: 'σ GJR-GARCH', data: D.vol, color: C.teal }], M.pctFmt);
    else $('dsV').innerHTML = '<p class="note">Sem modelo GARCH para este ativo.</p>';
    $('dsK').innerHTML = D.kv.length ? `<table>${D.kv.map(([k, v]) => `<tr><td class="nm">${k}</td><td class="amb">${v}</td></tr>`).join('')}</table>` : '<p class="note">Sem modelos para este ativo.</p>';
    $('dsL').innerHTML = D.tickers.map(x => `<option value="${x}">`).join('');
  }
  M.pages.des = {
    async mount(v) {
      v.innerHTML = M.panel(1, 'Ficha do ativo', '', `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input type="text" id="dsI" list="dsL" placeholder="ticker (CRWV, NVDA, ORCL…)" style="width:220px" aria-label="Ticker"><datalist id="dsL"></datalist>
          <button type="button" class="btn on" id="dsGo">Abrir</button><span id="dsH" style="margin-left:12px"></span></div>`, 'c12') +
        M.panel(2, 'Preço', '', '<div class="chart" id="dsP"></div>', 'c8') +
        M.panel(3, 'Risco', 'GARCH, β à cesta da IA, Merton', '<div class="tw" id="dsK"></div>', 'c4') +
        M.panel(4, 'Volatilidade condicional', 'GJR-GARCH(1,1)-t', '<div class="chart sm" id="dsV"></div>', 'c12');
      const go = () => { const t = $('dsI').value.trim().toUpperCase(); if (t) load(t).catch(e => { $('dsH').innerHTML = `<span class="neg">${M.esc(e.message)}</span>`; }); };
      $('dsGo').onclick = go; $('dsI').onkeydown = e => { if (e.key === 'Enter') go(); };
      $('dsI').value = M.desTicker || 'CRWV';
      await load($('dsI').value);
    },
    onLive() { if (M.desTicker && $('dsH')) load(M.desTicker).catch(() => {}); },
  };
})();
