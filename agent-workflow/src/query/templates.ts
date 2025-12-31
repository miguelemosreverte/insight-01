/**
 * SQL Query Templates for Road Intelligence Platform
 *
 * Pre-built SQL queries for common patterns. All queries use parameterized
 * placeholders (?) for safety and include LIMIT clauses.
 */

// =============================================================================
// Types
// =============================================================================

export interface QueryTemplate {
  sql: string;
  description: string;
  params: string[];
}

export interface RankByRoadParams {
  state?: string;
  eventType?: 'closure' | 'roadwork' | 'incident';
  limit?: number;
}

export interface ClusterByGeohashParams {
  precision?: number;
  state?: string;
  eventType?: 'closure' | 'roadwork' | 'incident';
  minCount?: number;
  limit?: number;
}

export interface GetEventDetailsParams {
  id: string;
}

export interface EventsByRoadParams {
  roadName: string;
  state?: string;
  limit?: number;
}

export interface TrendByTimeParams {
  timeBucket: 'day' | 'week' | 'month';
  state?: string;
  eventType?: 'closure' | 'roadwork' | 'incident';
  limit?: number;
}

// =============================================================================
// SQL Constants
// =============================================================================

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

/**
 * Ensure limit is within safe bounds
 */
function safeLimit(limit: number | undefined): number {
  if (limit === undefined) return DEFAULT_LIMIT;
  return Math.min(Math.max(1, limit), MAX_LIMIT);
}

// =============================================================================
// Template Functions
// =============================================================================

/**
 * Rank roads by event count, with optional filters
 */
