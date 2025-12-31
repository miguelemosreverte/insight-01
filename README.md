# Road Intelligence Platform

A multi-agent system for analyzing road closures and roadworks data, providing natural language querying, and rendering insights through interactive visualizations.

## Project Overview

This platform enables users to query road infrastructure data using natural language and receive intelligent, drill-down answers with rich visualizations. The system is built as a modular architecture where independent agents can develop and mature in parallel.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         User Interface                               │
│                    (Natural Language Query)                          │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       Agent Workflow                                 │
│  • Translates NL → SQL queries                                       │
│  • Recursive drill-down (geohash → top-10 → details)                │
│  • Orchestrates serializer + UI for responses                        │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                    ┌─────────────┼─────────────┐
                    ▼             ▼             ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐
│ Data Layer  │ │ Serializer  │ │    UI Components        │
│             │ │             │ │                         │
│ • SQLite DB │ │ • SQL→JSON  │ │ • Chart.js renderers    │
│ • Schema    │ │ • Sampling  │ │ • Leaflet maps          │
│ • DOT data  │ │ • Chart.js  │ │ • Timeline views        │
│ • Scenarios │ │ • Leaflet   │ │ • KPI displays          │
└─────────────┘ └─────────────┘ └─────────────────────────┘
```

## Modules

| Module | Path | Description |
|--------|------|-------------|
| **Data Layer** | `/data-layer` | SQLite database with normalized road closure/works schema. Includes DOT data ingestion and test scenarios. |
| **Query Serializer** | `/query-serializer` | Transforms SQL results into render-ready formats for charts, maps, and KPIs. Includes browser-safe sampling. |
| **UI Components** | `/ui-components` | Rendering library for visualizing serialized data. Chart.js, Leaflet, timelines, and KPI components. |
| **Agent Workflow** | `/agent-workflow` | Agentic layer that translates natural language to queries, performs recursive drill-downs, and orchestrates responses. |
| **Scenarios** | `/scenarios` | End-to-end integration scenarios with expected HTML outputs. |

## Development Model

This project uses **Git Worktrees** to enable parallel agent development:

```bash
# Each agent works in its own worktree
git worktree add ../insight-data-layer   data-layer-dev
git worktree add ../insight-serializer   serializer-dev
git worktree add ../insight-ui           ui-dev
git worktree add ../insight-agent        agent-dev
```

### Agent Synchronization

Agents develop independently but synchronize on:
1. **Schema contracts** - Shared SQLite schema definition
2. **Serialization format** - JSON structure for render-ready data
3. **Scenario definitions** - Known test cases with expected outputs

## Quick Start

```bash
# 1. Initialize the data layer
cd data-layer && npm install && npm run seed

# 2. Run query serializer tests
cd query-serializer && npm test

# 3. Launch UI component showcase
cd ui-components && npm run dev

# 4. Start the agent
cd agent-workflow && npm start
```

## End-to-End Example

**User Query:** "Show me the highways with the most roadworks in New Jersey this month"

**Agent Response:**
1. High-level summary with map (geohash clustering)
2. Top 10 highways ranked by incident count
3. Drill-down: Timeline of closures for #1 highway
4. Proactive insight: "I notice I-95 has 3 overlapping closures next week"

## Data Sources

- [US DOT Work Zone Data Exchange (WZDx)](https://www.transportation.gov/av/data/wzdx)
- [511 Traffic APIs](https://www.fhwa.dot.gov/trafficinfo/)
- Synthetic test scenarios for deterministic testing

## License

MIT
