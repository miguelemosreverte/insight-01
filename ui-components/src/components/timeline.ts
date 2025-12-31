/**
 * Road Intelligence Platform - Timeline Component
 * Gantt-style timeline visualization for road events
 */

import type { TimelineSpec, TimelineEvent, TimelineGroup } from '../types';
import { escapeHtml, generateId } from '../render';

// =============================================================================
// Timeline Rendering
// =============================================================================

/**
 * Render a timeline to HTML string
 */
export function renderTimelineToHtml(spec: TimelineSpec, timelineId?: string): string {
    const id = timelineId || generateId('timeline');

    const timeRange = parseTimeRange(spec.timeRange);
    const headerHtml = renderTimelineHeader(timeRange);
    const bodyHtml = renderTimelineBody(spec.events, spec.groups, timeRange, id);

    return `<div class="ri-timeline" id="${escapeHtml(id)}">
    <div class="ri-timeline__container">
        <div class="ri-timeline__header">
            ${headerHtml}
        </div>
        <div class="ri-timeline__body">
            ${bodyHtml}
        </div>
    </div>
    <div class="ri-timeline__legend">
        ${renderLegend(spec.events)}
    </div>
</div>`;
}

/**
 * Render a timeline to a DOM container
 */
export function renderTimeline(container: HTMLElement, spec: TimelineSpec, timelineId?: string): void {
    const html = renderTimelineToHtml(spec, timelineId);
    container.innerHTML = html;
}

// =============================================================================
// Time Range Parsing
// =============================================================================

interface TimeRange {
    start: Date;
    end: Date;
    durationMs: number;
    labels: string[];
    tickPositions: number[];
}

/**
 * Parse the time range and calculate tick positions
 */
function parseTimeRange(range: { start: string; end: string }): TimeRange {
    const start = new Date(range.start);
    const end = new Date(range.end);
    const durationMs = end.getTime() - start.getTime();

    const { labels, tickPositions } = generateTimeLabels(start, end, durationMs);

    return {
        start,
        end,
        durationMs,
        labels,
        tickPositions,
    };
}

/**
 * Generate time labels based on the duration
 */
function generateTimeLabels(start: Date, end: Date, durationMs: number): { labels: string[]; tickPositions: number[] } {
    const labels: string[] = [];
    const tickPositions: number[] = [];

    const days = durationMs / (1000 * 60 * 60 * 24);
    const months = days / 30;

    if (months > 12) {
        // Show years
        const startYear = start.getFullYear();
        const endYear = end.getFullYear();
        for (let year = startYear; year <= endYear; year++) {
            const yearDate = new Date(year, 0, 1);
            if (yearDate >= start && yearDate <= end) {
                const position = (yearDate.getTime() - start.getTime()) / durationMs * 100;
                labels.push(year.toString());
                tickPositions.push(position);
            }
        }
    } else if (months > 2) {
        // Show months
        const current = new Date(start.getFullYear(), start.getMonth(), 1);
        while (current <= end) {
            if (current >= start) {
                const position = (current.getTime() - start.getTime()) / durationMs * 100;
                labels.push(formatMonth(current));
                tickPositions.push(position);
            }
            current.setMonth(current.getMonth() + 1);
        }
    } else if (days > 7) {
        // Show weeks
        const current = new Date(start);
        current.setDate(current.getDate() - current.getDay()); // Start of week
        while (current <= end) {
            if (current >= start) {
                const position = (current.getTime() - start.getTime()) / durationMs * 100;
                labels.push(formatWeek(current));
                tickPositions.push(Math.max(0, position));
            }
            current.setDate(current.getDate() + 7);
        }
    } else {
        // Show days
        const current = new Date(start);
        while (current <= end) {
            const position = (current.getTime() - start.getTime()) / durationMs * 100;
            labels.push(formatDay(current));
            tickPositions.push(position);
            current.setDate(current.getDate() + 1);
        }
    }

    return { labels, tickPositions };
}

function formatMonth(date: Date): string {
    return new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(date);
}

function formatWeek(date: Date): string {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
}

function formatDay(date: Date): string {
    return new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric' }).format(date);
}

