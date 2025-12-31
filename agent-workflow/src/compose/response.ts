/**
 * Response Composer for Road Intelligence Platform
 *
 * Composes HTML + narrative responses from query results and visualizations.
 * Combines data, visualizations, and natural language narrative.
 */

import type { RenderSpec, ChartSpec, MapSpec, TimelineSpec, KpiSpec, TableSpec } from '../../../shared/types.js';
import type { DrillDownSuggestion, DrillDownAnalysis } from '../drilldown/engine.js';
import type { ParsedIntent } from '../query/builder.js';

// =============================================================================
// Types
// =============================================================================

export interface ComposedResponse {
    html: string;
    narrative: string;
    visualizations: VisualizationBlock[];
    drillDownOptions?: DrillDownOption[];
    metadata: ResponseMetadata;
}

export interface VisualizationBlock {
    type: 'chart' | 'map' | 'timeline' | 'kpi' | 'table';
    title: string;
    html: string;
    spec: RenderSpec;
}

export interface DrillDownOption {
    label: string;
    description: string;
    action: string;
}

export interface ResponseMetadata {
    query: string;
    intent: ParsedIntent;
    queryTimeMs: number;
    totalRecords: number;
    generatedAt: string;
}

export interface ComposeOptions {
    includeNarrative?: boolean;
    includeDrillDown?: boolean;
    includeMetadata?: boolean;
    theme?: 'light' | 'dark';
    maxNarrativeLength?: number;
}

// =============================================================================
// Response Composer Class
// =============================================================================

export class ResponseComposer {
    private options: Required<ComposeOptions>;

    constructor(options?: ComposeOptions) {
        this.options = {
            includeNarrative: true,
            includeDrillDown: true,
            includeMetadata: true,
            theme: 'light',
            maxNarrativeLength: 500,
            ...options,
        };
    }

    /**
     * Compose a complete response from query results
     */
    compose(params: {
        query: string;
        intent: ParsedIntent;
        data: Record<string, unknown>[];
        specs: RenderSpec[];
        analysis?: DrillDownAnalysis;
        queryTimeMs?: number;
    }): ComposedResponse {
        const { query, intent, data, specs, analysis, queryTimeMs = 0 } = params;

        // Generate narrative
        const narrative = this.options.includeNarrative
            ? this.generateNarrative(intent, data, analysis)
            : '';

        // Build visualization blocks
        const visualizations = specs.map((spec) => this.buildVisualizationBlock(spec));

        // Build drill-down options
        const drillDownOptions = this.options.includeDrillDown && analysis
            ? this.buildDrillDownOptions(analysis.suggestions)
            : undefined;

        // Build metadata
        const metadata: ResponseMetadata = {
            query,
            intent,
            queryTimeMs,
            totalRecords: data.length,
            generatedAt: new Date().toISOString(),
        };

        // Compose full HTML
        const html = this.composeHtml(narrative, visualizations, drillDownOptions, metadata);

        return {
            html,
            narrative,
            visualizations,
            drillDownOptions,
            metadata,
        };
    }

    /**
     * Generate a natural language narrative from results
     */
    generateNarrative(
        intent: ParsedIntent,
        data: Record<string, unknown>[],
        analysis?: DrillDownAnalysis
    ): string {
        const parts: string[] = [];

        // Opening based on query type
        parts.push(this.generateOpening(intent, data.length));

        // Key findings
        if (data.length > 0) {
            parts.push(this.generateFindings(intent, data));
        }

        // Proactive insights from analysis
        if (analysis?.proactiveInsights && analysis.proactiveInsights.length > 0) {
            parts.push(this.generateInsights(analysis.proactiveInsights));
        }

        // Next steps suggestion
        if (this.options.includeDrillDown && analysis?.suggestions && analysis.suggestions.length > 0) {
            parts.push(this.generateNextSteps(analysis.suggestions));
        }

        const fullNarrative = parts.join('\n\n');

        // Truncate if needed
        if (fullNarrative.length > this.options.maxNarrativeLength) {
            return fullNarrative.substring(0, this.options.maxNarrativeLength - 3) + '...';
        }

        return fullNarrative;
    }

