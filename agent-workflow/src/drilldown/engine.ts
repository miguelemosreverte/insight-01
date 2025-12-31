/**
 * Drill-Down Engine for Road Intelligence Platform
 *
 * Implements recursive drill-down from broad overviews to specific details.
 * Tracks context across queries and suggests next-level explorations.
 */

import type { ParsedIntent, BuiltQuery } from '../query/builder.js';
import { createQueryBuilder } from '../query/builder.js';

// =============================================================================
// Types
// =============================================================================

export interface DrillDownLevel {
    level: number;
    name: string;
    description: string;
    suggestedVisualization: 'chart' | 'map' | 'timeline' | 'kpi' | 'table';
}

export interface DrillDownContext {
    currentLevel: number;
    path: DrillDownStep[];
    focusedEntity?: {
        type: 'road' | 'state' | 'county' | 'event' | 'region';
        id: string;
        name: string;
    };
    filters: ParsedIntent['filters'];
}

export interface DrillDownStep {
    level: number;
    query: string;
    intent: ParsedIntent;
    result?: DrillDownResult;
    timestamp: Date;
}

export interface DrillDownResult {
    data: Record<string, unknown>[];
    totalCount: number;
    topItems?: Array<{
        id: string;
        name: string;
        value: number;
    }>;
}

export interface DrillDownSuggestion {
    action: string;
    description: string;
    intent: ParsedIntent;
    priority: number;
}

export interface DrillDownAnalysis {
    currentLevel: DrillDownLevel;
    context: DrillDownContext;
    suggestions: DrillDownSuggestion[];
    proactiveInsights: string[];
}

// =============================================================================
// Constants
// =============================================================================

export const DRILL_DOWN_LEVELS: DrillDownLevel[] = [
    {
        level: 1,
        name: 'Overview',
        description: 'Geographic clustering and broad patterns',
        suggestedVisualization: 'map',
    },
    {
        level: 2,
        name: 'Ranking',
        description: 'Top N items by metric with IDs for drill-down',
        suggestedVisualization: 'chart',
    },
    {
        level: 3,
        name: 'Detail',
        description: 'Specific item timeline and full details',
        suggestedVisualization: 'timeline',
    },
    {
        level: 4,
        name: 'Insight',
        description: 'Patterns, anomalies, and proactive analysis',
        suggestedVisualization: 'table',
    },
];

// =============================================================================
// DrillDown Engine Class
// =============================================================================

export class DrillDownEngine {
    private context: DrillDownContext;
    private queryBuilder = createQueryBuilder();

    constructor() {
        this.context = {
            currentLevel: 0,
            path: [],
            filters: {},
        };
    }

    /**
     * Get the current drill-down context
     */
    getContext(): DrillDownContext {
        return { ...this.context };
    }

    /**
     * Reset the drill-down context
     */
    reset(): void {
        this.context = {
            currentLevel: 0,
            path: [],
            filters: {},
        };
    }

    /**
     * Record a query step and update context
     */
    recordStep(query: string, intent: ParsedIntent, result?: DrillDownResult): void {
        const level = this.inferLevel(intent);

        const step: DrillDownStep = {
            level,
            query,
            intent,
            result,
            timestamp: new Date(),
        };

        this.context.path.push(step);
        this.context.currentLevel = level;

        // Update filters based on intent
        this.context.filters = {
            ...this.context.filters,
            ...intent.filters,
        };

        // Update focused entity
        if (intent.filters.roadName) {
            this.context.focusedEntity = {
                type: 'road',
                id: intent.filters.roadName,
                name: intent.filters.roadName,
            };
        } else if (intent.targetId) {
            this.context.focusedEntity = {
                type: 'event',
                id: intent.targetId,
                name: intent.targetId,
            };
        }

        // Extract top items from result for suggestions
        if (result?.topItems) {
            // Store for later use in suggestions
        }
    }

    /**
     * Infer the drill-down level from intent type
     */
    private inferLevel(intent: ParsedIntent): number {
        switch (intent.type) {
            case 'hotspots':
            case 'summary':
                return 1;
            case 'ranking':
                return 2;
            case 'detail':
            case 'trend':
                return 3;
            case 'overlaps':
                return 4;
            default:
                return 2;
        }
    }

