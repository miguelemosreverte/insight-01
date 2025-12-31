/**
 * Tests for Query Builder and Templates
 */

import { describe, it, expect } from 'vitest';

import {
  rankByRoad,
  clusterByGeohash,
  getEventDetails,
  eventsByRoad,
  trendByTime,
  rankByMetric,
  getSummaryStats,
  findOverlappingEvents,
  SCHEMA_INFO,
} from '../src/query/templates.js';

import {
  QueryBuilder,
  buildQuery,
  validateSql,
  enforceLimit,
  buildWhereClause,
  detectIntent,
  type ParsedIntent,
} from '../src/query/builder.js';

// =============================================================================
// Template Tests
// =============================================================================

describe('Query Templates', () => {
  describe('rankByRoad', () => {
    it('should generate basic ranking query', () => {
      const result = rankByRoad({ limit: 10 });

      expect(result.sql).toContain('SELECT');
      expect(result.sql).toContain('road_name');
      expect(result.sql).toContain('COUNT(*)');
      expect(result.sql).toContain('ORDER BY event_count DESC');
      expect(result.sql).toContain('LIMIT ?');
      expect(result.params).toEqual([10]);
    });

    it('should add state filter', () => {
      const result = rankByRoad({ state: 'NJ', limit: 10 });

      expect(result.sql).toContain('WHERE state = ?');
      expect(result.params).toContain('NJ');
    });

    it('should add event type filter', () => {
      const result = rankByRoad({ eventType: 'closure', limit: 10 });

      expect(result.sql).toContain('WHERE event_type = ?');
      expect(result.params).toContain('closure');
    });

    it('should combine multiple filters', () => {
      const result = rankByRoad({ state: 'CA', eventType: 'roadwork', limit: 5 });

      expect(result.sql).toContain('WHERE state = ? AND event_type = ?');
      expect(result.params).toEqual(['CA', 'roadwork', 5]);
    });
  });

  describe('clusterByGeohash', () => {
    it('should generate clustering query with default precision', () => {
      const result = clusterByGeohash({});

      expect(result.sql).toContain('SUBSTR(geohash, 1, ?)');
      expect(result.sql).toContain('region_geohash');
      expect(result.sql).toContain('GROUP BY region_geohash');
      expect(result.params[0]).toBe(4); // Default precision
    });

    it('should use custom precision', () => {
      const result = clusterByGeohash({ precision: 6 });

      expect(result.params[0]).toBe(6);
    });

    it('should filter by minimum count', () => {
      const result = clusterByGeohash({ minCount: 5 });

      expect(result.sql).toContain('HAVING event_count >= ?');
      expect(result.params).toContain(5);
    });

    it('should include aggregate fields', () => {
      const result = clusterByGeohash({});

      expect(result.sql).toContain('AVG(lat_start) as center_lat');
      expect(result.sql).toContain('AVG(lng_start) as center_lng');
      expect(result.sql).toContain('closures');
      expect(result.sql).toContain('roadworks');
      expect(result.sql).toContain('incidents');
    });
  });

  describe('getEventDetails', () => {
    it('should query by event ID', () => {
      const result = getEventDetails({ id: 'event-123' });

      expect(result.sql).toContain('WHERE id = ?');
      expect(result.params).toEqual(['event-123']);
    });

    it('should select all relevant fields', () => {
      const result = getEventDetails({ id: 'test' });

      expect(result.sql).toContain('road_name');
      expect(result.sql).toContain('severity');
      expect(result.sql).toContain('geohash');
      expect(result.sql).toContain('start_time');
      expect(result.sql).toContain('end_time');
    });
  });

  describe('eventsByRoad', () => {
    it('should filter by road name', () => {
      const result = eventsByRoad({ roadName: 'I-95', limit: 10 });

      expect(result.sql).toContain('WHERE road_name = ?');
      expect(result.params).toContain('I-95');
    });

    it('should filter by state when provided', () => {
      const result = eventsByRoad({ roadName: 'I-95', state: 'NJ', limit: 10 });

      expect(result.sql).toContain('road_name = ? AND state = ?');
      expect(result.params).toEqual(['I-95', 'NJ', 10]);
    });

    it('should order by start_time descending', () => {
      const result = eventsByRoad({ roadName: 'I-95', limit: 10 });

      expect(result.sql).toContain('ORDER BY start_time DESC');
    });
  });

  describe('trendByTime', () => {
    it('should bucket by day', () => {
      const result = trendByTime({ timeBucket: 'day', limit: 30 });

      expect(result.sql).toContain("date(start_time, 'start of day')");
      expect(result.sql).toContain('GROUP BY time_bucket');
    });

    it('should bucket by week', () => {
      const result = trendByTime({ timeBucket: 'week', limit: 12 });

      expect(result.sql).toContain("date(start_time, 'weekday 0', '-6 days')");
    });

    it('should bucket by month', () => {
      const result = trendByTime({ timeBucket: 'month', limit: 12 });

      expect(result.sql).toContain("date(start_time, 'start of month')");
    });
  });

  describe('rankByMetric', () => {
    it('should rank by count', () => {
      const result = rankByMetric({ groupBy: 'road', metric: 'count', limit: 10 });

      expect(result.sql).toContain('COUNT(*) as event_count');
      expect(result.sql).toContain('ORDER BY event_count DESC');
    });

    it('should rank by severity score', () => {
      const result = rankByMetric({ groupBy: 'road', metric: 'severity', limit: 10 });

      expect(result.sql).toContain('severity_score');
      expect(result.sql).toContain("WHEN 'critical' THEN 4");
      expect(result.sql).toContain("WHEN 'high' THEN 3");
    });

    it('should rank by duration', () => {
      const result = rankByMetric({ groupBy: 'county', metric: 'duration', limit: 10 });

      expect(result.sql).toContain('avg_duration_hours');
      expect(result.sql).toContain('julianday');
    });

    it('should rank by lanes affected', () => {
      const result = rankByMetric({ groupBy: 'state', metric: 'lanes_affected', limit: 10 });

      expect(result.sql).toContain('total_lanes_affected');
      expect(result.sql).toContain('SUM(COALESCE(lanes_affected, 0))');
    });

    it('should group by the correct column', () => {
      const byRoad = rankByMetric({ groupBy: 'road', metric: 'count', limit: 10 });
      const byCounty = rankByMetric({ groupBy: 'county', metric: 'count', limit: 10 });
      const byState = rankByMetric({ groupBy: 'state', metric: 'count', limit: 10 });

      expect(byRoad.sql).toContain('GROUP BY road_name');
      expect(byCounty.sql).toContain('GROUP BY county');
      expect(byState.sql).toContain('GROUP BY state');
    });

    it('should support ascending order', () => {
      const result = rankByMetric({ groupBy: 'road', metric: 'count', order: 'asc', limit: 10 });

      expect(result.sql).toContain('ORDER BY event_count ASC');
    });
  });

  describe('getSummaryStats', () => {
    it('should return comprehensive statistics', () => {
      const result = getSummaryStats({});

      expect(result.sql).toContain('COUNT(*) as total_events');
      expect(result.sql).toContain('COUNT(DISTINCT road_name) as unique_roads');
      expect(result.sql).toContain('closures');
      expect(result.sql).toContain('roadworks');
      expect(result.sql).toContain('incidents');
      expect(result.sql).toContain('critical_events');
    });

    it('should filter by state', () => {
      const result = getSummaryStats({ state: 'TX' });

      expect(result.sql).toContain('WHERE state = ?');
      expect(result.params).toEqual(['TX']);
    });
  });

  describe('findOverlappingEvents', () => {
    it('should find overlapping events on same road', () => {
      const result = findOverlappingEvents({ roadName: 'I-95', limit: 50 });

      expect(result.sql).toContain('INNER JOIN road_events e2');
      expect(result.sql).toContain('e1.road_name = e2.road_name');
      expect(result.sql).toContain('e1.id < e2.id');
    });

    it('should check time overlap correctly', () => {
      const result = findOverlappingEvents({ limit: 50 });

      // Time overlap condition: e1.start <= e2.end AND e1.end >= e2.start
      expect(result.sql).toContain('e1.start_time <= COALESCE(e2.end_time');
      expect(result.sql).toContain('COALESCE(e1.end_time');
    });

    it('should filter by geohash prefix', () => {
      const result = findOverlappingEvents({ geohashPrefix: 'dr5r', limit: 50 });

      expect(result.sql).toContain('e1.geohash LIKE ?');
      expect(result.params).toContain('dr5r%');
    });
  });

  describe('SCHEMA_INFO', () => {
    it('should define road_events table', () => {
      expect(SCHEMA_INFO.tables.road_events).toBeDefined();
      expect(SCHEMA_INFO.tables.road_events.columns.id).toBeDefined();
    });

    it('should include all expected columns', () => {
      const columns = Object.keys(SCHEMA_INFO.tables.road_events.columns);

      expect(columns).toContain('id');
      expect(columns).toContain('event_type');
      expect(columns).toContain('road_name');
      expect(columns).toContain('state');
      expect(columns).toContain('geohash');
      expect(columns).toContain('severity');
    });

    it('should define views', () => {
      expect(SCHEMA_INFO.views.active_events).toBeDefined();
      expect(SCHEMA_INFO.views.event_counts_by_state).toBeDefined();
      expect(SCHEMA_INFO.views.event_counts_by_road).toBeDefined();
    });
  });
});

