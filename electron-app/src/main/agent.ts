/**
 * Road Intelligence Agent
 *
 * Self-contained agent with intent parsing, data querying, and visualization rendering.
 * Provides intelligent responses with inline charts and stats.
 */

import type { Message } from './storage.js';

// =============================================================================
// Intent Detection (simplified inline version)
// =============================================================================

interface ParsedIntent {
    type: 'summary' | 'ranking' | 'detail' | 'trend' | 'hotspots' | 'overlaps';
    filters?: {
        state?: string;
        eventType?: string;
        roadName?: string;
        severity?: string;
    };
    options?: {
        groupBy?: string;
        limit?: number;
    };
}

function detectIntent(query: string): ParsedIntent {
    const lower = query.toLowerCase();

    // Detect state
    let state: string | undefined;
    if (lower.includes('new jersey') || lower.includes(' nj')) state = 'NJ';
    else if (lower.includes('new york') || lower.includes(' ny')) state = 'NY';
    else if (lower.includes('pennsylvania') || lower.includes(' pa')) state = 'PA';

    // Detect event type
    let eventType: string | undefined;
    if (lower.includes('closure')) eventType = 'closure';
    else if (lower.includes('roadwork')) eventType = 'roadwork';
    else if (lower.includes('incident')) eventType = 'incident';

    // Detect road
    let roadName: string | undefined;
    const roadMatch = query.match(/I-\d+|Route \d+/i);
    if (roadMatch) roadName = roadMatch[0].toUpperCase().replace('ROUTE', 'Route');

    // Detect intent type
    let type: ParsedIntent['type'] = 'summary';
    if (lower.includes('top') || lower.includes('ranking') || lower.includes('most')) {
        type = 'ranking';
    } else if (lower.includes('detail') || lower.includes('more about') || lower.includes('tell me about')) {
        type = 'detail';
    } else if (lower.includes('trend') || lower.includes('over time') || lower.includes('timeline')) {
        type = 'trend';
    } else if (lower.includes('hotspot') || lower.includes('cluster') || lower.includes('where')) {
        type = 'hotspots';
    } else if (lower.includes('overlap') || lower.includes('conflict') || lower.includes('concurrent')) {
        type = 'overlaps';
    } else if (lower.includes('summary') || lower.includes('overview')) {
        type = 'summary';
    }

    return {
        type,
        filters: { state, eventType, roadName },
        options: { groupBy: 'road_name', limit: 10 },
    };
}

// =============================================================================
// Drill-Down Engine (simplified inline version)
// =============================================================================

interface DrillDownStep {
    query: string;
    intent: ParsedIntent;
    level: number;
}

class DrillDownEngine {
    private steps: DrillDownStep[] = [];
    private currentFilters: Record<string, string> = {};
    private focusedEntity: { type: string; name: string } | null = null;

    recordStep(query: string, intent: ParsedIntent): void {
        // Merge filters
        if (intent.filters?.state) this.currentFilters.state = intent.filters.state;
        if (intent.filters?.roadName) {
            this.currentFilters.roadName = intent.filters.roadName;
            this.focusedEntity = { type: 'road', name: intent.filters.roadName };
        }

        const level = this.calculateLevel(intent);
        this.steps.push({ query, intent, level });
    }

    private calculateLevel(intent: ParsedIntent): number {
        switch (intent.type) {
            case 'summary': return 1;
            case 'ranking': return 2;
            case 'hotspots': return 2;
            case 'detail': return 3;
            case 'trend': return 3;
            case 'overlaps': return 4;
            default: return 1;
        }
    }

