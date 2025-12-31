/**
 * Road Intelligence Platform - KPI Card Component
 * Displays single-value metrics with optional trends and sparklines
 */

import type { KpiSpec, KpiTrend } from '../types';
import { escapeHtml, formatNumber, generateId } from '../render';
import { renderSparklineToHtml } from './chart';

// =============================================================================
// KPI Rendering
// =============================================================================

/**
 * Render a KPI card to HTML string
 */
export function renderKpiToHtml(spec: KpiSpec): string {
    const id = generateId('kpi');

    const formattedValue = formatValue(spec.value, spec.format);
    const unitHtml = spec.unit ? `<span class="ri-kpi__unit">${escapeHtml(spec.unit)}</span>` : '';
    const trendHtml = spec.trend ? renderTrend(spec.trend) : '';
    const sparklineHtml = spec.sparkline ? renderSparklineToHtml(spec.sparkline, `${id}-sparkline`, getTrendColor(spec.trend)) : '';

    return `<div class="ri-kpi" id="${escapeHtml(id)}">
    <div class="ri-kpi__value">${escapeHtml(formattedValue)}${unitHtml}</div>
    <div class="ri-kpi__label">${escapeHtml(spec.label)}</div>
    ${trendHtml}
    ${sparklineHtml}
</div>`;
}

/**
 * Render a KPI card to a DOM container
 */
export function renderKpi(container: HTMLElement, spec: KpiSpec): void {
    const html = renderKpiToHtml(spec);
    container.innerHTML = html;

    // Re-execute any sparkline scripts
    const script = container.querySelector('script');
    if (script) {
        const newScript = document.createElement('script');
        newScript.textContent = script.textContent;
        script.parentNode?.replaceChild(newScript, script);
    }
}

// =============================================================================
// Value Formatting
// =============================================================================

/**
 * Format the KPI value based on format type
 */
function formatValue(
    value: number | string,
    format?: 'number' | 'currency' | 'percentage'
): string {
    if (typeof value === 'string') {
        return value;
    }

    return formatNumber(value, format);
}

// =============================================================================
// Trend Rendering
// =============================================================================

/**
 * Render the trend indicator
 */
function renderTrend(trend: KpiTrend): string {
    const directionClass = `ri-kpi__trend--${trend.direction}`;
    const icon = getTrendIcon(trend.direction);
    const sign = trend.direction === 'up' ? '+' : trend.direction === 'down' ? '' : '';

    let trendValue: string;
    if (typeof trend.value === 'number') {
        trendValue = `${sign}${trend.value}%`;
    } else {
        trendValue = String(trend.value);
    }

    return `<div class="ri-kpi__trend ${directionClass}">
        <span class="ri-kpi__trend-icon">${icon}</span>
        <span class="ri-kpi__trend-value">${escapeHtml(trendValue)}</span>
        <span class="ri-kpi__trend-label">${escapeHtml(trend.label)}</span>
    </div>`;
}

/**
 * Get the trend icon (arrow)
 */
function getTrendIcon(direction: 'up' | 'down' | 'flat'): string {
    switch (direction) {
        case 'up':
            return `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M6 2L10 7H2L6 2Z"/>
            </svg>`;
        case 'down':
            return `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M6 10L2 5H10L6 10Z"/>
            </svg>`;
        case 'flat':
            return `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M2 5H10V7H2V5Z"/>
            </svg>`;
    }
}

/**
 * Get the color for the trend line/sparkline
 */
function getTrendColor(trend?: KpiTrend): string {
    if (!trend) return '#3b82f6';

    switch (trend.direction) {
        case 'up':
            return '#10b981'; // Green
        case 'down':
            return '#ef4444'; // Red
        case 'flat':
            return '#6b7280'; // Gray
    }
}

// =============================================================================
// Multiple KPI Cards
// =============================================================================

/**
 * Render multiple KPI cards in a row
 */
export function renderKpiRow(specs: KpiSpec[]): string {
    const cards = specs.map(spec => renderKpiToHtml(spec)).join('\n');

    return `<div class="ri-kpi-row">
    ${cards}
</div>`;
}

/**
 * Get CSS for KPI row layout
 */
export function getKpiRowStyles(): string {
    return `
.ri-kpi-row {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
}

.ri-kpi-row .ri-kpi {
    flex: 1;
    min-width: 200px;
}

@media (max-width: 768px) {
    .ri-kpi-row .ri-kpi {
        min-width: 100%;
    }
}
`;
}
