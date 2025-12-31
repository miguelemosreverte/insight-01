/**
 * Database class for SQLite data layer.
 * Uses sql.js for pure JavaScript SQLite operations.
 * Provides a synchronous-style API after async initialization.
 */

import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Get directory paths for file resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Singleton SQL.js initialization promise
let sqlJsPromise: Promise<Awaited<ReturnType<typeof initSqlJs>>> | null = null;

async function getSqlJs() {
    if (!sqlJsPromise) {
        sqlJsPromise = initSqlJs();
    }
    return sqlJsPromise;
}

/**
 * Schema information for agent consumption
 */
export interface SchemaInfo {
    tables: TableInfo[];
    views: ViewInfo[];
    indexes: IndexInfo[];
}

export interface TableInfo {
    name: string;
    columns: ColumnInfo[];
}

export interface ColumnInfo {
    name: string;
    type: string;
    nullable: boolean;
    primaryKey: boolean;
    defaultValue: string | null;
}

export interface ViewInfo {
    name: string;
    sql: string;
}

export interface IndexInfo {
    name: string;
    tableName: string;
    columns: string[];
    unique: boolean;
}

/**
 * Query result type - array of row objects
 */
export type QueryResult<T = Record<string, unknown>> = T[];

/**
 * Database class for road events data layer.
 * Uses sql.js for SQLite operations.
 *
 * @example
 * ```typescript
 * const db = await createDatabase(':memory:');
 * db.loadScenario('nj-highways');
 *
 * const results = db.query('SELECT * FROM road_events WHERE state = ?', ['NJ']);
 * ```
 */
export class RoadDatabase {
    private db: SqlJsDatabase | null = null;
    private readonly dbPath: string;
    private initialized: boolean = false;

    /**
     * Create a new Database instance.
     * Note: Use createDatabase() factory function instead of constructor directly.
     *
     * @param dbPath - Path to SQLite database file, or ':memory:' for in-memory database
     */
    constructor(dbPath: string = ':memory:') {
        this.dbPath = dbPath;
    }

    /**
     * Initialize the database with the shared schema.
     * Must be called before any other operations.
     */
    async initialize(): Promise<void> {
        if (this.initialized) {
            return;
        }

        const SQL = await getSqlJs();

        // Load existing database file if it exists and path is not :memory:
        if (this.dbPath !== ':memory:' && existsSync(this.dbPath)) {
            const buffer = readFileSync(this.dbPath);
            this.db = new SQL.Database(buffer);
        } else {
            this.db = new SQL.Database();
        }

        // Resolve schema path - first try src/schema.sql, then fall back to shared/schema.sql
        let schemaPath = join(__dirname, 'schema.sql');

        if (!existsSync(schemaPath)) {
            // Fall back to shared schema
            schemaPath = join(__dirname, '..', '..', 'shared', 'schema.sql');
        }

        if (!existsSync(schemaPath)) {
            throw new Error(`Schema file not found. Looked in: ${join(__dirname, 'schema.sql')} and ${join(__dirname, '..', '..', 'shared', 'schema.sql')}`);
        }

        const schema = readFileSync(schemaPath, 'utf-8');
        this.db.run(schema);
        this.initialized = true;
    }