// =============================================================================
// Timeline Header
// =============================================================================

/**
 * Render the timeline header with time scale
 */
function renderTimelineHeader(timeRange: TimeRange): string {
    const ticksHtml = timeRange.labels.map((label, i) => {
        const position = timeRange.tickPositions[i];
        return `<div class="ri-timeline__tick" style="left: ${position}%">
            <span class="ri-timeline__tick-label">${escapeHtml(label)}</span>
        </div>`;
    }).join('\n            ');

    return `<div class="ri-timeline__scale">
            ${ticksHtml}
        </div>`;
}

// =============================================================================
// Timeline Body
// =============================================================================

/**
 * Render the timeline body with events
 */
function renderTimelineBody(
    events: TimelineEvent[],
    groups: TimelineGroup[] | undefined,
    timeRange: TimeRange,
    timelineId: string
): string {
    if (groups && groups.length > 0) {
        return renderGroupedEvents(events, groups, timeRange, timelineId);
    }

    return renderUngroupedEvents(events, timeRange, timelineId);
}

/**
 * Render events without groups
 */
function renderUngroupedEvents(
    events: TimelineEvent[],
    timeRange: TimeRange,
    timelineId: string
): string {
    const rows = calculateEventRows(events, timeRange);

    return rows.map((row, rowIndex) => {
        const eventsHtml = row.map(event => renderEvent(event, timeRange, timelineId)).join('\n            ');

        return `<div class="ri-timeline__row" data-row="${rowIndex}">
            ${eventsHtml}
        </div>`;
    }).join('\n        ');
}

/**
 * Render events grouped by category
 */
function renderGroupedEvents(
    events: TimelineEvent[],
    groups: TimelineGroup[],
    timeRange: TimeRange,
    timelineId: string
): string {
    return groups.map(group => {
        const groupEvents = events.filter(e => e.group === group.id);
        const rows = calculateEventRows(groupEvents, timeRange);

        const rowsHtml = rows.map((row, rowIndex) => {
            const eventsHtml = row.map(event => renderEvent(event, timeRange, timelineId)).join('\n                ');

            return `<div class="ri-timeline__row" data-row="${rowIndex}">
                ${eventsHtml}
            </div>`;
        }).join('\n            ');

        return `<div class="ri-timeline__group" data-group="${escapeHtml(group.id)}">
            <div class="ri-timeline__group-label">${escapeHtml(group.label)}</div>
            <div class="ri-timeline__group-content">
                ${rowsHtml}
            </div>
        </div>`;
    }).join('\n        ');
}

/**
 * Calculate row positions to avoid overlapping events
 */
function calculateEventRows(events: TimelineEvent[], timeRange: TimeRange): TimelineEvent[][] {
    const rows: TimelineEvent[][] = [];

    const sortedEvents = [...events].sort((a, b) => {
        return new Date(a.start).getTime() - new Date(b.start).getTime();
    });

    for (const event of sortedEvents) {
        const eventStart = new Date(event.start).getTime();
        const eventEnd = event.end ? new Date(event.end).getTime() : eventStart + 1000 * 60 * 60 * 24; // Default 1 day duration

        let placed = false;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const canPlace = row.every(existing => {
                const existingStart = new Date(existing.start).getTime();
                const existingEnd = existing.end ? new Date(existing.end).getTime() : existingStart + 1000 * 60 * 60 * 24;

                // Check for overlap
                return eventEnd <= existingStart || eventStart >= existingEnd;
            });

            if (canPlace) {
                row.push(event);
                placed = true;
                break;
            }
        }

        if (!placed) {
            rows.push([event]);
        }
    }

    return rows;
}

/**
 * Render a single event
 */