    analyze(): { currentLevel: { name: string }; suggestions: Array<{ action: string; description: string }> } {
        const level = this.steps.length > 0 ? this.steps[this.steps.length - 1].level : 1;
        const levelNames = ['Overview', 'Ranking', 'Detail', 'Insight'];

        const suggestions: Array<{ action: string; description: string }> = [];

        if (level < 4) {
            if (this.currentFilters.state && !this.currentFilters.roadName) {
                suggestions.push({ action: 'Show top roads', description: 'See which roads have most events' });
            }
            if (this.currentFilters.roadName) {
                suggestions.push({ action: 'Find overlapping events', description: 'Check for scheduling conflicts' });
                suggestions.push({ action: 'Show timeline', description: 'View events over time' });
            }
            if (!this.currentFilters.state) {
                suggestions.push({ action: 'Explore NJ', description: 'New Jersey has the most activity' });
            }
        }

        return {
            currentLevel: { name: levelNames[Math.min(level - 1, 3)] },
            suggestions,
        };
    }

    getContext(): { filters: Record<string, string>; focusedEntity: { type: string; name: string } | null; path: DrillDownStep[] } {
        return {
            filters: this.currentFilters,
            focusedEntity: this.focusedEntity,
            path: this.steps,
        };
    }

    reset(): void {
        this.steps = [];
        this.currentFilters = {};
        this.focusedEntity = null;
    }
}

// =============================================================================
// Types
// =============================================================================

export interface AgentResponse {
    text: string;
    html: string;
    artifacts: Array<{
        type: 'chart' | 'map' | 'table' | 'kpi' | 'timeline';
        data: unknown;
        html: string;
    }>;
    suggestions: string[];
    intent: ParsedIntent;
}

interface QueryResult {
    rows: Record<string, unknown>[];
    rowCount: number;
}

// =============================================================================
// Mock Data (same as test fixtures)
// =============================================================================

const ROAD_EVENTS = [
    { id: 'evt-nj-001', event_type: 'closure', road_name: 'I-95', road_class: 'interstate', state: 'NJ', county: 'Bergen', severity: 'high', lanes_affected: 2, start_time: '2024-01-15T08:00:00Z', end_time: '2024-01-17T18:00:00Z', description: 'Bridge repair work on I-95 northbound' },
    { id: 'evt-nj-002', event_type: 'roadwork', road_name: 'I-95', road_class: 'interstate', state: 'NJ', county: 'Bergen', severity: 'medium', lanes_affected: 1, start_time: '2024-01-16T06:00:00Z', end_time: '2024-01-20T20:00:00Z', description: 'Resurfacing project I-95 mile marker 115-120' },
    { id: 'evt-nj-003', event_type: 'closure', road_name: 'I-95', road_class: 'interstate', state: 'NJ', county: 'Essex', severity: 'critical', lanes_affected: 3, start_time: '2024-01-17T10:00:00Z', end_time: null, description: 'Emergency pothole repair I-95 southbound - ONGOING' },
    { id: 'evt-nj-004', event_type: 'incident', road_name: 'I-95', road_class: 'interstate', state: 'NJ', county: 'Hudson', severity: 'high', lanes_affected: 2, start_time: '2024-01-18T07:30:00Z', end_time: '2024-01-18T09:15:00Z', description: 'Multi-vehicle accident cleared' },
    { id: 'evt-nj-005', event_type: 'closure', road_name: 'I-78', road_class: 'interstate', state: 'NJ', county: 'Essex', severity: 'medium', lanes_affected: 1, start_time: '2024-01-19T11:00:00Z', end_time: '2024-01-19T15:00:00Z', description: 'Utility work on I-78 westbound' },
    { id: 'evt-nj-006', event_type: 'roadwork', road_name: 'Route 1', road_class: 'highway', state: 'NJ', county: 'Mercer', severity: 'low', lanes_affected: 1, start_time: '2024-01-20T06:00:00Z', end_time: '2024-01-25T18:00:00Z', description: 'Lane expansion project Route 1 Princeton area' },
    { id: 'evt-ny-001', event_type: 'closure', road_name: 'I-87', road_class: 'interstate', state: 'NY', county: 'Westchester', severity: 'high', lanes_affected: 2, start_time: '2024-01-15T14:00:00Z', end_time: '2024-01-15T22:00:00Z', description: 'Construction zone I-87 Tappan Zee approach' },
    { id: 'evt-ny-002', event_type: 'incident', road_name: 'I-95', road_class: 'interstate', state: 'NY', county: 'Bronx', severity: 'critical', lanes_affected: 1, start_time: '2024-01-16T16:00:00Z', end_time: '2024-01-16T17:30:00Z', description: 'Stalled vehicle blocking lane' },
    { id: 'evt-pa-001', event_type: 'roadwork', road_name: 'I-76', road_class: 'interstate', state: 'PA', county: 'Philadelphia', severity: 'medium', lanes_affected: 2, start_time: '2024-01-17T08:00:00Z', end_time: '2024-02-01T18:00:00Z', description: 'Schuylkill Expressway rehabilitation' },
    { id: 'evt-pa-002', event_type: 'closure', road_name: 'I-95', road_class: 'interstate', state: 'PA', county: 'Philadelphia', severity: 'high', lanes_affected: 3, start_time: '2024-01-18T12:00:00Z', end_time: '2024-01-18T20:00:00Z', description: 'I-95 interchange reconstruction' },
    { id: 'evt-nj-007', event_type: 'closure', road_name: 'Garden State Pkwy', road_class: 'highway', state: 'NJ', county: 'Monmouth', severity: 'medium', lanes_affected: 2, start_time: '2024-01-21T09:00:00Z', end_time: '2024-01-21T17:00:00Z', description: 'Toll plaza maintenance' },
    { id: 'evt-nj-008', event_type: 'incident', road_name: 'NJ Turnpike', road_class: 'highway', state: 'NJ', county: 'Middlesex', severity: 'low', lanes_affected: 1, start_time: '2024-01-22T15:30:00Z', end_time: '2024-01-22T16:45:00Z', description: 'Debris on roadway cleared' },
];

