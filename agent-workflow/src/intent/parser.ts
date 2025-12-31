/**
 * Intent Parser for Road Intelligence Platform
 *
 * Parses natural language queries into structured intent that can be
 * converted to SQL queries. Uses pattern matching and heuristics.
 */

import type { ParsedIntent, EventType, Metric, GroupBy, TimeBucket } from '../query/builder.js';

// =============================================================================
// Types
// =============================================================================

export interface ParserResult {
    intent: ParsedIntent;
    confidence: number;
    entities: ExtractedEntities;
    originalQuery: string;
    suggestions?: string[];
}

export interface ExtractedEntities {
    states: string[];
    roads: string[];
    eventTypes: EventType[];
    timeReferences: TimeReference[];
    numbers: NumberEntity[];
    metrics: Metric[];
}

export interface TimeReference {
    type: 'relative' | 'absolute' | 'range';
    value: string;
    parsed?: {
        start?: Date;
        end?: Date;
    };
}

export interface NumberEntity {
    value: number;
    context: 'limit' | 'count' | 'lanes' | 'unknown';
    position: number;
}

// =============================================================================
// Constants
// =============================================================================

// US State mappings
const STATE_NAMES: Record<string, string> = {
    'alabama': 'AL',
    'alaska': 'AK',
    'arizona': 'AZ',
    'arkansas': 'AR',
    'california': 'CA',
    'colorado': 'CO',
    'connecticut': 'CT',
    'delaware': 'DE',
    'florida': 'FL',
    'georgia': 'GA',
    'hawaii': 'HI',
    'idaho': 'ID',
    'illinois': 'IL',
    'indiana': 'IN',
    'iowa': 'IA',
    'kansas': 'KS',
    'kentucky': 'KY',
    'louisiana': 'LA',
    'maine': 'ME',
    'maryland': 'MD',
    'massachusetts': 'MA',
    'michigan': 'MI',
    'minnesota': 'MN',
    'mississippi': 'MS',
    'missouri': 'MO',
    'montana': 'MT',
    'nebraska': 'NE',
    'nevada': 'NV',
    'new hampshire': 'NH',
    'new jersey': 'NJ',
    'new mexico': 'NM',
    'new york': 'NY',
    'north carolina': 'NC',
    'north dakota': 'ND',
    'ohio': 'OH',
    'oklahoma': 'OK',
    'oregon': 'OR',
    'pennsylvania': 'PA',
    'rhode island': 'RI',
    'south carolina': 'SC',
    'south dakota': 'SD',
    'tennessee': 'TN',
    'texas': 'TX',
    'utah': 'UT',
    'vermont': 'VT',
    'virginia': 'VA',
    'washington': 'WA',
    'west virginia': 'WV',
    'wisconsin': 'WI',
    'wyoming': 'WY',
    'district of columbia': 'DC',
};

const VALID_STATE_CODES = new Set(Object.values(STATE_NAMES));

// Common words that look like state codes but aren't
const EXCLUDED_WORDS = new Set([
    'in', 'on', 'to', 'at', 'by', 'or', 'an', 'as', 'if', 'is', 'it',
    'of', 'up', 'so', 'no', 'me', 'my', 'we', 'us', 'am', 'be', 'do',
    'go', 'he', 'hi', 'ok',
]);

