# Data Layer

## Current Status: 🔨 IN DEVELOPMENT

**Version**: 0.0.0 (not yet released)
**Merged to Main**: No
**Last Updated**: -

### What's Ready
- [ ] SQLite schema implementation
- [ ] Database connection utilities
- [ ] NJ highways seed data
- [ ] DOT API ingestion

### Dependencies
- None (foundation module)

### Used By
- query-serializer (needs query results)
- agent-workflow (needs schema + query execution)

---

SQLite-based data layer for road closures and roadworks information.

## Objectives

1. **Deterministic Setup**: Database schema and seed data defined entirely in code
2. **Normalized Schema**: Common schema that accommodates data from multiple sources
3. **Real Data Ingestion**: Import from US DOT Work Zone Data Exchange (WZDx) and 511 APIs
4. **Test Scenarios**: Known datasets with predictable query results for testing

## Schema

```sql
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

-- Indexes for common query patterns
CREATE INDEX idx_road_events_geohash ON road_events(geohash);
CREATE INDEX idx_road_events_state ON road_events(state);
CREATE INDEX idx_road_events_time ON road_events(start_time, end_time);
CREATE INDEX idx_road_events_type ON road_events(event_type);
CREATE INDEX idx_road_events_road ON road_events(road_name);
```

## Data Sources

### 1. US DOT Work Zone Data Exchange (WZDx)
- **URL**: https://www.transportation.gov/av/data/wzdx
- **Format**: GeoJSON
- **Contains**: Active work zones with location, timing, and lane restrictions

### 2. 511 Traffic APIs
- **Format**: Varies by state (JSON/XML)
- **Contains**: Real-time road closures and incidents

### 3. Synthetic Test Data
- Deterministic scenarios for testing
- Known inputs → known outputs

## Test Scenarios

### Scenario 1: NJ Highway Heavy Roadworks

Simulates concentrated roadworks on major NJ highways:

```
I-95:      15 active roadworks (bridge repairs)
I-78:      8 active roadworks (lane expansion)
I-280:     5 active roadworks (resurfacing)
Route 1:   12 active roadworks (mixed)
```

**Expected queries:**
- "Top highways by roadwork count" → I-95, Route 1, I-78, I-280
- "Total roadworks in NJ" → 40
- "Roadworks on I-95" → 15 records

### Scenario 2: NYC Bridge Closures

Simulates multiple bridge closures affecting NYC:

```
George Washington Bridge:  Full closure (maintenance)
Lincoln Tunnel:           Partial closure (2 lanes)
Holland Tunnel:           Weekend closure
```

### Scenario 3: Time-Series Pattern

One month of roadwork data showing:
- Weekly pattern (more start on Mondays)
- Typical duration distribution
- Severity distribution

## Project Structure

```
data-layer/
├── README.md
├── package.json
├── src/
│   ├── schema.sql              # Database schema
│   ├── db.ts                   # Database connection
│   ├── ingest/
│   │   ├── wzdx.ts             # WZDx data importer
│   │   ├── 511.ts              # 511 API importer
│   │   └── normalize.ts        # Normalize to common schema
│   └── index.ts                # Public API
├── scenarios/
│   ├── nj-highways/
│   │   ├── seed.sql            # Insert statements
│   │   ├── queries.sql         # Test queries
│   │   └── expected.json       # Expected results
│   ├── nyc-bridges/
│   │   └── ...
│   └── time-series/
│       └── ...
└── tests/
    └── scenarios.test.ts       # Verify scenarios match expected
```

## API

```typescript
import { Database } from './db';

// Initialize with schema
const db = new Database(':memory:');
await db.initialize();

// Load scenario
await db.loadScenario('nj-highways');

// Query
const results = await db.query(`
    SELECT road_name, COUNT(*) as count
    FROM road_events
    WHERE state = 'NJ' AND event_type = 'roadwork'
    GROUP BY road_name
    ORDER BY count DESC
`);

// Get schema info (for agent)
const schema = await db.getSchema();
```

## Commands

```bash
# Install dependencies
npm install

# Run tests
npm test

# Seed with real data
npm run seed:wzdx

# Seed with scenario
npm run seed:scenario -- --name=nj-highways

# Export database
npm run export -- --output=road-data.sqlite
```

## Integration Points

- **Query Serializer**: Consumes query results from this layer
- **Agent Workflow**: Uses schema info and executes queries

## Agent Instructions

When working on this component:

1. Start by implementing `src/schema.sql` and `src/db.ts`
2. Create at least one complete scenario in `scenarios/`
3. Implement the normalizer for WZDx data format
4. Verify with tests that scenarios produce expected results
5. Export a working `.sqlite` file that other agents can use immediately
