# Agent Workflow

## Current Status: 🔨 IN DEVELOPMENT

**Version**: 0.0.0 (not yet released)
**Merged to Main**: No
**Last Updated**: -

### What's Ready
- [ ] MCP tool definitions
- [ ] Intent parser
- [ ] Query builder
- [ ] Drill-down engine
- [ ] Response composer
- [ ] System prompts

### Dependencies
- data-layer (query execution)
- query-serializer (visualization)
- ui-components (HTML rendering)

### Used By
- scenarios (E2E testing)
- End users (via Claude Code)

---

Agentic layer that translates natural language queries into road data insights.

## Objectives

1. **Natural Language to SQL**: Understand user questions and generate appropriate queries
2. **Recursive Drill-Down**: Start broad, then progressively narrow to specific insights
3. **Proactive Analysis**: Don't just answer - provide additional relevant insights
4. **Tool Orchestration**: Coordinate data layer, serializer, and UI components
5. **MCP Integration**: Expose capabilities as Model Context Protocol tools

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        User Query                                    │
│            "What highways have the most closures in NJ?"            │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Intent Parser                                   │
│  • Extract entities (state: NJ, metric: closures)                   │
│  • Identify query type (ranking, aggregation, detail)               │
│  • Determine visualization needs                                     │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     Query Builder                                    │
│  • Generate SQL from parsed intent                                   │
│  • Apply geohash clustering for broad queries                       │
│  • Add LIMIT and ORDER BY for rankings                              │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Execution Engine                                  │
│  • Execute query via data-layer                                      │
│  • Serialize results via query-serializer                           │
│  • Render to HTML via ui-components                                 │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Drill-Down Engine                                 │
│  • Analyze results for drill-down opportunities                     │
│  • Generate follow-up queries (top item details, related events)    │
│  • Recursively expand until insight depth reached                   │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   Response Composer                                  │
│  • Combine visualizations with narrative                            │
│  • Structure as HTML with embedded charts/maps                      │
│  • Add proactive insights and suggestions                           │
└─────────────────────────────────────────────────────────────────────┘
```

## Drill-Down Strategy

### Level 1: Overview (Geohash Clustering)

```sql
-- Cluster by geohash for broad view
SELECT
    SUBSTR(geohash, 1, 4) as region,
    COUNT(*) as event_count
FROM road_events
WHERE state = 'NJ' AND event_type = 'closure'
GROUP BY region
ORDER BY event_count DESC
```

Output: Map with heatmap/clusters

### Level 2: Top N Ranking

```sql
-- Get specific roads with IDs for drill-down
SELECT
    id,
    road_name,
    COUNT(*) as closure_count,
    AVG(lanes_affected) as avg_lanes
FROM road_events
WHERE state = 'NJ' AND event_type = 'closure'
GROUP BY road_name
ORDER BY closure_count DESC
LIMIT 10
```

Output: Bar chart + table with clickable items

### Level 3: Specific Item Detail

```sql
-- Full details for selected item
SELECT *
FROM road_events
WHERE road_name = 'I-95' AND state = 'NJ'
ORDER BY start_time DESC
```

Output: Timeline + detail cards

### Level 4: Proactive Insights

```sql
-- Find patterns, anomalies, related events
SELECT
    road_name,
    COUNT(*) as count,
    -- Detect overlapping closures
    SUM(CASE WHEN end_time > start_time THEN 1 ELSE 0 END) as overlaps
