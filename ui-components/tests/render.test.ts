/**
 * Road Intelligence Platform - UI Components Tests
 * Tests for render functions and component output
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
    renderToHtml,
    renderDashboard,
    generateId,
    escapeHtml,
    formatNumber,
} from '../src/render';
import { renderChartToHtml } from '../src/components/chart';
import { renderMapToHtml, createPointFeature, createFeatureCollection, calculateBounds } from '../src/components/map';
import { renderKpiToHtml, renderKpiRow } from '../src/components/kpi';
import { renderTableToHtml } from '../src/components/table';
import { renderTimelineToHtml } from '../src/components/timeline';
import type { RenderSpec, ChartSpec, MapSpec, KpiSpec, TableSpec, TimelineSpec } from '../src/types';

// =============================================================================
// Test Data
// =============================================================================

const sampleChartSpec: ChartSpec = {
    chartType: 'bar',
    labels: ['A', 'B', 'C', 'D'],
    datasets: [{
        label: 'Test Dataset',
        data: [10, 20, 30, 40],
    }],
};

const sampleMapSpec: MapSpec = {
    center: [40.7128, -74.0060],
    zoom: 10,
    layers: [{
        type: 'geojson',
        data: {
            type: 'FeatureCollection',
            features: [
                {
                    type: 'Feature',
                    geometry: { type: 'Point', coordinates: [-74.0060, 40.7128] },
                    properties: { name: 'Test Point' },
                },
            ],
        },
        style: {
            color: '#3b82f6',
            fillColor: '#3b82f6',
            radius: 8,
        },
        popup: '<strong>{{name}}</strong>',
    }],
};

const sampleKpiSpec: KpiSpec = {
    value: 1247,
    label: 'Active Roadworks',
    trend: {
        direction: 'up',
        value: 12,
        label: 'vs last week',
    },
};

const sampleTableSpec: TableSpec = {
    columns: [
        { key: 'id', label: 'ID', type: 'string' },
        { key: 'road_name', label: 'Road', type: 'string', sortable: true },
        { key: 'count', label: 'Count', type: 'number' },
        { key: 'date', label: 'Date', type: 'date' },
    ],
    rows: [
        { id: 'E001', road_name: 'I-95', count: 45, date: '2024-01-15T10:00:00Z' },
        { id: 'E002', road_name: 'I-405', count: 32, date: '2024-01-16T10:00:00Z' },
        { id: 'E003', road_name: 'I-10', count: 28, date: '2024-01-17T10:00:00Z' },
    ],
    pagination: { page: 1, pageSize: 10, total: 50 },
    sortBy: { column: 'road_name', direction: 'asc' },
};

const sampleTimelineSpec: TimelineSpec = {
    timeRange: {
        start: '2024-01-01',
        end: '2024-12-31',
    },
    events: [
        { id: 'event-1', start: '2024-02-01', end: '2024-03-15', label: 'I-95 Bridge Repair', group: 'roadwork', color: '#3b82f6' },
        { id: 'event-2', start: '2024-04-01', end: '2024-05-01', label: 'I-405 Resurfacing', group: 'maintenance', color: '#10b981' },
        { id: 'event-3', start: '2024-06-15', end: '2024-07-30', label: 'I-10 Lane Closure', group: 'closure', color: '#ef4444' },
    ],
    groups: [
        { id: 'roadwork', label: 'Roadworks' },
        { id: 'maintenance', label: 'Maintenance' },
        { id: 'closure', label: 'Closures' },
    ],
};

const sampleRenderSpec: RenderSpec = {
    type: 'chart',
    meta: {
        title: 'Test Chart',
        generatedAt: '2024-01-15T12:00:00Z',
        queryTimeMs: 150,
        totalRecords: 100,
    },
    data: sampleChartSpec,
};

// =============================================================================
// Utility Function Tests
// =============================================================================

describe('Utility Functions', () => {
    describe('generateId', () => {
        it('should generate unique IDs', () => {
            const id1 = generateId('test');
            const id2 = generateId('test');
            expect(id1).not.toBe(id2);
        });

        it('should use the provided prefix', () => {
            const id = generateId('chart');
            expect(id.startsWith('chart-')).toBe(true);
        });

        it('should use default prefix when none provided', () => {
            const id = generateId();
            expect(id.startsWith('ri-')).toBe(true);
        });
    });

    describe('escapeHtml', () => {
        it('should escape HTML special characters', () => {
            const input = '<script>alert("XSS")</script>';
            const output = escapeHtml(input);
            expect(output).toBe('&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;');
        });

        it('should escape ampersands', () => {
            const input = 'foo & bar';
            const output = escapeHtml(input);
            expect(output).toBe('foo &amp; bar');
        });

        it('should escape single quotes', () => {
            const input = "it's a test";
            const output = escapeHtml(input);
            expect(output).toBe('it&#039;s a test');
        });

        it('should handle empty strings', () => {
            expect(escapeHtml('')).toBe('');
        });
    });

    describe('formatNumber', () => {
        it('should format regular numbers with commas', () => {
            expect(formatNumber(1234567)).toBe('1,234,567');
        });

        it('should format currency values', () => {
            const result = formatNumber(1234, 'currency');
            expect(result).toContain('1,234');
            expect(result).toContain('$');
        });

        it('should format percentage values', () => {
            const result = formatNumber(75, 'percentage');
            expect(result).toContain('75');
            expect(result).toContain('%');
        });

        it('should handle zero', () => {
            expect(formatNumber(0)).toBe('0');
        });

        it('should handle negative numbers', () => {
            expect(formatNumber(-1234)).toBe('-1,234');
        });
    });
});

// =============================================================================
// Chart Component Tests
// =============================================================================

describe('Chart Component', () => {
    describe('renderChartToHtml', () => {
        it('should render a chart container with correct class', () => {
            const html = renderChartToHtml(sampleChartSpec);
            expect(html).toContain('class="ri-chart"');
        });

        it('should include data-type attribute', () => {
            const html = renderChartToHtml(sampleChartSpec);
            expect(html).toContain('data-type="bar"');
        });

        it('should include a canvas element', () => {
            const html = renderChartToHtml(sampleChartSpec);
            expect(html).toContain('<canvas');
            expect(html).toContain('class="ri-chart__canvas"');
        });

        it('should include Chart.js initialization script', () => {
            const html = renderChartToHtml(sampleChartSpec);
            expect(html).toContain('<script>');
            expect(html).toContain('new Chart');
        });

        it('should use provided chart ID', () => {
            const html = renderChartToHtml(sampleChartSpec, 'my-custom-chart');
            expect(html).toContain('id="my-custom-chart"');
            expect(html).toContain('id="my-custom-chart-canvas"');
        });

        it('should include chart labels in config', () => {
            const html = renderChartToHtml(sampleChartSpec);
            expect(html).toContain('"labels"');
            expect(html).toContain('"A"');
            expect(html).toContain('"B"');
        });

        it('should include dataset data', () => {
            const html = renderChartToHtml(sampleChartSpec);
            expect(html).toContain('"data"');
        });

        it('should handle line charts', () => {
            const lineSpec: ChartSpec = { ...sampleChartSpec, chartType: 'line' };
            const html = renderChartToHtml(lineSpec);
            expect(html).toContain('data-type="line"');
            expect(html).toContain('"type": "line"');
        });

        it('should handle pie charts', () => {
            const pieSpec: ChartSpec = { ...sampleChartSpec, chartType: 'pie' };
            const html = renderChartToHtml(pieSpec);
            expect(html).toContain('data-type="pie"');
        });

        it('should handle doughnut charts', () => {
            const doughnutSpec: ChartSpec = { ...sampleChartSpec, chartType: 'doughnut' };
            const html = renderChartToHtml(doughnutSpec);
            expect(html).toContain('data-type="doughnut"');
        });
    });
});

// =============================================================================
// Map Component Tests
// =============================================================================

describe('Map Component', () => {
    describe('renderMapToHtml', () => {
        it('should render a map container with correct class', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('class="ri-map"');
        });

        it('should include map container div', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('class="ri-map__container"');
        });

        it('should include Leaflet initialization script', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('<script>');
            expect(html).toContain('L.map');
        });

        it('should use provided map ID', () => {
            const html = renderMapToHtml(sampleMapSpec, 'my-custom-map');
            expect(html).toContain('id="my-custom-map"');
        });

        it('should include center coordinates', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('40.7128');
            expect(html).toContain('-74.006');
        });

        it('should include zoom level', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('zoom: 10');
        });

        it('should include tile layer', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('L.tileLayer');
            expect(html).toContain('openstreetmap');
        });

        it('should handle GeoJSON layers', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('L.geoJSON');
        });

        it('should include popup template', () => {
            const html = renderMapToHtml(sampleMapSpec);
            expect(html).toContain('bindPopup');
        });
    });

    describe('createPointFeature', () => {
        it('should create a valid GeoJSON Point feature', () => {
            const feature = createPointFeature(40.7128, -74.0060, { name: 'Test' });
            expect(feature.type).toBe('Feature');
            expect(feature.geometry.type).toBe('Point');
            expect(feature.geometry.coordinates).toEqual([-74.0060, 40.7128]);
            expect(feature.properties).toEqual({ name: 'Test' });
        });

        it('should handle empty properties', () => {
            const feature = createPointFeature(0, 0);
            expect(feature.properties).toEqual({});
        });
    });

    describe('createFeatureCollection', () => {
        it('should create a valid GeoJSON FeatureCollection', () => {
            const features = [
                createPointFeature(40.7128, -74.0060, { name: 'Point 1' }),
                createPointFeature(34.0522, -118.2437, { name: 'Point 2' }),
            ];
            const collection = createFeatureCollection(features);
            expect(collection.type).toBe('FeatureCollection');
            expect(collection.features).toHaveLength(2);
        });

        it('should handle empty array', () => {
            const collection = createFeatureCollection([]);
            expect(collection.type).toBe('FeatureCollection');
            expect(collection.features).toHaveLength(0);
        });
    });

    describe('calculateBounds', () => {
        it('should calculate correct bounds for multiple coordinates', () => {
            const coords: Array<[number, number]> = [
                [40.7128, -74.0060],
                [34.0522, -118.2437],
                [41.8781, -87.6298],
            ];
            const bounds = calculateBounds(coords);
            expect(bounds[0][0]).toBe(34.0522); // min lat
            expect(bounds[0][1]).toBe(-118.2437); // min lng
            expect(bounds[1][0]).toBe(41.8781); // max lat
            expect(bounds[1][1]).toBe(-74.0060); // max lng
        });

        it('should handle single coordinate', () => {
            const coords: Array<[number, number]> = [[40.7128, -74.0060]];
            const bounds = calculateBounds(coords);
            expect(bounds[0]).toEqual([40.7128, -74.0060]);
            expect(bounds[1]).toEqual([40.7128, -74.0060]);
        });

        it('should handle empty array', () => {
            const bounds = calculateBounds([]);
            expect(bounds).toEqual([[0, 0], [0, 0]]);
        });
    });
});

// =============================================================================
// KPI Component Tests
// =============================================================================

describe('KPI Component', () => {
    describe('renderKpiToHtml', () => {
        it('should render a KPI container with correct class', () => {
            const html = renderKpiToHtml(sampleKpiSpec);
            expect(html).toContain('class="ri-kpi"');
        });

        it('should include the value', () => {
            const html = renderKpiToHtml(sampleKpiSpec);
            expect(html).toContain('1,247');
        });

        it('should include the label', () => {
            const html = renderKpiToHtml(sampleKpiSpec);
            expect(html).toContain('Active Roadworks');
        });

        it('should include trend with correct direction class', () => {
            const html = renderKpiToHtml(sampleKpiSpec);
            expect(html).toContain('ri-kpi__trend--up');
        });

        it('should include trend value', () => {
            const html = renderKpiToHtml(sampleKpiSpec);
            expect(html).toContain('+12%');
        });

        it('should include trend label', () => {
            const html = renderKpiToHtml(sampleKpiSpec);
            expect(html).toContain('vs last week');
        });

        it('should handle down trend', () => {
            const downSpec: KpiSpec = {
                ...sampleKpiSpec,
                trend: { direction: 'down', value: 5, label: 'vs yesterday' },
            };
            const html = renderKpiToHtml(downSpec);
            expect(html).toContain('ri-kpi__trend--down');
        });

        it('should handle flat trend', () => {
            const flatSpec: KpiSpec = {
                ...sampleKpiSpec,
                trend: { direction: 'flat', value: 0, label: 'no change' },
            };
            const html = renderKpiToHtml(flatSpec);
            expect(html).toContain('ri-kpi__trend--flat');
        });

        it('should render unit when provided', () => {
            const withUnit: KpiSpec = { ...sampleKpiSpec, unit: '%' };
            const html = renderKpiToHtml(withUnit);
            expect(html).toContain('ri-kpi__unit');
            expect(html).toContain('%');
        });

        it('should handle string values', () => {
            const stringSpec: KpiSpec = { value: 'N/A', label: 'Status' };
            const html = renderKpiToHtml(stringSpec);
            expect(html).toContain('N/A');
        });

        it('should render sparkline when provided', () => {
            const withSparkline: KpiSpec = {
                ...sampleKpiSpec,
                sparkline: [10, 20, 15, 25, 30],
            };
            const html = renderKpiToHtml(withSparkline);
            expect(html).toContain('ri-kpi__sparkline');
            expect(html).toContain('<canvas');
        });

        it('should handle KPI without trend', () => {
            const noTrend: KpiSpec = { value: 100, label: 'Total' };
            const html = renderKpiToHtml(noTrend);
            expect(html).toContain('100');
            expect(html).toContain('Total');
            expect(html).not.toContain('ri-kpi__trend');
        });
    });

    describe('renderKpiRow', () => {
        it('should render multiple KPI cards in a row', () => {
            const specs: KpiSpec[] = [
                { value: 100, label: 'KPI 1' },
                { value: 200, label: 'KPI 2' },
                { value: 300, label: 'KPI 3' },
            ];
            const html = renderKpiRow(specs);
            expect(html).toContain('ri-kpi-row');
            expect(html).toContain('KPI 1');
            expect(html).toContain('KPI 2');
            expect(html).toContain('KPI 3');
        });
    });
});

// =============================================================================
// Main Render Function Tests
// =============================================================================

describe('Main Render Functions', () => {
    describe('renderToHtml', () => {
        it('should dispatch to chart renderer for chart type', () => {
            const html = renderToHtml(sampleRenderSpec);
            expect(html).toContain('ri-chart');
            expect(html).toContain('data-type="bar"');
        });

        it('should dispatch to map renderer for map type', () => {
            const mapRenderSpec: RenderSpec = {
                type: 'map',
                meta: {
                    title: 'Test Map',
                    generatedAt: '2024-01-15T12:00:00Z',
                    queryTimeMs: 150,
                    totalRecords: 100,
                },
                data: sampleMapSpec,
            };
            const html = renderToHtml(mapRenderSpec);
            expect(html).toContain('ri-map');
        });

        it('should dispatch to KPI renderer for kpi type', () => {
            const kpiRenderSpec: RenderSpec = {
                type: 'kpi',
                meta: {
                    title: 'Test KPI',
                    generatedAt: '2024-01-15T12:00:00Z',
                    queryTimeMs: 50,
                    totalRecords: 1,
                },
                data: sampleKpiSpec,
            };
            const html = renderToHtml(kpiRenderSpec);
            expect(html).toContain('ri-kpi');
        });

        it('should dispatch to timeline renderer for timeline type', () => {
            const timelineSpec: RenderSpec = {
                type: 'timeline',
                meta: {
                    title: 'Test Timeline',
                    generatedAt: '2024-01-15T12:00:00Z',
                    queryTimeMs: 100,
                    totalRecords: 50,
                },
                data: {
                    timeRange: { start: '2024-01-01', end: '2024-12-31' },
                    events: [],
                },
            };
            const html = renderToHtml(timelineSpec);
            expect(html).toContain('ri-timeline');
        });

        it('should dispatch to table renderer for table type', () => {
            const tableSpec: RenderSpec = {
                type: 'table',
                meta: {
                    title: 'Test Table',
                    generatedAt: '2024-01-15T12:00:00Z',
                    queryTimeMs: 100,
                    totalRecords: 50,
                },
                data: {
                    columns: [],
                    rows: [],
                },
            };
            const html = renderToHtml(tableSpec);
            expect(html).toContain('ri-table');
        });

        it('should wrap in standalone HTML document when requested', () => {
            const html = renderToHtml(sampleRenderSpec, { standalone: true });
            expect(html).toContain('<!DOCTYPE html>');
            expect(html).toContain('<html');
            expect(html).toContain('</html>');
            expect(html).toContain('<head>');
            expect(html).toContain('<body>');
        });

        it('should include Chart.js CDN for chart standalone', () => {
            const html = renderToHtml(sampleRenderSpec, { standalone: true });
            expect(html).toContain('chart.js');
            expect(html).toContain('cdn.jsdelivr.net');
        });

        it('should include Leaflet CDN for map standalone', () => {
            const mapRenderSpec: RenderSpec = {
                type: 'map',
                meta: {
                    title: 'Test Map',
                    generatedAt: '2024-01-15T12:00:00Z',
                    queryTimeMs: 150,
                    totalRecords: 100,
                },
                data: sampleMapSpec,
            };
            const html = renderToHtml(mapRenderSpec, { standalone: true });
            expect(html).toContain('leaflet');
            expect(html).toContain('unpkg.com');
        });

        it('should include title in standalone document', () => {
            const html = renderToHtml(sampleRenderSpec, { standalone: true });
            expect(html).toContain('<title>Test Chart</title>');
        });
    });

    describe('renderDashboard', () => {
        it('should render multiple specs in a dashboard layout', () => {
            const items = [
                { spec: sampleRenderSpec, width: '50%' },
                {
                    spec: {
                        type: 'kpi' as const,
                        meta: { title: 'KPI', generatedAt: '', queryTimeMs: 0, totalRecords: 1 },
                        data: sampleKpiSpec,
                    },
                    width: '50%',
                },
            ];
            const html = renderDashboard(items);
            expect(html).toContain('ri-dashboard');
            expect(html).toContain('ri-dashboard__grid');
            expect(html).toContain('ri-dashboard__item');
            expect(html).toContain('ri-chart');
            expect(html).toContain('ri-kpi');
        });

        it('should apply width styles to dashboard items', () => {
            const items = [
                { spec: sampleRenderSpec, width: '25%' },
            ];
            const html = renderDashboard(items);
            expect(html).toContain('width: 25%');
        });

        it('should wrap in standalone HTML when requested', () => {
            const items = [{ spec: sampleRenderSpec }];
            const html = renderDashboard(items, { standalone: true });
            expect(html).toContain('<!DOCTYPE html>');
            expect(html).toContain('Road Intelligence Dashboard');
        });
    });
});

// =============================================================================
// Edge Cases and Error Handling
// =============================================================================

describe('Edge Cases', () => {
    it('should handle empty datasets', () => {
        const emptyChart: ChartSpec = {
            chartType: 'bar',
            labels: [],
            datasets: [],
        };
        const html = renderChartToHtml(emptyChart);
        expect(html).toContain('ri-chart');
    });

    it('should handle special characters in labels', () => {
        const specialChart: ChartSpec = {
            chartType: 'bar',
            labels: ['<script>', '&test', '"quotes"'],
            datasets: [{ label: 'Test', data: [1, 2, 3] }],
        };
        const html = renderChartToHtml(specialChart);
        // Labels are embedded in JSON, which properly escapes special characters
        // Verify the chart renders without breaking
        expect(html).toContain('ri-chart');
        expect(html).toContain('data-type="bar"');
        // The script tag in the label is safely embedded within JSON string
        expect(html).toContain('"<script>"');
    });

    it('should handle very large numbers', () => {
        const largeNumber: KpiSpec = {
            value: 1234567890,
            label: 'Large Number',
        };
        const html = renderKpiToHtml(largeNumber);
        expect(html).toContain('1,234,567,890');
    });

    it('should handle negative trend values', () => {
        const negativeKpi: KpiSpec = {
            value: 100,
            label: 'Test',
            trend: { direction: 'down', value: -15, label: 'decrease' },
        };
        const html = renderKpiToHtml(negativeKpi);
        expect(html).toContain('ri-kpi__trend--down');
    });

    it('should handle map with no layers', () => {
        const emptyMap: MapSpec = {
            center: [0, 0],
            zoom: 2,
            layers: [],
        };
        const html = renderMapToHtml(emptyMap);
        expect(html).toContain('ri-map');
    });

    it('should handle map with bounds', () => {
        const boundsMap: MapSpec = {
            ...sampleMapSpec,
            bounds: [[40.0, -75.0], [41.0, -73.0]],
        };
        const html = renderMapToHtml(boundsMap);
        expect(html).toContain('fitBounds');
    });
});
