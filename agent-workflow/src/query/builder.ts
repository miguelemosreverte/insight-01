/**
 * Query Builder for Road Intelligence Platform
 *
 * Converts parsed user intent into safe, parameterized SQL queries.
 */

import {
  rankByRoad,
  clusterByGeohash,
  getEventDetails,
  eventsByRoad,
  trendByTime,
  rankByMetric,
  getSummaryStats,
  findOverlappingEvents,
} from './templates.js';

// =============================================================================
// Types
// =============================================================================

export type EventType = 'closure' | 'roadwork' | 'incident';
export type RoadClass = 'interstate' | 'highway' | 'arterial' | 'local';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type Metric = 'count' | 'severity' | 'duration' | 'lanes_affected';
export type GroupBy = 'road' | 'county' | 'state' | 'road_class';
export type TimeBucket = 'day' | 'week' | 'month';

export interface ParsedIntent {
  type: 'ranking' | 'hotspots' | 'detail' | 'trend' | 'summary' | 'overlaps' | 'custom';
  filters: {
    state?: string;
    eventType?: EventType;
    roadName?: string;
    county?: string;
    severity?: Severity;
    roadClass?: RoadClass;
    geohashPrefix?: string;
    startDate?: string;
    endDate?: string;
  };
  options: {
    groupBy?: GroupBy;
    metric?: Metric;
    timeBucket?: TimeBucket;
    limit?: number;
    order?: 'asc' | 'desc';
    precision?: number; // For geohash clustering
  };
  targetId?: string; // For detail queries
}

export interface BuiltQuery {
  sql: string;
  params: (string | number | null)[];
  meta: {
    type: ParsedIntent['type'];
    description: string;
    suggestedVisualization: 'chart' | 'map' | 'timeline' | 'kpi' | 'table';
    drillDownHint?: string;
  };
}

// =============================================================================
// Constants
// =============================================================================

const MAX_LIMIT = 1000;
const DEFAULT_LIMIT = 100;

// =============================================================================
// Query Builder Class
// =============================================================================

export class QueryBuilder {
  private defaultLimit: number;

  constructor(options?: { defaultLimit?: number }) {
    this.defaultLimit = options?.defaultLimit ?? DEFAULT_LIMIT;
  }

  /**
   * Build a query from parsed intent
   */
  build(intent: ParsedIntent): BuiltQuery {
    switch (intent.type) {
      case 'ranking':
        return this.buildRankingQuery(intent);
      case 'hotspots':
        return this.buildHotspotsQuery(intent);
      case 'detail':
        return this.buildDetailQuery(intent);
      case 'trend':
        return this.buildTrendQuery(intent);
      case 'summary':
        return this.buildSummaryQuery(intent);
      case 'overlaps':
        return this.buildOverlapsQuery(intent);
      case 'custom':
        throw new Error('Custom queries must use executeQuery directly');
      default:
        throw new Error(`Unknown intent type: ${(intent as ParsedIntent).type}`);
    }
  }

  /**
   * Build a ranking query (top N by metric)
   */
  private buildRankingQuery(intent: ParsedIntent): BuiltQuery {
    const groupBy = intent.options.groupBy ?? 'road';
    const metric = intent.options.metric ?? 'count';
    const limit = this.safeLimit(intent.options.limit);

    // Use the specialized rankByRoad template for road rankings by count
    if (groupBy === 'road' && metric === 'count') {
      const result = rankByRoad({
        state: intent.filters.state,
        eventType: intent.filters.eventType,
        limit,
      });

      return {
        sql: result.sql,
        params: result.params,
        meta: {
          type: 'ranking',
          description: this.buildRankingDescription(groupBy, metric, intent.filters),
          suggestedVisualization: 'chart',
          drillDownHint: 'Click on a road to see detailed events timeline',
        },
      };
    }

    // Use generic rankByMetric for other combinations
    const result = rankByMetric({
      groupBy,
      metric,
      state: intent.filters.state,
      eventType: intent.filters.eventType,
      limit,
      order: intent.options.order,
    });

    return {
      sql: result.sql,
      params: result.params,
      meta: {
        type: 'ranking',
        description: this.buildRankingDescription(groupBy, metric, intent.filters),
        suggestedVisualization: 'chart',
        drillDownHint: `Click on a ${groupBy} to see more details`,
      },
    };
  }

