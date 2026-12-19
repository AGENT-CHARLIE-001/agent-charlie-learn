# Agent Charlie — Learn

A planned Chrome side panel for turning selected lecture materials into editable, sourced notes for Notion.

This scaffold has no runnable side panel or backend yet. See [AGENTS.md](AGENTS.md) for decisions and the current handoff.

| Path | Purpose |
| --- | --- |
| `extension/public/` | Static extension assets |
| `extension/src/` | Side panel, components, background logic, services, hooks, types and styles |
| `backend/app/` | API routes, services, model providers, data models, database access and integrations |
| `tests/fixtures/` | Synthetic learning materials for repeatable tests |
| `docs/` | Feasibility findings and design notes |

Keep credentials and personal lecture materials outside the repository. Remove each `.gitkeep` when its directory gains a tracked file.
