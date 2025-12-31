# Electron App

Interactive desktop application for the Road Intelligence Platform with static HTML export for GitHub Pages.

## Features

### Interactive Mode (Electron)
- Chat interface with natural language queries
- Real-time visualizations (charts, maps, timelines)
- Conversation history sidebar
- Drill-down navigation

### Static Export (GitHub Pages)
- Export conversations as standalone HTML
- Browse history without running the app
- Shareable links to specific analyses

## Architecture

```
electron-app/
├── src/
│   ├── main/              # Main process (Node.js)
│   │   ├── index.ts       # App entry, window management
│   │   ├── ipc.ts         # IPC handlers
│   │   ├── storage.ts     # Conversation persistence
│   │   └── exporter.ts    # Static HTML export
│   ├── renderer/          # Renderer process (Browser)
│   │   ├── index.html     # Main window
│   │   ├── app.ts         # React/vanilla app
│   │   ├── components/    # UI components
│   │   └── styles/        # CSS
│   └── preload/           # Preload scripts
│       └── index.ts       # Secure IPC bridge
├── static/                # Exported HTML output
│   ├── index.html         # Conversation list
│   └── chats/             # Individual chat HTMLs
├── package.json
└── electron-builder.json  # Build config
```

## CLI Options

```bash
# Normal mode - saves to disk
npm start

# Dry run - no disk writes
npm start -- --dry

# Export all conversations to static HTML
npm run export

# Export specific conversation
npm run export -- --chat=chat-123
```

## IPC API

### Main → Renderer
```typescript
// New message from Claude
ipcRenderer.on('claude:message', (event, message: Message) => {})

// Conversation list updated
ipcRenderer.on('conversations:updated', (event, list: Conversation[]) => {})
```

### Renderer → Main
```typescript
// Send user message
ipcRenderer.invoke('claude:send', { content: string })

// Load conversation
ipcRenderer.invoke('conversation:load', { id: string })

// Export to static HTML
ipcRenderer.invoke('export:static', { chatId?: string })
```

## Data Storage

Conversations stored in:
- **macOS**: `~/Library/Application Support/road-intel/`
- **Linux**: `~/.config/road-intel/`
- **Windows**: `%APPDATA%/road-intel/`

```
road-intel/
├── conversations/
│   ├── chat-abc123.json
│   └── chat-def456.json
├── summaries/
│   └── chat-abc123-summary.json
└── config.json
```

## Dependencies

- electron: ^28.0.0
- @anthropic-ai/claude-code (via claude-runner)
- @road-intel/ui-components
- @road-intel/claude-runner