  /**
   * Build a geographic hotspots query
   */
  private buildHotspotsQuery(intent: ParsedIntent): BuiltQuery {
    const precision = intent.options.precision ?? 4;
    const limit = this.safeLimit(intent.options.limit);

    const result = clusterByGeohash({
      precision,
      state: intent.filters.state,
      eventType: intent.filters.eventType,
      limit,
    });

    return {
      sql: result.sql,
      params: result.params,
      meta: {
        type: 'hotspots',
        description: this.buildHotspotsDescription(precision, intent.filters),
        suggestedVisualization: 'map',
        drillDownHint: 'Click on a cluster to zoom in and see individual events',
      },
    };
  }

  /**
   * Build a detail query for a specific event
   */
  private buildDetailQuery(intent: ParsedIntent): BuiltQuery {
    if (!intent.targetId) {
      throw new Error('Detail query requires targetId');
    }

    const result = getEventDetails({ id: intent.targetId });

    return {
      sql: result.sql,
      params: result.params,
      meta: {
        type: 'detail',
        description: `Details for event ${intent.targetId}`,
        suggestedVisualization: 'table',
        drillDownHint: 'View related events in the same area',
      },
    };
  }

  /**
   * Build a time trend query
   */
  private buildTrendQuery(intent: ParsedIntent): BuiltQuery {
    const timeBucket = intent.options.timeBucket ?? 'day';
    const limit = this.safeLimit(intent.options.limit);

    const result = trendByTime({
      timeBucket,
      state: intent.filters.state,
      eventType: intent.filters.eventType,
      limit,
    });

    return {
      sql: result.sql,
      params: result.params,
      meta: {
        type: 'trend',
        description: this.buildTrendDescription(timeBucket, intent.filters),
        suggestedVisualization: 'chart',
        drillDownHint: 'Click on a time period to see events during that time',
      },
    };
  }

  /**
   * Build a summary statistics query
   */
  private buildSummaryQuery(intent: ParsedIntent): BuiltQuery {
    const result = getSummaryStats({
      state: intent.filters.state,
      eventType: intent.filters.eventType,
    });

    return {
      sql: result.sql,
      params: result.params,
      meta: {
        type: 'summary',
        description: this.buildSummaryDescription(intent.filters),
        suggestedVisualization: 'kpi',
        drillDownHint: 'Explore specific categories for more details',
      },
    };
  }

  /**
   * Build an overlapping events query
   */
  private buildOverlapsQuery(intent: ParsedIntent): BuiltQuery {
    const limit = this.safeLimit(intent.options.limit);

    const result = findOverlappingEvents({
      roadName: intent.filters.roadName,
      state: intent.filters.state,
      geohashPrefix: intent.filters.geohashPrefix,
      limit,
    });

    return {
      sql: result.sql,
      params: result.params,
      meta: {
        type: 'overlaps',
        description: 'Events with overlapping times on the same road',
        suggestedVisualization: 'timeline',
        drillDownHint: 'Click on overlapping events to see details',
      },
    };
  }

  // =============================================================================
  // Helper Methods
  // =============================================================================

  private safeLimit(limit: number | undefined): number {
    if (limit === undefined) return this.defaultLimit;
    return Math.min(Math.max(1, limit), MAX_LIMIT);
  }

  private buildRankingDescription(
    groupBy: GroupBy,
    metric: Metric,
    filters: ParsedIntent['filters']
  ): string {
    const parts: string[] = [];

    // Metric description
    const metricLabels: Record<Metric, string> = {
      count: 'event count',
      severity: 'severity score',
      duration: 'average duration',
      lanes_affected: 'lanes affected',
    };
    parts.push(`Top ${groupBy}s by ${metricLabels[metric]}`);

    // Filters
    if (filters.state) {
      parts.push(`in ${filters.state}`);
    }
    if (filters.eventType) {
      parts.push(`(${filters.eventType}s only)`);
    }

    return parts.join(' ');
  }

