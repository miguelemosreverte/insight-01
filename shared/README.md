# Shared Contracts

This directory contains the shared contracts between all components.

## Files

| File | Description |
|------|-------------|
| `schema.sql` | SQLite database schema - the contract between data-layer and query-serializer |
| `types.ts` | TypeScript type definitions - the contract for all components |

## Contract Rules

1. **Schema changes require coordination**: Any change to `schema.sql` must be reflected in all components
2. **Type changes require coordination**: Any change to `types.ts` must be reflected in all components
3. **Backwards compatibility**: New fields should be optional; never remove fields without migration

## How to Use

### In data-layer

```typescript
import { RoadEvent, EventType, Severity } from '../shared/types';

// Use the schema
const schema = fs.readFileSync('../shared/schema.sql', 'utf-8');
db.exec(schema);
```

### In query-serializer

```typescript
import { RenderSpec, ChartSpec, MapSpec } from '../shared/types';

function serialize(data: unknown[]): RenderSpec {
    // ...
}
```

### In ui-components

```typescript
import { RenderSpec } from '../shared/types';

function render(spec: RenderSpec): HTMLElement {
    // ...
}
```

### In agent-workflow

```typescript
import { RoadEvent, RenderSpec } from '../shared/types';

// All types available for tool definitions
```

## Updating Contracts

When you need to update a contract:

1. Update the file in `/shared`
2. Run `npm run typecheck` in all components
3. Fix any type errors
4. Update tests
5. Document the change
