# Claude Runner

Manages Claude Code subprocess with memory management, compaction, and custom MCP tools for the Road Intelligence Platform.

## Features

- **Subprocess Management**: Spawn and communicate with Claude Code
- **Memory Management**: Sliding window with automatic summarization
- **MCP Tools**: Custom tools for querying road data and rendering
- **Conversation Persistence**: Save/restore conversation state

## Architecture

```
claude-runner/
├── src/
│   ├── index.ts           # Main exports
│   ├── runner.ts          # Claude subprocess manager
│   ├── memory/
│   │   ├── manager.ts     # Memory/context management
│   │   ├── compactor.ts   # Summarization logic
│   │   └── types.ts       # Memory types
│   ├── tools/
│   │   ├── index.ts       # Tool registry
│   │   ├── query.ts       # SQL query tool
│   │   ├── render.ts      # Render to HTML tool
│   │   ├── drilldown.ts   # Drill-down tool
│   │   └── export.ts      # Export results tool
│   └── mcp/
│       ├── server.ts      # MCP server for Claude
│       └── schema.ts      # Tool schemas
├── prompts/
│   └── system.md          # System prompt for road intelligence
├── tests/
└── package.json
```

## Usage

```typescript
import { ClaudeRunner, MemoryManager } from '@road-intel/claude-runner';

// Create runner with memory management
const runner = new ClaudeRunner({
    memory: {
        maxMessages: 50,
        compactionThreshold: 30,
        summaryModel: 'haiku'  // Use fast model for summaries
    },
    tools: ['query', 'render', 'drilldown', 'export'],
    cwd: '/path/to/project'
});

// Start conversation
await runner.start();

// Send message and get response
const response = await runner.send('Show me roadworks in New Jersey');

// Response includes rendered HTML
console.log(response.html);     // <div class="ri-chart">...</div>
console.log(response.text);     // "I found 47 roadworks..."
console.log(response.artifacts); // [{ type: 'chart', data: {...} }]

// Get memory state
const memory = runner.getMemory();
console.log(memory.summary);    // Compacted summary of old messages
console.log(memory.messages);   // Recent message window

// Stop runner
await runner.stop();
```

## Memory Management

### Compaction Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                    Memory Structure                          │
├─────────────────────────────────────────────────────────────┤
│  SUMMARY (compressed history)                                │
│  "Previous discussion: User explored NJ roadworks on I-95,  │
│   found 3 major closures, exported timeline view."          │
├─────────────────────────────────────────────────────────────┤
│  ACTIVE WINDOW (last N messages)                            │
│  [User]: What about the bridge repairs?                      │
│  [Claude]: Found 2 bridge repair projects...                │
│  [User]: Show timeline                                       │
│  [Claude]: [Timeline rendered]                               │
└─────────────────────────────────────────────────────────────┘
```

### Compaction Triggers
- Message count exceeds `compactionThreshold`
- Context tokens approach limit
- Explicit `runner.compact()` call

### Summary Generation
```typescript
const summary = await runner.compact({
    preserveArtifacts: true,  // Keep references to charts/maps
    preserveEntities: true,   // Keep road names, locations
    maxSummaryTokens: 500
});
```

## MCP Tools

### query
Execute SQL against the road database.
```json
{
    "name": "query",
    "description": "Query road events database",
    "parameters": {
        "sql": "SELECT * FROM road_events WHERE state = 'NJ'",
        "limit": 100
    }
}
```

### render
Render query results as visualization.
```json
{
    "name": "render",
    "description": "Render data as chart/map/table",
    "parameters": {
        "type": "chart",
        "chartType": "bar",
        "data": [...],
        "options": { "xField": "road_name", "yField": "count" }
    }
}
```

### drilldown
Perform recursive drill-down analysis.
```json
{
    "name": "drilldown",
    "description": "Drill into specific data point",
    "parameters": {
        "entityType": "road",
        "entityId": "I-95",
        "depth": 2
    }
}
```

### export
Export current view to file.
```json
{
    "name": "export",
    "description": "Export visualization to file",
    "parameters": {
        "format": "html",
        "path": "./exports/analysis.html"
    }
}
```

## CLI

```bash
# Run Claude with road-intel tools
npx @road-intel/claude-runner

# With specific database
npx @road-intel/claude-runner --db ./data/roads.sqlite

# Dry run (no file writes)
npx @road-intel/claude-runner --dry
```

## Environment Variables

```bash
ANTHROPIC_API_KEY=sk-...     # Required for Claude
CLAUDE_CODE_PATH=claude      # Path to claude binary (default: claude)
ROAD_INTEL_DB=./roads.sqlite # Database path
```

## Integration with Electron

```typescript
// In Electron main process
import { ClaudeRunner } from '@road-intel/claude-runner';

const runner = new ClaudeRunner({ ... });

ipcMain.handle('claude:send', async (event, { content }) => {
    const response = await runner.send(content);
    return response;
});

ipcMain.handle('claude:memory', () => {
    return runner.getMemory();
});
```
