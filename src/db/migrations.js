// Definice migrací databáze SQLite – zajišťuje opakované a automatické
// vytvoření schématu v novém prostředí bez ručního zásahu.
const migrations = [
  {
    id: '001_initial_team',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS team (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE
        );

        CREATE TABLE IF NOT EXISTS team_members (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          team_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          UNIQUE(team_id, name),
          FOREIGN KEY (team_id) REFERENCES team(id) ON DELETE CASCADE
        );
      `);
    },
  },
  {
    id: '002_create_stops',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS stops (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL CHECK(length(name) <= 255),
          image_url TEXT DEFAULT NULL CHECK(image_url IS NULL OR length(image_url) <= 255),
          is_transfer INTEGER NOT NULL DEFAULT 0 CHECK(is_transfer IN (0, 1)),
          x REAL NOT NULL DEFAULT 0,
          y REAL NOT NULL DEFAULT 0,
          wheelchair_accessible INTEGER NOT NULL DEFAULT 0 CHECK(wheelchair_accessible IN (0, 1)),
          has_shelter INTEGER NOT NULL DEFAULT 0 CHECK(has_shelter IN (0, 1)),
          has_bench INTEGER NOT NULL DEFAULT 0 CHECK(has_bench IN (0, 1)),
          has_ticket_machine INTEGER NOT NULL DEFAULT 0 CHECK(has_ticket_machine IN (0, 1)),
          has_display INTEGER NOT NULL DEFAULT 0 CHECK(has_display IN (0, 1))
        );
      `);
    },
  },
  {
    id: '003_create_lines',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS lines (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          number TEXT NOT NULL CHECK(length(number) BETWEEN 1 AND 20),
          name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 255),
          type TEXT NOT NULL CHECK(length(type) BETWEEN 1 AND 50),
          color TEXT NOT NULL
        );
      `);
    },
  },
  {
    id: '004_create_routes',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS routes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          line_id INTEGER NOT NULL,
          direction TEXT NOT NULL CHECK(direction IN ('outbound', 'inbound')),
          UNIQUE(line_id, direction),
          FOREIGN KEY (line_id) REFERENCES lines(id) ON DELETE CASCADE
        );
      `);
    },
  },
  {
    id: '005_create_route_stops',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS route_stops (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          route_id INTEGER NOT NULL,
          stop_id INTEGER NOT NULL,
          stop_order INTEGER NOT NULL CHECK(stop_order >= 1),
          UNIQUE(route_id, stop_id),
          UNIQUE(route_id, stop_order),
          FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
          FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE
        );
      `);
    },
  },
];

function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const hasMigration = db.prepare('SELECT 1 FROM schema_migrations WHERE id = ?');
  const markMigration = db.prepare('INSERT INTO schema_migrations (id) VALUES (?)');

  for (const m of migrations) {
    if (!hasMigration.get(m.id)) {
      db.exec('BEGIN');
      try {
        m.up(db);
        markMigration.run(m.id);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
  }
}

module.exports = { runMigrations, migrations };