// =============================================================================
// Query Builder Tests
// =============================================================================

describe('QueryBuilder', () => {
  describe('build', () => {
    it('should build ranking queries', () => {
      const intent: ParsedIntent = {
        type: 'ranking',
        filters: { state: 'NJ', eventType: 'closure' },
        options: { groupBy: 'road', metric: 'count', limit: 10 },
      };

      const result = buildQuery(intent);

      expect(result.sql).toContain('SELECT');
      expect(result.sql).toContain('state = ?');
      expect(result.sql).toContain('event_type = ?');
      expect(result.meta.type).toBe('ranking');
      expect(result.meta.suggestedVisualization).toBe('chart');
    });

    it('should build hotspots queries', () => {
      const intent: ParsedIntent = {
        type: 'hotspots',
        filters: { state: 'CA' },
        options: { precision: 5 },
      };

      const result = buildQuery(intent);

      expect(result.sql).toContain('SUBSTR(geohash, 1, ?)');
      expect(result.meta.type).toBe('hotspots');
      expect(result.meta.suggestedVisualization).toBe('map');
    });

    it('should build detail queries', () => {
      const intent: ParsedIntent = {
        type: 'detail',
        filters: {},
        options: {},
        targetId: 'event-abc',
      };

      const result = buildQuery(intent);

      expect(result.sql).toContain('WHERE id = ?');
      expect(result.params).toContain('event-abc');
      expect(result.meta.type).toBe('detail');
    });

    it('should throw for detail without targetId', () => {
      const intent: ParsedIntent = {
        type: 'detail',
        filters: {},
        options: {},
      };

      expect(() => buildQuery(intent)).toThrow('targetId');
    });

    it('should build trend queries', () => {
      const intent: ParsedIntent = {
        type: 'trend',
        filters: { state: 'NY' },
        options: { timeBucket: 'week' },
      };

      const result = buildQuery(intent);

      expect(result.sql).toContain('time_bucket');
      expect(result.meta.type).toBe('trend');
      expect(result.meta.suggestedVisualization).toBe('chart');
    });

    it('should build summary queries', () => {
      const intent: ParsedIntent = {
        type: 'summary',
        filters: { eventType: 'roadwork' },
        options: {},
      };

      const result = buildQuery(intent);

      expect(result.sql).toContain('total_events');
      expect(result.meta.type).toBe('summary');
      expect(result.meta.suggestedVisualization).toBe('kpi');
    });

    it('should build overlap queries', () => {
      const intent: ParsedIntent = {
        type: 'overlaps',
        filters: { roadName: 'I-95' },
        options: {},
      };

      const result = buildQuery(intent);

      expect(result.sql).toContain('INNER JOIN');
      expect(result.meta.type).toBe('overlaps');
      expect(result.meta.suggestedVisualization).toBe('timeline');
    });

    it('should throw for custom queries', () => {
      const intent: ParsedIntent = {
        type: 'custom',
        filters: {},
        options: {},
      };

      expect(() => buildQuery(intent)).toThrow('executeQuery');
    });
  });

  describe('QueryBuilder class', () => {
    it('should use custom default limit', () => {
      const builder = new QueryBuilder({ defaultLimit: 50 });
      const intent: ParsedIntent = {
        type: 'ranking',
        filters: {},
        options: { groupBy: 'road', metric: 'count' },
      };

      const result = builder.build(intent);

      expect(result.params).toContain(50);
    });
  });
});

