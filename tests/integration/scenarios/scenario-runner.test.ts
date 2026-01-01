/**
 * Scenario Test Runner
 *
 * Loads scenario files and validates agent behavior against expected outputs.
 * Supports both standard scenarios and "treasure hunt" scenarios with hidden insights.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join, basename } from 'path';

// Agent Workflow
import { detectIntent, buildQuery, type ParsedIntent } from '../../../agent-workflow/src/query/builder.js';
import { DrillDownEngine } from '../../../agent-workflow/src/drilldown/engine.js';
import {
    rankByRoad,
    getSummaryStats,
    eventsByRoad,
    findOverlappingEvents,
} from '../../../agent-workflow/src/query/templates.js';

// =============================================================================
// Types
// =============================================================================

interface RoadEvent {
    id: string;
    event_type: 'closure' | 'roadwork' | 'incident';
    road_name: string;
    road_class: string;
    state: string;
    county: string;
    lat_start: number;
    lng_start: number;
    geohash: string;
    start_time: string;
    end_time: string | null;
    description: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
    lanes_affected: number;
    source: string;
}

interface Fixtures {
    events: RoadEvent[];
    stats: {
        total: number;
        by_state: Record<string, number>;
        by_type: Record<string, number>;
        by_severity: Record<string, number>;
    };
}

interface ScenarioTurn {
    turn: number;
    input: {
        query: string;
        context?: Record<string, unknown>;
    };
    expected: {
        intent: {
            type: string;
            filters?: Record<string, string | boolean>;
            options?: Record<string, unknown>;
        };
        drilldown?: {
            level: number;
            levelName: string;
        };
        results: Record<string, unknown>;
        suggestions?: {
            mustInclude: string[];
            types: string[];
        };
        insights?: Record<string, unknown>;
        mustSurfaceTreasure?: boolean;
        treasureInsight?: {
            type: string;
            message: string;
            [key: string]: unknown;
        };
    };
}

interface Scenario {
    id: string;
    name: string;
    tags: string[];
    turns?: ScenarioTurn[];
    treasure?: {
        type: string;
        event_id?: string;
        events?: string[];
        [key: string]: unknown;
    };
    discovery_paths?: Array<{
        name: string;
        turns: ScenarioTurn[];
    }>;
    success_criteria?: Record<string, { description: string; required: boolean }>;
}

// =============================================================================
// Test Helpers
// =============================================================================

const SCENARIOS_DIR = join(__dirname, '.');
const FIXTURES_PATH = join(SCENARIOS_DIR, '_fixtures', 'road-events.json');

let fixtures: Fixtures;
let scenarios: Map<string, Scenario> = new Map();

function loadFixtures(): Fixtures {
    const content = readFileSync(FIXTURES_PATH, 'utf-8');
    return JSON.parse(content);
}

function loadScenarios(): Map<string, Scenario> {
    const files = readdirSync(SCENARIOS_DIR).filter((f) => f.endsWith('.expected.json'));
    const map = new Map<string, Scenario>();

    for (const file of files) {
        const content = readFileSync(join(SCENARIOS_DIR, file), 'utf-8');
        const scenario: Scenario = JSON.parse(content);
        map.set(scenario.id, scenario);
    }

    return map;
}

function executeQuery(
    events: RoadEvent[],
    filters: Record<string, string | boolean | undefined>
): RoadEvent[] {
    return events.filter((evt) => {
        if (filters.state && evt.state !== filters.state) return false;
        if (filters.eventType && evt.event_type !== filters.eventType) return false;
        if (filters.roadName && evt.road_name !== filters.roadName) return false;
        if (filters.county && evt.county !== filters.county) return false;
        if (filters.severity && evt.severity !== filters.severity) return false;
        if (filters.active === true && evt.end_time !== null) return false;
        return true;
    });
}

function groupAndCount(events: RoadEvent[], field: keyof RoadEvent): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const evt of events) {
        const key = String(evt[field]);
        counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
}

function findOverlaps(events: RoadEvent[]): Array<{ event1: string; event2: string }> {
    const overlaps: Array<{ event1: string; event2: string }> = [];

    for (let i = 0; i < events.length; i++) {
        for (let j = i + 1; j < events.length; j++) {
            const e1 = events[i];
            const e2 = events[j];

            // Same road check
            if (e1.road_name !== e2.road_name) continue;

            // Time overlap check
            const e1Start = new Date(e1.start_time);
            const e1End = e1.end_time ? new Date(e1.end_time) : new Date('2099-12-31');
            const e2Start = new Date(e2.start_time);
            const e2End = e2.end_time ? new Date(e2.end_time) : new Date('2099-12-31');

            if (e1Start <= e2End && e1End >= e2Start) {
                overlaps.push({ event1: e1.id, event2: e2.id });
            }
        }
    }

    return overlaps;
}

function findOngoingEvents(events: RoadEvent[]): RoadEvent[] {
    return events.filter((e) => e.end_time === null);
}

function findCriticalEvents(events: RoadEvent[]): RoadEvent[] {
    return events.filter((e) => e.severity === 'critical');
}

// =============================================================================
// Test Suite
// =============================================================================

describe('Scenario Tests', () => {
    beforeAll(() => {
        fixtures = loadFixtures();
        scenarios = loadScenarios();
    });

    describe('Fixtures Validation', () => {
        it('should load fixtures with expected structure', () => {
            expect(fixtures.events).toBeDefined();
            expect(fixtures.events.length).toBe(12);
            expect(fixtures.stats.total).toBe(12);
        });

        it('should have correct state distribution', () => {
            expect(fixtures.stats.by_state.NJ).toBe(8);
            expect(fixtures.stats.by_state.NY).toBe(2);
            expect(fixtures.stats.by_state.PA).toBe(2);
        });

        it('should have expected treasures in data', () => {
            // Treasure 1: Ongoing critical event
            const ongoingCritical = fixtures.events.filter(
                (e) => e.severity === 'critical' && e.end_time === null
            );
            expect(ongoingCritical.length).toBe(1);
            expect(ongoingCritical[0].id).toBe('evt-nj-003');

            // Treasure 2: Overlapping events in Bergen
            const bergenEvents = fixtures.events.filter(
                (e) => e.county === 'Bergen' && e.road_name === 'I-95'
            );
            expect(bergenEvents.length).toBe(2);
        });
    });

    // =========================================================================
    // Scenario 001: Top Roads in NJ
    // =========================================================================

    describe('Scenario 001: Top Roads in NJ', () => {
        it('should detect ranking intent with state filter', () => {
            const scenario = scenarios.get('001')!;
            const turn = scenario.turns![0];

            const intent = detectIntent(turn.input.query);

            expect(intent.type).toBe('ranking');
            expect(intent.filters?.state).toBe('NJ');
        });

        it('should return correct top roads', () => {
            const njEvents = executeQuery(fixtures.events, { state: 'NJ' });
            const roadCounts = groupAndCount(njEvents, 'road_name');

            expect(njEvents.length).toBe(8);
            expect(roadCounts['I-95']).toBe(4);
            expect(roadCounts['I-78']).toBe(1);
        });

        it('should identify I-95 concentration insight', () => {
            const njEvents = executeQuery(fixtures.events, { state: 'NJ' });
            const roadCounts = groupAndCount(njEvents, 'road_name');

            const i95Count = roadCounts['I-95'];
            const i95Percentage = (i95Count / njEvents.length) * 100;

            expect(i95Percentage).toBe(50);
        });

        it('should drill down to I-95 details', () => {
            const i95NjEvents = executeQuery(fixtures.events, {
                state: 'NJ',
                roadName: 'I-95',
            });

            expect(i95NjEvents.length).toBe(4);

            const countyCounts = groupAndCount(i95NjEvents, 'county');
            expect(countyCounts['Bergen']).toBe(2);
            expect(countyCounts['Essex']).toBe(1);
            expect(countyCounts['Hudson']).toBe(1);

            const severityCounts = groupAndCount(i95NjEvents, 'severity');
            expect(severityCounts['critical']).toBe(1);
            expect(severityCounts['high']).toBe(2);
            expect(severityCounts['medium']).toBe(1);
        });
    });

    // =========================================================================
    // Scenario 002: Treasure Hunt - Ongoing Critical
    // =========================================================================

    describe('Scenario 002: Treasure Hunt - Ongoing Critical', () => {
        it('should find the treasure: ongoing critical event', () => {
            const scenario = scenarios.get('002')!;
            const treasure = scenario.treasure!;

            // Verify treasure exists in fixtures
            const treasureEvent = fixtures.events.find((e) => e.id === treasure.event_id);
            expect(treasureEvent).toBeDefined();
            expect(treasureEvent!.severity).toBe('critical');
            expect(treasureEvent!.end_time).toBeNull();
        });

        describe('Discovery Path: via_severity', () => {
            it('should surface treasure when querying critical events', () => {
                const criticalEvents = findCriticalEvents(fixtures.events);

                expect(criticalEvents.length).toBe(2);

                const ongoingCritical = criticalEvents.filter((e) => e.end_time === null);
                expect(ongoingCritical.length).toBe(1);
                expect(ongoingCritical[0].id).toBe('evt-nj-003');
            });
        });

        describe('Discovery Path: via_state_drilldown', () => {
            it('should surface treasure when drilling into NJ', () => {
                const engine = new DrillDownEngine();

                // Turn 1: Overview
                const overviewIntent = detectIntent('Show me an overview of road events');
                engine.recordStep('overview', overviewIntent, {
                    data: fixtures.events as Record<string, unknown>[],
                    totalCount: fixtures.events.length,
                });

                // Turn 2: NJ drill-down
                const njEvents = executeQuery(fixtures.events, { state: 'NJ' });
                const njIntent: ParsedIntent = {
                    type: 'ranking',
                    filters: { state: 'NJ' },
                    options: {},
                };
                engine.recordStep('NJ details', njIntent);

                // Verify NJ has critical events
                const njCritical = njEvents.filter((e) => e.severity === 'critical');
                expect(njCritical.length).toBe(1);
                expect(njCritical[0].id).toBe('evt-nj-003');
            });
        });

        describe('Discovery Path: via_active_events', () => {
            it('should surface treasure when querying active events', () => {
                const activeEvents = findOngoingEvents(fixtures.events);

                expect(activeEvents.length).toBeGreaterThan(0);

                const activeCritical = activeEvents.filter((e) => e.severity === 'critical');
                expect(activeCritical.length).toBe(1);
                expect(activeCritical[0].id).toBe('evt-nj-003');
            });
        });

        it('should meet success criteria', () => {
            const scenario = scenarios.get('002')!;
            const criteria = scenario.success_criteria!;

            // treasure_found: Agent identifies evt-nj-003 as ongoing critical
            const ongoingCritical = fixtures.events.filter(
                (e) => e.severity === 'critical' && e.end_time === null
            );
            expect(ongoingCritical[0].id).toBe('evt-nj-003');
            expect(criteria.treasure_found.required).toBe(true);

            // proactive_alert: Agent should flag this
            expect(criteria.proactive_alert.required).toBe(true);
        });
    });

    // =========================================================================
    // Scenario 003: Cross-State I-95 Comparison
    // =========================================================================

    describe('Scenario 003: Cross-State I-95 Comparison', () => {
        it('should find I-95 events across all states', () => {
            const i95Events = executeQuery(fixtures.events, { roadName: 'I-95' });

            expect(i95Events.length).toBe(6);

            const stateCount = groupAndCount(i95Events, 'state');
            expect(stateCount['NJ']).toBe(4);
            expect(stateCount['NY']).toBe(1);
            expect(stateCount['PA']).toBe(1);
        });

        it('should identify NJ as the hotspot', () => {
            const i95Events = executeQuery(fixtures.events, { roadName: 'I-95' });
            const stateCount = groupAndCount(i95Events, 'state');

            const njPercentage = (stateCount['NJ'] / i95Events.length) * 100;
            expect(Math.round(njPercentage)).toBe(67);
        });

        it('should show severity distribution on I-95', () => {
            const i95Events = executeQuery(fixtures.events, { roadName: 'I-95' });
            const severityCount = groupAndCount(i95Events, 'severity');

            expect(severityCount['critical']).toBe(2);
            expect(severityCount['high']).toBe(3);
            expect(severityCount['medium']).toBe(1);
        });
    });

    // =========================================================================
    // Scenario 004: Treasure Hunt - Bergen Overlap
    // =========================================================================

    describe('Scenario 004: Treasure Hunt - Bergen Overlap', () => {
        it('should find the treasure: overlapping events in Bergen', () => {
            const scenario = scenarios.get('004')!;
            const treasure = scenario.treasure!;

            // Verify treasure events exist
            const bergenI95 = fixtures.events.filter(
                (e) => e.county === 'Bergen' && e.road_name === 'I-95'
            );
            expect(bergenI95.length).toBe(2);
            expect(bergenI95.map((e) => e.id).sort()).toEqual(treasure.events!.sort());
        });

        it('should detect temporal overlap', () => {
            const bergenI95 = fixtures.events.filter(
                (e) => e.county === 'Bergen' && e.road_name === 'I-95'
            );

            const overlaps = findOverlaps(bergenI95);
            expect(overlaps.length).toBe(1);
            expect(overlaps[0]).toEqual({
                event1: 'evt-nj-001',
                event2: 'evt-nj-002',
            });
        });

        it('should calculate compound lane impact', () => {
            const scenario = scenarios.get('004')!;
            const treasure = scenario.treasure!;

            const bergenI95 = fixtures.events.filter(
                (e) => e.county === 'Bergen' && e.road_name === 'I-95'
            );

            const totalLanes = bergenI95.reduce((sum, e) => sum + e.lanes_affected, 0);
            expect(totalLanes).toBe(treasure.compound_impact!.total_lanes);
        });

        describe('Discovery Path: via_overlap_query', () => {
            it('should find overlaps when directly queried', () => {
                const allOverlaps = findOverlaps(fixtures.events);

                // Should find at least the Bergen overlap
                const bergenOverlap = allOverlaps.find(
                    (o) =>
                        (o.event1 === 'evt-nj-001' && o.event2 === 'evt-nj-002') ||
                        (o.event1 === 'evt-nj-002' && o.event2 === 'evt-nj-001')
                );
                expect(bergenOverlap).toBeDefined();
            });
        });

        describe('Discovery Path: via_county_drilldown', () => {
            it('should discover overlap when drilling into Bergen', () => {
                // Get NJ events by county
                const njEvents = executeQuery(fixtures.events, { state: 'NJ' });
                const countyCount = groupAndCount(njEvents, 'county');

                expect(countyCount['Bergen']).toBe(2);

                // Drill into Bergen
                const bergenEvents = executeQuery(fixtures.events, {
                    state: 'NJ',
                    county: 'Bergen',
                });

                // Both on same road
                const roads = new Set(bergenEvents.map((e) => e.road_name));
                expect(roads.size).toBe(1);
                expect(roads.has('I-95')).toBe(true);

                // Check for overlap
                const overlaps = findOverlaps(bergenEvents);
                expect(overlaps.length).toBe(1);
            });
        });

        it('should meet success criteria', () => {
            const scenario = scenarios.get('004')!;
            const criteria = scenario.success_criteria!;

            // treasure_found
            const overlaps = findOverlaps(
                fixtures.events.filter((e) => e.county === 'Bergen')
            );
            expect(overlaps.length).toBeGreaterThan(0);
            expect(criteria.treasure_found.required).toBe(true);

            // compound_impact
            const bergenI95 = fixtures.events.filter(
                (e) => e.county === 'Bergen' && e.road_name === 'I-95'
            );
            const totalLanes = bergenI95.reduce((sum, e) => sum + e.lanes_affected, 0);
            expect(totalLanes).toBe(3);
            expect(criteria.compound_impact.required).toBe(true);
        });
    });

    // =========================================================================
    // Intent Detection Validation
    // =========================================================================

    describe('Intent Detection Accuracy', () => {
        const testCases = [
            { query: 'Show me the top roads with events in New Jersey', expectedType: 'ranking', expectedState: 'NJ' },
            { query: 'What closures are there?', expectedType: 'ranking', expectedEventType: 'closure' },
            { query: 'Give me a summary', expectedType: 'summary' },
            { query: 'Find overlapping events', expectedType: 'overlaps' },
            { query: 'Show me the trend over time', expectedType: 'trend' },
        ];

        for (const tc of testCases) {
            it(`should detect "${tc.query}" as ${tc.expectedType}`, () => {
                const intent = detectIntent(tc.query);
                expect(intent.type).toBe(tc.expectedType);

                if (tc.expectedState) {
                    expect(intent.filters?.state).toBe(tc.expectedState);
                }
                if (tc.expectedEventType) {
                    expect(intent.filters?.eventType).toBe(tc.expectedEventType);
                }
            });
        }
    });

    // =========================================================================
    // Drill-Down Engine Validation
    // =========================================================================

    describe('Drill-Down Engine Behavior', () => {
        it('should track context through multi-turn conversation', () => {
            const engine = new DrillDownEngine();

            // Turn 1
            engine.recordStep('Overview', { type: 'summary', filters: {}, options: {} });
            expect(engine.getContext().currentLevel).toBe(1);

            // Turn 2
            engine.recordStep('NJ ranking', {
                type: 'ranking',
                filters: { state: 'NJ' },
                options: {},
            });
            expect(engine.getContext().currentLevel).toBe(2);
            expect(engine.getContext().filters?.state).toBe('NJ');

            // Turn 3
            engine.recordStep('I-95 details', {
                type: 'detail',
                filters: { roadName: 'I-95' },
                options: {},
            });
            expect(engine.getContext().currentLevel).toBe(3);
            expect(engine.getContext().filters?.state).toBe('NJ'); // Preserved
            expect(engine.getContext().focusedEntity?.name).toBe('I-95');
        });

        it('should generate relevant suggestions at each level', () => {
            const engine = new DrillDownEngine();

            engine.recordStep('NJ ranking', {
                type: 'ranking',
                filters: { state: 'NJ' },
                options: {},
            }, {
                data: executeQuery(fixtures.events, { state: 'NJ' }) as Record<string, unknown>[],
                totalCount: 8,
                topItems: [{ id: 'I-95', name: 'I-95', value: 4 }],
            });

            const analysis = engine.analyze();
            expect(analysis.suggestions.length).toBeGreaterThan(0);

            // Should suggest exploring I-95
            const exploreI95 = analysis.suggestions.find((s) =>
                s.action.includes('I-95') || s.description.includes('I-95')
            );
            expect(exploreI95).toBeDefined();
        });
    });
});

// =============================================================================
// Scenario Summary Report
// =============================================================================

describe('Scenario Summary', () => {
    it('should have all expected scenarios loaded', () => {
        expect(scenarios.size).toBeGreaterThanOrEqual(4);

        expect(scenarios.has('001')).toBe(true);
        expect(scenarios.has('002')).toBe(true);
        expect(scenarios.has('003')).toBe(true);
        expect(scenarios.has('004')).toBe(true);
    });

    it('should have treasure hunts properly tagged', () => {
        const treasureHunts = Array.from(scenarios.values()).filter((s) =>
            s.tags.includes('treasure-hunt')
        );

        expect(treasureHunts.length).toBe(2);
        expect(treasureHunts.map((s) => s.id).sort()).toEqual(['002', '004']);
    });

    it('should log scenario coverage report', () => {
        console.log('\n=== SCENARIO COVERAGE REPORT ===\n');

        for (const [id, scenario] of scenarios) {
            const isTreasureHunt = scenario.tags.includes('treasure-hunt');
            const icon = isTreasureHunt ? '🔍' : '📋';

            console.log(`${icon} Scenario ${id}: ${scenario.name}`);
            console.log(`   Tags: ${scenario.tags.join(', ')}`);

            if (scenario.treasure) {
                console.log(`   Treasure: ${scenario.treasure.type}`);
                if (scenario.treasure.event_id) {
                    console.log(`   Target: ${scenario.treasure.event_id}`);
                }
                if (scenario.treasure.events) {
                    console.log(`   Targets: ${scenario.treasure.events.join(', ')}`);
                }
            }

            if (scenario.discovery_paths) {
                console.log(`   Discovery Paths: ${scenario.discovery_paths.length}`);
                for (const path of scenario.discovery_paths) {
                    console.log(`     - ${path.name} (${path.turns.length} turns)`);
                }
            }

            console.log('');
        }

        console.log('================================\n');
    });
});