function renderEvent(event: TimelineEvent, timeRange: TimeRange, timelineId: string): string {
    const start = new Date(event.start);
    const end = event.end ? new Date(event.end) : new Date(start.getTime() + 1000 * 60 * 60 * 24);

    const left = Math.max(0, (start.getTime() - timeRange.start.getTime()) / timeRange.durationMs * 100);
    const width = Math.min(100 - left, (end.getTime() - start.getTime()) / timeRange.durationMs * 100);

    const color = event.color || getDefaultColor(event.group);
    const tooltip = event.tooltip || `${event.label}\n${formatEventDate(start)} - ${formatEventDate(end)}`;

    return `<div class="ri-timeline__event"
        id="${escapeHtml(timelineId)}-event-${escapeHtml(event.id)}"
        data-event-id="${escapeHtml(event.id)}"
        style="left: ${left}%; width: ${Math.max(width, 0.5)}%; background-color: ${escapeHtml(color)};"
        title="${escapeHtml(tooltip)}">
        <span class="ri-timeline__event-label">${escapeHtml(event.label)}</span>
    </div>`;
}

function formatEventDate(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    }).format(date);
}

// =============================================================================
// Legend
// =============================================================================

/**
 * Render the timeline legend
 */
function renderLegend(events: TimelineEvent[]): string {
    // Get unique groups/colors
    const colorMap = new Map<string, string>();

    for (const event of events) {
        const key = event.group || 'default';
        if (!colorMap.has(key)) {
            colorMap.set(key, event.color || getDefaultColor(key));
        }
    }

    if (colorMap.size <= 1) {
        return '';
    }

    const items = Array.from(colorMap.entries()).map(([key, color]) => {
        const label = key === 'default' ? 'Events' : key;
        return `<div class="ri-timeline__legend-item">
            <span class="ri-timeline__legend-color" style="background-color: ${escapeHtml(color)}"></span>
            <span class="ri-timeline__legend-label">${escapeHtml(label)}</span>
        </div>`;
    }).join('\n        ');

    return `<div class="ri-timeline__legend-items">
        ${items}
    </div>`;
}

// =============================================================================
// Utility Functions
// =============================================================================

const DEFAULT_COLORS: Record<string, string> = {
    roadwork: '#3b82f6',
    closure: '#ef4444',
    incident: '#f59e0b',
    maintenance: '#10b981',
    default: '#6b7280',
};

/**
 * Get default color for a group
 */
function getDefaultColor(group?: string): string {
    if (!group) return DEFAULT_COLORS.default;
    return DEFAULT_COLORS[group.toLowerCase()] || DEFAULT_COLORS.default;
}

/**
 * Get CSS styles for timeline component
 */
export function getTimelineStyles(): string {
    return `
.ri-timeline {
    background: var(--ri-color-background);
    border-radius: var(--ri-border-radius);
    box-shadow: var(--ri-shadow);
    overflow: hidden;
}

.ri-timeline__container {
    overflow-x: auto;
    min-height: 200px;
}

.ri-timeline__header {
    position: sticky;
    top: 0;
    background: var(--ri-color-background-secondary);
    border-bottom: 1px solid var(--ri-color-border);
    padding: 8px 16px;
    z-index: 10;
}

.ri-timeline__scale {
    position: relative;
    height: 24px;
}

.ri-timeline__tick {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
}

.ri-timeline__tick-label {
    font-size: 11px;
    color: var(--ri-color-text-secondary);
    white-space: nowrap;
}

.ri-timeline__body {
    padding: 16px;
    position: relative;
}

.ri-timeline__row {
    position: relative;
    height: 32px;
    margin-bottom: 4px;
}

.ri-timeline__group {
    margin-bottom: 16px;
}

.ri-timeline__group-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--ri-color-text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 8px;
    padding: 0 4px;
}

.ri-timeline__group-content {
    border-left: 2px solid var(--ri-color-border);
    padding-left: 12px;
}

.ri-timeline__event {
    position: absolute;
    height: 24px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    padding: 0 8px;
    cursor: pointer;
    transition: opacity 0.15s ease;
    overflow: hidden;
}

.ri-timeline__event:hover {
    opacity: 0.85;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.ri-timeline__event-label {
    font-size: 11px;
    font-weight: 500;
    color: white;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.ri-timeline__legend {
    padding: 12px 16px;
    border-top: 1px solid var(--ri-color-border);
}

.ri-timeline__legend-items {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
}

.ri-timeline__legend-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--ri-color-text-secondary);
}

.ri-timeline__legend-color {
    width: 12px;
    height: 12px;
    border-radius: 2px;
}
`;
}