// =============================================================================
// SQL Safety Tests
// =============================================================================

describe('SQL Safety', () => {
  describe('validateSql', () => {
    it('should require LIMIT clause', () => {
      const result = validateSql('SELECT * FROM road_events');

      expect(result.valid).toBe(false);
      expect(result.issues).toContain('Query must include a LIMIT clause');
    });

    it('should pass with LIMIT clause', () => {
      const result = validateSql('SELECT * FROM road_events LIMIT 10');

      expect(result.valid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should reject DROP statements', () => {
      const result = validateSql('DROP TABLE road_events; SELECT 1 LIMIT 1');

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('DROP'))).toBe(true);
    });

    it('should reject DELETE statements', () => {
      const result = validateSql('DELETE FROM road_events WHERE 1=1 LIMIT 100');

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('DELETE'))).toBe(true);
    });

    it('should reject UPDATE statements', () => {
      const result = validateSql('UPDATE road_events SET state = "XX" LIMIT 1');

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('UPDATE'))).toBe(true);
    });

    it('should reject SQL comments', () => {
      const result = validateSql('SELECT * FROM road_events -- comment LIMIT 10');

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('comments'))).toBe(true);
    });

    it('should reject multiple statements', () => {
      const result = validateSql('SELECT 1 LIMIT 1; SELECT 2 LIMIT 1');

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('Multiple'))).toBe(true);
    });
  });

  describe('enforceLimit', () => {
    it('should add LIMIT if not present', () => {
      const sql = 'SELECT * FROM road_events';
      const result = enforceLimit(sql, 100);

      expect(result).toContain('LIMIT 100');
    });

    it('should reduce excessive limits', () => {
      const sql = 'SELECT * FROM road_events LIMIT 5000';
      const result = enforceLimit(sql, 1000);

      expect(result).toContain('LIMIT 1000');
      expect(result).not.toContain('5000');
    });

    it('should preserve acceptable limits', () => {
      const sql = 'SELECT * FROM road_events LIMIT 50';
      const result = enforceLimit(sql, 1000);

      expect(result).toContain('LIMIT 50');
    });
  });

  describe('buildWhereClause', () => {
    it('should build WHERE clause from filters', () => {
      const result = buildWhereClause({
        state: 'NJ',
        event_type: 'closure',
      });

      expect(result.clause).toBe('WHERE state = ? AND event_type = ?');
      expect(result.params).toEqual(['NJ', 'closure']);
    });

    it('should skip undefined values', () => {
      const result = buildWhereClause({
        state: 'CA',
        event_type: undefined,
      });

      expect(result.clause).toBe('WHERE state = ?');
      expect(result.params).toEqual(['CA']);
    });

    it('should handle LIKE patterns', () => {
      const result = buildWhereClause({
        road_name: 'I-%',
      });

      expect(result.clause).toBe('WHERE road_name LIKE ?');
      expect(result.params).toEqual(['I-%']);
    });

    it('should use column mapping', () => {
      const result = buildWhereClause(
        { roadName: 'I-95' },
        { roadName: 'road_name' }
      );

      expect(result.clause).toBe('WHERE road_name = ?');
    });

    it('should return empty for no filters', () => {
      const result = buildWhereClause({});

      expect(result.clause).toBe('');
      expect(result.params).toEqual([]);
    });
  });
});

