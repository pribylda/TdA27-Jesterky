/* ══════════════════════════════════════════
   views/lines.js – přehled všech linek (/lines)
   ══════════════════════════════════════════ */

function viewLines() {
  $('#app').innerHTML = `
    <section class="section">
      <div class="section-head">
        <div>
          <h1 class="section-title">
            <img src="/static/assets/TdA _ Icons/vector/vector-black/t-idea-black.svg" alt="">
            Linky kampusu
          </h1>
          <p class="section-subtitle">Přehled linek, jejich směry, počet zastávek a přestupní uzly napříč celým kampusem.</p>
        </div>
      </div>

      <div class="courses-grid" id="lines-grid">
        ${'<div class="card skeleton sk-card"></div>'.repeat(3)}
      </div>

      <div class="card" style="margin-top:2rem;overflow:hidden;">
        <div style="padding:1.25rem 1.5rem;border-bottom:1px solid var(--border, rgba(0,0,0,.08));">
          <h2 style="font-size:1.2rem;margin:0;">Mapa sítě</h2>
        </div>
        <div style="padding:1rem;background:var(--surface, #fff);text-align:center;">
          <img src="/static/assets/Lines.png" alt="Mapa linek kampusu Think different Academy"
               style="max-width:100%;height:auto;border-radius:10px;display:inline-block;">
        </div>
      </div>
    </section>`;

  _loadLinesList();
}

async function _loadLinesList() {
  const grid = $('#lines-grid');
  if (!grid) return;

  let lines;
  try {
    const res = await api('/api/v1/lines');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    lines = await res.json();
  } catch {
    if (!$('#lines-grid')) return;
    grid.innerHTML = `<div class="empty" role="alert">Linky se nepodařilo načíst. Zkuste to prosím znovu.</div>`;
    return;
  }

  if (!$('#lines-grid')) return;

  if (!Array.isArray(lines) || lines.length === 0) {
    grid.innerHTML = `<div class="empty"><p>V systému zatím nejsou žádné linky.</p></div>`;
    return;
  }

  // Načíst detail každé linky pro zobrazení koncových zastávek, počtu zastávek a přestupů
  const details = await Promise.all(
    lines.map(async line => {
      try {
        const res = await api('/api/v1/lines/' + encodeURIComponent(line.id));
        return res.ok ? await res.json() : line;
      } catch {
        return line;
      }
    })
  );

  if (!$('#lines-grid')) return;

  grid.innerHTML = details.map(line => {
    const routes = Array.isArray(line.routes) ? line.routes : [];
    const primary = routes[0];
    const stops = primary && Array.isArray(primary.stops) ? primary.stops : [];
    const routeLabel = stops.length >= 2
      ? `${stops[0].name} ↔ ${stops[stops.length - 1].name}`
      : 'Zobrazit oba směry jízdy a pořadí zastávek.';
    const transferCount = stops.filter(s => s.is_transfer).length;

    return `
      <article class="card course-card" data-href="/lines/${esc(line.id)}" style="border-top:5px solid ${esc(line.color)};padding:1.5rem;display:flex;flex-direction:column;gap:.85rem;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:.75rem;">
          <span style="display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:44px;padding:0 .85rem;border-radius:12px;background:${esc(line.color)};color:#fff;font-size:1.25rem;font-weight:800;">
            ${esc(line.number)}
          </span>
          <span class="badge" style="text-transform:capitalize;">${esc(line.type)}</span>
        </div>
        <div>
          <h3 style="font-size:1.3rem;margin-bottom:.25rem;">Linka ${esc(line.number)} – ${esc(line.name)}</h3>
          <p style="color:var(--text-muted);font-size:.95rem;">${esc(routeLabel)}</p>
        </div>
        ${stops.length > 0 ? `
          <div class="cc-facts">
            <span class="badge">${stops.length} zastávek</span>
            ${transferCount > 0 ? `<span class="tag-active">${transferCount} přestupní</span>` : ''}
          </div>
        ` : ''}
        <div class="cc-foot" style="margin-top:auto;padding-top:.5rem;">
          <span style="color:var(--text-muted);font-size:.9rem;">Detail linky</span>
          <a class="cc-go" href="/lines/${esc(line.id)}" data-link aria-label="Detail linky ${esc(line.number)}">&rarr;</a>
        </div>
      </article>`;
  }).join('');
}
