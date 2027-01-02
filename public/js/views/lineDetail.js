/* ══════════════════════════════════════════
   views/lineDetail.js – detail linky se směry a zastávkami (/lines/:id)
   ══════════════════════════════════════════ */

function viewLineDetail(id) {
  $('#app').innerHTML = `
    <section class="section">
      <p style="margin-bottom:1.25rem;">
        <a class="link-more" href="/lines" data-link>&larr; Zpět na seznam linek</a>
      </p>
      <div id="line-detail">
        <div class="card skeleton sk-card"></div>
      </div>
    </section>`;

  _loadLineDetail(id);
}

async function _loadLineDetail(id) {
  const box = $('#line-detail');
  if (!box) return;

  let line;
  try {
    const res = await api('/api/v1/lines/' + encodeURIComponent(id));
    if (res.status === 404 || res.status === 400) {
      if (!$('#line-detail')) return;
      box.innerHTML = `
        <div class="empty" role="alert">
          <h2>Linka nenalezena</h2>
          <p style="margin:.5rem 0 1.25rem;">Požadovaná linka není v nabídce.</p>
          <a class="btn btn-primary" href="/lines" data-link>Zobrazit všechny linky</a>
        </div>`;
      return;
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    line = await res.json();
  } catch {
    if (!$('#line-detail')) return;
    box.innerHTML = `<div class="empty" role="alert">Detail linky se nepodařilo načíst. Zkuste to prosím znovu.</div>`;
    return;
  }

  if (!$('#line-detail')) return;

  const routes = Array.isArray(line.routes) ? line.routes : [];
  let activeIdx = 0;

  const dirLabel = r => {
    const stops = r.stops || [];
    if (stops.length >= 2) {
      return `${stops[0].name} → ${stops[stops.length - 1].name}`;
    }
    return r.direction === 'outbound' ? 'Směr tam' : 'Směr zpět';
  };

  const renderDetail = () => {
    const activeRoute = routes[activeIdx];
    const stops = activeRoute && Array.isArray(activeRoute.stops) ? activeRoute.stops : [];

    box.innerHTML = `
      <article class="card" style="overflow:hidden;border-top:6px solid ${esc(line.color)};">
        <div style="padding:2rem;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:1rem;margin-bottom:1.5rem;">
            <span style="display:inline-flex;align-items:center;justify-content:center;min-width:56px;height:56px;padding:0 1rem;border-radius:14px;background:${esc(line.color)};color:#fff;font-size:1.6rem;font-weight:800;">
              ${esc(line.number)}
            </span>
            <div>
              <span class="cc-subject" style="text-transform:capitalize;">${esc(line.type)}</span>
              <h1 style="font-size:2rem;margin-top:.15rem;">Linka ${esc(line.number)} – ${esc(line.name)}</h1>
            </div>
          </div>

          ${routes.length > 0 ? `
            <div class="chip-row" id="route-tabs" role="tablist" aria-label="Směr jízdy" style="margin-bottom:1.5rem;">
              ${routes.map((r, i) => `
                <button type="button" class="chip${i === activeIdx ? ' is-on' : ''}" data-idx="${i}" role="tab" aria-selected="${i === activeIdx}">
                  ${esc(dirLabel(r))}
                </button>
              `).join('')}
            </div>

            <ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.65rem;">
              ${stops.map(s => `
                <li>
                  <a href="/stops/${esc(s.id)}" data-link
                     style="display:flex;align-items:center;gap:1rem;padding:.85rem 1rem;border-radius:12px;border:1px solid var(--border, rgba(0,0,0,.09));text-decoration:none;color:inherit;background:var(--surface-2, rgba(0,112,187,.04));">
                    <span style="width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:${esc(line.color)};color:#fff;font-weight:800;font-size:.9rem;flex:0 0 auto;">
                      ${esc(s.stop_order)}
                    </span>
                    <strong style="font-size:1.05rem;">${esc(s.name)}</strong>
                    <span style="margin-left:auto;display:inline-flex;gap:.45rem;align-items:center;">
                      ${s.is_transfer ? '<span class="badge">Přestupní</span>' : ''}
                      ${s.wheelchair_accessible ? '<span class="tag-active">Bezbariérová</span>' : ''}
                    </span>
                  </a>
                </li>
              `).join('')}
            </ol>
          ` : `<p style="color:var(--text-muted);">K této lince zatím nejsou přiřazené žádné trasy.</p>`}
        </div>
      </article>`;

    const tabs = $('#route-tabs');
    if (tabs) {
      tabs.addEventListener('click', e => {
        const btn = e.target.closest('button[data-idx]');
        if (!btn) return;
        activeIdx = Number(btn.dataset.idx);
        renderDetail();
      });
    }
  };

  renderDetail();
}
