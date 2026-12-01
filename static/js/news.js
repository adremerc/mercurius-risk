/* F11 · NOTÍCIAS — manchetes das principais fontes (só título, fonte, hora e link; o texto fica no site de cada veículo) */
(function () {
  'use strict';
  const { $, esc } = M;
  const TOPICS = ['Todas', 'Brasil', 'Global', 'IA', 'Fed/Juros', 'Macro', 'Big tech', 'Crédito', 'Cripto', 'Commodities'];
  const st = { topic: 'Todas', q: '', tk: null, D: null };
  /* A tela recomeça todo dia: só manchetes de hoje (antes das 7h, desde as 18h de ontem, para não ficar vazia de madrugada) */
  M.newsCut = () => { const n = new Date(), c = new Date(n); c.setHours(0, 0, 0, 0); if (n.getHours() < 7) c.setHours(-6); return c; };
  M.newsFresh = items => { const c = M.newsCut().getTime(); return (items || []).filter(i => Date.parse(i.ts) >= c); };
  const load = async () => { const D = await M.api('/api/news'); D.items = M.newsFresh(D.items); return D; };

  const when = iso => {
    const d = new Date(iso), now = new Date();
    const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? hm : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hm}`;
  };
  const match = it => {
    if (st.tk && !(it.tickers || []).includes(st.tk)) return false;
    if (st.topic === 'Brasil' && it.region !== 'Brasil' && !(it.tags || []).includes('Brasil')) return false;
    if (st.topic === 'Global' && it.region === 'Brasil') return false;
    if (!['Todas', 'Brasil', 'Global'].includes(st.topic) && !(it.tags || []).includes(st.topic)) return false;
    if (st.q && !(it.title + ' ' + (it.summary || '') + ' ' + it.source).toLowerCase().includes(st.q)) return false;
    return true;
  };
  M.newsRow = it => `<a href="${esc(it.link)}" target="_blank" rel="noopener noreferrer"><span class="t">${when(it.ts)}</span>
      <span class="h">${esc(it.title)}</span>
      <span class="m"><b>${esc(it.source)}</b>${(it.tags || []).slice(0, 3).map(t => `<i>${esc(t)}</i>`).join('')}${(it.tickers || []).slice(0, 4).map(t => `<i>${esc(t)}</i>`).join('')}</span></a>`;

  function list() {
    const items = st.D.items.filter(match);
    $('nwL').innerHTML = items.length ? items.slice(0, 200).map(M.newsRow).join('') : '<p class="note">Nenhuma manchete de hoje com esse filtro.</p>';
    $('nwN').textContent = `${items.length} manchetes`;
  }
  function filters() {
    $('nwF').innerHTML = TOPICS.map(t => `<button type="button" class="${st.topic === t ? 'on' : ''}" data-t="${t}">${t}</button>`).join('') +
      (st.tk ? `<button type="button" class="on" data-x="1">${esc(st.tk)} · limpar</button>` : '');
    document.querySelectorAll('#nwF [data-t]').forEach(b => b.onclick = () => { st.topic = b.dataset.t; filters(); list(); });
    const x = document.querySelector('#nwF [data-x]'); if (x) x.onclick = () => { st.tk = null; filters(); list(); };
  }
  function side() {
    const src = {}, tk = {};
    st.D.items.forEach(it => { src[it.source] = (src[it.source] || 0) + 1; (it.tickers || []).forEach(t => { tk[t] = (tk[t] || 0) + 1; }); });
    const top = Object.entries(tk).sort((a, b) => b[1] - a[1]).slice(0, 14);
    $('nwT').innerHTML = '<tr><th>Ativo</th><th>Manchetes</th></tr>' + top.map(([t, n]) =>
      `<tr><td class="tk"><a href="#" data-k="${esc(t)}" style="color:inherit;text-decoration:none">${esc(t)}</a></td><td>${n}</td></tr>`).join('');
    document.querySelectorAll('#nwT [data-k]').forEach(a => a.onclick = e => { e.preventDefault(); st.tk = a.dataset.k; filters(); list(); });
    $('nwS').innerHTML = '<tr><th>Fonte</th><th>Manchetes</th></tr>' + Object.entries(src).sort((a, b) => b[1] - a[1]).map(([s, n]) =>
      `<tr><td class="nm">${esc(s)}</td><td>${n}</td></tr>`).join('');
  }

  M.pages.news = {
    async mount(v) {
      st.D = await load();
      const at = st.D.at ? new Date(st.D.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
      v.innerHTML = M.panel(1, 'Notícias do mercado', `<span id="nwN"></span> de hoje · atualizado ${at}`,
          `<div class="nfilt tools" id="nwF" style="margin:0 0 10px"></div>
           <input type="text" id="nwQ" placeholder="Buscar nas manchetes" aria-label="Buscar nas manchetes" style="width:100%;margin-bottom:6px">
           <div class="news" id="nwL"></div>
           <p class="note">Só a manchete, a fonte e o link: o texto completo fica no site de cada veículo. A Reuters não tem feed público; quando aparece, vem pela busca do Google News.</p>`, 'c8') +
        M.panel(2, 'Mais citados', 'clique para filtrar', '<div class="tw"><table id="nwT"></table></div>', 'c4') +
        M.panel(3, 'Fontes', 'hoje', '<div class="tw"><table id="nwS"></table></div>', 'c4');
      $('nwQ').oninput = M.debounce(e => { st.q = e.target.value.trim().toLowerCase(); list(); }, 200);
      filters(); side(); list();
    },
    async onLive() { try { st.D = await load(); side(); list(); } catch (e) {} },
  };
})();