// Query type patterns
const QUERY_TYPE_PATTERNS: Array<{ type: ParsedIntent['type']; patterns: RegExp[]; weight: number }> = [
    {
        type: 'ranking',
        patterns: [
            /\b(top|rank|most|highest|best|worst|lowest|leading|greatest)\b/i,
            /\bwhat\s+.*(have|has)\s+the\s+most\b/i,
            /\bwhich\s+.*(have|has)\s+the\s+most\b/i,
        ],
        weight: 1.0,
    },
    {
        type: 'hotspots',
        patterns: [
            /\b(hotspot|cluster|geographic|concentration|where|location|area|region)\b/i,
            /\bshow\s+(me\s+)?(on\s+)?(a\s+)?map\b/i,
            /\bmap\s+of\b/i,
        ],
        weight: 1.0,
    },
    {
        type: 'trend',
        patterns: [
            /\b(trend|over\s+time|daily|weekly|monthly|growth|decline|change)\b/i,
            /\bhow\s+(has|have)\s+.*\s+(changed|trended)\b/i,
            /\bhistory\b/i,
        ],
        weight: 1.0,
    },
    {
        type: 'summary',
        patterns: [
            /\b(summary|overview|total|how\s+many|count)\b/i,
            /\bgive\s+me\s+(a\s+)?summary\b/i,
        ],
        weight: 0.9,
    },
    {
        type: 'overlaps',
        patterns: [
            /\b(overlapp?(ing)?|concurrent|same\s+time|conflict|simultaneous)\b/i,
        ],
        weight: 1.0,
    },
    {
        type: 'detail',
        patterns: [
            /\b(tell\s+me\s+(more\s+)?about|details?\s+(for|of|about)|specific|show\s+me)\b/i,
            /\bwhat('s|\s+is)\s+happening\s+(on|at|with)\b/i,
        ],
        weight: 0.8,
    },
];

// Event type patterns
const EVENT_TYPE_PATTERNS: Array<{ type: EventType; patterns: RegExp[] }> = [
    {
        type: 'closure',
        patterns: [/\bclosure?s?\b/i, /\bclosed?\b/i, /\bshut\s*(down)?\b/i],
    },
    {
        type: 'roadwork',
        patterns: [/\broadwork?s?\b/i, /\bconstruction\b/i, /\bwork\s+zone\b/i, /\bmaintenance\b/i],
    },
    {
        type: 'incident',
        patterns: [/\bincident?s?\b/i, /\baccident?s?\b/i, /\bcrash(es)?\b/i],
    },
];

// Road patterns
const ROAD_PATTERNS = [
    /\b(I-\d{1,3}[A-Z]?)\b/i,                    // Interstate: I-95, I-95N
    /\b(Interstate\s+\d{1,3})\b/i,               // Interstate written out
    /\b(US-?\s?\d{1,3})\b/i,                     // US Highway: US-1, US 1
    /\b(Route\s+\d{1,3}[A-Z]?)\b/i,              // Route: Route 1, Route 1A
    /\b(SR-?\s?\d{1,3})\b/i,                     // State Route
    /\b(Highway\s+\d{1,3})\b/i,                  // Highway written out
    /\bGeorge Washington Bridge\b/i,             // Named bridges
    /\bGW Bridge\b/i,
    /\bGolden Gate Bridge\b/i,
    /\bBay Bridge\b/i,
    /\bLincoln Tunnel\b/i,
    /\bHolland Tunnel\b/i,
];

// Time reference patterns
const TIME_PATTERNS: Array<{ pattern: RegExp; type: TimeReference['type'] }> = [
    { pattern: /\btoday\b/i, type: 'relative' },
    { pattern: /\byesterday\b/i, type: 'relative' },
    { pattern: /\bthis\s+week\b/i, type: 'relative' },
    { pattern: /\blast\s+week\b/i, type: 'relative' },
    { pattern: /\bthis\s+month\b/i, type: 'relative' },
    { pattern: /\blast\s+month\b/i, type: 'relative' },
    { pattern: /\bpast\s+(\d+)\s+(day|week|month)s?\b/i, type: 'relative' },
    { pattern: /\bnext\s+(\d+)\s+(day|week|month)s?\b/i, type: 'relative' },
    { pattern: /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(st|nd|rd|th)?\b/i, type: 'absolute' },
    { pattern: /\b\d{4}-\d{2}-\d{2}\b/, type: 'absolute' },
];

// =============================================================================
// Parser Class
// =============================================================================

export class IntentParser {
    private contextRoad?: string;
    private contextState?: string;

    /**
     * Set context from previous queries (for drill-down)
     */
    setContext(context: { road?: string; state?: string }): void {
        this.contextRoad = context.road;
        this.contextState = context.state;
    }

    /**
     * Clear the parser context
     */
    clearContext(): void {
        this.contextRoad = undefined;
        this.contextState = undefined;
    }

    /**
     * Parse a natural language query into structured intent
     */
    parse(query: string): ParserResult {
        const normalizedQuery = query.trim();
        const entities = this.extractEntities(normalizedQuery);

        // Determine query type
        const queryType = this.detectQueryType(normalizedQuery);

        // Build intent
        const intent = this.buildIntent(normalizedQuery, queryType, entities);

        // Calculate confidence
        const confidence = this.calculateConfidence(intent, entities);

        // Generate suggestions for low confidence
        const suggestions = confidence < 0.5 ? this.generateSuggestions(intent) : undefined;

        return {
            intent,
            confidence,
            entities,
            originalQuery: query,
            suggestions,
        };
    }

    /**
     * Extract all entities from the query
     */
    private extractEntities(query: string): ExtractedEntities {
        return {
            states: this.extractStates(query),
            roads: this.extractRoads(query),
            eventTypes: this.extractEventTypes(query),
            timeReferences: this.extractTimeReferences(query),
            numbers: this.extractNumbers(query),
            metrics: this.extractMetrics(query),
        };
    }

    /**
     * Extract state references
     */
    private extractStates(query: string): string[] {
        const states: string[] = [];
        const lowerQuery = query.toLowerCase();

        // Check full state names first
        for (const [name, code] of Object.entries(STATE_NAMES)) {
            if (lowerQuery.includes(name)) {
                states.push(code);
            }
        }

        // Check 2-letter codes (case-insensitive, but need to be careful)
        const codeMatches = query.matchAll(/\b([A-Z]{2})\b/g);
        for (const match of codeMatches) {
            const code = match[1].toUpperCase();
            if (VALID_STATE_CODES.has(code) && !EXCLUDED_WORDS.has(code.toLowerCase())) {
                if (!states.includes(code)) {
                    states.push(code);
                }
            }
        }

        return states;
    }

    /**
     * Extract road references
     */
    private extractRoads(query: string): string[] {
        const roads: string[] = [];

        for (const pattern of ROAD_PATTERNS) {
            const matches = query.matchAll(new RegExp(pattern, 'gi'));
            for (const match of matches) {
                const road = this.normalizeRoadName(match[0]);
                if (!roads.includes(road)) {
                    roads.push(road);
                }
            }
        }

        return roads;
    }

    /**
     * Normalize road names to consistent format
     */
    private normalizeRoadName(road: string): string {
        // Normalize interstate format
        if (/interstate/i.test(road)) {
            const num = road.match(/\d+/)?.[0];
            return num ? `I-${num}` : road;
        }

        // Already in I-XX format
        if (/^I-?\d+/i.test(road)) {
            return road.replace(/^I-?(\d+)/i, 'I-$1');
        }

        return road;
    }

    /**
     * Extract event type references
     */
    private extractEventTypes(query: string): EventType[] {
        const types: EventType[] = [];

        for (const { type, patterns } of EVENT_TYPE_PATTERNS) {
            for (const pattern of patterns) {
                if (pattern.test(query)) {
                    if (!types.includes(type)) {
                        types.push(type);
                    }
                    break;
                }
            }
        }

        return types;
    }

    /**
     * Extract time references
     */
    private extractTimeReferences(query: string): TimeReference[] {
        const refs: TimeReference[] = [];

        for (const { pattern, type } of TIME_PATTERNS) {
            const match = query.match(pattern);
            if (match) {
                refs.push({
                    type,
                    value: match[0],
                });
            }
        }

        return refs;
    }

    /**
     * Extract numbers with context
     */
    private extractNumbers(query: string): NumberEntity[] {
        const numbers: NumberEntity[] = [];
        const matches = query.matchAll(/\b(\d+)\b/g);

        for (const match of matches) {
            const value = parseInt(match[1], 10);
            const position = match.index ?? 0;

            // Determine context based on surrounding words
            const before = query.substring(Math.max(0, position - 20), position).toLowerCase();
            const after = query.substring(position, Math.min(query.length, position + 20)).toLowerCase();

            let context: NumberEntity['context'] = 'unknown';

            if (/top|first|limit/.test(before)) {
                context = 'limit';
            } else if (/lane/.test(before) || /lane/.test(after)) {
                context = 'lanes';
            } else if (/count|total|number/.test(after)) {
                context = 'count';
            }

            numbers.push({ value, context, position });
        }

        return numbers;
    }

    /**
     * Extract metric references
     */
    private extractMetrics(query: string): Metric[] {
        const metrics: Metric[] = [];
        const q = query.toLowerCase();

        if (/\bsever(ity|e)\b/.test(q)) {
            metrics.push('severity');
        }
        if (/\bduration|long(est)?|time\b/.test(q)) {
            metrics.push('duration');
        }
        if (/\blane/.test(q)) {
            metrics.push('lanes_affected');
        }
        if (/\bcount|number|total|most\b/.test(q) || metrics.length === 0) {
            metrics.push('count');
        }

        return metrics;
    }

    /**
     * Detect the query type
     */
    private detectQueryType(query: string): ParsedIntent['type'] {
        let bestMatch: { type: ParsedIntent['type']; score: number } = { type: 'ranking', score: 0 };

        for (const { type, patterns, weight } of QUERY_TYPE_PATTERNS) {
            for (const pattern of patterns) {
                if (pattern.test(query)) {
                    const score = weight;
                    if (score > bestMatch.score) {
                        bestMatch = { type, score };
                    }
                }
            }
        }

        return bestMatch.type;
    }

    /**
     * Build the structured intent
     */
    private buildIntent(
        query: string,
        queryType: ParsedIntent['type'],
        entities: ExtractedEntities
    ): ParsedIntent {
        const intent: ParsedIntent = {
            type: queryType,
            filters: {},
            options: {},
        };

        // Apply state filter
        if (entities.states.length > 0) {
            intent.filters.state = entities.states[0]; // Use first state
        } else if (this.contextState) {
            intent.filters.state = this.contextState;
        }

        // Apply event type filter
        if (entities.eventTypes.length > 0) {
            intent.filters.eventType = entities.eventTypes[0];
        }

        // Apply road filter (for detail/drill-down queries)
        if (entities.roads.length > 0) {
            intent.filters.roadName = entities.roads[0];
        } else if (queryType === 'detail' && this.contextRoad) {
            intent.filters.roadName = this.contextRoad;
        }

        // Apply metric
        if (entities.metrics.length > 0) {
            intent.options.metric = entities.metrics[0];
        }

        // Apply limit
        const limitNumbers = entities.numbers.filter((n) => n.context === 'limit');
        if (limitNumbers.length > 0) {
            intent.options.limit = Math.min(limitNumbers[0].value, 100);
        } else {
            intent.options.limit = 10; // Default top 10
        }

        // Detect groupBy
        intent.options.groupBy = this.detectGroupBy(query);

        // Detect time bucket for trend queries
        if (queryType === 'trend') {
            intent.options.timeBucket = this.detectTimeBucket(query);
        }

        return intent;
    }

    /**
     * Detect groupBy from query
     */
    private detectGroupBy(query: string): GroupBy {
        const q = query.toLowerCase();

        if (/\bby county\b/.test(q) || /\bcounties\b/.test(q)) {
            return 'county';
        }
        if (/\bby state\b/.test(q) || /\bstates\b/.test(q)) {
            return 'state';
        }
        if (/\bby (road\s+)?class\b/.test(q)) {
            return 'road_class';
        }

        return 'road'; // Default
    }

    /**
     * Detect time bucket from query
     */
    private detectTimeBucket(query: string): TimeBucket {
        const q = query.toLowerCase();

        if (/\bdaily\b/.test(q) || /\bby day\b/.test(q) || /\beach day\b/.test(q)) {
            return 'day';
        }
        if (/\bweekly\b/.test(q) || /\bby week\b/.test(q) || /\beach week\b/.test(q)) {
            return 'week';
        }
        if (/\bmonthly\b/.test(q) || /\bby month\b/.test(q) || /\beach month\b/.test(q)) {
            return 'month';
        }

        return 'day'; // Default
    }

    /**
     * Calculate confidence score for the parse
     */
    private calculateConfidence(intent: ParsedIntent, entities: ExtractedEntities): number {
        let score = 0.3; // Base score

        // Boost for detected entities
        if (entities.states.length > 0) score += 0.15;
        if (entities.eventTypes.length > 0) score += 0.15;
        if (entities.roads.length > 0) score += 0.1;
        if (entities.numbers.filter((n) => n.context !== 'unknown').length > 0) score += 0.1;

        // Boost for clear query type
        if (intent.type !== 'ranking') score += 0.1; // Non-default type

        // Boost for specific filters
        if (intent.filters.state) score += 0.1;
        if (intent.filters.eventType) score += 0.1;

        return Math.min(score, 1.0);
    }

    /**
     * Generate suggestions for ambiguous queries
     */
    private generateSuggestions(intent: ParsedIntent): string[] {
        const suggestions: string[] = [];

        if (!intent.filters.state) {
            suggestions.push('Try specifying a state, e.g., "in New Jersey" or "in NJ"');
        }

        if (!intent.filters.eventType) {
            suggestions.push('Try specifying an event type: closures, roadworks, or incidents');
        }

        if (intent.type === 'ranking' && !intent.options.limit) {
            suggestions.push('You can specify a limit, e.g., "top 5" or "top 20"');
        }

        return suggestions;
    }
}

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Create a new parser instance
 */
export function createParser(): IntentParser {
    return new IntentParser();
}

/**
 * Quick parse function
 */
export function parseQuery(query: string): ParserResult {
    const parser = new IntentParser();
    return parser.parse(query);
}

/**
 * Parse with context from previous query
 */
export function parseWithContext(
    query: string,
    context: { road?: string; state?: string }
): ParserResult {
    const parser = new IntentParser();
    parser.setContext(context);
    return parser.parse(query);
}
