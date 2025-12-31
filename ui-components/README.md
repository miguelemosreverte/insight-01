# UI Components

## Current Status: 🔨 IN DEVELOPMENT

**Version**: 0.0.0 (not yet released)
**Merged to Main**: No
**Last Updated**: -

### What's Ready
- [ ] Chart.js renderer
- [ ] Leaflet map renderer
- [ ] Timeline component
- [ ] KPI card component
- [ ] Table component
- [ ] Showcase demo page

### Dependencies
- shared (RenderSpec types)
- query-serializer (produces input specs)

### Used By
- agent-workflow (renderToHtml tool)
- scenarios (E2E visual testing)

---

Rendering library for visualizing serialized road data.

## Objectives

1. **RenderSpec to HTML**: Convert serialized data into interactive visualizations
2. **Chart.js Integration**: Bar, line, pie, scatter charts
3. **Leaflet Integration**: Maps with GeoJSON, clustering, heatmaps
4. **Timeline Component**: Gantt-style timeline for road events
5. **KPI Cards**: Single-value displays with trends
6. **Responsive**: Works across screen sizes
7. **Standalone**: No framework dependencies, vanilla JS

## Supported Visualizations

### 1. Charts

Uses Chart.js under the hood:

```html
<!-- Output example -->
<div class="ri-chart" data-type="bar">
    <canvas id="chart-abc123"></canvas>
</div>
```

Supported types:
- `bar` - Horizontal/vertical bars
- `line` - Time series, trends
- `pie` / `doughnut` - Proportions
- `scatter` - Correlations

### 2. Maps

Uses Leaflet:

```html
<!-- Output example -->
<div class="ri-map" id="map-xyz789" style="height: 400px;"></div>
```

Features:
- GeoJSON layers with custom styling
- Marker clustering for large datasets
- Heatmap visualization
- Popup templates
- Zoom to bounds

### 3. Timeline

Custom implementation:

```html
<!-- Output example -->
<div class="ri-timeline">
    <div class="ri-timeline-header">...</div>
    <div class="ri-timeline-body">
        <div class="ri-timeline-event" style="left: 10%; width: 20%;">
            I-95 Bridge Repair
        </div>
    </div>
</div>
```

### 4. KPI Cards

```html
<!-- Output example -->
<div class="ri-kpi">
    <div class="ri-kpi-value">1,247</div>
    <div class="ri-kpi-label">Active Roadworks</div>
    <div class="ri-kpi-trend ri-kpi-trend--up">
        +12% vs last week
    </div>
</div>
```

### 5. Tables

```html
<!-- Output example -->
<div class="ri-table">
    <table>
        <thead>...</thead>
        <tbody>...</tbody>
    </table>
    <div class="ri-table-pagination">...</div>
</div>
```

## Project Structure

```
ui-components/
├── README.md
├── package.json
├── src/
│   ├── components/
│   │   ├── chart.ts            # Chart.js wrapper
│   │   ├── map.ts              # Leaflet wrapper
│   │   ├── timeline.ts         # Timeline component
│   │   ├── kpi.ts              # KPI card
│   │   └── table.ts            # Data table
│   ├── styles/
│   │   ├── base.css            # Base styles
│   │   ├── chart.css
│   │   ├── map.css
│   │   ├── timeline.css
│   │   ├── kpi.css
│   │   └── table.css
│   ├── utils/
│   │   ├── colors.ts           # Color utilities
│   │   └── format.ts           # Number/date formatting
│   ├── render.ts               # Main render function
│   └── index.ts                # Public API
├── scenarios/
│   ├── bar-chart/
│   │   ├── spec.json           # RenderSpec input
│   │   └── expected.html       # Expected output
│   ├── map-clustered/
│   │   └── ...
│   └── dashboard/
│       └── ...
├── showcase/
│   ├── index.html              # All components demo
│   └── scenarios/              # Live scenario renders
└── tests/
    └── render.test.ts
```

## API

```typescript
import { render, renderToHtml, renderDashboard } from './index';

// Render to existing DOM element
render(document.getElementById('container'), renderSpec);

// Get HTML string
const html = renderToHtml(renderSpec);

// Render multiple specs as dashboard
const dashboardHtml = renderDashboard([
    { spec: kpiSpec, width: '25%' },
    { spec: chartSpec, width: '75%' },
    { spec: mapSpec, width: '100%' },
]);
```

### Render Function

```typescript
function render(
    container: HTMLElement | string,  // Element or selector
    spec: RenderSpec,
    options?: RenderOptions
): void;

interface RenderOptions {
    theme?: 'light' | 'dark';
    interactive?: boolean;           // Enable interactions
    onEvent?: (event: RenderEvent) => void;  // Click, hover events
}
```

### HTML Output

```typescript
function renderToHtml(
    spec: RenderSpec,
    options?: {
        includeStyles?: boolean;     // Inline CSS
        includeScripts?: boolean;    // Inline JS
        standalone?: boolean;        // Full HTML document
    }
): string;
```

## Showcase

The `/showcase` directory contains a live demo:

```bash
npm run showcase
# Opens http://localhost:3000 with all component examples
```

## Styling

Components use BEM-style CSS classes:

```css
.ri-chart { }
.ri-chart__canvas { }
.ri-chart--loading { }

.ri-map { }
.ri-map__container { }
.ri-map--fullscreen { }

.ri-kpi { }
.ri-kpi__value { }
.ri-kpi__trend { }
.ri-kpi__trend--up { }
.ri-kpi__trend--down { }
```

CSS custom properties for theming:

```css
:root {
    --ri-color-primary: #3b82f6;
    --ri-color-success: #10b981;
    --ri-color-warning: #f59e0b;
    --ri-color-danger: #ef4444;
    --ri-font-family: system-ui, sans-serif;
    --ri-border-radius: 8px;
}
```

## Test Scenarios

### Scenario 1: Bar Chart

**Input:** Top 10 highways RenderSpec
**Expected:** Canvas with 10 bars, proper labels, colors

### Scenario 2: Clustered Map

**Input:** 5000 road events as map spec
**Expected:** Clustered markers, zoom controls, popups work

### Scenario 3: Dashboard Layout

**Input:** 4 different RenderSpecs
**Expected:** Responsive grid layout, all components render

## Integration Points

- **Query Serializer**: Receives RenderSpec as input
- **Agent Workflow**: Called to produce final HTML output
- **Scenarios**: Uses showcase for E2E visual testing

## Agent Instructions

When working on this component:

1. Start with the basic `render.ts` dispatcher
2. Implement `chart.ts` first - most common visualization
3. Add CSS alongside each component
4. Build the showcase early - visual feedback is valuable
5. Ensure `renderToHtml` produces standalone HTML that works without build step
6. Test with large datasets to ensure performance
