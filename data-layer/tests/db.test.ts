/**
 * Data Layer Tests
 *
 * Tests for the Database class and geohash utilities.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDatabase, Database } from '../src/db.js';
import { computeGeohash, decodeGeohash, getGeohashBounds, getGeohashNeighbors } from '../src/geohash.js';
import { loadScenario, getNjHighwaysExpectedResults, NJ_HIGHWAYS_META } from '../src/scenarios/index.js';

describe('Database', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createDatabase(':memory:');
    });

    afterEach(() => {
        db.close();
    });

    describe('initialization', () => {
        it('should create an in-memory database', () => {
            expect(db.getPath()).toBe(':memory:');
            expect(db.isInitialized()).toBe(true);
        });

        it('should create road_events table', () => {
            const schema = db.getSchema();

            const roadEventsTable = schema.tables.find(t => t.name === 'road_events');
            expect(roadEventsTable).toBeDefined();
            expect(roadEventsTable!.columns.length).toBeGreaterThan(0);
        });

        it('should create expected indexes', () => {
            const schema = db.getSchema();

            const indexNames = schema.indexes.map(i => i.name);
            expect(indexNames).toContain('idx_road_events_geohash');
            expect(indexNames).toContain('idx_road_events_state');
            expect(indexNames).toContain('idx_road_events_type');
        });

        it('should create expected views', () => {
            const schema = db.getSchema();

            const viewNames = schema.views.map(v => v.name);
            expect(viewNames).toContain('active_events');
            expect(viewNames).toContain('event_counts_by_state');
            expect(viewNames).toContain('event_counts_by_road');
        });
    });

    describe('query', () => {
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
        it('should load nj-highways scenario', () => {
            db.loadScenario('nj-highways');

            const count = db.getEventCount();
            // NJ highways has: 15 I-95 roadworks + 12 Route 1 + 8 I-78 + 5 I-280 + 3 I-95 closures + 2 GWB closures = 45
            expect(count).toBe(NJ_HIGHWAYS_META.totalEvents);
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

            const expected = getNjHighwaysExpectedResults().topHighwaysByRoadworks;
            expect(results).toHaveLength(4);
            expect(results[0]).toEqual(expected[0]);
            expect(results[1]).toEqual(expected[1]);
            expect(results[2]).toEqual(expected[2]);
            expect(results[3]).toEqual(expected[3]);
        });

        it('should have correct total roadwork count in NJ', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ count: number }>(`
                SELECT COUNT(*) as count
                FROM road_events
                WHERE state = 'NJ' AND event_type = 'roadwork'
            `);

            expect(results[0].count).toBe(getNjHighwaysExpectedResults().totalRoadworksNJ);
        });

        it('should have correct I-95 roadwork count', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ count: number }>(`
                SELECT COUNT(*) as count
                FROM road_events
                WHERE road_name = 'I-95' AND event_type = 'roadwork'
            `);

            expect(results[0].count).toBe(getNjHighwaysExpectedResults().i95Roadworks);
        });

        it('should have closure events', () => {
            db.loadScenario('nj-highways');

            const results = db.query<{ count: number }>(`
                SELECT COUNT(*) as count
                FROM road_events
                WHERE event_type = 'closure'
            `);

            expect(results[0].count).toBe(getNjHighwaysExpectedResults().totalClosures);
        });

        it('should throw for non-existent scenario', () => {
            expect(() => db.loadScenario('non-existent')).toThrow('Scenario seed file not found');
        });
    });

    describe('loadScenario via helper', () => {
        it('should load scenario using loadScenario helper', () => {
            loadScenario(db, 'nj-highways');

            const count = db.getEventCount();
            expect(count).toBe(NJ_HIGHWAYS_META.totalEvents);
        });
    });

    describe('getSchema', () => {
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

describe('NJ Highways Scenario Assertions', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createDatabase(':memory:');
        db.loadScenario('nj-highways');
    });

    afterEach(() => {
        db.close();
    });

    it('should match assertion: Top highways by roadwork count', () => {
        const results = db.query<{ road_name: string; count: number }>(`
            SELECT road_name, COUNT(*) as count
            FROM road_events
            WHERE event_type = 'roadwork'
            GROUP BY road_name
            ORDER BY count DESC
        `);

        // From assertions.json: labels should be ["I-95", "Route 1", "I-78", "I-280"]
        expect(results.map(r => r.road_name)).toEqual(['I-95', 'Route 1', 'I-78', 'I-280']);

        // From assertions.json: data should be [15, 12, 8, 5]
        expect(results.map(r => r.count)).toEqual([15, 12, 8, 5]);
    });

    it('should match assertion: Total roadworks in NJ is 40', () => {
        const results = db.query<{ count: number }>(`
            SELECT COUNT(*) as count FROM road_events
            WHERE state = 'NJ' AND event_type = 'roadwork'
        `);

        expect(results[0].count).toBe(40);
    });

    it('should match assertion: I-95 has 15 roadworks and 3 closures', () => {
        const roadworks = db.query<{ count: number }>(`
            SELECT COUNT(*) as count FROM road_events
            WHERE road_name = 'I-95' AND event_type = 'roadwork'
        `);
        expect(roadworks[0].count).toBe(15);

        const closures = db.query<{ count: number }>(`
            SELECT COUNT(*) as count FROM road_events
            WHERE road_name = 'I-95' AND event_type = 'closure'
        `);
        expect(closures[0].count).toBe(3);

        // Total I-95 events = 18
        const total = db.query<{ count: number }>(`
            SELECT COUNT(*) as count FROM road_events
            WHERE road_name = 'I-95'
        `);
        expect(total[0].count).toBe(18);
    });

    it('should match assertion: Overlapping closures on Jan 15-16', () => {
        // From assertions.json: overlapping closures are nj-i95-cl-001 and nj-i95-cl-002
        const expected = getNjHighwaysExpectedResults().overlappingClosures;

        // Find closures that overlap on Jan 15-16
        const overlapping = db.query<{ id: string; start_time: string; end_time: string }>(`
            SELECT id, start_time, end_time FROM road_events
            WHERE event_type = 'closure'
            AND id IN ('nj-i95-cl-001', 'nj-i95-cl-002')
            ORDER BY id
        `);

        expect(overlapping).toHaveLength(2);
        expect(overlapping.map(r => r.id)).toEqual(expected.ids);

        // Verify they actually overlap (cl-001 ends at 05:00, cl-002 starts at 23:00 on prev day)
        // Both occur on Jan 15-16: cl-001 from 22:00 Jan 15 to 05:00 Jan 16
        //                          cl-002 from 23:00 Jan 15 to 04:00 Jan 16
        expect(overlapping[0].start_time).toBe('2024-01-15T22:00:00Z');
        expect(overlapping[1].start_time).toBe('2024-01-15T23:00:00Z');
    });

    it('should have all map markers (40 roadworks)', () => {
        // From assertions.json: mapMarkers count should be 40
        const roadworks = db.query<{ count: number }>(`
            SELECT COUNT(*) as count FROM road_events
            WHERE event_type = 'roadwork'
        `);
        expect(roadworks[0].count).toBe(40);
    });
});