    /**
     * Analyze current state and generate drill-down suggestions
     */
    analyze(): DrillDownAnalysis {
        const currentLevel = DRILL_DOWN_LEVELS[Math.min(this.context.currentLevel, 3)] ?? DRILL_DOWN_LEVELS[0];
        const suggestions = this.generateSuggestions();
        const proactiveInsights = this.generateProactiveInsights();

        return {
            currentLevel,
            context: this.getContext(),
            suggestions,
            proactiveInsights,
        };
    }

    /**
     * Generate drill-down suggestions based on current context
     */
    private generateSuggestions(): DrillDownSuggestion[] {
        const suggestions: DrillDownSuggestion[] = [];
        const { currentLevel, filters, focusedEntity, path } = this.context;

        // Get the last result for context
        const lastResult = path.length > 0 ? path[path.length - 1].result : undefined;

        // Level 1 -> Level 2: Overview to Ranking
        if (currentLevel <= 1) {
            suggestions.push({
                action: 'Show ranking',
                description: 'See the top roads/areas by event count',
                intent: {
                    type: 'ranking',
                    filters: { ...filters },
                    options: { groupBy: 'road', metric: 'count', limit: 10 },
                },
                priority: 1,
            });

            if (filters.state) {
                suggestions.push({
                    action: 'Show by county',
                    description: `Break down events by county in ${filters.state}`,
                    intent: {
                        type: 'ranking',
                        filters: { ...filters },
                        options: { groupBy: 'county', metric: 'count', limit: 10 },
                    },
                    priority: 2,
                });
            }
        }

        // Level 2 -> Level 3: Ranking to Detail
        if (currentLevel === 2 && focusedEntity?.type === 'road') {
            suggestions.push({
                action: `Details for ${focusedEntity.name}`,
                description: `Show all events on ${focusedEntity.name}`,
                intent: {
                    type: 'detail',
                    filters: {
                        ...filters,
                        roadName: focusedEntity.name,
                    },
                    options: { limit: 50 },
                },
                priority: 1,
            });

            suggestions.push({
                action: `Timeline for ${focusedEntity.name}`,
                description: `Show event timeline for ${focusedEntity.name}`,
                intent: {
                    type: 'trend',
                    filters: {
                        ...filters,
                        roadName: focusedEntity.name,
                    },
                    options: { timeBucket: 'day', limit: 30 },
                },
                priority: 2,
            });
        }

        // If we have ranking results, suggest drilling into top items
        if (lastResult?.topItems && lastResult.topItems.length > 0) {
            const topItem = lastResult.topItems[0];
            suggestions.push({
                action: `Explore ${topItem.name}`,
                description: `This is the top item with ${topItem.value} events`,
                intent: {
                    type: 'detail',
                    filters: {
                        ...filters,
                        roadName: topItem.name,
                    },
                    options: { limit: 50 },
                },
                priority: 1,
            });
        }

        // Level 3 -> Level 4: Detail to Insight
        if (currentLevel >= 3) {
            suggestions.push({
                action: 'Find overlapping events',
                description: 'Identify events that conflict in time',
                intent: {
                    type: 'overlaps',
                    filters: { ...filters },
                    options: { limit: 20 },
                },
                priority: 2,
            });

            suggestions.push({
                action: 'Show severity breakdown',
                description: 'Analyze events by severity level',
                intent: {
                    type: 'ranking',
                    filters: { ...filters },
                    options: { groupBy: 'road', metric: 'severity', limit: 10 },
                },
                priority: 3,
            });
        }

        // Always offer to broaden scope
        if (filters.state && currentLevel >= 2) {
            suggestions.push({
                action: 'Compare with other states',
                description: 'See how this compares nationally',
                intent: {
                    type: 'ranking',
                    filters: { eventType: filters.eventType },
                    options: { groupBy: 'state', metric: 'count', limit: 10 },
                },
                priority: 4,
            });
        }

        // Sort by priority
        return suggestions.sort((a, b) => a.priority - b.priority);
    }