// =============================================================================
// Agent Class
// =============================================================================

export class RoadIntelAgent {
    private drilldownEngine: DrillDownEngine;
    private conversationHistory: Array<{ role: string; content: string }> = [];

    constructor() {
        this.drilldownEngine = new DrillDownEngine();
    }

    async processMessage(userMessage: string): Promise<AgentResponse> {
        // Add to history
        this.conversationHistory.push({ role: 'user', content: userMessage });

        // Detect intent
        const intent = detectIntent(userMessage);
        console.log('[Agent] Detected intent:', intent.type, intent.filters);

        // Execute query based on intent
        const result = this.executeQuery(intent);

        // Record in drill-down engine
        this.drilldownEngine.recordStep(userMessage, intent);

        // Generate response
        const response = this.generateResponse(intent, result);

        // Add to history
        this.conversationHistory.push({ role: 'assistant', content: response.text });

        return response;
    }

    private executeQuery(intent: ParsedIntent): QueryResult {
        let rows = [...ROAD_EVENTS];

        // Apply filters
        if (intent.filters?.state) {
            rows = rows.filter(e => e.state === intent.filters!.state);
        }
        if (intent.filters?.eventType) {
            rows = rows.filter(e => e.event_type === intent.filters!.eventType);
        }
        if (intent.filters?.roadName) {
            rows = rows.filter(e => e.road_name === intent.filters!.roadName);
        }
        if (intent.filters?.severity) {
            rows = rows.filter(e => e.severity === intent.filters!.severity);
        }

        return { rows, rowCount: rows.length };
    }

    private generateResponse(intent: ParsedIntent, result: QueryResult): AgentResponse {
        const { rows } = result;
        const analysis = this.drilldownEngine.analyze();

        // Group data for visualizations
        const byState = this.groupBy(rows, 'state');
        const byType = this.groupBy(rows, 'event_type');
        const byRoad = this.groupBy(rows, 'road_name');
        const bySeverity = this.groupBy(rows, 'severity');

        // Check for critical insights
        const ongoingCritical = rows.filter(r => r.severity === 'critical' && r.end_time === null);
        const hasOngoingCritical = ongoingCritical.length > 0;

        // Build response text
        let text = this.buildResponseText(intent, rows, {
            byState,
            byType,
            byRoad,
            bySeverity,
            ongoingCritical,
        });

        // Build HTML with embedded visualizations
        const artifacts = this.buildArtifacts(intent, rows, { byState, byType, byRoad, bySeverity });
        const suggestionStrings = analysis.suggestions.map(s => s.action);
        const html = this.buildHtml(text, artifacts, suggestionStrings, hasOngoingCritical ? ongoingCritical[0] : null);

        // Build suggestions
        const suggestions = analysis.suggestions.slice(0, 3).map(s => s.action);

        return {
            text,
            html,
            artifacts,
            suggestions,
            intent,
        };
    }

