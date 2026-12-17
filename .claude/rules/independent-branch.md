---
description: raw/main is a fully separate branch; it does not track main or any mesh/* branch
alwaysApply: true
---

# Independent branch

`raw/main` is a 100% separate branch. It does not follow `main` or any `mesh/*` branch.

- Do not merge, rebase onto, cherry-pick, or copy patches from `main` or `mesh/*` into `raw/main`. Exception: the cross-branch docs, copied unchanged from `main` (see [docs-sync.md](./docs-sync.md)).
- Do not merge `raw/main` into `main` or any `mesh/*` branch.
- The comparison rules on `main` do not apply here: branch structure parity, mesh tracks main, cross-branch tests, transport injection, mesh communication restrictions, and transport-agnostic filenames.
- Tests and `COMMUNICATION_DETAILS.md` describe only the behavior of `raw/main`; the cross-branch docs cover every documented branch (see [docs-sync.md](./docs-sync.md)).
- Code layout follows [no-shared-packages.md](./no-shared-packages.md).
