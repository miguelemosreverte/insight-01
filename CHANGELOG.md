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
| query-serializer | SQL→RenderSpec transformation | First stable |
| ui-components | Chart.js + Leaflet renderers | First stable |
| agent-workflow | NL→SQL + MCP tools | First stable |

---

## Integration Milestones

- [ ] **Milestone 1**: data-layer + query-serializer can produce a chart from SQL
- [ ] **Milestone 2**: ui-components can render output from query-serializer
- [ ] **Milestone 3**: agent-workflow can query data-layer and get rendered HTML
- [ ] **Milestone 4**: Full E2E: NL query → HTML response (NJ highways scenario)
