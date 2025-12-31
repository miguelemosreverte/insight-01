-- Road Intelligence Platform - Shared Schema
-- This schema is the contract between all components.
-- Any changes here must be coordinated across all agents.

-- Main events table
CREATE TABLE IF NOT EXISTS road_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL CHECK (event_type IN ('closure', 'roadwork', 'incident')),
    road_name TEXT NOT NULL,
    road_class TEXT CHECK (road_class IN ('interstate', 'highway', 'arterial', 'local', NULL)),
    state TEXT NOT NULL,
    county TEXT,

    -- Geospatial
    lat_start REAL NOT NULL,
    lng_start REAL NOT NULL,
    lat_end REAL,
    lng_end REAL,
    geohash TEXT NOT NULL,           -- For clustering queries (precision 8)

    -- Temporal
    start_time TEXT NOT NULL,        -- ISO 8601
    end_time TEXT,                   -- ISO 8601, NULL if ongoing

    -- Metadata
    description TEXT,
    severity TEXT CHECK (severity IN ('low', 'medium', 'high', 'critical', NULL)),
    lanes_affected INTEGER,
    source TEXT NOT NULL,            -- 'wzdx', '511', 'synthetic'
    raw_data TEXT,                   -- Original JSON

    -- Timestamps
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_road_events_geohash ON road_events(geohash);
CREATE INDEX IF NOT EXISTS idx_road_events_state ON road_events(state);
CREATE INDEX IF NOT EXISTS idx_road_events_time ON road_events(start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_road_events_type ON road_events(event_type);
CREATE INDEX IF NOT EXISTS idx_road_events_road ON road_events(road_name);
CREATE INDEX IF NOT EXISTS idx_road_events_severity ON road_events(severity);

-- Views for common queries
CREATE VIEW IF NOT EXISTS active_events AS
SELECT *
FROM road_events
WHERE end_time IS NULL
   OR datetime(end_time) > datetime('now');

CREATE VIEW IF NOT EXISTS event_counts_by_state AS
SELECT
    state,
    event_type,
    COUNT(*) as count
FROM road_events
GROUP BY state, event_type;

CREATE VIEW IF NOT EXISTS event_counts_by_road AS
SELECT
    road_name,
    state,
    event_type,
    COUNT(*) as count
FROM road_events
GROUP BY road_name, state, event_type;