// =============================================================================
// Intent Detection Tests
// =============================================================================

describe('detectIntent', () => {
  it('should detect ranking queries', () => {
    const result = detectIntent('What are the top 10 highways with closures?');

    expect(result.type).toBe('ranking');
    expect(result.options?.limit).toBe(10);
    expect(result.filters?.eventType).toBe('closure');
  });

  it('should detect hotspot queries', () => {
    const result = detectIntent('Show me hotspots on the map');

    expect(result.type).toBe('hotspots');
  });

  it('should detect trend queries', () => {
    const result = detectIntent('How have closures trended weekly?');

    expect(result.type).toBe('trend');
    expect(result.options?.timeBucket).toBe('week');
  });

  it('should detect summary queries', () => {
    const result = detectIntent('Give me a summary of roadwork events');

    expect(result.type).toBe('summary');
    expect(result.filters?.eventType).toBe('roadwork');
  });

  it('should detect overlap queries', () => {
    const result = detectIntent('Find overlapping events on the same road');

    expect(result.type).toBe('overlaps');
  });

  it('should extract state codes', () => {
    const result = detectIntent('Show closures in NJ');

    expect(result.filters?.state).toBe('NJ');
  });

  it('should extract state names', () => {
    const result = detectIntent('What roads have the most incidents in New Jersey?');

    expect(result.filters?.state).toBe('NJ');
    expect(result.filters?.eventType).toBe('incident');
  });

  it('should detect groupBy from context', () => {
    const byCounty = detectIntent('Rank by county');
    const byState = detectIntent('Rank by state');

    expect(byCounty.options?.groupBy).toBe('county');
    expect(byState.options?.groupBy).toBe('state');
  });

  it('should detect metric from context', () => {
    const bySeverity = detectIntent('Most severe roads');
    const byDuration = detectIntent('Longest closures');

    expect(bySeverity.options?.metric).toBe('severity');
    expect(byDuration.options?.metric).toBe('duration');
  });
});
