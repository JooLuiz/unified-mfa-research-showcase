---
description: After any code change, check whether the docs/ folder needs an update before considering the task done
alwaysApply: true
---

# Docs sync

`docs/` describes how the system behaves on each documented branch: `main`, every `mesh/*` branch,
`minimal/main`, `raw/main`, and `raw/minimal/main`. A code change that makes a doc wrong is not done.

## What each doc covers

Every doc exists in `docs/en/` and `docs/pt-br/`.

Cross-branch docs: the same file, with the same content, on every documented branch. Each one has one
column per documented branch.

- `ACTIONS.md` / `AÇÕES.md`: every action, what it triggers on each branch, and the complete flows.
- `COMMUNICATION_METHODS.md` / `MÉTODOS_DE_COMUNICAÇÃO.md`: the legend, the restrictions per branch, and the
  summary matrix of channels per branch.

Per-branch doc: the same path on every branch, with different content on each.

- `COMMUNICATION_DETAILS.md` / `DETALHES_DA_COMUNICAÇÃO.md`: the details of each channel: contracts,
  endpoints, live-update frames, storage keys, URLs, and the channels each app uses. On `main` and `mesh/*` it covers `main` and the
  mesh versions, with one column per branch. On `minimal/main`, `raw/main`, and `raw/minimal/main` it covers
  only that branch.

Add any new doc to one of these lists in the same change that creates it.

## When to check

- After any code change, and before reporting the task as done, check every doc above.
- Update what the change made wrong in the same change.
- Keep the `en` and `pt-br` versions in sync. A change to one is made to the other in the same change.
- When nothing needs to change, say so in the final report: "docs checked, no update needed".

## Who owns which cells

### Cross-branch docs: `main` is the source

- Edit cross-branch docs only on `main`, including the columns of the other branches. When a change on
  another branch makes its column wrong, fix that column on `main`.
- `mesh/*` branches and `minimal/main` receive the cross-branch docs only by merging `main` (see [mesh-tracks-main.md](./mesh-tracks-main.md)).
- `raw/main` and `raw/minimal/main` are never merged with `main`. They take the cross-branch docs by
  copying the files unchanged from `main`. This copy is the only exception to their no-copy rule.
- Never edit a cross-branch doc on a branch other than `main`.

### Per-branch doc: each branch is the source

- Each branch edits its own `COMMUNICATION_DETAILS.md`.
- `mesh/*` branches receive `main`'s version by merge and then edit only the cells and notes that
  describe that branch.
- `minimal/main` owns its whole file and describes only `minimal/main`. When a merge from `main` conflicts in
  it, keep `minimal/main`'s version and carry over what `main`'s change made wrong for `minimal/main`.
- `raw/main` and `raw/minimal/main` own their whole file. Nothing is copied between branches.
