# Changelog

This file tracks releases from each agent. When you merge stable work to `main`, add an entry here so other agents know what's available.

---

## How to Read This

- Entries are in reverse chronological order (newest first)
- Each entry includes: module name, version, date, and what's available
- Check here before depending on another module's functionality

---

## Releases

<!--
Template for new releases:

## [module-name] v0.0.0 - YYYY-MM-DD

### Available for Use
- Feature 1
- Feature 2

### How to Use
```typescript
import { something } from '@road-intel/module-name';
```

### Dependencies
- Depends on: [list any dependencies on other modules]
- Required by: [who might need this]

### Breaking Changes
- None / List any breaking changes

---
-->

## [road-intel] v0.1.0 - 2025-12-31 (STABLE RELEASE)

First stable release of the Road Intelligence Platform with all core modules integrated.

### Test Summary
- **234 tests passing** across all modules
- data-layer: 32 tests
- query-serializer: 70 tests
- ui-components: 69 tests
- agent-workflow: 63 tests

---

## [agent-workflow] v0.1.0 - 2025-12-31

### Available for Use
- Intent parser: Natural language → SQL query intent (626 lines)
- Drilldown engine: Recursive analysis with geohash clustering (519 lines)
- Response composer: Multi-format response generation (547 lines)
- MCP server and tools for Claude integration
- Query builder with templates for road data

### How to Use
```typescript
import {
    parseIntent,
    buildQuery,
    DrilldownEngine,
    composeResponse
} from '@road-intel/agent-workflow';

// Parse natural language to intent
const intent = parseIntent("Show roadworks on I-95 in New Jersey");

// Build SQL query
const sql = buildQuery(intent);

// Recursive drilldown
const engine = new DrilldownEngine(db);
const results = await engine.analyze(intent);

// Compose response with visualizations
const response = composeResponse(results);
```

### Dependencies
- Depends on: data-layer, query-serializer, ui-components
- Required by: End-user applications

### Breaking Changes
- None (initial release)

---

## [ui-components] v0.1.0 - 2025-12-31

### Available for Use
- Chart component: Bar, line, pie, doughnut charts via Chart.js
- Map component: Leaflet maps with GeoJSON, clusters, heatmaps
- KPI component: Single values with trends and sparklines
- Table component: Sortable columns, pagination, date formatting (11,679 lines)
- Timeline component: Gantt-style view with zoom, groups (14,170 lines)
- Full showcase HTML demo page

### How to Use
```typescript
import {
    renderToHtml,
    renderDashboard,
    renderChartToHtml,
    renderMapToHtml,
    renderTableToHtml,
    renderTimelineToHtml,
    renderKpiToHtml
} from '@road-intel/ui-components';

// Render a spec to HTML
const html = renderToHtml(renderSpec, { standalone: true });

// Render a dashboard
const dashboard = renderDashboard([
    { spec: chartSpec, width: '50%' },
    { spec: mapSpec, width: '50%' }
], { standalone: true });
```

### Dependencies
- Depends on: query-serializer (for RenderSpec types)
- Required by: agent-workflow

### Breaking Changes
- None (initial release)

---

## [data-layer] v0.1.0 - 2025-12-31

### Available for Use
- RoadDatabase class with full CRUD operations
- SQLite schema: road_events, road_segments with geohash support
- NJ highways test scenario with realistic data
- Scenario loading for deterministic testing

### How to Use
```typescript
import {
    RoadDatabase,
    loadScenario,
    scenarios
} from '@road-intel/data-layer';

// Create database
const db = new RoadDatabase();

// Load a scenario
await loadScenario(db, scenarios.njHighways);

// Query data
const events = db.query('SELECT * FROM road_events WHERE state = ?', ['NJ']);
```

### Dependencies
- Depends on: shared (types)
- Required by: query-serializer, agent-workflow

### Breaking Changes
- None (initial release)

---

## [query-serializer] v0.1.0 - 2025-12-31

### Available for Use
- Main `serialize()` function - dispatches to appropriate serializer
- Chart serializers: `toBarChart`, `toLineChart`, `toPieChart`, `toDoughnutChart`
- Map serializers: `toGeoJSON`, `toHeatmap`, `toCluster`
- KPI serializers: `toKpi`, `toAggregateKpi`
- Table serializers: `toTable`, `toSimpleTable`
- Timeline serializers: `toTimeline`, `toSimpleTimeline`
- Sampling utilities: `sample`, `wouldSample`, `samplingRatio`
- All RenderSpec types exported for type safety

### How to Use
```typescript
import {
    serialize,
    toBarChart,
    toGeoJSON,
    toKpi,
    toTable,
    toTimeline,
    DEFAULT_LIMITS
} from '@road-intel/query-serializer';

// Main serialize function
const spec = serialize({
    type: 'chart',
    chartType: 'bar',
    data: queryResults,
    options: { xField: 'road_name', yField: 'count' }
});

// Direct serializer functions
const chartSpec = toBarChart(data, { xField: 'name', yField: 'value' });
const mapSpec = toGeoJSON(data, { latField: 'lat', lngField: 'lng' });
const kpiSpec = toKpi(data, { valueField: 'total', label: 'Total' });
const tableSpec = toTable(data, { page: 1, pageSize: 25 });
const timelineSpec = toTimeline(data, {
    idField: 'id',
    startField: 'start_time',
    labelField: 'description'
});
```

### Browser Safety Limits
```typescript
const LIMITS = {
    maxMapFeatures: 10_000,
    maxChartPoints: 1_000,
    maxTimelineEvents: 500,
    maxTableRows: 100,
    maxResponseSizeBytes: 2_000_000
};
```

### Dependencies
- Depends on: shared (types)
- Required by: ui-components, agent-workflow

### Breaking Changes
- None (initial release)

---

## [shared] v0.1.0 - Initial Scaffold

### Available for Use
- SQLite schema definition in `shared/schema.sql`
- TypeScript types in `shared/types.ts`:
  - `RoadEvent` - Core event type
  - `RenderSpec` - Base render specification
  - `ChartSpec`, `MapSpec`, `TimelineSpec`, `KpiSpec`, `TableSpec`
  - `SamplingStrategy`, `RenderLimits`

### How to Use
```typescript
import type { RoadEvent, RenderSpec, ChartSpec } from '@road-intel/shared';
```

### Dependencies
- Depends on: None (foundation module)
- Required by: All other modules

### Breaking Changes
- None (initial release)

---

## Module Status

| Module | Version | Tests | Status |
|--------|---------|-------|--------|
| data-layer | v0.1.0 | 32 | ✅ Released |
| query-serializer | v0.1.0 | 70 | ✅ Released |
| ui-components | v0.1.0 | 69 | ✅ Released |
| agent-workflow | v0.1.0 | 63 | ✅ Released |

---

## Integration Milestones

- [x] **Milestone 1**: data-layer + query-serializer can produce a chart from SQL
- [x] **Milestone 2**: ui-components can render output from query-serializer
- [x] **Milestone 3**: agent-workflow can query data-layer and get rendered HTML
- [ ] **Milestone 4**: Full E2E: NL query → HTML response (NJ highways scenario)