    /**
     * Generate opening sentence based on intent
     */
    private generateOpening(intent: ParsedIntent, resultCount: number): string {
        const statePhrase = intent.filters.state ? ` in ${intent.filters.state}` : '';
        const eventPhrase = intent.filters.eventType
            ? ` ${intent.filters.eventType}s`
            : ' road events';

        switch (intent.type) {
            case 'ranking':
                return `I found ${resultCount}${eventPhrase}${statePhrase} and ranked them for you.`;

            case 'hotspots':
                return `I identified ${resultCount} geographic clusters with${eventPhrase}${statePhrase}.`;

            case 'trend':
                return `Here's the trend of${eventPhrase}${statePhrase} over time.`;

            case 'summary':
                return `Here's a summary of${eventPhrase}${statePhrase}.`;

            case 'overlaps':
                return `I found ${resultCount} overlapping events${statePhrase}.`;

            case 'detail':
                if (intent.filters.roadName) {
                    return `Here are the details for ${intent.filters.roadName}${statePhrase}.`;
                }
                return `Here are the event details${statePhrase}.`;

            default:
                return `I found ${resultCount} results${statePhrase}.`;
        }
    }

    /**
     * Generate key findings from data
     */
    private generateFindings(intent: ParsedIntent, data: Record<string, unknown>[]): string {
        if (data.length === 0) return '';

        const findings: string[] = [];

        // For ranking queries, highlight top items
        if (intent.type === 'ranking' && data.length > 0) {
            const topItem = data[0];
            const groupKey = topItem['road_name'] ?? topItem['group_key'] ?? topItem['county'] ?? 'Unknown';
            const count = topItem['event_count'] ?? topItem['total_events'] ?? 0;

            findings.push(`${groupKey} leads with ${count} events.`);

            if (data.length >= 3) {
                const top3 = data.slice(0, 3).map((d) =>
                    d['road_name'] ?? d['group_key'] ?? d['county'] ?? 'Unknown'
                );
                findings.push(`The top 3 are: ${top3.join(', ')}.`);
            }
        }

        // For hotspots, describe clusters
        if (intent.type === 'hotspots' && data.length > 0) {
            const topCluster = data[0];
            const count = topCluster['event_count'] ?? 0;
            const roads = topCluster['unique_roads'] ?? 0;

            findings.push(`The hottest area has ${count} events across ${roads} roads.`);
        }

        // For overlaps, describe the conflicts
        if (intent.type === 'overlaps' && data.length > 0) {
            findings.push(`These events overlap in time and may cause traffic conflicts.`);
        }

        return findings.join(' ');
    }

    /**
     * Generate insights section
     */
    private generateInsights(insights: string[]): string {
        if (insights.length === 0) return '';

        const lines = ['**Key observations:**'];
        for (const insight of insights.slice(0, 3)) {
            lines.push(`- ${insight}`);
        }

        return lines.join('\n');
    }

    /**
     * Generate next steps suggestion
     */
    private generateNextSteps(suggestions: DrillDownSuggestion[]): string {
        if (suggestions.length === 0) return '';

        const top = suggestions[0];
        return `Would you like to ${top.action.toLowerCase()}? ${top.description}`;
    }

    /**
     * Build a visualization block from a RenderSpec
     */
    private buildVisualizationBlock(spec: RenderSpec): VisualizationBlock {
        const title = spec.meta.title ?? this.getTitleForType(spec.type);

        // Generate placeholder HTML (will be replaced by ui-components)
        const html = this.generatePlaceholderHtml(spec, title);

        return {
            type: spec.type,
            title,
            html,
            spec,
        };
    }

