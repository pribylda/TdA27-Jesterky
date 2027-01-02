const router = require('express').Router();
const db = require('../db');
const { requireAdminApiKey } = require('../middleware/auth');

const ALLOWED_INPUT_KEYS = new Set(['number', 'name', 'type', 'color']);
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function parseId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateLineBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Tělo požadavku musí být JSON objekt.' };
  }

  for (const key of Object.keys(body)) {
    if (!ALLOWED_INPUT_KEYS.has(key)) {
      return { ok: false, error: `Neznámé pole "${key}".` };
    }
  }

  if (typeof body.number !== 'string') return { ok: false, error: 'Pole "number" je povinný text.' };
  const number = body.number.trim();
  if (number.length < 1 || number.length > 20) {
    return { ok: false, error: 'Pole "number" musí mít délku 1 až 20 znaků.' };
  }

  if (typeof body.name !== 'string') return { ok: false, error: 'Pole "name" je povinný text.' };
  const name = body.name.trim();
  if (name.length < 1 || name.length > 255) {
    return { ok: false, error: 'Pole "name" musí mít délku 1 až 255 znaků.' };
  }

  if (typeof body.type !== 'string') return { ok: false, error: 'Pole "type" je povinný text.' };
  const type = body.type.trim();
  if (type.length < 1 || type.length > 50) {
    return { ok: false, error: 'Pole "type" musí mít délku 1 až 50 znaků.' };
  }

  if (typeof body.color !== 'string' || !COLOR_RE.test(body.color.trim())) {
    return { ok: false, error: 'Pole "color" musí být hex barva ve formátu #RRGGBB.' };
  }
  const color = body.color.trim();

  return { ok: true, data: { number, name, type, color } };
}

function serializeLine(row) {
  return {
    id: row.id,
    number: row.number,
    name: row.name,
    type: row.type,
    color: row.color,
  };
}

// GET /api/v1/lines – seznam všech linek (200 OK)
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT id, number, name, type, color FROM lines ORDER BY id ASC').all();
  res.status(200).json(rows.map(serializeLine));
});

// GET /api/v1/lines/:id – detail linky včetně směrů a zastávek v pořadí (200 OK / 400 / 404)
router.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid line ID' });

  const line = db.prepare('SELECT id, number, name, type, color FROM lines WHERE id = ?').get(id);
  if (!line) return res.status(404).json({ error: 'Line not found' });

  const routes = db
    .prepare('SELECT id, direction FROM routes WHERE line_id = ? ORDER BY id ASC')
    .all(id);

  const stopsStmt = db.prepare(`
    SELECT s.id, s.name, s.image_url, s.is_transfer, s.wheelchair_accessible, rs.stop_order
    FROM route_stops rs
    JOIN stops s ON s.id = rs.stop_id
    WHERE rs.route_id = ?
    ORDER BY rs.stop_order ASC
  `);

  const routesWithStops = routes.map(r => ({
    id: r.id,
    direction: r.direction,
    stops: stopsStmt.all(r.id).map(s => ({
      id: s.id,
      name: s.name,
      image_url: s.image_url ?? null,
      is_transfer: Boolean(s.is_transfer),
      wheelchair_accessible: Boolean(s.wheelchair_accessible),
      stop_order: s.stop_order,
    })),
  }));

  res.status(200).json({
    ...serializeLine(line),
    routes: routesWithStops,
  });
});

// POST /api/v1/lines – vytvoření nové linky (201 Created / 400 / 401)
router.post('/', requireAdminApiKey, (req, res) => {
  const parsed = validateLineBody(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const d = parsed.data;

  const info = db
    .prepare('INSERT INTO lines (number, name, type, color) VALUES (?, ?, ?, ?)')
    .run(d.number, d.name, d.type, d.color);

  const created = db.prepare('SELECT id, number, name, type, color FROM lines WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(serializeLine(created));
});

// PUT /api/v1/lines/:id – nahrazení údajů existující linky (200 OK / 400 / 401 / 404)
router.put('/:id', requireAdminApiKey, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid line ID' });

  const existing = db.prepare('SELECT id FROM lines WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Line not found' });

  const parsed = validateLineBody(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const d = parsed.data;

  db.prepare('UPDATE lines SET number = ?, name = ?, type = ?, color = ? WHERE id = ?')
    .run(d.number, d.name, d.type, d.color, id);

  const updated = db.prepare('SELECT id, number, name, type, color FROM lines WHERE id = ?').get(id);
  res.status(200).json(serializeLine(updated));
});

// DELETE /api/v1/lines/:id – smazání linky (204 No Content / 400 / 401 / 404)
router.delete('/:id', requireAdminApiKey, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid line ID' });

  const info = db.prepare('DELETE FROM lines WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Line not found' });
  res.status(204).send();
});

module.exports = router;
