# Architecture

## System Overview

The Road Intelligence Platform is designed as a modular, agent-friendly architecture where four independent components work together to provide intelligent road data analysis.

```
┌────────────────────────────────────────────────────────────────────────────┐
│                              INTEGRATION LAYER                              │
│                           /scenarios (E2E Tests)                            │
└────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                            AGENT WORKFLOW                                   │
│  /agent-workflow                                                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   NL Parser  │→ │Query Builder │→ │  Drill-Down  │→ │  Response    │   │
│  │              │  │              │  │  Engine      │  │  Composer    │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
└────────────────────────────────────────────────────────────────────────────┘
         │                    │                                    │
         │                    ▼                                    ▼
         │    ┌──────────────────────────────┐    ┌──────────────────────────┐
         │    │     QUERY SERIALIZER         │    │     UI COMPONENTS        │
         │    │     /query-serializer        │    │     /ui-components       │
         │    │                              │    │                          │
         │    │  SQL Result → Render Format  │───▶│  Render Format → HTML    │
         │    │  • Chart.js spec             │    │  • Chart.js renderer     │
         │    │  • Leaflet GeoJSON           │    │  • Leaflet map           │
         │    │  • Timeline data             │    │  • Timeline component    │
         │    │  • KPI values                │    │  • KPI cards             │
         │    │  • Sampling/limits           │    │  • Responsive layouts    │
         │    └──────────────────────────────┘    └──────────────────────────┘
         │                    │
         ▼                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                            DATA LAYER                                       │
│  /data-layer                                                                │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         SQLite Database                               │  │
│  │  • Normalized schema for road closures/works                          │  │
│  │  • Geospatial indexing (geohash)                                      │  │
│  │  • Time-series optimized                                              │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────────┐ │
│  │   DOT Ingest    │  │   Normalizer    │  │   Test Scenarios            │ │
│  │   (WZDx, 511)   │  │   (→ schema)    │  │   (deterministic)           │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

## Component Contracts

### 1. Data Layer → Query Serializer

**Contract: SQLite Schema**

```sql
-- Core tables that all components agree on
CREATE TABLE road_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,        -- 'closure', 'roadwork', 'incident'
    road_name TEXT NOT NULL,
    road_class TEXT,                 -- 'interstate', 'highway', 'local'
    state TEXT NOT NULL,
    county TEXT,

    -- Geospatial
    lat_start REAL NOT NULL,
    lng_start REAL NOT NULL,
    lat_end REAL,
    lng_end REAL,
    geohash TEXT NOT NULL,           -- For clustering queries

    -- Temporal
    start_time TEXT NOT NULL,        -- ISO 8601
    end_time TEXT,                   -- ISO 8601, NULL if ongoing

    -- Metadata
    description TEXT,
    severity TEXT,                   -- 'low', 'medium', 'high', 'critical'
    lanes_affected INTEGER,
    source TEXT,                     -- 'wzdx', '511', 'synthetic'
    raw_data TEXT                    -- Original JSON
);

CREATE INDEX idx_road_events_geohash ON road_events(geohash);
CREATE INDEX idx_road_events_state ON road_events(state);
CREATE INDEX idx_road_events_time ON road_events(start_time, end_time);
CREATE INDEX idx_road_events_type ON road_events(event_type);
```

### 2. Query Serializer → UI Components

**Contract: Render-Ready JSON Format**

```typescript
// Base structure for all render-ready data
interface RenderSpec {
    type: 'chart' | 'map' | 'timeline' | 'kpi' | 'table';
    meta: {
        title?: string;
        description?: string;
        generatedAt: string;        // ISO 8601
        queryTimeMs: number;
        totalRecords: number;
        sampledRecords?: number;    // If sampling was applied
    };
    data: ChartSpec | MapSpec | TimelineSpec | KpiSpec | TableSpec;
}

// Chart.js compatible specification
interface ChartSpec {
    chartType: 'bar' | 'line' | 'pie' | 'doughnut' | 'scatter';
    labels: string[];
    datasets: Array<{
        label: string;
        data: number[];
        backgroundColor?: string | string[];
        borderColor?: string;
    }>;
    options?: Record<string, unknown>;
}

// Leaflet-compatible GeoJSON with styling
interface MapSpec {
    center: [number, number];       // [lat, lng]
    zoom: number;
    layers: Array<{
        type: 'geojson' | 'heatmap' | 'cluster';
        data: GeoJSON.FeatureCollection;
        style?: Record<string, unknown>;
    }>;
}

