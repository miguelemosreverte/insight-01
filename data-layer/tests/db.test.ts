/**
 * Data Layer Tests
 *
 * Tests for the Database class and geohash utilities.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Database } from '../src/db.js';
import { computeGeohash, decodeGeohash, getGeohashBounds, getGeohashNeighbors } from '../src/geohash.js';

describe('Database', () => {
    let db: Database;

    beforeEach(() => {
        db = new Database(':memory:');
    });

    afterEach(() => {
        db.close();
    });

    describe('initialization', () => {
        it('should create an in-memory database', () => {
            expect(db.getPath()).toBe(':memory:');
            expect(db.isInitialized()).toBe(false);
        });

        it('should initialize with schema', async () => {
            await db.initialize();
            expect(db.isInitialized()).toBe(true);
        });

        it('should create road_events table', async () => {
            await db.initialize();
            const schema = db.getSchema();

            const roadEventsTable = schema.tables.find(t => t.name === 'road_events');
            expect(roadEventsTable).toBeDefined();
            expect(roadEventsTable!.columns.length).toBeGreaterThan(0);
        });

        it('should create expected indexes', async () => {
            await db.initialize();
            const schema = db.getSchema();

            const indexNames = schema.indexes.map(i => i.name);
            expect(indexNames).toContain('idx_road_events_geohash');
            expect(indexNames).toContain('idx_road_events_state');
            expect(indexNames).toContain('idx_road_events_type');
        });

        it('should create expected views', async () => {
            await db.initialize();
            const schema = db.getSchema();

            const viewNames = schema.views.map(v => v.name);
            expect(viewNames).toContain('active_events');
            expect(viewNames).toContain('event_counts_by_state');
            expect(viewNames).toContain('event_counts_by_road');
        });

        it('should not reinitialize if already initialized', async () => {
            await db.initialize();
            await db.initialize(); // Should not throw
            expect(db.isInitialized()).toBe(true);
        });

        it('should throw if querying before initialization', () => {
            expect(() => db.query('SELECT 1')).toThrow('Database not initialized');
        });
    });

    describe('query', () => {
        beforeEach(async () => {
            await db.initialize();
        });

        it('should return empty array for empty table', () => {
            const results = db.query('SELECT * FROM road_events');
            expect(results).toEqual([]);
        });

        it('should execute parameterized queries', () => {
            db.execute(`
                INSERT INTO road_events (id, event_type, road_name, state, lat_start, lng_start, geohash, start_time, source)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, ['test-1', 'roadwork', 'I-95', 'NJ', 40.7, -74.1, 'dr5re', '2024-01-01T00:00:00Z', 'synthetic']);

            const results = db.query<{ id: string; road_name: string }>(
                'SELECT id, road_name FROM road_events WHERE state = ?',
                ['NJ']
            );

            expect(results).toHaveLength(1);
            expect(results[0].id).toBe('test-1');
            expect(results[0].road_name).toBe('I-95');
        });
    });

    describe('execute', () => {
        beforeEach(async () => {
            await db.initialize();
        });

        it('should insert records and return changes count', () => {
            const result = db.execute(`
                INSERT INTO road_events (id, event_type, road_name, state, lat_start, lng_start, geohash, start_time, source)
                VALUES ('test-1', 'roadwork', 'I-95', 'NJ', 40.7, -74.1, 'dr5re', '2024-01-01T00:00:00Z', 'synthetic')
            `);

            expect(result.changes).toBe(1);
            expect(db.getEventCount()).toBe(1);
        });

        it('should update records', () => {
            db.execute(`
                INSERT INTO road_events (id, event_type, road_name, state, lat_start, lng_start, geohash, start_time, source)
                VALUES ('test-1', 'roadwork', 'I-95', 'NJ', 40.7, -74.1, 'dr5re', '2024-01-01T00:00:00Z', 'synthetic')
            `);

            const result = db.execute(
                'UPDATE road_events SET road_name = ? WHERE id = ?',
                ['I-78', 'test-1']
            );

            expect(result.changes).toBe(1);

            const updated = db.query<{ road_name: string }>('SELECT road_name FROM road_events WHERE id = ?', ['test-1']);
            expect(updated[0].road_name).toBe('I-78');
        });
    });

    describe('loadScenario', () => {
        beforeEach(async () => {
            await db.initialize();
        });

        it('should load nj-highways scenario', () => {
            db.loadScenario('nj-highways');

            const count = db.getEventCount();
            // NJ highways has: 15 I-95 roadworks + 12 Route 1 + 8 I-78 + 5 I-280 + 3 I-95 closures + 2 GWB closures = 45
            expect(count).toBe(45);
        });

        it('should have expected roadwork counts by highway', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ road_name: string; count: number }>(`
                SELECT road_name, COUNT(*) as count
                FROM road_events
                WHERE event_type = 'roadwork'
                GROUP BY road_name
                ORDER BY count DESC
            `);

            expect(results).toHaveLength(4);
            expect(results[0]).toEqual({ road_name: 'I-95', count: 15 });
            expect(results[1]).toEqual({ road_name: 'Route 1', count: 12 });
            expect(results[2]).toEqual({ road_name: 'I-78', count: 8 });
            expect(results[3]).toEqual({ road_name: 'I-280', count: 5 });
        });

        it('should have correct total roadwork count in NJ', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ count: number }>(`
                SELECT COUNT(*) as count
                FROM road_events
                WHERE state = 'NJ' AND event_type = 'roadwork'
            `);

            expect(results[0].count).toBe(40);
        });

        it('should have correct I-95 roadwork count', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ count: number }>(`
                SELECT COUNT(*) as count
                FROM road_events
                WHERE road_name = 'I-95' AND event_type = 'roadwork'
            `);

            expect(results[0].count).toBe(15);
        });

        it('should have closure events', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ count: number }>(`
                SELECT COUNT(*) as count
                FROM road_events
                WHERE event_type = 'closure'
            `);

            expect(results[0].count).toBe(5); // 3 I-95 + 2 GWB
        });

        it('should throw for non-existent scenario', () => {
            expect(() => db.loadScenario('non-existent')).toThrow('Scenario seed file not found');
        });
    });

    describe('getSchema', () => {
        beforeEach(async () => {
            await db.initialize();
        });

        it('should return table schema with columns', () => {
            const schema = db.getSchema();

            const roadEventsTable = schema.tables.find(t => t.name === 'road_events');
            expect(roadEventsTable).toBeDefined();

            const columnNames = roadEventsTable!.columns.map(c => c.name);
            expect(columnNames).toContain('id');
            expect(columnNames).toContain('event_type');
            expect(columnNames).toContain('road_name');
            expect(columnNames).toContain('state');
            expect(columnNames).toContain('lat_start');
            expect(columnNames).toContain('lng_start');
            expect(columnNames).toContain('geohash');
        });

        it('should identify primary key', () => {
            const schema = db.getSchema();

            const roadEventsTable = schema.tables.find(t => t.name === 'road_events');
            const idColumn = roadEventsTable!.columns.find(c => c.name === 'id');

            expect(idColumn!.primaryKey).toBe(true);
        });

        it('should identify nullable columns', () => {
            const schema = db.getSchema();

            const roadEventsTable = schema.tables.find(t => t.name === 'road_events');
            const countyColumn = roadEventsTable!.columns.find(c => c.name === 'county');
            const stateColumn = roadEventsTable!.columns.find(c => c.name === 'state');

            expect(countyColumn!.nullable).toBe(true);
            expect(stateColumn!.nullable).toBe(false);
        });
    });

    describe('clearEvents', () => {
        beforeEach(async () => {
            await db.initialize();
        });

        it('should clear all events', () => {
            db.loadScenario('nj-highways');
            expect(db.getEventCount()).toBeGreaterThan(0);

            db.clearEvents();
            expect(db.getEventCount()).toBe(0);
        });
    });
});

describe('Geohash utilities', () => {
    describe('computeGeohash', () => {
        it('should compute geohash for valid coordinates', () => {
            // NYC coordinates
            const hash = computeGeohash(40.7128, -74.0060);
            expect(hash).toHaveLength(8);
            expect(hash.startsWith('dr5r')).toBe(true);
        });

        it('should support custom precision', () => {
            const hash4 = computeGeohash(40.7128, -74.0060, 4);
            const hash12 = computeGeohash(40.7128, -74.0060, 12);

            expect(hash4).toHaveLength(4);
            expect(hash12).toHaveLength(12);
        });

        it('should throw for invalid latitude', () => {
            expect(() => computeGeohash(91, -74)).toThrow('Invalid latitude');
            expect(() => computeGeohash(-91, -74)).toThrow('Invalid latitude');
        });

        it('should throw for invalid longitude', () => {
            expect(() => computeGeohash(40, 181)).toThrow('Invalid longitude');
            expect(() => computeGeohash(40, -181)).toThrow('Invalid longitude');
        });

        it('should throw for invalid precision', () => {
            expect(() => computeGeohash(40, -74, 0)).toThrow('Invalid precision');
            expect(() => computeGeohash(40, -74, 13)).toThrow('Invalid precision');
        });
    });

    describe('decodeGeohash', () => {
        it('should decode geohash to coordinates', () => {
            const hash = computeGeohash(40.7128, -74.0060, 8);
            const decoded = decodeGeohash(hash);

            // Decoded should be close to original (within precision)
            expect(decoded.latitude).toBeCloseTo(40.7128, 2);
            expect(decoded.longitude).toBeCloseTo(-74.0060, 2);
        });
    });

    describe('getGeohashBounds', () => {
        it('should return bounding box', () => {
            const hash = computeGeohash(40.7128, -74.0060, 8);
            const bounds = getGeohashBounds(hash);

            expect(bounds).toHaveLength(4);
            // [minLat, minLng, maxLat, maxLng]
            expect(bounds[0]).toBeLessThan(bounds[2]); // minLat < maxLat
            expect(bounds[1]).toBeLessThan(bounds[3]); // minLng < maxLng
        });
    });

    describe('getGeohashNeighbors', () => {
        it('should return 8 neighbors', () => {
            const hash = computeGeohash(40.7128, -74.0060, 8);
            const neighbors = getGeohashNeighbors(hash);

            expect(neighbors).toHaveLength(8);
            expect(neighbors.every(n => n.length === hash.length)).toBe(true);
        });
    });
});
