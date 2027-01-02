// Výchozí data databáze (tým, 15 zastávek ze stops.csv a 3 linky z Lines.png).
const fs = require('node:fs');
const path = require('node:path');

const ASSETS_DIR = path.join(__dirname, '..', '..', 'public', 'assets');
const STOPS_CSV_PATH = path.join(__dirname, 'data', 'stops.csv');
const STOPS_IMAGES_DIR = path.join(ASSETS_DIR, 'stopsImages');

const DEFAULT_LINES = [
  {
    number: 'A',
    name: 'Green Line',
    type: 'metro',
    color: '#16A34A',
    outbound: [1, 2, 3, 4, 5],
  },
  {
    number: 'B',
    name: 'Yellow Line',
    type: 'metro',
    color: '#EAB308',
    outbound: [6, 2, 7, 8, 9, 10, 11],
  },
  {
    number: 'C',
    name: 'Red Line',
    type: 'metro',
    color: '#DC2626',
    outbound: [12, 13, 8, 14, 4, 15],
  },
];

function parseBool(value) {
  return String(value ?? '').trim().toLowerCase() === 'true' ? 1 : 0;
}

function normalizeKey(str) {
  return String(str ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildImageMap() {
  const map = new Map();
  if (!fs.existsSync(STOPS_IMAGES_DIR)) return map;
  for (const file of fs.readdirSync(STOPS_IMAGES_DIR)) {
    const ext = path.extname(file).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext)) continue;
    const base = path.basename(file, ext);
    map.set(normalizeKey(base), '/static/assets/stopsImages/' + encodeURIComponent(file));
  }
  return map;
}

function loadStopsFromCsv() {
  if (!fs.existsSync(STOPS_CSV_PATH)) return [];
  const raw = fs.readFileSync(STOPS_CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim());
  const imageMap = buildImageMap();

  return lines.slice(1).map(line => {
    const values = line.split(',');
    const row = {};
    headers.forEach((h, i) => {
      row[h] = values[i] !== undefined ? values[i].trim() : '';
    });

    const csvImage = row.image_url;
    const matchedImage = csvImage || imageMap.get(normalizeKey(row.name)) || null;

    return {
      id: Number(row.id),
      name: row.name,
      image_url: matchedImage,
      is_transfer: parseBool(row.is_transfer),
      x: Number(row.x),
      y: Number(row.y),
      wheelchair_accessible: parseBool(row.wheelchair_accessible),
      has_shelter: parseBool(row.has_shelter),
      has_bench: parseBool(row.has_bench),
      has_ticket_machine: parseBool(row.has_ticket_machine),
      has_display: parseBool(row.has_display),
    };
  });
}

function seed(db) {
  // 1) Tým a jeho členové
  const existingTeam = db.prepare('SELECT id FROM team WHERE name = ?').get('Jesterky');
  let teamId;
  if (existingTeam) {
    teamId = existingTeam.id;
  } else {
    const info = db.prepare('INSERT INTO team (name) VALUES (?)').run('Jesterky');
    teamId = info.lastInsertRowid;
  }

  const insertMember = db.prepare('INSERT OR IGNORE INTO team_members (team_id, name) VALUES (?, ?)');
  for (const name of ['Anna Uhlířová', 'David Přibyl']) {
    insertMember.run(teamId, name);
  }

  // 2) Zastávky ze stops.csv
  const stopCount = db.prepare('SELECT COUNT(*) AS cnt FROM stops').get().cnt;
  if (stopCount === 0) {
    const stops = loadStopsFromCsv();
    const insertStop = db.prepare(`
      INSERT INTO stops (
        id, name, image_url, is_transfer, x, y,
        wheelchair_accessible, has_shelter, has_bench, has_ticket_machine, has_display
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of stops) {
      insertStop.run(
        s.id,
        s.name,
        s.image_url,
        s.is_transfer,
        s.x,
        s.y,
        s.wheelchair_accessible,
        s.has_shelter,
        s.has_bench,
        s.has_ticket_machine,
        s.has_display
      );
    }
  }

  // 3) Linky, směry (outbound/inbound) a pořadí zastávek na trase
  const lineCount = db.prepare('SELECT COUNT(*) AS cnt FROM lines').get().cnt;
  if (lineCount === 0) {
    const insertLine = db.prepare('INSERT INTO lines (number, name, type, color) VALUES (?, ?, ?, ?)');
    const insertRoute = db.prepare('INSERT INTO routes (line_id, direction) VALUES (?, ?)');
    const insertRouteStop = db.prepare('INSERT INTO route_stops (route_id, stop_id, stop_order) VALUES (?, ?, ?)');

    for (const line of DEFAULT_LINES) {
      const lineInfo = insertLine.run(line.number, line.name, line.type, line.color);
      const lineId = lineInfo.lastInsertRowid;

      const outboundRouteId = insertRoute.run(lineId, 'outbound').lastInsertRowid;
      line.outbound.forEach((stopId, idx) => {
        insertRouteStop.run(outboundRouteId, stopId, idx + 1);
      });

      const inboundRouteId = insertRoute.run(lineId, 'inbound').lastInsertRowid;
      [...line.outbound].reverse().forEach((stopId, idx) => {
        insertRouteStop.run(inboundRouteId, stopId, idx + 1);
      });
    }
  }
}

module.exports = { seed, loadStopsFromCsv };
