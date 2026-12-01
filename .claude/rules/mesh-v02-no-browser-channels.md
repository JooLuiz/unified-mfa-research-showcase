# No browser channels on mesh v02

On `mesh/mesh-frontend-with-vanilla-gateway-version-02`, source under `apps/` and `packages/` must not use these browser channels:

- `CustomEvent` (`window.dispatchEvent(new CustomEvent(...))` relays)
- `EventSource`
- `BroadcastChannel`
- `postMessage`

Cross-tab and cross-frame delivery goes through Event Mesh. Native DOM events (`storage`, `popstate`, `click`, `resize`) are allowed.

- Replace a channel inside the module that already owns it. Do not add files, folders, or packages to make the switch (see [branch-structure-parity.md](./branch-structure-parity.md)).
- Never edit, skip, or gate a shared `*.test.js` or `e2e/**/*.spec.js` file to fit this branch (see [cross-branch-tests.md](./cross-branch-tests.md)). When a shared test fails here only because a channel was removed, log it in `temp/cross-branch-test-conflicts.md` with the failing assertion, the reason, and a candidate assertion that passes on `main`, v01, and v02.
- Test doubles inside test files are exempt.

Done: `apps/ecommerce-shell/src/utils/cartSync.js` no longer opens a `BroadcastChannel`. Other tabs follow the server `cart/live-changed` push and the native `storage` event.

Existing debt: the same-origin `postMessage` fallback in `packages/server-events/src/createFrameMessageEvents.js`.
