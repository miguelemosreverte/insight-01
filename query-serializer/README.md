# Query Serializer

## Current Status: AVAILABLE

**Version**: 0.1.0
**Merged to Main**: Yes
**Last Updated**: 2025-12-31

### What's Ready
- [x] Type definitions (RenderSpec, ChartSpec, etc.)
- [x] Chart serializers (bar, line, pie, doughnut)
- [x] Map serializers (geojson, heatmap, cluster)
- [x] Timeline serializer with grouping
- [x] KPI serializer with trends and sparklines
- [x] Table serializer with auto-columns and pagination
- [x] Sampling/limits enforcement (70 tests passing)

### Dependencies
- shared (types)
- data-layer (query results format) - optional

### Used By
- ui-components (consumes RenderSpec)
- agent-workflow (visualize tool)

---

Transforms SQL query results into render-ready formats for visualization.

## Objectives

1. **SQL to Visualization**: Convert raw query results into Chart.js, Leaflet, and other render specs
2. **Browser Safety**: Enforce sampling and limits to prevent browser overload
3. **Format Agnostic**: Output format works with any rendering library
4. **Type Safe**: Full TypeScript definitions for all formats

## Output Format

All serialization produces a `RenderSpec`:

```typescript
interface RenderSpec {
    type: 'chart' | 'map' | 'timeline' | 'kpi' | 'table';
    meta: {
        title?: string;
        description?: string;
        generatedAt: string;        // ISO 8601
        queryTimeMs: number;
        totalRecords: number;
        sampledRecords?: number;    // If sampling was applied
        truncated?: boolean;        // If data was cut off
    };
    data: ChartSpec | MapSpec | TimelineSpec | KpiSpec | TableSpec;
}
```

## Visualization Types

### 1. Charts (Chart.js Compatible)

```typescript
interface ChartSpec {
    chartType: 'bar' | 'line' | 'pie' | 'doughnut' | 'scatter';
    labels: string[];
    datasets: Array<{
        label: string;
        data: number[];
        backgroundColor?: string | string[];
        borderColor?: string;
        fill?: boolean;
    }>;
    options?: {
        responsive?: boolean;
        scales?: Record<string, unknown>;
        plugins?: Record<string, unknown>;
    };
}
```

**Use cases:**
- Bar: Top N rankings, comparisons
- Line: Time series, trends
- Pie/Doughnut: Distribution, proportions
- Scatter: Correlation, clustering

### 2. Maps (Leaflet Compatible)

```typescript
interface MapSpec {
    center: [number, number];       // [lat, lng]
    zoom: number;
    bounds?: [[number, number], [number, number]];
    layers: Array<{
        type: 'geojson' | 'heatmap' | 'cluster';
        data: GeoJSON.FeatureCollection;
        style?: {
            color?: string;
            weight?: number;
            opacity?: number;
            fillColor?: string;
            fillOpacity?: number;
        };
        popup?: string;             // Template for popup content
    }>;
}
```

**Use cases:**
- GeoJSON: Individual points/lines for events
- Heatmap: Density visualization
- Cluster: Grouped markers for many points

### 3. Timeline

```typescript
interface TimelineSpec {
    timeRange: {
        start: string;              // ISO 8601
        end: string;
    };
    events: Array<{
        id: string;
        start: string;
        end?: string;
        label: string;
        group?: string;             // For grouping (e.g., by road)
        color?: string;
        tooltip?: string;
    }>;
    groups?: Array<{
        id: string;
        label: string;
    }>;
}
```

### 4. KPI

```typescript
interface KpiSpec {
    value: number | string;
    label: string;
    unit?: string;
    format?: 'number' | 'currency' | 'percentage';
    trend?: {
        direction: 'up' | 'down' | 'flat';
        value: number;
        label: string;              // e.g., "vs last week"
    };
    sparkline?: number[];           // Mini chart data
}
```

### 5. Table