    /**
     * Execute a SQL query and return results.
     *
     * @param sql - SQL query string
     * @param params - Query parameters (optional)
     * @returns Array of row objects
     */
    query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): QueryResult<T> {
        this.ensureInitialized();

        const stmt = this.db!.prepare(sql);

        if (params.length > 0) {
            stmt.bind(params as (string | number | null | Uint8Array)[]);
        }

        const results: T[] = [];

        while (stmt.step()) {
            const row = stmt.getAsObject();
            results.push(row as T);
        }

        stmt.free();
        return results;
    }

    /**
     * Execute a SQL statement that modifies data (INSERT, UPDATE, DELETE).
     *
     * @param sql - SQL statement
     * @param params - Statement parameters (optional)
     * @returns Object with changes count and lastInsertRowid
     */
    execute(sql: string, params: unknown[] = []): { changes: number; lastInsertRowid: number } {
        this.ensureInitialized();

        if (params.length > 0) {
            this.db!.run(sql, params as (string | number | null | Uint8Array)[]);
        } else {
            this.db!.run(sql);
        }

        // Get the number of changes and last insert rowid
        const changesResult = this.db!.exec('SELECT changes() as changes');
        const rowidResult = this.db!.exec('SELECT last_insert_rowid() as rowid');

        const changes = changesResult.length > 0 ? (changesResult[0].values[0][0] as number) : 0;
        const lastInsertRowid = rowidResult.length > 0 ? (rowidResult[0].values[0][0] as number) : 0;

        return { changes, lastInsertRowid };
    }

    /**
     * Execute multiple SQL statements (for running scripts like seed files).
     *
     * @param sql - SQL script containing multiple statements
     */
    execScript(sql: string): void {
        this.ensureInitialized();
        this.db!.run(sql);
    }

    /**
     * Load a scenario's seed data into the database.
     * Looks for scenarios in the ../scenarios directory.
     *
     * @param name - Scenario name (directory name under scenarios/)
     */
    loadScenario(name: string): void {
        this.ensureInitialized();

        // Resolve scenario path relative to project root
        const scenarioPath = join(__dirname, '..', '..', 'scenarios', name, 'setup', 'seed.sql');

        if (!existsSync(scenarioPath)) {
            throw new Error(`Scenario seed file not found at: ${scenarioPath}`);
        }

        const seedSql = readFileSync(scenarioPath, 'utf-8');
        this.db!.run(seedSql);
    }

    /**
     * Get schema information for agent consumption.
     * Returns structured information about tables, views, and indexes.
     */
    getSchema(): SchemaInfo {
        this.ensureInitialized();

        const tables = this.getTableInfo();
        const views = this.getViewInfo();
        const indexes = this.getIndexInfo();

        return { tables, views, indexes };
    }

    /**
     * Get the underlying sql.js database instance.
     * Use with caution - prefer using query() and execute() methods.
     */
    getRawDb(): SqlJsDatabase {
        this.ensureInitialized();
        return this.db!;
    }

    /**
     * Close the database connection.
     */
    close(): void {
        if (this.db) {
            this.db.close();
            this.db = null;
        }
    }

    /**
     * Export the database to a file.
     *
     * @param path - Path to export the database to
     */
    exportToFile(path: string): void {
        this.ensureInitialized();
        const data = this.db!.export();
        const buffer = Buffer.from(data);
        writeFileSync(path, buffer);
    }

    /**
     * Check if the database is initialized.
     */
    isInitialized(): boolean {
        return this.initialized;
    }

    /**
     * Get the database file path.
     */
    getPath(): string {
        return this.dbPath;
    }

    /**
     * Clear all data from the road_events table.
     * Useful for testing.
     */
    clearEvents(): void {
        this.ensureInitialized();
        this.db!.run('DELETE FROM road_events');
    }

    /**
     * Get count of events in the database.
     */
    getEventCount(): number {
        this.ensureInitialized();
        const result = this.db!.exec('SELECT COUNT(*) as count FROM road_events');
        if (result.length === 0 || result[0].values.length === 0) {
            return 0;
        }
        return result[0].values[0][0] as number;
    }

    // Private helper methods

    private ensureInitialized(): void {
        if (!this.initialized || !this.db) {
            throw new Error('Database not initialized. Call initialize() first.');
        }
    }

    private getTableInfo(): TableInfo[] {
        const tables: TableInfo[] = [];

        // Get all tables (excluding sqlite internal tables)
        const result = this.db!.exec(`
            SELECT name FROM sqlite_master
            WHERE type = 'table'
            AND name NOT LIKE 'sqlite_%'
            ORDER BY name
        `);

        if (result.length === 0) {
            return tables;
        }

        for (const row of result[0].values) {
            const name = row[0] as string;
            const columns = this.getColumnInfo(name);
            tables.push({ name, columns });
        }

        return tables;
    }

    private getColumnInfo(tableName: string): ColumnInfo[] {
        const columns: ColumnInfo[] = [];

        const result = this.db!.exec(`PRAGMA table_info('${tableName}')`);

        if (result.length === 0) {
            return columns;
        }

        for (const row of result[0].values) {
            columns.push({
                name: row[1] as string,
                type: row[2] as string,
                nullable: (row[3] as number) === 0,
                primaryKey: (row[5] as number) === 1,
                defaultValue: row[4] as string | null,
            });
        }

        return columns;
    }

    private getViewInfo(): ViewInfo[] {
        const views: ViewInfo[] = [];

        const result = this.db!.exec(`
            SELECT name, sql FROM sqlite_master
            WHERE type = 'view'
            ORDER BY name
        `);

        if (result.length === 0) {
            return views;
        }

        for (const row of result[0].values) {
            views.push({
                name: row[0] as string,
                sql: row[1] as string,
            });
        }

        return views;
    }

    private getIndexInfo(): IndexInfo[] {
        const indexes: IndexInfo[] = [];

        const result = this.db!.exec(`
            SELECT name, tbl_name as tableName, sql FROM sqlite_master
            WHERE type = 'index'
            AND name NOT LIKE 'sqlite_%'
            ORDER BY name
        `);

        if (result.length === 0) {
            return indexes;
        }

        for (const row of result[0].values) {
            const name = row[0] as string;
            const tableName = row[1] as string;
            const sql = row[2] as string | null;

            // Parse columns from index info pragma
            const indexInfoResult = this.db!.exec(`PRAGMA index_info('${name}')`);

            const columns: string[] = [];
            if (indexInfoResult.length > 0) {
                for (const infoRow of indexInfoResult[0].values) {
                    columns.push(infoRow[2] as string);
                }
            }

            const unique = sql?.toLowerCase().includes('unique') ?? false;

            indexes.push({ name, tableName, columns, unique });
        }

        return indexes;
    }
}

/**
 * Create a new database instance.
 * This is the preferred way to create a database.
 *
 * @param dbPath - Path to SQLite database file, or ':memory:' for in-memory database
 * @returns Promise that resolves to an initialized RoadDatabase instance
 */
export async function createDatabase(dbPath: string = ':memory:'): Promise<RoadDatabase> {
    const db = new RoadDatabase(dbPath);
    await db.initialize();
    return db;
}

// Re-export Database type for backwards compatibility
export { RoadDatabase as Database };