  private buildHotspotsDescription(
    precision: number,
    filters: ParsedIntent['filters']
  ): string {
    const precisionLabels: Record<number, string> = {
      1: '~5000km',
      2: '~1250km',
      3: '~150km',
      4: '~40km',
      5: '~5km',
      6: '~1km',
      7: '~150m',
      8: '~40m',
    };
    const area = precisionLabels[precision] ?? `precision ${precision}`;

    const parts = [`Geographic clusters (${area} cells)`];

    if (filters.state) {
      parts.push(`in ${filters.state}`);
    }
    if (filters.eventType) {
      parts.push(`for ${filters.eventType}s`);
    }

    return parts.join(' ');
  }

  private buildTrendDescription(
    timeBucket: TimeBucket,
    filters: ParsedIntent['filters']
  ): string {
    const bucketLabels: Record<TimeBucket, string> = {
      day: 'Daily',
      week: 'Weekly',
      month: 'Monthly',
    };

    const parts = [`${bucketLabels[timeBucket]} event trends`];

    if (filters.state) {
      parts.push(`in ${filters.state}`);
    }
    if (filters.eventType) {
      parts.push(`for ${filters.eventType}s`);
    }

    return parts.join(' ');
  }

  private buildSummaryDescription(filters: ParsedIntent['filters']): string {
    const parts = ['Summary statistics'];

    if (filters.state) {
      parts.push(`for ${filters.state}`);
    }
    if (filters.eventType) {
      parts.push(`(${filters.eventType}s)`);
    }

    return parts.join(' ');
  }
}

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Create a query builder with default settings
 */
export function createQueryBuilder(options?: { defaultLimit?: number }): QueryBuilder {
  return new QueryBuilder(options);
}

/**
 * Quick helper to build a query from intent
 */
export function buildQuery(intent: ParsedIntent): BuiltQuery {
  const builder = new QueryBuilder();
  return builder.build(intent);
}

// =============================================================================
// SQL Safety Utilities
// =============================================================================

/**
 * Validate that a SQL string is safe to execute
 * Returns validation result with any issues found
 */
