# Scenario: NJ Highway Analysis

End-to-end scenario testing road closure analysis on New Jersey highways.

## Description

A user wants to understand the current state of roadworks and closures on major New Jersey highways. They start with a broad question and drill down into specifics.

## Data Setup

The scenario uses the following synthetic data:

| Road | Event Type | Count | Notes |
|------|-----------|-------|-------|
| I-95 | roadwork | 15 | Bridge repairs near Newark |
| Route 1 | roadwork | 12 | Mixed maintenance |
| I-78 | roadwork | 8 | Lane expansion project |
| I-280 | roadwork | 5 | Resurfacing |
| I-95 | closure | 3 | Full closures (night) |
| GW Bridge | closure | 2 | Weekend maintenance |

**Total**: 45 events

## Query Flow

### Query 1: Initial Overview

**User:** "What highways have the most roadworks in New Jersey?"

**Expected Response:**
- Bar chart showing top highways by roadwork count
- Map with markers for all 40 roadworks
- Summary text: "I found 40 active roadworks across NJ highways. I-95 leads with 15 roadworks..."

### Query 2: Drill-Down

**User:** "Tell me more about I-95"

**Expected Response:**
- Timeline showing all I-95 events
- Detail cards for each event
- KPI: "15 roadworks, 3 closures"
- Insight: "Most activity is near Exit 14 (Newark area)"

### Query 3: Specific Insight

**User:** "Are there any overlapping closures?"

**Expected Response:**
- Timeline highlighting overlapping events
- Alert: "Yes, 2 closures overlap on nights of Jan 15-16"
- Recommendation: "Consider alternate route via I-78"

## Files

```
nj-highways/
├── README.md                   # This file
├── setup/
│   └── seed.sql               # INSERT statements for test data
├── queries/
│   ├── 01-initial.txt         # "What highways have the most roadworks..."
│   ├── 02-drilldown.txt       # "Tell me more about I-95"
│   └── 03-insight.txt         # "Are there any overlapping closures?"
└── expected/
    ├── 01-initial.html        # Expected HTML output
    ├── 02-drilldown.html
    └── 03-insight.html
```

## Assertions

See `assertions.json` for programmatic verification of outputs.
