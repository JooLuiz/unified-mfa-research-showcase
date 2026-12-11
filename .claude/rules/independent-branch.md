---
description: raw/main is a fully separate branch; it does not track main or any mesh/* branch
alwaysApply: true
---

# Independent branch

`raw/main` is a 100% separate branch. It does not follow `main` or any `mesh/*` branch.

- Do not merge, rebase onto, cherry-pick, or copy patches from `main` or `mesh/*` into `raw/main`.
- Do not merge `raw/main` into `main` or any `mesh/*` branch.
- The comparison rules on `main` do not apply here: branch structure parity, mesh tracks main, cross-branch tests, transport injection, mesh communication restrictions, and transport-agnostic filenames.
- Tests and docs describe only the behavior of `raw/main`.
- Code layout follows [no-shared-packages.md](./no-shared-packages.md).
