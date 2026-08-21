import Database, { Database as DatabaseType } from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbInstance: DatabaseType | null = null;

export function getDatabase(): DatabaseType {
  if (!dbInstance) {
    dbInstance = new Database(config.dbPath);
    // Optimizations for concurrent reads & crash safety
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('synchronous = NORMAL');
    dbInstance.pragma('foreign_keys = ON');
    dbInstance.pragma('busy_timeout = 5000');

    // Run schema
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      dbInstance.exec(schemaSql);
    } else {
      // Fallback if schema.sql is not in same directory during bundle
      const rootSchemaPath = path.resolve(process.cwd(), 'src/server/db/schema.sql');
      if (fs.existsSync(rootSchemaPath)) {
        const schemaSql = fs.readFileSync(rootSchemaPath, 'utf8');
        dbInstance.exec(schemaSql);
      }
    }
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