    /**
     * Get default title for visualization type
     */
    private getTitleForType(type: RenderSpec['type']): string {
        switch (type) {
            case 'chart':
                return 'Road Events Chart';
            case 'map':
                return 'Event Locations';
            case 'timeline':
                return 'Event Timeline';
            case 'kpi':
                return 'Key Metric';
            case 'table':
                return 'Event Data';
            default:
                return 'Visualization';
        }
    }

    /**
     * Generate placeholder HTML for visualization
     * This will be replaced by ui-components integration
     */
    private generatePlaceholderHtml(spec: RenderSpec, title: string): string {
        const theme = this.options.theme;
        const bgColor = theme === 'dark' ? '#1f2937' : '#ffffff';
        const textColor = theme === 'dark' ? '#f3f4f6' : '#111827';
        const borderColor = theme === 'dark' ? '#374151' : '#e5e7eb';

        return `
<div class="ri-visualization ri-${spec.type}" style="
    background: ${bgColor};
    color: ${textColor};
    border: 1px solid ${borderColor};
    border-radius: 8px;
    padding: 1rem;
    margin: 1rem 0;
">
    <h3 style="margin: 0 0 1rem; font-size: 1.125rem;">${title}</h3>
    <div class="ri-content" data-type="${spec.type}" data-spec='${JSON.stringify(spec)}'>
        <!-- Visualization will be rendered here by ui-components -->
        <div class="ri-placeholder" style="
            background: ${theme === 'dark' ? '#374151' : '#f3f4f6'};
            padding: 2rem;
            text-align: center;
            border-radius: 4px;
        ">
            ${this.getPlaceholderContent(spec)}
        </div>
    </div>
    <div class="ri-meta" style="font-size: 0.875rem; color: ${theme === 'dark' ? '#9ca3af' : '#6b7280'}; margin-top: 0.5rem;">
        ${spec.meta.totalRecords} records | ${spec.meta.queryTimeMs}ms
    </div>
</div>
`.trim();
    }

    /**
     * Get placeholder content based on visualization type
     */
    private getPlaceholderContent(spec: RenderSpec): string {
        switch (spec.type) {
            case 'chart': {
                const chartData = spec.data as ChartSpec;
                return `[${chartData.chartType.toUpperCase()} CHART: ${chartData.labels?.length ?? 0} data points]`;
            }
            case 'map': {
                const mapData = spec.data as MapSpec;
                return `[MAP: ${mapData.layers?.length ?? 0} layers]`;
            }
            case 'timeline': {
                const timelineData = spec.data as TimelineSpec;
                return `[TIMELINE: ${timelineData.events?.length ?? 0} events]`;
            }
            case 'kpi': {
                const kpiData = spec.data as KpiSpec;
                return `<strong style="font-size: 2rem;">${kpiData.value}</strong><br>${kpiData.label}`;
            }
            case 'table': {
                const tableData = spec.data as TableSpec;
                return `[TABLE: ${tableData.rows?.length ?? 0} rows, ${tableData.columns?.length ?? 0} columns]`;
            }
            default:
                return '[Visualization]';
        }
    }

    /**
     * Build drill-down options for the response
     */
    private buildDrillDownOptions(suggestions: DrillDownSuggestion[]): DrillDownOption[] {
        return suggestions.slice(0, 5).map((s) => ({
            label: s.action,
            description: s.description,
            action: JSON.stringify(s.intent),
        }));
    }

