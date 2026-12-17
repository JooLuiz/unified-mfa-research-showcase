---
description: raw/minimal/main is a fully separate branch; it does not track main, mesh/* or raw/main
alwaysApply: true
---

# Independent branch

`raw/minimal/main` is a 100% separate branch. It does not follow `main`, any `mesh/*` branch, or `raw/main`.

- Do not merge, rebase onto, cherry-pick, or copy patches from `main`, `mesh/*` or `raw/main` into `raw/minimal/main`. Exception: the cross-branch docs, copied unchanged from `main` (see [docs-sync.md](./docs-sync.md)).
- Do not merge `raw/minimal/main` into `main`, any `mesh/*` branch, or `raw/main`.
- The comparison rules on `main` do not apply here: branch structure parity, mesh tracks main, cross-branch tests, transport injection, mesh communication restrictions, and transport-agnostic filenames.
- Tests and `COMMUNICATION_DETAILS.md` describe only the behavior of `raw/minimal/main`; the cross-branch docs cover every documented branch (see [docs-sync.md](./docs-sync.md)).
- Code layout follows [no-shared-packages.md](./no-shared-packages.md).
- Communication follows [minimal-communication.md](./minimal-communication.md).