// Timeline visualization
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
        group?: string;
        color?: string;
    }>;
}

// KPI card
interface KpiSpec {
    value: number | string;
    unit?: string;
    trend?: {
        direction: 'up' | 'down' | 'flat';
        percentage: number;
        comparedTo: string;
    };
}

// Simple table
interface TableSpec {
    columns: Array<{
        key: string;
        label: string;
        type: 'string' | 'number' | 'date' | 'link';
    }>;
    rows: Array<Record<string, unknown>>;
    pagination?: {
        page: number;
        pageSize: number;
        total: number;
    };
}
```

### 3. Agent Workflow → All Components

**Contract: Tool Definitions (MCP)**

```typescript
// Tools exposed to the agent
interface AgentTools {
    // Data layer tools
    executeQuery(sql: string): Promise<QueryResult>;
    getSchema(): Promise<SchemaDefinition>;

    // Serializer tools
    toChart(queryResult: QueryResult, chartType: string): Promise<RenderSpec>;
    toMap(queryResult: QueryResult, options: MapOptions): Promise<RenderSpec>;
    toTimeline(queryResult: QueryResult): Promise<RenderSpec>;
    toKpi(queryResult: QueryResult, aggregation: string): Promise<RenderSpec>;

    // UI tools
    renderToHtml(spec: RenderSpec): Promise<string>;
    renderDashboard(specs: RenderSpec[]): Promise<string>;
}
```

## Data Flow

### Query Execution Flow

```
1. User: "What highways in NJ have the most closures?"
                    │
                    ▼
2. Agent: Parse intent → {state: 'NJ', groupBy: 'road_name', orderBy: 'count DESC'}
                    │
                    ▼
3. Agent: Build SQL → SELECT road_name, COUNT(*) as cnt
                      FROM road_events
                      WHERE state = 'NJ' AND event_type = 'closure'
                      GROUP BY road_name ORDER BY cnt DESC LIMIT 10
                    │
                    ▼
4. Data Layer: Execute query → [{road_name: 'I-95', cnt: 47}, ...]
                    │
                    ▼
5. Serializer: toChart(result, 'bar') → RenderSpec
                    │
                    ▼
6. UI: renderToHtml(spec) → <canvas id="chart">...</canvas>
                    │
                    ▼
7. Agent: Compose response with HTML + narrative
```

### Drill-Down Flow

```
1. High-level query (geohash clustering)
   └─→ Map showing hotspots

2. User clicks hotspot / Agent proactively drills
   └─→ Top 10 items in that region (with IDs)

3. Select specific item
   └─→ Full detail view + timeline

4. Agent continues proactively
   └─→ "Related events nearby" / "Historical pattern"
```

## Browser Safety

### Sampling Strategy

The serializer enforces limits to prevent browser overload:

```typescript
const LIMITS = {
    maxMapFeatures: 10000,          // Cluster if exceeded
    maxChartPoints: 1000,           // Sample if exceeded
    maxTimelineEvents: 500,         // Paginate if exceeded
    maxTableRows: 100,              // Paginate always
    maxResponseSizeBytes: 2_000_000 // 2MB max
};

// Sampling methods
type SamplingStrategy =
    | 'random'           // Random sample
    | 'timeBucket'       // Sample per time bucket
    | 'geoBucket'        // Sample per geohash
    | 'topN'             // Keep top N by metric
    | 'reservoir';       // Reservoir sampling
```

## Test Scenarios

Each component includes scenarios with known inputs/outputs:

```
/data-layer/scenarios/
  ├── nj-highway-closures.sql      # Setup script
  ├── nj-highway-closures.json     # Expected query results

/query-serializer/scenarios/
  ├── bar-chart-top10.input.json   # Query result input
  ├── bar-chart-top10.output.json  # Expected RenderSpec

/ui-components/scenarios/
  ├── bar-chart.spec.json          # RenderSpec input
  ├── bar-chart.expected.html      # Expected HTML output

/scenarios/
  ├── e2e-nj-highways/
  │   ├── query.txt                # Natural language input
  │   ├── expected-response.html   # Full expected output
  │   └── assertions.json          # Programmatic checks
```

## Technology Stack

| Component | Primary Tech | Rationale |
|-----------|-------------|-----------|
| Data Layer | SQLite + better-sqlite3 | Single-file, portable, fast |
| Serializer | TypeScript | Type safety for contracts |
| UI | Vanilla JS + Chart.js + Leaflet | No framework lock-in |
| Agent | Claude Code + MCP | Native tool calling |
| Testing | Vitest | Fast, modern |