```typescript
interface TableSpec {
    columns: Array<{
        key: string;
        label: string;
        type: 'string' | 'number' | 'date' | 'link';
        sortable?: boolean;
        width?: string;
    }>;
    rows: Array<Record<string, unknown>>;
    pagination?: {
        page: number;
        pageSize: number;
        total: number;
    };
    sortBy?: {
        column: string;
        direction: 'asc' | 'desc';
    };
}
```

## Browser Safety Limits

```typescript
const LIMITS = {
    // Maximum items before sampling kicks in
    maxMapFeatures: 10_000,
    maxChartPoints: 1_000,
    maxTimelineEvents: 500,
    maxTableRows: 100,

    // Response size limit
    maxResponseSizeBytes: 2_000_000,  // 2MB

    // Geohash precision for clustering
    clusterGeohashPrecision: 4,       // ~40km cells
};
```

### Sampling Strategies

```typescript
type SamplingStrategy =
    | { type: 'random'; seed?: number }
    | { type: 'timeBucket'; buckets: number }
    | { type: 'geoBucket'; precision: number }
    | { type: 'topN'; n: number; orderBy: string }
    | { type: 'reservoir'; size: number };
```

## Project Structure

```
query-serializer/
├── README.md
├── package.json
├── src/
│   ├── types.ts                # Type definitions
│   ├── serializers/
│   │   ├── chart.ts            # Chart.js serializer
│   │   ├── map.ts              # Leaflet serializer
│   │   ├── timeline.ts         # Timeline serializer
│   │   ├── kpi.ts              # KPI serializer
│   │   └── table.ts            # Table serializer
│   ├── sampling/
│   │   ├── strategies.ts       # Sampling implementations
│   │   └── limits.ts           # Limit enforcement
│   ├── utils/
│   │   ├── geohash.ts          # Geohash utilities
│   │   └── colors.ts           # Color palette generation
│   └── index.ts                # Public API
├── scenarios/
│   ├── bar-chart-top10/
│   │   ├── input.json          # Query result
│   │   └── expected.json       # Expected RenderSpec
│   ├── map-clustering/
│   │   └── ...
│   └── timeline-weekly/
│       └── ...
└── tests/
    ├── serializers.test.ts
    └── sampling.test.ts
```

## API

```typescript
import { serialize, SerializeOptions } from './index';

// Basic usage
const spec = serialize({
    type: 'chart',
    chartType: 'bar',
    data: queryResults,
    xField: 'road_name',
    yField: 'count',
});

// With options
const mapSpec = serialize({
    type: 'map',
    data: queryResults,
    latField: 'lat_start',
    lngField: 'lng_start',
    options: {
        clustering: true,
        heatmap: false,
        maxFeatures: 5000,
    },
});

// Auto-detect best visualization
const autoSpec = serialize({
    type: 'auto',
    data: queryResults,
    hint: 'Show distribution by state',
});
```

## Test Scenarios

### Scenario 1: Bar Chart Top 10

**Input:** Highway roadwork counts
```json
[
    {"road_name": "I-95", "count": 47},
    {"road_name": "I-78", "count": 32},
    ...
]
```

**Expected:** Bar chart with 10 bars

### Scenario 2: Map with Clustering

**Input:** 50,000 road events with coordinates
**Expected:** Clustered markers, zoom level 6, centered on data

### Scenario 3: Time Series with Sampling

**Input:** 100,000 daily data points
**Expected:** Line chart with ~1000 sampled points

## Integration Points

- **Data Layer**: Receives query results as input
- **UI Components**: Produces RenderSpec for rendering
- **Agent Workflow**: Called via tools to transform data

## Agent Instructions

When working on this component:

1. Start with `src/types.ts` - define all interfaces clearly
2. Implement serializers one at a time, starting with `chart.ts`
3. Add sampling logic early - it's critical for browser safety
4. Create scenarios that test edge cases (empty data, huge data, nulls)
5. Export the API so agent-workflow can call it as a tool