    /**
     * Compose the full HTML response
     */
    private composeHtml(
        narrative: string,
        visualizations: VisualizationBlock[],
        drillDownOptions?: DrillDownOption[],
        metadata?: ResponseMetadata
    ): string {
        const theme = this.options.theme;
        const bgColor = theme === 'dark' ? '#111827' : '#f9fafb';
        const textColor = theme === 'dark' ? '#f3f4f6' : '#111827';

        const sections: string[] = [];

        // Narrative section
        if (narrative) {
            sections.push(`
<div class="ri-narrative" style="
    padding: 1rem;
    background: ${theme === 'dark' ? '#1f2937' : '#ffffff'};
    border-radius: 8px;
    margin-bottom: 1rem;
    line-height: 1.6;
">
    ${this.markdownToHtml(narrative)}
</div>
            `.trim());
        }

        // Visualizations
        for (const viz of visualizations) {
            sections.push(viz.html);
        }

        // Drill-down options
        if (drillDownOptions && drillDownOptions.length > 0) {
            sections.push(this.buildDrillDownHtml(drillDownOptions));
        }

        // Metadata footer
        if (this.options.includeMetadata && metadata) {
            sections.push(this.buildMetadataHtml(metadata));
        }

        return `
<div class="ri-response ri-theme-${theme}" style="
    font-family: system-ui, -apple-system, sans-serif;
    background: ${bgColor};
    color: ${textColor};
    padding: 1rem;
    max-width: 900px;
">
    ${sections.join('\n')}
</div>
        `.trim();
    }

    /**
     * Convert simple markdown to HTML
     */
    private markdownToHtml(markdown: string): string {
        return markdown
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/\n- /g, '\n<li>')
            .replace(/\n\n/g, '</p><p>')
            .replace(/<li>(.+?)(<li>|<\/p>|$)/g, '<ul><li>$1</li></ul>$2')
            .replace(/^/, '<p>')
            .replace(/$/, '</p>');
    }

    /**
     * Build HTML for drill-down options
     */
    private buildDrillDownHtml(options: DrillDownOption[]): string {
        const theme = this.options.theme;
        const buttonBg = theme === 'dark' ? '#3b82f6' : '#2563eb';

        const buttons = options.map((opt) => `
            <button
                class="ri-drilldown-btn"
                data-action='${opt.action}'
                style="
                    background: ${buttonBg};
                    color: white;
                    border: none;
                    padding: 0.5rem 1rem;
                    border-radius: 4px;
                    cursor: pointer;
                    margin-right: 0.5rem;
                    margin-bottom: 0.5rem;
                "
                title="${opt.description}"
            >
                ${opt.label}
            </button>
        `).join('');

        return `
<div class="ri-drilldown" style="
    padding: 1rem;
    background: ${theme === 'dark' ? '#1f2937' : '#ffffff'};
    border-radius: 8px;
    margin-top: 1rem;
">
    <h4 style="margin: 0 0 0.5rem; font-size: 0.875rem; color: ${theme === 'dark' ? '#9ca3af' : '#6b7280'};">
        Explore further:
    </h4>
    <div class="ri-drilldown-buttons">
        ${buttons}
    </div>
</div>
        `.trim();
    }

    /**
     * Build HTML for metadata footer
     */
    private buildMetadataHtml(metadata: ResponseMetadata): string {
        const theme = this.options.theme;
        const color = theme === 'dark' ? '#6b7280' : '#9ca3af';

        return `
<div class="ri-metadata" style="
    font-size: 0.75rem;
    color: ${color};
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid ${theme === 'dark' ? '#374151' : '#e5e7eb'};
">
    Query: "${metadata.query}" | ${metadata.totalRecords} records | ${metadata.queryTimeMs}ms |
    Generated: ${new Date(metadata.generatedAt).toLocaleString()}
</div>
        `.trim();
    }
}

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Create a response composer with options
 */
export function createResponseComposer(options?: ComposeOptions): ResponseComposer {
    return new ResponseComposer(options);
}

/**
 * Quick compose function
 */
export function composeResponse(params: {
    query: string;
    intent: ParsedIntent;
    data: Record<string, unknown>[];
    specs: RenderSpec[];
    analysis?: DrillDownAnalysis;
    options?: ComposeOptions;
}): ComposedResponse {
    const composer = new ResponseComposer(params.options);
    return composer.compose(params);
}

/**
 * Generate just the narrative portion
 */
export function generateNarrative(
    intent: ParsedIntent,
    data: Record<string, unknown>[],
    analysis?: DrillDownAnalysis
): string {
    const composer = new ResponseComposer();
    return composer.generateNarrative(intent, data, analysis);
}