    private groupBy(rows: Record<string, unknown>[], field: string): Record<string, number> {
        const counts: Record<string, number> = {};
        for (const row of rows) {
            const key = String(row[field] ?? 'unknown');
            counts[key] = (counts[key] ?? 0) + 1;
        }
        return counts;
    }

    private buildResponseText(
        intent: ParsedIntent,
        rows: Record<string, unknown>[],
        grouped: {
            byState: Record<string, number>;
            byType: Record<string, number>;
            byRoad: Record<string, number>;
            bySeverity: Record<string, number>;
            ongoingCritical: Record<string, unknown>[];
        }
    ): string {
        const { byState, byType, byRoad, bySeverity, ongoingCritical } = grouped;
        const total = rows.length;

        let text = '';

        switch (intent.type) {
            case 'summary':
                text = `Found ${total} road events. `;
                text += `By state: ${this.formatCounts(byState)}. `;
                text += `By type: ${this.formatCounts(byType)}.`;
                break;

            case 'ranking':
                const topRoads = Object.entries(byRoad)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5);
                text = `Top roads by event count: ${topRoads.map(([r, c]) => `${r} (${c})`).join(', ')}.`;
                break;

            case 'hotspots':
                text = `Identified ${Object.keys(byState).length} states with activity. `;
                const topState = Object.entries(byState).sort((a, b) => b[1] - a[1])[0];
                if (topState) {
                    text += `${topState[0]} is the hotspot with ${topState[1]} events.`;
                }
                break;

            case 'detail':
                text = `Found ${total} events matching your criteria. `;
                if (intent.filters?.roadName) {
                    text += `${intent.filters.roadName} has ${this.formatCounts(byType)} and ${this.formatCounts(bySeverity)} severity breakdown.`;
                }
                break;

            case 'trend':
                text = `Showing trend data for ${total} events over time.`;
                break;

            case 'overlaps':
                text = `Analyzing ${total} events for temporal overlaps.`;
                break;

            default:
                text = `Found ${total} events.`;
        }

        // Add critical warning if applicable
        if (ongoingCritical.length > 0) {
            text += ` ⚠️ ALERT: ${ongoingCritical.length} critical event(s) still ongoing!`;
        }

