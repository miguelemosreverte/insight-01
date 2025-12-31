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
