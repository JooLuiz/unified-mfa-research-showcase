---
description: Mesh branches must always contain every commit on main, received by merging main in
alwaysApply: true
---

# Mesh tracks main

This repo compares the same system with and without Event Mesh. That comparison holds only when each `mesh/*` branch is `main` plus its transport changes. Every commit on `main` must also be on every `mesh/*` branch.

- Land shared work on `main` first: tests, shared contracts, packages, domain code, scripts, and rules.
- A mesh branch receives `main`'s changes only by merging `main` into it.
- Do not copy `main`'s changes to mesh any other way: no patch, no cherry-pick, no editing the same lines by hand.
- After a change merges to `main`, merge `main` into each `mesh/*` branch before starting the next change on mesh.
- `git rev-list --count mesh/<branch>..main` must print `0` before mesh work begins, and again before a mesh pull request is opened.
- To check a `main` change on mesh before it merges, apply it to mesh only for the check. Revert the mesh working tree completely afterwards.
- Changes that only the mesh branch needs stay on mesh: the Event Mesh transport and its wiring. Never merge a mesh branch into `main` (see [branch-structure-parity.md](./branch-structure-parity.md)).
- Retired branches such as `mesh/mesh-frontend-with-vanilla-gateway-base-config` are exempt.

## v01, v02, v03, and v04

The versioned mesh branches form a chain: `mesh/mesh-frontend-with-vanilla-gateway-version-02` builds on
`mesh/mesh-frontend-with-vanilla-gateway-version-01`, `mesh/mesh-frontend-with-vanilla-gateway-version-03` builds on
v02, and `mesh/mesh-frontend-with-vanilla-gateway-version-04` builds on v03. Every commit on v01 must also be on v02,
every commit on v02 must also be on v03, and every commit on v03 must also be on v04.

- v02 receives v01's changes only by merging v01 into it. v03 receives v02's changes only by merging v02 into it.
  v04 receives v03's changes only by merging v03 into it.
- `git rev-list --count mesh/mesh-frontend-with-vanilla-gateway-version-02..mesh/mesh-frontend-with-vanilla-gateway-version-01`
  must print `0` before v02 work begins.
- `git rev-list --count mesh/mesh-frontend-with-vanilla-gateway-version-03..mesh/mesh-frontend-with-vanilla-gateway-version-02`
  must print `0` before v03 work begins.
- `git rev-list --count mesh/mesh-frontend-with-vanilla-gateway-version-04..mesh/mesh-frontend-with-vanilla-gateway-version-03`
  must print `0` before v04 work begins.
- After a change merges to `main`, merge `main` into v01, then v01 into v02, then v02 into v03, then v03 into v04.
- Changes made on v02 stay on v02, changes made on v03 stay on v03, and changes made on v04 stay on v04. Never merge
  a later version into an earlier one (v04 into v03, v02, or v01; v03 into v02 or v01; v02 into v01).

## minimal/main

`minimal/main` is `main` with as few communication methods as possible (see
[communication-methods-restrictions.md](./communication-methods-restrictions.md)). It tracks `main` the same way the
mesh branches do, but it is a separate line: it is not part of the mesh chain.

- `minimal/main` receives `main`'s changes only by merging `main` into it. No patch, no cherry-pick, no editing the
  same lines by hand.
- `git rev-list --count minimal/main..main` must print `0` before `minimal/main` work begins, and again before a
  `minimal/main` pull request is opened.
- After a change merges to `main`, merge `main` into `minimal/main` as well as into the mesh chain.
- Changes made on `minimal/main` stay on `minimal/main`. Never merge it into `main` or any `mesh/*` branch, and never
  merge a `mesh/*` branch into it.