        return text;
    }

    private formatCounts(counts: Record<string, number>): string {
        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');
    }

    private buildArtifacts(
        intent: ParsedIntent,
        rows: Record<string, unknown>[],
        grouped: {
            byState: Record<string, number>;
            byType: Record<string, number>;
            byRoad: Record<string, number>;
            bySeverity: Record<string, number>;
        }
    ): Array<{ type: 'chart' | 'table' | 'kpi' | 'timeline' | 'map'; data: unknown; html: string }> {
        const artifacts: Array<{ type: 'chart' | 'table' | 'kpi' | 'timeline' | 'map'; data: unknown; html: string }> = [];

        // Always add KPIs
        artifacts.push({
            type: 'kpi',
            data: {
                total: rows.length,
                critical: rows.filter(r => r.severity === 'critical').length,
                ongoing: rows.filter(r => r.end_time === null).length,
            },
            html: this.renderKPIs(rows),
        });

        // Add chart based on intent
        if (intent.type === 'ranking' || intent.type === 'summary') {
            artifacts.push({
                type: 'chart',
                data: grouped.byRoad,
                html: this.renderBarChart('Events by Road', grouped.byRoad),
            });
        }

        if (Object.keys(grouped.byState).length > 1) {
            artifacts.push({
                type: 'chart',
                data: grouped.byState,
                html: this.renderBarChart('Events by State', grouped.byState),
            });
        }

        // Add type breakdown as pie-like display
        artifacts.push({
            type: 'chart',
            data: grouped.byType,
            html: this.renderTypeBreakdown(grouped.byType),
        });

        // Add severity chart
        artifacts.push({
            type: 'chart',
            data: grouped.bySeverity,
            html: this.renderSeverityChart(grouped.bySeverity),
        });

        // Add table for detail view
        if (intent.type === 'detail' || rows.length <= 10) {
            artifacts.push({
                type: 'table',
                data: rows,
                html: this.renderTable(rows.slice(0, 10)),
            });
        }

        return artifacts;
    }

    private renderKPIs(rows: Record<string, unknown>[]): string {
        const total = rows.length;
        const critical = rows.filter(r => r.severity === 'critical').length;
        const ongoing = rows.filter(r => r.end_time === null).length;
        const closures = rows.filter(r => r.event_type === 'closure').length;

        return `
            <div class="ri-kpi-grid">
                <div class="ri-kpi">
                    <span class="ri-kpi-value">${total}</span>
                    <span class="ri-kpi-label">Total Events</span>
                </div>
                <div class="ri-kpi ri-kpi-danger">
                    <span class="ri-kpi-value">${critical}</span>
                    <span class="ri-kpi-label">Critical</span>
                </div>
                <div class="ri-kpi ri-kpi-warning">
                    <span class="ri-kpi-value">${ongoing}</span>
                    <span class="ri-kpi-label">Ongoing</span>
                </div>
                <div class="ri-kpi">
                    <span class="ri-kpi-value">${closures}</span>
                    <span class="ri-kpi-label">Closures</span>
                </div>
            </div>
        `;
    }

    private renderBarChart(title: string, data: Record<string, number>): string {
        const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 8);
        const max = Math.max(...entries.map(e => e[1]));

        const bars = entries.map(([label, value]) => {
            const width = (value / max) * 100;
            return `
                <div class="ri-bar-row">
                    <span class="ri-bar-label">${this.escapeHtml(label)}</span>
                    <div class="ri-bar-container">
                        <div class="ri-bar" style="width: ${width}%"></div>
                        <span class="ri-bar-value">${value}</span>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="ri-chart ri-bar-chart">
                <h4 class="ri-chart-title">${this.escapeHtml(title)}</h4>
                <div class="ri-bar-rows">${bars}</div>
            </div>
        `;
    }

    private renderTypeBreakdown(data: Record<string, number>): string {
        const total = Object.values(data).reduce((a, b) => a + b, 0);
        const colors: Record<string, string> = {
            closure: '#e74c3c',
            roadwork: '#f39c12',
            incident: '#9b59b6',
        };

        const segments = Object.entries(data).map(([type, count]) => {
            const pct = Math.round((count / total) * 100);
            const color = colors[type] || '#3498db';
            return `
                <div class="ri-type-segment">
                    <div class="ri-type-color" style="background: ${color}"></div>
                    <span class="ri-type-label">${type}</span>
                    <span class="ri-type-count">${count} (${pct}%)</span>
                </div>
            `;
        }).join('');

        return `
            <div class="ri-chart ri-type-chart">
                <h4 class="ri-chart-title">Event Types</h4>
                <div class="ri-type-segments">${segments}</div>
            </div>
        `;
    }

    private renderSeverityChart(data: Record<string, number>): string {
        const order = ['critical', 'high', 'medium', 'low'];
        const colors: Record<string, string> = {
            critical: '#c0392b',
            high: '#e74c3c',
            medium: '#f39c12',
            low: '#27ae60',
        };

        const bars = order
            .filter(s => data[s])
            .map(severity => {
                const count = data[severity] || 0;
                const color = colors[severity];
                return `
                    <div class="ri-severity-bar">
                        <span class="ri-severity-label">${severity}</span>
                        <div class="ri-severity-fill" style="background: ${color}; width: ${count * 20}px"></div>
                        <span class="ri-severity-count">${count}</span>
                    </div>
                `;
            }).join('');

        return `
            <div class="ri-chart ri-severity-chart">
                <h4 class="ri-chart-title">Severity Breakdown</h4>
                <div class="ri-severity-bars">${bars}</div>
            </div>
        `;
    }

    private renderTable(rows: Record<string, unknown>[]): string {
        if (rows.length === 0) return '<p>No data to display.</p>';

        const headers = ['Road', 'Type', 'State', 'County', 'Severity', 'Status'];
        const headerRow = headers.map(h => `<th>${h}</th>`).join('');

        const bodyRows = rows.map(row => {
            const status = row.end_time === null ? '🔴 Ongoing' : '✅ Resolved';
            return `
                <tr>
                    <td><strong>${this.escapeHtml(String(row.road_name))}</strong></td>
                    <td>${this.escapeHtml(String(row.event_type))}</td>
                    <td>${this.escapeHtml(String(row.state))}</td>
                    <td>${this.escapeHtml(String(row.county))}</td>
                    <td class="ri-severity-${row.severity}">${row.severity}</td>
                    <td>${status}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="ri-table-container">
                <table class="ri-table">
                    <thead><tr>${headerRow}</tr></thead>
                    <tbody>${bodyRows}</tbody>
                </table>
            </div>
        `;
    }

    private buildHtml(
        text: string,
        artifacts: Array<{ type: string; html: string }>,
        suggestions: string[],
        criticalEvent: Record<string, unknown> | null
    ): string {
        let html = `<div class="ri-response">`;

        // Critical alert
        if (criticalEvent) {
            html += `
                <div class="ri-alert ri-alert-critical">
                    <strong>⚠️ Critical Alert:</strong> ${this.escapeHtml(String(criticalEvent.description))}
                    <br><small>${criticalEvent.road_name} in ${criticalEvent.county}, ${criticalEvent.state} - Started ${this.formatDate(String(criticalEvent.start_time))}</small>
                </div>
            `;
        }

        // Main text
        html += `<p class="ri-response-text">${this.escapeHtml(text)}</p>`;

        // Artifacts (visualizations)
        html += `<div class="ri-artifacts">`;
        for (const artifact of artifacts) {
            html += artifact.html;
        }
        html += `</div>`;

        // Suggestions
        if (suggestions.length > 0) {
            html += `
                <div class="ri-suggestions-inline">
                    <span class="ri-suggestions-label">Try:</span>
                    ${suggestions.map(s => `<button class="ri-suggestion-btn" data-query="${this.escapeHtml(s)}">${this.escapeHtml(s)}</button>`).join('')}
                </div>
            `;
        }

        html += `</div>`;
        return html;
    }

    private formatDate(isoString: string): string {
        return new Date(isoString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    private escapeHtml(text: string): string {
        const map: Record<string, string> = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    getMemory(): { summary: string; messages: Message[] } {
        const context = this.drilldownEngine.getContext();
        const analysis = this.drilldownEngine.analyze();

        let summary = `Drill-down level: ${analysis.currentLevel.name}. `;
        if (context.focusedEntity) {
            summary += `Currently focused on ${context.focusedEntity.type}: ${context.focusedEntity.name}. `;
        }
        if (context.filters?.state) {
            summary += `Filtered to state: ${context.filters.state}. `;
        }
        summary += `${context.path.length} queries in this session.`;

        return {
            summary,
            messages: this.conversationHistory.map((m, i) => ({
                id: `mem-${i}`,
                role: m.role as 'user' | 'assistant',
                content: m.content,
                timestamp: new Date().toISOString(),
            })),
        };
    }

    reset(): void {
        this.drilldownEngine.reset();
        this.conversationHistory = [];
    }
}

// Export singleton
export const agent = new RoadIntelAgent();