    /**
     * Generate proactive insights based on analysis
     */
    private generateProactiveInsights(): string[] {
        const insights: string[] = [];
        const { path, focusedEntity, filters } = this.context;

        if (path.length === 0) {
            return insights;
        }

        const lastStep = path[path.length - 1];
        const lastResult = lastStep.result;

        if (!lastResult) {
            return insights;
        }

        // Insight: High concentration
        if (lastResult.topItems && lastResult.topItems.length >= 2) {
            const top = lastResult.topItems[0];
            const second = lastResult.topItems[1];
            const ratio = top.value / (second.value || 1);

            if (ratio > 2) {
                insights.push(
                    `${top.name} has significantly more events than other ${filters.eventType ?? 'items'} (${ratio.toFixed(1)}x the second highest)`
                );
            }
        }

        // Insight: Total count context
        if (lastResult.totalCount > 100) {
            insights.push(
                `There are ${lastResult.totalCount} total events in this dataset. Consider filtering by event type or region.`
            );
        }

        // Insight: Focused entity
        if (focusedEntity) {
            insights.push(
                `Currently focused on ${focusedEntity.type}: ${focusedEntity.name}. You can drill deeper or explore related items.`
            );
        }

        return insights;
    }

    /**
     * Generate the next query based on current context
     */
    suggestNextQuery(): BuiltQuery | null {
        const analysis = this.analyze();

        if (analysis.suggestions.length === 0) {
            return null;
        }

        const topSuggestion = analysis.suggestions[0];
        return this.queryBuilder.build(topSuggestion.intent);
    }

    /**
     * Build a drill-down query for a specific item from results
     */
    buildDrillDownQuery(item: { type: 'road' | 'state' | 'county' | 'event'; id: string; name: string }): BuiltQuery {
        const { filters } = this.context;

        let intent: ParsedIntent;

        switch (item.type) {
            case 'road':
                intent = {
                    type: 'detail',
                    filters: {
                        ...filters,
                        roadName: item.name,
                    },
                    options: { limit: 50 },
                };
                break;

            case 'state':
                intent = {
                    type: 'ranking',
                    filters: {
                        ...filters,
                        state: item.id,
                    },
                    options: { groupBy: 'road', metric: 'count', limit: 10 },
                };
                break;

            case 'county':
                intent = {
                    type: 'ranking',
                    filters: {
                        ...filters,
                        county: item.name,
                    },
                    options: { groupBy: 'road', metric: 'count', limit: 10 },
                };
                break;

            case 'event':
                intent = {
                    type: 'detail',
                    filters,
                    options: {},
                    targetId: item.id,
                };
                break;

            default:
                throw new Error(`Unknown item type: ${item.type}`);
        }

        // Update context
        this.context.focusedEntity = item;

        return this.queryBuilder.build(intent);
    }

    /**
     * Check if we should offer proactive drill-down
     */
    shouldOfferDrillDown(resultCount: number): boolean {
        // Offer drill-down if we have a reasonable number of results
        // and haven't drilled down too deep
        return resultCount > 0 && resultCount <= 100 && this.context.currentLevel < 4;
    }

    /**
     * Format drill-down options as a user-facing message
     */
    formatDrillDownOptions(): string {
        const analysis = this.analyze();

        if (analysis.suggestions.length === 0) {
            return 'No further drill-down options available.';
        }

        const lines = ['You can explore further:', ''];

        for (const suggestion of analysis.suggestions.slice(0, 3)) {
            lines.push(`- ${suggestion.action}: ${suggestion.description}`);
        }

        if (analysis.proactiveInsights.length > 0) {
            lines.push('', 'Observations:', '');
            for (const insight of analysis.proactiveInsights) {
                lines.push(`- ${insight}`);
            }
        }

        return lines.join('\n');
    }
}

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Create a new drill-down engine
 */
export function createDrillDownEngine(): DrillDownEngine {
    return new DrillDownEngine();
}

/**
 * Single-shot analysis without persistent context
 */
export function analyzeDrillDownOptions(
    intent: ParsedIntent,
    result?: DrillDownResult
): DrillDownAnalysis {
    const engine = new DrillDownEngine();
    engine.recordStep('', intent, result);
    return engine.analyze();
}
