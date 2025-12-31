/**
 * Data Layer - Public API
 *
 * SQLite-based data layer for road closures and roadworks information.
 *
 * @example
 * ```typescript
 * import { Database, computeGeohash } from '@road-intel/data-layer';
 *
 * // Create and initialize database
 * const db = new Database(':memory:');
 * db.initialize();
 *
 * // Load test scenario
 * db.loadScenario('nj-highways');
 *
 * // Query data
 * const results = db.query(`
 *     SELECT road_name, COUNT(*) as count
 *     FROM road_events
 *     WHERE state = ? AND event_type = ?
 *     GROUP BY road_name
 *     ORDER BY count DESC
 * `, ['NJ', 'roadwork']);
 *
 * // Get schema info for agents
 * const schema = db.getSchema();
 * ```
 */

// Database exports
export {
    Database,
    type SchemaInfo,
    type TableInfo,
    type ColumnInfo,
    type ViewInfo,
    type IndexInfo,
    type QueryResult,
} from './db.js';

// Geohash utilities
export {
    computeGeohash,
    decodeGeohash,
    getGeohashBounds,
    getGeohashNeighbors,
    DEFAULT_PRECISION,
} from './geohash.js';
