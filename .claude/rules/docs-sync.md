---
description: After any code change, check whether the docs/ folder needs an update before considering the task done
alwaysApply: true
---

# Docs sync

`docs/` describes how the system behaves on `main` and on every `mesh/*` branch. A code change that makes a doc wrong is not done.

- After any change under `apps/`, `packages/`, `e2e/`, or the scripts, and before reporting the task as done, check every file in `docs/`:
  - `docs/en/ACTIONS.md` and `docs/pt-br/AÇÕES.md`: actions, what they trigger, contracts, and flows.
  - `docs/en/COMMUNICATION_METHODS.md` and `docs/pt-br/MÉTODOS_DE_COMUNICAÇÃO.md`: channels, contracts, endpoints, and branch differences.
  - Any other document added to `docs/` later.
- Update what the change made wrong in the same change.
- Keep the `en` and `pt-br` versions in sync. A change to one is made to the other in the same change.
- When nothing needs to change, say so in the final report: "docs checked, no update needed".
- On a mesh branch, edit only the cells and notes that describe that branch. Shared doc changes land on `main` first (see [mesh-tracks-main.md](./mesh-tracks-main.md)).
