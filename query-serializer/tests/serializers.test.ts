/**
 * Query Serializer Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
    serialize,
    toBarChart,
    toLineChart,
    toPieChart,
    toDoughnutChart,
    toGeoJSON,
    toKpi,
    toAggregateKpi,
    toTable,
    toSimpleTable,
    toTimeline,
    toSimpleTimeline,
    sample,
    wouldSample,
    samplingRatio,
    DEFAULT_LIMITS,
} from '../src/index.js';
import type {
    ChartSpec,
    MapSpec,
    KpiSpec,
    TableSpec,
    TimelineSpec,
    RenderSpec,
} from '../src/types.js';

// =============================================================================
// Test Data
// =============================================================================

const sampleRoadData = [
    { road_name: 'I-95', count: 47, state: 'NJ' },
    { road_name: 'I-78', count: 32, state: 'NJ' },
    { road_name: 'I-287', count: 28, state: 'NJ' },
    { road_name: 'Route 1', count: 25, state: 'NJ' },
    { road_name: 'Route 9', count: 20, state: 'NJ' },
];

const sampleGeoData = [
    { id: '1', lat_start: 40.7128, lng_start: -74.006, description: 'Event 1' },
    { id: '2', lat_start: 40.7589, lng_start: -73.9851, description: 'Event 2' },
    { id: '3', lat_start: 40.6892, lng_start: -74.0445, description: 'Event 3' },
];

const sampleLineGeoData = [
    {
        id: '1',
        lat_start: 40.7128,
        lng_start: -74.006,
        lat_end: 40.7589,
        lng_end: -73.9851,
        description: 'Road segment 1',
    },
    {
        id: '2',
        lat_start: 40.6892,
        lng_start: -74.0445,
        lat_end: 40.7128,
        lng_end: -74.006,
        description: 'Road segment 2',
    },
];

const sampleKpiData = [
    { total_events: 152, previous_total: 140 },
];

const sampleTimeSeriesData = [
    { date: '2024-01-01', count: 10 },
    { date: '2024-01-02', count: 15 },
    { date: '2024-01-03', count: 8 },
    { date: '2024-01-04', count: 22 },
    { date: '2024-01-05', count: 18 },
];

// =============================================================================
// Chart Serializer Tests
// =============================================================================

describe('Chart Serializers', () => {
    describe('toBarChart', () => {
        it('should create a valid bar chart spec', () => {
            const result = toBarChart(sampleRoadData, {
                xField: 'road_name',
                yField: 'count',
                title: 'Road Events by Highway',
            });

            expect(result.type).toBe('chart');
            expect(result.meta.title).toBe('Road Events by Highway');
            expect(result.meta.totalRecords).toBe(5);

            const chartData = result.data as ChartSpec;
            expect(chartData.chartType).toBe('bar');
            expect(chartData.labels).toEqual(['I-95', 'I-78', 'I-287', 'Route 1', 'Route 9']);
            expect(chartData.datasets).toHaveLength(1);
            expect(chartData.datasets[0].data).toEqual([47, 32, 28, 25, 20]);
        });

        it('should support multiple y fields', () => {
            const multiData = [
                { name: 'A', value1: 10, value2: 20 },
                { name: 'B', value1: 15, value2: 25 },
            ];

            const result = toBarChart(multiData, {
                xField: 'name',
                yField: ['value1', 'value2'],
                datasetLabels: ['Series 1', 'Series 2'],
            });

            const chartData = result.data as ChartSpec;
            expect(chartData.datasets).toHaveLength(2);
            expect(chartData.datasets[0].label).toBe('Series 1');
            expect(chartData.datasets[1].label).toBe('Series 2');
        });

        it('should handle empty data', () => {
            const result = toBarChart([], {
                xField: 'name',
                yField: 'value',
            });

            expect(result.meta.totalRecords).toBe(0);
            const chartData = result.data as ChartSpec;
            expect(chartData.labels).toEqual([]);
            expect(chartData.datasets[0].data).toEqual([]);
        });

        it('should sample data when exceeding limit', () => {
            const largeData = Array.from({ length: 2000 }, (_, i) => ({
                name: `Item ${i}`,
                value: i,
            }));

            const result = toBarChart(largeData, {
                xField: 'name',
                yField: 'value',
                maxPoints: 100,
            });

            expect(result.meta.totalRecords).toBe(2000);
            expect(result.meta.sampledRecords).toBe(100);
            expect(result.meta.truncated).toBe(true);

            const chartData = result.data as ChartSpec;
            expect(chartData.labels).toHaveLength(100);
        });
    });

    describe('toLineChart', () => {
        it('should create a valid line chart spec', () => {
            const result = toLineChart(sampleTimeSeriesData, {
                xField: 'date',
                yField: 'count',
                title: 'Events Over Time',
            });

            expect(result.type).toBe('chart');
            const chartData = result.data as ChartSpec;
            expect(chartData.chartType).toBe('line');
            expect(chartData.labels).toHaveLength(5);
            expect(chartData.datasets[0].fill).toBe(false);
        });

        it('should support fill option', () => {
            const result = toLineChart(sampleTimeSeriesData, {
                xField: 'date',
                yField: 'count',
                fill: true,
            });

            const chartData = result.data as ChartSpec;
            expect(chartData.datasets[0].fill).toBe(true);
        });
    });

    describe('toPieChart', () => {
        it('should create a valid pie chart spec', () => {
            const result = toPieChart(sampleRoadData, {
                xField: 'road_name',
                yField: 'count',
            });

            expect(result.type).toBe('chart');
            const chartData = result.data as ChartSpec;
            expect(chartData.chartType).toBe('pie');
            expect(chartData.labels).toHaveLength(5);
            expect(chartData.datasets).toHaveLength(1);
            // Pie charts should have colors for each segment
            expect(chartData.datasets[0].backgroundColor).toHaveLength(5);
        });
    });

    describe('toDoughnutChart', () => {
        it('should create a valid doughnut chart spec', () => {
            const result = toDoughnutChart(sampleRoadData, {
                xField: 'road_name',
                yField: 'count',
            });

            const chartData = result.data as ChartSpec;
            expect(chartData.chartType).toBe('doughnut');
        });
    });
});

// =============================================================================
// Map Serializer Tests
// =============================================================================

describe('Map Serializers', () => {
    describe('toGeoJSON', () => {
        it('should create a valid map spec with points', () => {
            const result = toGeoJSON(sampleGeoData, {
                latField: 'lat_start',
                lngField: 'lng_start',
                title: 'Event Locations',
            });

            expect(result.type).toBe('map');
            expect(result.meta.title).toBe('Event Locations');
            expect(result.meta.totalRecords).toBe(3);

            const mapData = result.data as MapSpec;
            expect(mapData.layers).toHaveLength(1);
            expect(mapData.layers[0].type).toBe('geojson');
            expect(mapData.layers[0].data.features).toHaveLength(3);

            // Check first feature is a Point
            const firstFeature = mapData.layers[0].data.features[0];
            expect(firstFeature.geometry.type).toBe('Point');
        });

        it('should create LineString features when end coordinates are provided', () => {
            const result = toGeoJSON(sampleLineGeoData, {
                latField: 'lat_start',
                lngField: 'lng_start',
                latEndField: 'lat_end',
                lngEndField: 'lng_end',
            });

            const mapData = result.data as MapSpec;
            const firstFeature = mapData.layers[0].data.features[0];
            expect(firstFeature.geometry.type).toBe('LineString');
        });

        it('should calculate center and zoom from data bounds', () => {
            const result = toGeoJSON(sampleGeoData, {
                latField: 'lat_start',
                lngField: 'lng_start',
            });

            const mapData = result.data as MapSpec;
            expect(mapData.center).toBeDefined();
            expect(mapData.zoom).toBeGreaterThan(0);
            expect(mapData.bounds).toBeDefined();

            // Center should be approximately the center of NYC area
            expect(mapData.center[0]).toBeCloseTo(40.72, 1);
            expect(mapData.center[1]).toBeCloseTo(-74.01, 1);
        });

        it('should include bounds', () => {
            const result = toGeoJSON(sampleGeoData, {
                latField: 'lat_start',
                lngField: 'lng_start',
            });

            const mapData = result.data as MapSpec;
            expect(mapData.bounds).toBeDefined();
            expect(mapData.bounds![0]).toHaveLength(2);
            expect(mapData.bounds![1]).toHaveLength(2);
        });

        it('should handle empty data', () => {
            const result = toGeoJSON([], {
                latField: 'lat',
                lngField: 'lng',
            });

            expect(result.meta.totalRecords).toBe(0);
            const mapData = result.data as MapSpec;
            expect(mapData.layers[0].data.features).toHaveLength(0);
            // Should have default center
            expect(mapData.center).toBeDefined();
        });

        it('should skip rows with invalid coordinates', () => {
            const mixedData = [
                { lat: 40.7128, lng: -74.006 },
                { lat: null, lng: -74.006 },
                { lat: 40.7589, lng: null },
                { lat: 'invalid', lng: -73.9851 },
                { lat: 40.6892, lng: -74.0445 },
            ];

            const result = toGeoJSON(mixedData, {
                latField: 'lat',
                lngField: 'lng',
            });

            const mapData = result.data as MapSpec;
            // Only 2 valid features
            expect(mapData.layers[0].data.features).toHaveLength(2);
        });

        it('should apply custom styles', () => {
            const result = toGeoJSON(sampleGeoData, {
                latField: 'lat_start',
                lngField: 'lng_start',
                style: {
                    color: '#ff0000',
                    weight: 5,
                },
            });

            const mapData = result.data as MapSpec;
            expect(mapData.layers[0].style?.color).toBe('#ff0000');
            expect(mapData.layers[0].style?.weight).toBe(5);
        });

        it('should sample data when exceeding limit', () => {
            const largeData = Array.from({ length: 15000 }, (_, i) => ({
                id: i,
                lat: 40 + (i / 15000),
                lng: -74 + (i / 15000),
            }));

            const result = toGeoJSON(largeData, {
                latField: 'lat',
                lngField: 'lng',
                maxFeatures: 1000,
            });

            expect(result.meta.totalRecords).toBe(15000);
            expect(result.meta.sampledRecords).toBe(1000);
            expect(result.meta.truncated).toBe(true);
        });
    });
});

// =============================================================================
// KPI Serializer Tests
// =============================================================================

describe('KPI Serializers', () => {
    describe('toKpi', () => {
        it('should create a valid KPI spec', () => {
            const result = toKpi(sampleKpiData, {
                valueField: 'total_events',
                label: 'Total Events',
                unit: 'events',
                format: 'number',
            });

            expect(result.type).toBe('kpi');
            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(152);
            expect(kpiData.label).toBe('Total Events');
            expect(kpiData.unit).toBe('events');
            expect(kpiData.format).toBe('number');
        });

        it('should calculate trend when compare field is provided', () => {
            const result = toKpi(sampleKpiData, {
                valueField: 'total_events',
                compareField: 'previous_total',
                label: 'Total Events',
                trendLabel: 'vs last week',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.trend).toBeDefined();
            expect(kpiData.trend?.direction).toBe('up');
            expect(kpiData.trend?.label).toBe('vs last week');
            expect(kpiData.trend?.value).toBeCloseTo(8.57, 1); // ~8.57% increase
        });

        it('should detect downward trend', () => {
            const result = toKpi(
                [{ current: 100, previous: 150 }],
                {
                    valueField: 'current',
                    compareField: 'previous',
                    label: 'Value',
                }
            );

            const kpiData = result.data as KpiSpec;
            expect(kpiData.trend?.direction).toBe('down');
        });

        it('should detect flat trend', () => {
            const result = toKpi(
                [{ current: 100, previous: 100 }],
                {
                    valueField: 'current',
                    compareField: 'previous',
                    label: 'Value',
                }
            );

            const kpiData = result.data as KpiSpec;
            expect(kpiData.trend?.direction).toBe('flat');
        });

        it('should include sparkline from multiple rows', () => {
            const result = toKpi(sampleTimeSeriesData, {
                valueField: 'count',
                label: 'Latest Count',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(10); // First row value
            expect(kpiData.sparkline).toEqual([10, 15, 8, 22, 18]);
        });

        it('should handle empty data', () => {
            const result = toKpi([], {
                valueField: 'value',
                label: 'Empty KPI',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(0);
        });
    });

    describe('toAggregateKpi', () => {
        it('should sum values by default', () => {
            const result = toAggregateKpi(sampleTimeSeriesData, {
                valueField: 'count',
                label: 'Total Count',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(73); // 10 + 15 + 8 + 22 + 18
        });

        it('should calculate average', () => {
            const result = toAggregateKpi(sampleTimeSeriesData, {
                valueField: 'count',
                label: 'Average Count',
                aggregation: 'avg',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBeCloseTo(14.6, 1);
        });

        it('should find min value', () => {
            const result = toAggregateKpi(sampleTimeSeriesData, {
                valueField: 'count',
                label: 'Min Count',
                aggregation: 'min',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(8);
        });

        it('should find max value', () => {
            const result = toAggregateKpi(sampleTimeSeriesData, {
                valueField: 'count',
                label: 'Max Count',
                aggregation: 'max',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(22);
        });

        it('should count records', () => {
            const result = toAggregateKpi(sampleTimeSeriesData, {
                valueField: 'count',
                label: 'Record Count',
                aggregation: 'count',
            });

            const kpiData = result.data as KpiSpec;
            expect(kpiData.value).toBe(5);
        });
    });
});

// =============================================================================
// Sampling Tests
// =============================================================================

describe('Sampling', () => {
    const largeData = Array.from({ length: 1000 }, (_, i) => ({ id: i, value: i }));

    describe('sample', () => {
        it('should not sample when data is within limit', () => {
            const result = sample(sampleRoadData, 100);

            expect(result.wasSampled).toBe(false);
            expect(result.data).toEqual(sampleRoadData);
            expect(result.totalRecords).toBe(5);
            expect(result.sampledRecords).toBe(5);
        });

        it('should sample with first strategy', () => {
            const result = sample(largeData, 100, 'first');

            expect(result.wasSampled).toBe(true);
            expect(result.data).toHaveLength(100);
            expect(result.totalRecords).toBe(1000);
            expect(result.sampledRecords).toBe(100);
            // First strategy should take first N items
            expect(result.data[0].id).toBe(0);
            expect(result.data[99].id).toBe(99);
        });

        it('should sample with random strategy', () => {
            const result = sample(largeData, 100, 'random', 42);

            expect(result.wasSampled).toBe(true);
            expect(result.data).toHaveLength(100);
            // Random sampling should produce varied IDs
            const ids = result.data.map((d) => d.id);
            const uniqueIds = new Set(ids);
            expect(uniqueIds.size).toBe(100);
        });

        it('should be reproducible with seed', () => {
            const result1 = sample(largeData, 100, 'random', 42);
            const result2 = sample(largeData, 100, 'random', 42);

            expect(result1.data.map((d) => d.id)).toEqual(result2.data.map((d) => d.id));
        });

        it('should sample with reservoir strategy', () => {
            const result = sample(largeData, 100, 'reservoir', 42);

            expect(result.wasSampled).toBe(true);
            expect(result.data).toHaveLength(100);
        });

        it('should sample with systematic strategy', () => {
            const result = sample(largeData, 100, 'systematic');

            expect(result.wasSampled).toBe(true);
            expect(result.data).toHaveLength(100);
            // Systematic should take every 10th item (1000 / 100 = 10)
            expect(result.data[0].id).toBe(0);
            expect(result.data[1].id).toBe(10);
        });
    });

    describe('wouldSample', () => {
        it('should return true when data exceeds limit', () => {
            expect(wouldSample(1500, 1000)).toBe(true);
        });

        it('should return false when data is within limit', () => {
            expect(wouldSample(500, 1000)).toBe(false);
        });

        it('should return false when data equals limit', () => {
            expect(wouldSample(1000, 1000)).toBe(false);
        });
    });

    describe('samplingRatio', () => {
        it('should return 1 when no sampling needed', () => {
            expect(samplingRatio(500, 1000)).toBe(1);
        });

        it('should return correct ratio when sampling', () => {
            expect(samplingRatio(2000, 1000)).toBe(0.5);
            expect(samplingRatio(10000, 1000)).toBe(0.1);
        });
    });
});

// =============================================================================
// Main Serialize Function Tests
// =============================================================================

describe('serialize', () => {
    it('should dispatch to bar chart serializer', () => {
        const result = serialize({
            type: 'chart',
            chartType: 'bar',
            data: sampleRoadData,
            options: {
                xField: 'road_name',
                yField: 'count',
            },
        });

        expect(result.type).toBe('chart');
        const chartData = result.data as ChartSpec;
        expect(chartData.chartType).toBe('bar');
    });

    it('should dispatch to line chart serializer', () => {
        const result = serialize({
            type: 'chart',
            chartType: 'line',
            data: sampleTimeSeriesData,
            options: {
                xField: 'date',
                yField: 'count',
            },
        });

        expect(result.type).toBe('chart');
        const chartData = result.data as ChartSpec;
        expect(chartData.chartType).toBe('line');
    });

    it('should dispatch to pie chart serializer', () => {
        const result = serialize({
            type: 'chart',
            chartType: 'pie',
            data: sampleRoadData,
            options: {
                xField: 'road_name',
                yField: 'count',
            },
        });

        const chartData = result.data as ChartSpec;
        expect(chartData.chartType).toBe('pie');
    });

    it('should dispatch to map serializer', () => {
        const result = serialize({
            type: 'map',
            data: sampleGeoData,
            options: {
                latField: 'lat_start',
                lngField: 'lng_start',
            },
        });

        expect(result.type).toBe('map');
        const mapData = result.data as MapSpec;
        expect(mapData.layers).toHaveLength(1);
    });

    it('should dispatch to KPI serializer', () => {
        const result = serialize({
            type: 'kpi',
            data: sampleKpiData,
            options: {
                valueField: 'total_events',
                label: 'Total Events',
            },
        });

        expect(result.type).toBe('kpi');
        const kpiData = result.data as KpiSpec;
        expect(kpiData.value).toBe(152);
    });
});

// =============================================================================
// Limit Enforcement Tests
// =============================================================================

describe('Limit Enforcement', () => {
    it('should enforce max chart points limit', () => {
        const largeData = Array.from({ length: 5000 }, (_, i) => ({
            name: `Item ${i}`,
            value: i,
        }));

        const result = toBarChart(largeData, {
            xField: 'name',
            yField: 'value',
        });

        const chartData = result.data as ChartSpec;
        expect(chartData.labels.length).toBeLessThanOrEqual(DEFAULT_LIMITS.maxChartPoints);
        expect(result.meta.sampledRecords).toBe(DEFAULT_LIMITS.maxChartPoints);
    });

    it('should enforce max map features limit', () => {
        const largeData = Array.from({ length: 20000 }, (_, i) => ({
            lat: 40 + (i / 20000),
            lng: -74 + (i / 20000),
        }));

        const result = toGeoJSON(largeData, {
            latField: 'lat',
            lngField: 'lng',
        });

        const mapData = result.data as MapSpec;
        expect(mapData.layers[0].data.features.length).toBeLessThanOrEqual(
            DEFAULT_LIMITS.maxMapFeatures
        );
        expect(result.meta.sampledRecords).toBe(DEFAULT_LIMITS.maxMapFeatures);
    });
});

// =============================================================================
// Edge Cases Tests
// =============================================================================

describe('Edge Cases', () => {
    it('should handle null values in data', () => {
        const dataWithNulls = [
            { name: 'A', value: 10 },
            { name: null, value: 20 },
            { name: 'C', value: null },
        ];

        const result = toBarChart(dataWithNulls, {
            xField: 'name',
            yField: 'value',
        });

        const chartData = result.data as ChartSpec;
        expect(chartData.labels).toContain('N/A');
        expect(chartData.datasets[0].data).toContain(0); // null value becomes 0
    });

    it('should handle string numbers', () => {
        const dataWithStrings = [
            { name: 'A', value: '10' },
            { name: 'B', value: '20.5' },
        ];

        const result = toBarChart(dataWithStrings, {
            xField: 'name',
            yField: 'value',
        });

        const chartData = result.data as ChartSpec;
        expect(chartData.datasets[0].data).toEqual([10, 20.5]);
    });

    it('should include generatedAt timestamp', () => {
        const result = toBarChart(sampleRoadData, {
            xField: 'road_name',
            yField: 'count',
        });

        expect(result.meta.generatedAt).toBeDefined();
        // Should be a valid ISO 8601 date
        const date = new Date(result.meta.generatedAt);
        expect(date.getTime()).not.toBeNaN();
    });

    it('should include queryTimeMs when provided', () => {
        const result = toBarChart(sampleRoadData, {
            xField: 'road_name',
            yField: 'count',
            queryTimeMs: 125,
        });

        expect(result.meta.queryTimeMs).toBe(125);
    });
});

// =============================================================================
// Table Serializer Tests
// =============================================================================

const sampleTableData = [
    { id: '1', road_name: 'I-95', state: 'NJ', count: 47, start_time: '2024-01-15T10:00:00Z' },
    { id: '2', road_name: 'I-78', state: 'NJ', count: 32, start_time: '2024-01-16T11:00:00Z' },
    { id: '3', road_name: 'I-287', state: 'NJ', count: 28, start_time: '2024-01-17T12:00:00Z' },
    { id: '4', road_name: 'Route 1', state: 'NJ', count: 25, start_time: '2024-01-18T13:00:00Z' },
    { id: '5', road_name: 'Route 9', state: 'NJ', count: 20, start_time: '2024-01-19T14:00:00Z' },
];

describe('Table Serializers', () => {
    describe('toTable', () => {
        it('should create a valid table spec with auto-detected columns', () => {
            const result = toTable(sampleTableData, {
                title: 'Road Events',
            });

            expect(result.type).toBe('table');
            expect(result.meta.title).toBe('Road Events');
            expect(result.meta.totalRecords).toBe(5);

            const tableData = result.data as TableSpec;
            expect(tableData.columns).toBeDefined();
            expect(tableData.columns.length).toBeGreaterThan(0);
            expect(tableData.rows).toHaveLength(5);
        });

        it('should auto-detect column types', () => {
            const result = toTable(sampleTableData);

            const tableData = result.data as TableSpec;
            const countColumn = tableData.columns.find((c) => c.key === 'count');
            expect(countColumn?.type).toBe('number');

            const roadColumn = tableData.columns.find((c) => c.key === 'road_name');
            expect(roadColumn?.type).toBe('string');

            const timeColumn = tableData.columns.find((c) => c.key === 'start_time');
            expect(timeColumn?.type).toBe('date');
        });

        it('should paginate data correctly', () => {
            const largeData = Array.from({ length: 100 }, (_, i) => ({
                id: i,
                value: i,
            }));

            const result = toTable(largeData, {
                page: 2,
                pageSize: 10,
            });

            const tableData = result.data as TableSpec;
            expect(tableData.rows).toHaveLength(10);
            expect(tableData.pagination).toEqual({
                page: 2,
                pageSize: 10,
                total: 100,
            });
            // Second page should start at index 10
            expect((tableData.rows[0] as { id: number }).id).toBe(10);
        });

        it('should handle page out of bounds', () => {
            const result = toTable(sampleTableData, {
                page: 100,
                pageSize: 10,
            });

            const tableData = result.data as TableSpec;
            // Should clamp to last page
            expect(tableData.pagination?.page).toBe(1);
        });

        it('should sort data by column', () => {
            const result = toTable(sampleTableData, {
                sortBy: 'count',
                sortDirection: 'desc',
            });

            const tableData = result.data as TableSpec;
            expect(tableData.sortBy).toEqual({
                column: 'count',
                direction: 'desc',
            });
            // First row should be highest count
            expect((tableData.rows[0] as { count: number }).count).toBe(47);
        });

        it('should handle empty data', () => {
            const result = toTable([]);

            const tableData = result.data as TableSpec;
            expect(tableData.columns).toEqual([]);
            expect(tableData.rows).toEqual([]);
        });

        it('should respect maxRows limit', () => {
            const largeData = Array.from({ length: 200 }, (_, i) => ({
                id: i,
                value: i,
            }));

            const result = toTable(largeData, {
                maxRows: 50,
                pageSize: 100,
            });

            const tableData = result.data as TableSpec;
            expect(tableData.rows.length).toBeLessThanOrEqual(50);
        });

        it('should use custom columns when provided', () => {
            const result = toTable(sampleTableData, {
                columns: [
                    { key: 'road_name', label: 'Highway', type: 'string' },
                    { key: 'count', label: 'Events', type: 'number' },
                ],
            });

            const tableData = result.data as TableSpec;
            expect(tableData.columns).toHaveLength(2);
            expect(tableData.columns[0].label).toBe('Highway');
        });
    });

    describe('toSimpleTable', () => {
        it('should create a table without pagination', () => {
            const result = toSimpleTable(sampleTableData);

            const tableData = result.data as TableSpec;
            expect(tableData.pagination).toBeUndefined();
            expect(tableData.rows).toHaveLength(5);
        });
    });
});

// =============================================================================
// Timeline Serializer Tests
// =============================================================================

const sampleTimelineData = [
    {
        id: 'evt1',
        description: 'Road closure on I-95',
        start_time: '2024-01-15T08:00:00Z',
        end_time: '2024-01-15T18:00:00Z',
        road_name: 'I-95',
        event_type: 'closure',
    },
    {
        id: 'evt2',
        description: 'Roadwork on I-78',
        start_time: '2024-01-16T09:00:00Z',
        end_time: '2024-01-20T17:00:00Z',
        road_name: 'I-78',
        event_type: 'roadwork',
    },
    {
        id: 'evt3',
        description: 'Incident on Route 1',
        start_time: '2024-01-17T14:00:00Z',
        road_name: 'Route 1',
        event_type: 'incident',
    },
];

describe('Timeline Serializers', () => {
    describe('toTimeline', () => {
        it('should create a valid timeline spec', () => {
            const result = toTimeline(sampleTimelineData, {
                idField: 'id',
                startField: 'start_time',
                endField: 'end_time',
                labelField: 'description',
                title: 'Road Events Timeline',
            });

            expect(result.type).toBe('timeline');
            expect(result.meta.title).toBe('Road Events Timeline');
            expect(result.meta.totalRecords).toBe(3);

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events).toHaveLength(3);
            expect(timelineData.timeRange).toBeDefined();
            expect(timelineData.timeRange.start).toBeDefined();
            expect(timelineData.timeRange.end).toBeDefined();
        });

        it('should handle events with grouping', () => {
            const result = toTimeline(sampleTimelineData, {
                idField: 'id',
                startField: 'start_time',
                labelField: 'description',
                groupField: 'road_name',
            });

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.groups).toBeDefined();
            expect(timelineData.groups).toHaveLength(3);

            // Check events have group assignment
            const event = timelineData.events[0];
            expect(event.group).toBe('I-95');
        });

        it('should assign colors to groups', () => {
            const result = toTimeline(sampleTimelineData, {
                idField: 'id',
                startField: 'start_time',
                labelField: 'description',
                groupField: 'road_name',
            });

            const timelineData = result.data as TimelineSpec;
            // Events with same group should have same color
            expect(timelineData.events[0].color).toBeDefined();
        });

        it('should calculate time range correctly', () => {
            const result = toTimeline(sampleTimelineData, {
                idField: 'id',
                startField: 'start_time',
                endField: 'end_time',
                labelField: 'description',
            });

            const timelineData = result.data as TimelineSpec;
            const startDate = new Date(timelineData.timeRange.start);
            const endDate = new Date(timelineData.timeRange.end);

            // Start should be the earliest event
            expect(startDate.toISOString()).toBe('2024-01-15T08:00:00.000Z');
            // End should be the latest end time
            expect(endDate.toISOString()).toBe('2024-01-20T17:00:00.000Z');
        });

        it('should handle events without end time', () => {
            const eventsWithoutEnd = [
                { id: '1', start_time: '2024-01-15T08:00:00Z', label: 'Event 1' },
                { id: '2', start_time: '2024-01-16T09:00:00Z', label: 'Event 2' },
            ];

            const result = toTimeline(eventsWithoutEnd, {
                idField: 'id',
                startField: 'start_time',
                labelField: 'label',
            });

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events[0].end).toBeUndefined();
        });

        it('should sample when exceeding limit', () => {
            const manyEvents = Array.from({ length: 1000 }, (_, i) => ({
                id: `event-${i}`,
                start_time: new Date(2024, 0, 1 + i).toISOString(),
                label: `Event ${i}`,
            }));

            const result = toTimeline(manyEvents, {
                idField: 'id',
                startField: 'start_time',
                labelField: 'label',
                maxEvents: 100,
            });

            expect(result.meta.totalRecords).toBe(1000);
            expect(result.meta.sampledRecords).toBe(100);
            expect(result.meta.truncated).toBe(true);

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events).toHaveLength(100);
        });

        it('should skip rows with invalid start times', () => {
            const dataWithInvalidDates = [
                { id: '1', start_time: '2024-01-15T08:00:00Z', label: 'Valid' },
                { id: '2', start_time: 'not-a-date', label: 'Invalid' },
                { id: '3', start_time: null, label: 'Null' },
            ];

            const result = toTimeline(dataWithInvalidDates, {
                idField: 'id',
                startField: 'start_time',
                labelField: 'label',
            });

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events).toHaveLength(1);
        });

        it('should handle tooltip template', () => {
            const result = toTimeline(sampleTimelineData, {
                idField: 'id',
                startField: 'start_time',
                labelField: 'description',
                tooltipTemplate: '{{event_type}}: {{description}}',
            });

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events[0].tooltip).toBe('closure: Road closure on I-95');
        });

        it('should handle empty data', () => {
            const result = toTimeline([], {
                idField: 'id',
                startField: 'start_time',
                labelField: 'label',
            });

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events).toHaveLength(0);
            expect(timelineData.timeRange).toBeDefined();
        });
    });

    describe('toSimpleTimeline', () => {
        it('should create a timeline from simple event objects', () => {
            const events = [
                { id: 'e1', start: '2024-01-15T08:00:00Z', end: '2024-01-15T10:00:00Z', label: 'Event 1' },
                { id: 'e2', start: '2024-01-16T08:00:00Z', label: 'Event 2' },
            ];

            const result = toSimpleTimeline(events, { title: 'Simple Timeline' });

            expect(result.type).toBe('timeline');
            expect(result.meta.title).toBe('Simple Timeline');

            const timelineData = result.data as TimelineSpec;
            expect(timelineData.events).toHaveLength(2);
        });
    });
});

// =============================================================================
// Serialize Function with Table and Timeline
// =============================================================================

describe('serialize with table and timeline', () => {
    it('should dispatch to table serializer', () => {
        const result = serialize({
            type: 'table',
            data: sampleTableData,
            options: {
                title: 'Test Table',
            },
        });

        expect(result.type).toBe('table');
        const tableData = result.data as TableSpec;
        expect(tableData.rows).toHaveLength(5);
    });

    it('should dispatch to timeline serializer', () => {
        const result = serialize({
            type: 'timeline',
            data: sampleTimelineData,
            options: {
                idField: 'id',
                startField: 'start_time',
                labelField: 'description',
            },
        });

        expect(result.type).toBe('timeline');
        const timelineData = result.data as TimelineSpec;
        expect(timelineData.events).toHaveLength(3);
    });
});
