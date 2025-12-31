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

## Pending Work

Track what each agent is currently working on:

| Module | Current Focus | ETA for Next Release |
|--------|---------------|---------------------|
| data-layer | SQLite setup + DOT ingestion | First stable |
| query-serializer | **v0.1.0 RELEASED** | Complete |
| ui-components | Chart.js + Leaflet renderers | First stable |
| agent-workflow | NL→SQL + MCP tools | First stable |

---

## Integration Milestones

- [ ] **Milestone 1**: data-layer + query-serializer can produce a chart from SQL
- [ ] **Milestone 2**: ui-components can render output from query-serializer
- [ ] **Milestone 3**: agent-workflow can query data-layer and get rendered HTML
- [ ] **Milestone 4**: Full E2E: NL query → HTML response (NJ highways scenario)
