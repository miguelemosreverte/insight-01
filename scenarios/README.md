# End-to-End Scenarios

Integration test scenarios that verify the complete pipeline from user query to rendered HTML.

## Purpose

These scenarios serve as:
1. **Integration Tests**: Verify all components work together
2. **Acceptance Criteria**: Define what "done" looks like
3. **Demo Cases**: Showcase the platform capabilities
4. **Regression Tests**: Ensure changes don't break existing functionality

## Scenario Structure

Each scenario contains:

```
scenarios/
├── {scenario-name}/
│   ├── README.md               # Scenario description
│   ├── setup/
│   │   └── seed.sql            # Data to load for this scenario
│   ├── queries/
│   │   ├── 01-initial.txt      # Natural language query
│   │   ├── 02-drilldown.txt    # Follow-up query
│   │   └── ...
│   ├── expected/
│   │   ├── 01-initial.html     # Expected HTML output
│   │   ├── 02-drilldown.html
│   │   └── ...
│   └── assertions.json         # Programmatic assertions
```

## Defined Scenarios

### 1. NJ Highway Analysis

**Description:** User explores road closures on New Jersey highways.

**Data Setup:**
- 40 roadworks across I-95, I-78, I-280, Route 1
- 10 closures on George Washington Bridge
- Date range: Current month

**Query Flow:**
1. "What highways have the most roadworks in New Jersey?"
2. "Tell me more about I-95"
3. "Are there any overlapping closures?"

**Expected Outputs:**
1. Bar chart of top highways + map with markers
2. Timeline of I-95 events + detail cards
3. Alert about 3 overlapping closures next week

### 2. NYC Bridge Closures

**Description:** User investigates bridge closures affecting NYC.

**Data Setup:**
- George Washington Bridge: Full closure
- Lincoln Tunnel: 2-lane closure
- Holland Tunnel: Weekend closure

**Query Flow:**
1. "Show me bridge closures near New York City"
2. "What's the status of the George Washington Bridge?"
3. "When will it reopen?"

**Expected Outputs:**
1. Map centered on NYC with bridge markers
2. Detail card with closure info
3. Timeline showing closure duration

### 3. Time Series Trend

**Description:** User analyzes trends over time.

**Data Setup:**
- 1000 events over 30 days
- Clear weekly pattern (more starts on Monday)
- Increasing trend

**Query Flow:**
1. "How have roadworks trended this month?"
2. "Which days have the most new roadworks?"
3. "Compare this week to last week"

**Expected Outputs:**
1. Line chart of daily counts
2. Bar chart by day of week
3. KPI cards with comparison

### 4. Geographic Hotspots

**Description:** User explores geographic patterns.

**Data Setup:**
- Events clustered in 5 distinct regions
- Varying density (1 hotspot with 100+ events)

**Query Flow:**
1. "Where are the most road closures?"
2. "Zoom in on the busiest area"
3. "List all events in this region"

**Expected Outputs:**
1. Heatmap of event density
2. Zoomed map with individual markers
3. Table with pagination

## Running Scenarios

```bash
# Run all scenarios
npm run test:e2e

# Run specific scenario
npm run test:e2e -- --scenario=nj-highways

# Generate expected outputs (for new scenarios)
npm run test:e2e -- --update

# Visual comparison
npm run test:e2e -- --visual
```

## Assertions Format

```json
{
    "queries": [
        {
            "id": "01-initial",
            "assertions": [
                {
                    "type": "contains",
                    "selector": ".ri-chart",
                    "expected": true
                },
                {
                    "type": "chartData",
                    "selector": "#chart-highways",
                    "expected": {
                        "labels": ["I-95", "Route 1", "I-78", "I-280"],
                        "data": [15, 12, 8, 5]
                    }
                },
                {
                    "type": "mapMarkers",
                    "selector": "#map-nj",
                    "expected": {
                        "count": 40,
                        "bounds": [[40.0, -75.5], [41.5, -73.5]]
                    }
                }
            ]
        }
    ]
}
```

## Creating New Scenarios

1. Create scenario directory:
   ```bash
   mkdir scenarios/my-scenario
   ```

2. Write seed data:
   ```sql
   -- scenarios/my-scenario/setup/seed.sql
   INSERT INTO road_events ...
   ```

3. Define queries:
   ```text
   -- scenarios/my-scenario/queries/01-initial.txt
   What is the status of Highway 101?
   ```

4. Run to generate expected output:
   ```bash
   npm run test:e2e -- --scenario=my-scenario --update
   ```

5. Verify and commit expected outputs

## Scenario Requirements

Each scenario must:

- [ ] Have clear, realistic user queries
- [ ] Test at least one visualization type
- [ ] Include drill-down interaction
- [ ] Have deterministic expected outputs
- [ ] Run in under 10 seconds
- [ ] Be independent (no shared state)

## Integration with CI

```yaml
# .github/workflows/e2e.yml
jobs:
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: e2e-failures
          path: scenarios/**/actual/
```