export function validateSql(sql: string): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  // Check for LIMIT clause
  if (!/\bLIMIT\s+\d+/i.test(sql)) {
    issues.push('Query must include a LIMIT clause');
  }

  // Check for dangerous keywords
  const dangerousKeywords = [
    'DROP',
    'DELETE',
    'TRUNCATE',
    'ALTER',
    'CREATE',
    'INSERT',
    'UPDATE',
    'GRANT',
    'REVOKE',
  ];

  for (const keyword of dangerousKeywords) {
    const pattern = new RegExp(`\\b${keyword}\\b`, 'i');
    if (pattern.test(sql)) {
      issues.push(`Dangerous keyword detected: ${keyword}`);
    }
  }

  // Check for comments (could be used for injection)
  if (/--/.test(sql) || /\/\*/.test(sql)) {
    issues.push('SQL comments are not allowed');
  }

  // Check for multiple statements
  if (/;\s*\S/.test(sql)) {
    issues.push('Multiple SQL statements are not allowed');
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

/**
 * Enforce a LIMIT clause on a query
 */
export function enforceLimit(sql: string, maxLimit: number = MAX_LIMIT): string {
  const limitMatch = sql.match(/\bLIMIT\s+(\d+)/i);

  if (limitMatch) {
    const currentLimit = parseInt(limitMatch[1], 10);
    if (currentLimit > maxLimit) {
      return sql.replace(/\bLIMIT\s+\d+/i, `LIMIT ${maxLimit}`);
    }
    return sql;
  }

  // Add LIMIT if not present
  return `${sql.trim()}\nLIMIT ${maxLimit}`;
}

/**
 * Build a parameterized WHERE clause from filters
 */
export function buildWhereClause(
  filters: Record<string, string | number | boolean | null | undefined>,
  columnMap?: Record<string, string>
): { clause: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null) continue;

    const column = columnMap?.[key] ?? key;

    if (typeof value === 'boolean') {
      conditions.push(`${column} = ?`);
      params.push(value ? 1 : 0);
    } else if (typeof value === 'string' && value.includes('%')) {
      // LIKE pattern
      conditions.push(`${column} LIKE ?`);
      params.push(value);
    } else {
      conditions.push(`${column} = ?`);
      params.push(value);
    }
  }

  return {
    clause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

// =============================================================================
// Query Intent Detection (Simple Heuristics)
// =============================================================================

/**
 * Simple intent detection from a natural language question
 * This is a basic implementation - a real system would use NLP/LLM
 */
export function detectIntent(question: string): Partial<ParsedIntent> {
  const q = question.toLowerCase();
  const intent: Partial<ParsedIntent> = {
    filters: {},
    options: {},
  };

  // Detect query type
  if (/\b(top|rank|most|highest|best|worst|lowest)\b/.test(q)) {
    intent.type = 'ranking';
  } else if (/\b(hotspot|cluster|geographic|map|where|location)\b/.test(q)) {
    intent.type = 'hotspots';
  } else if (/\b(trend|over time|daily|weekly|monthly|growth)\b/.test(q)) {
    intent.type = 'trend';
  } else if (/\b(summary|overview|total|how many)\b/.test(q)) {
    intent.type = 'summary';
  } else if (/\b(overlapp?(ing)?|concurrent|same time|conflict)\b/.test(q)) {
    intent.type = 'overlaps';
  } else {
    intent.type = 'ranking'; // Default
  }

  // Detect event type
  if (/\bclosure/.test(q)) {
    intent.filters!.eventType = 'closure';
  } else if (/\broadwork/.test(q)) {
    intent.filters!.eventType = 'roadwork';
  } else if (/\bincident/.test(q)) {
    intent.filters!.eventType = 'incident';
  }

  // Common state names (check first before 2-letter codes to avoid false matches)
  const stateNames: Record<string, string> = {
    'new jersey': 'NJ',
    'new york': 'NY',
    'california': 'CA',
    'texas': 'TX',
    'florida': 'FL',
    'pennsylvania': 'PA',
    'virginia': 'VA',
    'maryland': 'MD',
  };

  for (const [name, code] of Object.entries(stateNames)) {
    if (q.includes(name)) {
      intent.filters!.state = code;
      break;
    }
  }

  // Detect state (2-letter codes) - only if not already set and avoid common words
  if (!intent.filters!.state) {
    // List of common 2-letter words to exclude
    const excludedWords = ['in', 'on', 'to', 'at', 'by', 'or', 'an', 'as', 'if', 'is', 'it', 'of', 'up', 'so', 'no', 'me', 'my', 'we', 'us', 'am', 'be', 'do', 'go', 'he', 'hi', 'ok'];
    // Valid US state codes
    const validStates = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC'];

    const stateMatch = question.match(/\b([A-Z]{2})\b/);
    if (stateMatch) {
      const code = stateMatch[1].toUpperCase();
      if (validStates.includes(code) && !excludedWords.includes(code.toLowerCase())) {
        intent.filters!.state = code;
      }
    }
  }

  // Detect groupBy
  if (/\bby county\b/.test(q)) {
    intent.options!.groupBy = 'county';
  } else if (/\bby state\b/.test(q)) {
    intent.options!.groupBy = 'state';
  } else if (/\bhighway|interstate|road/.test(q)) {
    intent.options!.groupBy = 'road';
  }

  // Detect metric
  if (/\bsever(ity|e)\b/.test(q)) {
    intent.options!.metric = 'severity';
  } else if (/\bduration|long(est)?\b/.test(q)) {
    intent.options!.metric = 'duration';
  } else if (/\blane/.test(q)) {
    intent.options!.metric = 'lanes_affected';
  } else {
    intent.options!.metric = 'count';
  }

  // Detect limit
  const limitMatch = q.match(/\b(top|first)\s+(\d+)\b/i);
  if (limitMatch) {
    intent.options!.limit = parseInt(limitMatch[2], 10);
  }

  // Detect time bucket
  if (/\bdaily\b/.test(q)) {
    intent.options!.timeBucket = 'day';
  } else if (/\bweekly\b/.test(q)) {
    intent.options!.timeBucket = 'week';
  } else if (/\bmonthly\b/.test(q)) {
    intent.options!.timeBucket = 'month';
  }

  return intent;
}
