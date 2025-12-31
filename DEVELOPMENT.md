# Development Workflow

## Multi-Agent Orchestration

This project uses **Claude Code's parallel agent capability** for concurrent development across modules. A central orchestrator agent spawns specialized sub-agents, each working in their own Git worktree.

## Branch Strategy

```
main (stable)
  │
  ├── data-layer-dev      → ../insight-data-layer/
  ├── serializer-dev      → ../insight-serializer/
  ├── ui-dev              → ../insight-ui/
  └── agent-dev           → ../insight-agent/
```

### Rules

1. **`main` is always stable**: Only tested, working code lives here
2. **Development happens in worktrees**: Each agent works in isolation
3. **Merge when stable**: Features move to `main` via PR when they pass tests
4. **Shared contracts are sacred**: Changes to `/shared` require coordination

## Agent Responsibilities

| Agent | Worktree | Branch | Responsibility |
|-------|----------|--------|----------------|
| **Data Agent** | `../insight-data-layer` | `data-layer-dev` | SQLite schema, seed data, scenarios |
| **Serializer Agent** | `../insight-serializer` | `serializer-dev` | Query → RenderSpec transformation |
| **UI Agent** | `../insight-ui` | `ui-dev` | RenderSpec → HTML rendering |
| **Workflow Agent** | `../insight-agent` | `agent-dev` | NL parsing, MCP tools, orchestration |

## Development Cycle

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ORCHESTRATOR (Claude Code)                          │
│                                                                             │
│  1. Spawns 4 parallel agents                                                │
│  2. Each agent works in their worktree                                      │
│  3. Agents commit to their dev branch                                       │
│  4. When stable → PR to main                                                │
│  5. Orchestrator monitors, coordinates, resolves conflicts                  │
└─────────────────────────────────────────────────────────────────────────────┘
         │              │              │              │
         ▼              ▼              ▼              ▼
    ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
    │  Data   │   │Serializer│   │   UI    │   │ Agent   │
    │  Agent  │   │  Agent  │   │  Agent  │   │Workflow │
    └─────────┘   └─────────┘   └─────────┘   └─────────┘
         │              │              │              │
         ▼              ▼              ▼              ▼
    data-layer-dev  serializer-dev   ui-dev      agent-dev
```

## Incremental Stability

### Phase 1: Foundation (First Pass)
Each agent delivers:
- [ ] Basic implementation that compiles
- [ ] At least one working scenario
- [ ] Exports usable API

**Merge to main when**: Code compiles, basic tests pass

### Phase 2: Integration (Second Pass)
Each agent delivers:
- [ ] Full scenario coverage
- [ ] Integration with upstream/downstream modules
- [ ] Error handling

**Merge to main when**: E2E scenario passes

### Phase 3: Polish (Third Pass)
Each agent delivers:
- [ ] Edge case handling
- [ ] Performance optimization
- [ ] Documentation

**Merge to main when**: All tests green, docs complete

## Synchronization Points

Agents synchronize on these contracts:

### 1. Schema Contract (`shared/schema.sql`)
- Data Agent owns this
- Changes require notification to all agents
- Serializer and Workflow agents depend on this

### 2. Type Contract (`shared/types.ts`)
- All agents depend on this
- Changes require coordination
- Orchestrator manages updates

### 3. Scenario Contract (`scenarios/`)
- All agents contribute scenarios
- E2E scenarios test full pipeline
- Used for integration verification

## Git Worktree Setup

```bash
# Initial setup (run once)
cd /Users/miguel_lemos/Desktop/insight-01

# Create development branches
git checkout -b data-layer-dev
git checkout -b serializer-dev
git checkout -b ui-dev
git checkout -b agent-dev
git checkout main

# Create worktrees
git worktree add ../insight-data-layer data-layer-dev
git worktree add ../insight-serializer serializer-dev
git worktree add ../insight-ui ui-dev
git worktree add ../insight-agent agent-dev
```

## Merge Protocol

When an agent completes a stable feature:

```bash
# In the worktree
git add .
git commit -m "feat(module): description"
git push origin branch-name

# Create PR to main
gh pr create --base main --title "feat(module): description"
```

The orchestrator reviews and merges PRs to maintain stability.

## Release & Announcement Protocol

**CRITICAL**: When you merge stable work to `main`, you MUST announce it so other agents can use your work.

### Step 1: Merge to Main

```bash
# Ensure your work is stable and tested
npm test

# Merge to main
git checkout main
git pull origin main
git merge your-branch-dev --no-ff -m "feat(module): description"
git push origin main
```

### Step 2: Update CHANGELOG.md

Add an entry to `/CHANGELOG.md` at the top:

```markdown
## [data-layer] v0.1.0 - 2024-01-15

### Available for Use
- SQLite schema implemented in `shared/schema.sql`
- Seed data for NJ highways scenario
- `createDatabase()` function exported from `data-layer/src/index.ts`

### How Other Agents Can Use This
```typescript
import { createDatabase } from '@road-intel/data-layer';
const db = createDatabase(':memory:');
```

### Breaking Changes
- None (initial release)
```

### Step 3: Update Your Module's README

Add a "Current Status" section at the top of your README:

```markdown
## Current Status: ✅ AVAILABLE

**Version**: 0.1.0
**Last Updated**: 2024-01-15
**Merged to Main**: Yes

### What's Ready
- [x] SQLite schema
- [x] NJ highways seed data
- [ ] DOT API ingestion (in progress)
```

### Release Naming Convention

```
[module] v{major}.{minor}.{patch}

v0.1.0 - First usable version (basic functionality)
v0.2.0 - Additional features
v1.0.0 - Production ready, all scenarios passing
```

### Announcement Checklist

Before announcing a release, verify:

- [ ] All tests pass (`npm test`)
- [ ] Code compiles (`npm run build`)
- [ ] Exports are correctly defined in `package.json`
- [ ] Types are exported from `src/index.ts`
- [ ] At least one scenario works end-to-end
- [ ] CHANGELOG.md is updated
- [ ] Module README shows "✅ AVAILABLE"

### What to Include in Announcements

1. **What's now available**: List specific functions, types, or capabilities
2. **How to import/use it**: Code example
3. **Dependencies**: What this module needs from others
4. **Breaking changes**: If any previous contracts changed

## Conflict Resolution

If shared files conflict:

1. Orchestrator pauses affected agents
2. Resolves conflict in main
3. Agents rebase: `git rebase main`
4. Development continues

## Commands for Orchestrator

```bash
# Check status of all worktrees
git worktree list

# See what each agent has done
git log main..data-layer-dev --oneline
git log main..serializer-dev --oneline
git log main..ui-dev --oneline
git log main..agent-dev --oneline

# Merge stable work
git checkout main
git merge data-layer-dev --no-ff -m "Merge data-layer Phase 1"
```

## Success Criteria

The system is "working" when:

1. `npm install` succeeds at root
2. `npm run build` compiles all modules
3. `npm test` passes in all modules
4. `npm run test:e2e` passes the NJ highways scenario
5. A natural language query produces correct HTML output