export function rankByRoad(params: RankByRoadParams): { sql: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const queryParams: (string | number)[] = [];

  if (params.state) {
    conditions.push('state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  if (params.eventType) {
    conditions.push('event_type = ?');
    queryParams.push(params.eventType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = safeLimit(params.limit);
  queryParams.push(limit);

  const sql = `
SELECT
    road_name,
    state,
    COUNT(*) as event_count,
    COUNT(DISTINCT id) as unique_events,
    AVG(CASE WHEN lanes_affected IS NOT NULL THEN lanes_affected END) as avg_lanes_affected,
    SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END) as critical_count,
    SUM(CASE WHEN severity = 'high' THEN 1 ELSE 0 END) as high_count,
    MIN(id) as sample_id
FROM road_events
${whereClause}
GROUP BY road_name, state
ORDER BY event_count DESC
LIMIT ?
`.trim();

  return { sql, params: queryParams };
}

/**
 * Cluster events by geohash for geographic hotspot analysis
 */
export function clusterByGeohash(params: ClusterByGeohashParams): { sql: string; params: (string | number)[] } {
  const precision = params.precision ?? 4;
  const minCount = params.minCount ?? 1;
  const conditions: string[] = [];
  const queryParams: (string | number)[] = [precision];

  if (params.state) {
    conditions.push('state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  if (params.eventType) {
    conditions.push('event_type = ?');
    queryParams.push(params.eventType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = safeLimit(params.limit);
  queryParams.push(minCount, limit);

  const sql = `
SELECT
    SUBSTR(geohash, 1, ?) as region_geohash,
    COUNT(*) as event_count,
    COUNT(DISTINCT road_name) as unique_roads,
    AVG(lat_start) as center_lat,
    AVG(lng_start) as center_lng,
    GROUP_CONCAT(DISTINCT state) as states,
    SUM(CASE WHEN event_type = 'closure' THEN 1 ELSE 0 END) as closures,
    SUM(CASE WHEN event_type = 'roadwork' THEN 1 ELSE 0 END) as roadworks,
    SUM(CASE WHEN event_type = 'incident' THEN 1 ELSE 0 END) as incidents
FROM road_events
${whereClause}
GROUP BY region_geohash
HAVING event_count >= ?
ORDER BY event_count DESC
LIMIT ?
`.trim();

  return { sql, params: queryParams };
}

/**
 * Get full details for a specific event
 */
export function getEventDetails(params: GetEventDetailsParams): { sql: string; params: string[] } {
  const sql = `
SELECT
    id,
    event_type,
    road_name,
    road_class,
    state,
    county,
    lat_start,
    lng_start,
    lat_end,
    lng_end,
    geohash,
    start_time,
    end_time,
    description,
    severity,
    lanes_affected,
    source,
    created_at,
    updated_at
FROM road_events
WHERE id = ?
`.trim();

  return { sql, params: [params.id] };
}

/**
 * Get events for a specific road
 */
export function eventsByRoad(params: EventsByRoadParams): { sql: string; params: (string | number)[] } {
  const conditions: string[] = ['road_name = ?'];
  const queryParams: (string | number)[] = [params.roadName];

  if (params.state) {
    conditions.push('state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  const limit = safeLimit(params.limit);
  queryParams.push(limit);

  const sql = `
SELECT
    id,
    event_type,
    road_name,
    state,
    county,
    lat_start,
    lng_start,
    start_time,
    end_time,
    description,
    severity,
    lanes_affected
FROM road_events
WHERE ${conditions.join(' AND ')}
ORDER BY start_time DESC
LIMIT ?
`.trim();

  return { sql, params: queryParams };
}

/**
 * Get event counts grouped by time bucket
 */
export function trendByTime(params: TrendByTimeParams): { sql: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const queryParams: (string | number)[] = [];

  if (params.state) {
    conditions.push('state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  if (params.eventType) {
    conditions.push('event_type = ?');
    queryParams.push(params.eventType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = safeLimit(params.limit);
  queryParams.push(limit);

  // SQLite date formatting for different time buckets
  let dateTrunc: string;
  switch (params.timeBucket) {
    case 'day':
      dateTrunc = "date(start_time, 'start of day')";
      break;
    case 'week':
      dateTrunc = "date(start_time, 'weekday 0', '-6 days')";
      break;
    case 'month':
      dateTrunc = "date(start_time, 'start of month')";
      break;
  }

  const sql = `
SELECT
    ${dateTrunc} as time_bucket,
    COUNT(*) as event_count,
    COUNT(DISTINCT road_name) as unique_roads,
    SUM(CASE WHEN event_type = 'closure' THEN 1 ELSE 0 END) as closures,
    SUM(CASE WHEN event_type = 'roadwork' THEN 1 ELSE 0 END) as roadworks,
    SUM(CASE WHEN event_type = 'incident' THEN 1 ELSE 0 END) as incidents
FROM road_events
${whereClause}
GROUP BY time_bucket
ORDER BY time_bucket DESC
LIMIT ?
`.trim();

  return { sql, params: queryParams };
}

/**
 * Rank by any groupable field and metric
 */
export function rankByMetric(params: {
  groupBy: 'road' | 'county' | 'state' | 'road_class';
  metric: 'count' | 'severity' | 'duration' | 'lanes_affected';
  state?: string;
  eventType?: 'closure' | 'roadwork' | 'incident';
  limit?: number;
  order?: 'asc' | 'desc';
}): { sql: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const queryParams: (string | number)[] = [];

  if (params.state) {
    conditions.push('state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  if (params.eventType) {
    conditions.push('event_type = ?');
    queryParams.push(params.eventType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Map groupBy to actual column names
  const groupByColumn: Record<string, string> = {
    road: 'road_name',
    county: 'county',
    state: 'state',
    road_class: 'road_class',
  };

  const column = groupByColumn[params.groupBy];

  // Build the metric expression
  let metricExpr: string;
  let metricAlias: string;
  switch (params.metric) {
    case 'count':
      metricExpr = 'COUNT(*)';
      metricAlias = 'event_count';
      break;
    case 'severity':
      // Weighted severity score: critical=4, high=3, medium=2, low=1
      metricExpr = `SUM(
        CASE severity
          WHEN 'critical' THEN 4
          WHEN 'high' THEN 3
          WHEN 'medium' THEN 2
          WHEN 'low' THEN 1
          ELSE 0
        END
      )`;
      metricAlias = 'severity_score';
      break;
    case 'duration':
      // Average duration in hours (for events with end_time)
      metricExpr = `AVG(
        CASE
          WHEN end_time IS NOT NULL
          THEN (julianday(end_time) - julianday(start_time)) * 24
          ELSE NULL
        END
      )`;
      metricAlias = 'avg_duration_hours';
      break;
    case 'lanes_affected':
      metricExpr = 'SUM(COALESCE(lanes_affected, 0))';
      metricAlias = 'total_lanes_affected';
      break;
  }

  const order = params.order ?? 'desc';
  const limit = safeLimit(params.limit);
  queryParams.push(limit);

  const sql = `
SELECT
    ${column} as group_key,
    ${metricExpr} as ${metricAlias},
    COUNT(*) as total_events,
    COUNT(DISTINCT id) as unique_events,
    MIN(id) as sample_id
FROM road_events
${whereClause}
GROUP BY ${column}
HAVING ${column} IS NOT NULL
ORDER BY ${metricAlias} ${order.toUpperCase()}
LIMIT ?
`.trim();

  return { sql, params: queryParams };
}

/**
 * Get summary statistics for a region or filter
 */
export function getSummaryStats(params: {
  state?: string;
  eventType?: 'closure' | 'roadwork' | 'incident';
}): { sql: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const queryParams: (string | number)[] = [];

  if (params.state) {
    conditions.push('state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  if (params.eventType) {
    conditions.push('event_type = ?');
    queryParams.push(params.eventType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
SELECT
    COUNT(*) as total_events,
    COUNT(DISTINCT road_name) as unique_roads,
    COUNT(DISTINCT state) as states_affected,
    COUNT(DISTINCT county) as counties_affected,
    SUM(CASE WHEN event_type = 'closure' THEN 1 ELSE 0 END) as closures,
    SUM(CASE WHEN event_type = 'roadwork' THEN 1 ELSE 0 END) as roadworks,
    SUM(CASE WHEN event_type = 'incident' THEN 1 ELSE 0 END) as incidents,
    SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END) as critical_events,
    SUM(CASE WHEN severity = 'high' THEN 1 ELSE 0 END) as high_severity_events,
    AVG(lanes_affected) as avg_lanes_affected,
    MIN(start_time) as earliest_event,
    MAX(start_time) as latest_event
FROM road_events
${whereClause}
`.trim();

  return { sql, params: queryParams };
}

/**
 * Find overlapping events (same road, overlapping time)
 */
export function findOverlappingEvents(params: {
  roadName?: string;
  state?: string;
  geohashPrefix?: string;
  limit?: number;
}): { sql: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const queryParams: (string | number)[] = [];

  if (params.roadName) {
    conditions.push('e1.road_name = ?');
    queryParams.push(params.roadName);
  }

  if (params.state) {
    conditions.push('e1.state = ?');
    queryParams.push(params.state.toUpperCase());
  }

  if (params.geohashPrefix) {
    conditions.push('e1.geohash LIKE ?');
    queryParams.push(`${params.geohashPrefix}%`);
  }

  const whereClause = conditions.length > 0 ? `AND ${conditions.join(' AND ')}` : '';
  const limit = safeLimit(params.limit);
  queryParams.push(limit);

  const sql = `
SELECT
    e1.id as event1_id,
    e2.id as event2_id,
    e1.road_name,
    e1.state,
    e1.event_type as event1_type,
    e2.event_type as event2_type,
    e1.start_time as event1_start,
    e1.end_time as event1_end,
    e2.start_time as event2_start,
    e2.end_time as event2_end
FROM road_events e1
INNER JOIN road_events e2 ON
    e1.road_name = e2.road_name
    AND e1.state = e2.state
    AND e1.id < e2.id
    AND e1.start_time <= COALESCE(e2.end_time, datetime('now'))
    AND COALESCE(e1.end_time, datetime('now')) >= e2.start_time
WHERE 1=1 ${whereClause}
ORDER BY e1.start_time DESC
LIMIT ?
`.trim();

  return { sql, params: queryParams };
}

// =============================================================================
// Static Schema Information
// =============================================================================

export const SCHEMA_INFO = {
  tables: {
    road_events: {
      description: 'Main table containing all road closures, roadworks, and incidents',
      columns: {
        id: { type: 'TEXT', description: 'Unique event identifier', primaryKey: true },
        event_type: {
          type: 'TEXT',
          description: "Type of event: 'closure', 'roadwork', or 'incident'",
          enum: ['closure', 'roadwork', 'incident'],
        },
        road_name: { type: 'TEXT', description: 'Name of the road (e.g., "I-95", "Route 1")' },
        road_class: {
          type: 'TEXT',
          description: 'Road classification',
          enum: ['interstate', 'highway', 'arterial', 'local'],
          nullable: true,
        },
        state: { type: 'TEXT', description: 'US state code (e.g., "NJ", "CA")' },
        county: { type: 'TEXT', description: 'County name', nullable: true },
        lat_start: { type: 'REAL', description: 'Starting latitude' },
        lng_start: { type: 'REAL', description: 'Starting longitude' },
        lat_end: { type: 'REAL', description: 'Ending latitude', nullable: true },
        lng_end: { type: 'REAL', description: 'Ending longitude', nullable: true },
        geohash: { type: 'TEXT', description: 'Geohash for geographic clustering (precision 8)' },
        start_time: { type: 'TEXT', description: 'Event start time (ISO 8601)' },
        end_time: { type: 'TEXT', description: 'Event end time (ISO 8601)', nullable: true },
        description: { type: 'TEXT', description: 'Human-readable description', nullable: true },
        severity: {
          type: 'TEXT',
          description: 'Event severity level',
          enum: ['low', 'medium', 'high', 'critical'],
          nullable: true,
        },
        lanes_affected: { type: 'INTEGER', description: 'Number of lanes affected', nullable: true },
        source: {
          type: 'TEXT',
          description: 'Data source',
          enum: ['wzdx', '511', 'synthetic'],
        },
        raw_data: { type: 'TEXT', description: 'Original JSON data', nullable: true },
        created_at: { type: 'TEXT', description: 'Record creation timestamp' },
        updated_at: { type: 'TEXT', description: 'Record update timestamp' },
      },
      indexes: [
        'idx_road_events_geohash',
        'idx_road_events_state',
        'idx_road_events_time',
        'idx_road_events_type',
        'idx_road_events_road',
        'idx_road_events_severity',
      ],
    },
  },
  views: {
    active_events: {
      description: 'Currently active events (ongoing or end_time in future)',
    },
    event_counts_by_state: {
      description: 'Pre-aggregated counts by state and event type',
    },
    event_counts_by_road: {
      description: 'Pre-aggregated counts by road, state, and event type',
    },
  },
};