FROM road_events
WHERE geohash LIKE 'dr5r%'  -- Same region as focus item
GROUP BY road_name
HAVING overlaps > 0
```

Output: "I notice 3 overlapping closures on I-95 next week"

## MCP Tools

```typescript
// Tools exposed via Model Context Protocol
const tools = {
    // Schema introspection
    getSchema: {
        description: "Get the database schema for road events",
        parameters: {},
        handler: async () => schema,
    },

    // Query execution
    executeQuery: {
        description: "Execute a SQL query against the road events database",
        parameters: {
            sql: { type: "string", description: "SQL query" },
        },
        handler: async ({ sql }) => db.query(sql),
    },

    // High-level queries
    findHotspots: {
        description: "Find geographic hotspots for road events",
        parameters: {
            state: { type: "string", optional: true },
            eventType: { type: "string", optional: true },
            precision: { type: "number", default: 4 },
        },
        handler: async (params) => findHotspots(params),
    },

    rankByMetric: {
        description: "Rank roads by a metric",
        parameters: {
            metric: { type: "string", enum: ["count", "severity", "duration"] },
            groupBy: { type: "string", enum: ["road", "county", "state"] },
            limit: { type: "number", default: 10 },
        },
        handler: async (params) => rankByMetric(params),
    },

    // Visualization
    visualize: {
        description: "Create a visualization from query results",
        parameters: {
            data: { type: "array" },
            type: { type: "string", enum: ["chart", "map", "timeline", "kpi"] },
            options: { type: "object", optional: true },
        },
        handler: async ({ data, type, options }) => serialize(data, type, options),
    },

    // Rendering
    renderToHtml: {
        description: "Render a visualization spec to HTML",
        parameters: {
            spec: { type: "object" },
        },
        handler: async ({ spec }) => renderToHtml(spec),
    },
};
```

## Project Structure

```
agent-workflow/
├── README.md
├── package.json
├── src/
│   ├── intent/
│   │   ├── parser.ts           # NL → intent parsing
│   │   └── entities.ts         # Entity extraction
│   ├── query/
│   │   ├── builder.ts          # Intent → SQL
│   │   └── templates.ts        # SQL templates
│   ├── drilldown/
│   │   ├── engine.ts           # Drill-down logic
│   │   └── strategies.ts       # Drill-down patterns
│   ├── compose/
│   │   ├── response.ts         # Compose final response
│   │   └── narrative.ts        # Generate narrative text
│   ├── mcp/
│   │   ├── server.ts           # MCP server
│   │   └── tools.ts            # Tool definitions
│   └── index.ts                # Public API
├── prompts/
│   ├── system.md               # System prompt for Claude
│   ├── query-builder.md        # Prompt for SQL generation
│   └── insight-generator.md    # Prompt for insights
├── scenarios/
│   ├── nj-highways/
│   │   ├── query.txt           # "What highways have most closures in NJ?"
│   │   ├── expected-sql.sql    # Expected generated SQL
│   │   └── expected-html.html  # Expected final output
│   └── drill-down-demo/
│       └── ...
└── tests/
    ├── intent.test.ts
    ├── query.test.ts
    └── drilldown.test.ts
```

## Prompt Engineering

### System Prompt

```markdown
You are a road infrastructure analyst. You help users understand road closures,
roadworks, and traffic patterns using a SQLite database.

Available tables:
- road_events: Contains all road closures and roadworks

When answering questions:
1. Start with a broad overview (map or summary)
2. Provide specific rankings (top 10 with IDs)
3. Offer to drill down into specific items
4. Proactively highlight patterns or anomalies

Always provide visualizations alongside explanations.
```

### Query Building Prompt

```markdown
Convert this user question into a SQL query.

Question: {question}
Schema: {schema}

Guidelines:
- Use geohash for geographic clustering
- Always include LIMIT for safety
- Include IDs for drill-down capability
- Use appropriate aggregations (COUNT, AVG, SUM)
```

## Test Scenarios

### Scenario 1: Basic Ranking Query

**Input:** "What highways have the most closures in New Jersey?"

**Expected Flow:**
1. Parse: {state: 'NJ', metric: 'count', eventType: 'closure', groupBy: 'road'}
2. SQL: `SELECT road_name, COUNT(*) ... WHERE state='NJ' ...`
3. Serialize: Bar chart spec
4. Render: HTML with canvas
5. Drill-down: Offer to show timeline for top highway

### Scenario 2: Geographic Exploration

**Input:** "Show me road work activity on the east coast"

**Expected Flow:**
1. Parse: {region: 'east_coast', eventType: 'roadwork'}
2. SQL: Geohash clustering query
3. Serialize: Map spec with clusters
4. Render: HTML with Leaflet map
5. Drill-down: Offer state-by-state breakdown

### Scenario 3: Time-Based Analysis

**Input:** "How have closures trended this month?"

**Expected Flow:**
1. Parse: {timeRange: 'this_month', metric: 'trend'}
2. SQL: Time-bucketed aggregation
3. Serialize: Line chart spec
4. Render: HTML with trend line
5. Insight: "Closures up 15% vs last month"

## Integration Points

- **Data Layer**: Query execution
- **Query Serializer**: Result transformation
- **UI Components**: HTML rendering
- **Claude Code**: Invoked with prompts and MCP tools

## Agent Instructions

When working on this component:

1. Start with MCP tool definitions in `src/mcp/tools.ts`
2. Implement basic query builder that works for common patterns
3. Build drill-down engine that tracks context across queries
4. Create system prompt that guides Claude effectively
5. Test with scenarios - verify full flow from question to HTML
6. Ensure graceful handling of ambiguous queries
