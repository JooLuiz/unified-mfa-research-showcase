---
description: Forbid BroadcastChannel on mesh v02, on top of the mesh-wide communication restrictions
alwaysApply: true
---

# No browser channels on mesh v02

`mesh/mesh-frontend-with-vanilla-gateway-version-02` follows
[communication-methods-restrictions-on-mesh-branches.md](./communication-methods-restrictions-on-mesh-branches.md)
(no CustomEvent relays, `postMessage`, or event streams). On top of that, source under `apps/` and `packages/`
must not use `BroadcastChannel`.

Cross-tab delivery goes through Event Mesh: the server pushes to every tab of the user. Native DOM events
(`storage`, `popstate`, `click`, `resize`) are allowed.

- Replace a channel inside the module that already owns it. Do not add files, folders, or packages to make the switch (see [branch-structure-parity.md](./branch-structure-parity.md)).
- Never edit, skip, or gate a shared `*.test.js` or `e2e/**/*.spec.js` file to fit this branch (see [cross-branch-tests.md](./cross-branch-tests.md)). When a shared test fails here only because a channel was removed, log it in `temp/cross-branch-test-conflicts.md` with the failing assertion, the reason, and a candidate assertion that passes on `main`, v01, and v02.
- Test doubles inside test files are exempt.

Done: `apps/ecommerce-shell/src/utils/cartSync.js` no longer opens a `BroadcastChannel`. Other tabs follow the server `cart/live-changed` push and the native `storage` event.
