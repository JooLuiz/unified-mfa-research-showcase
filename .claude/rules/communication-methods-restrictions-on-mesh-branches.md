---
description: Per-branch communication restrictions — no CustomEvent relays, postMessage, or event streams on mesh/* branches, plus no BroadcastChannel from v02 and no HTTP to mock-data-service on v03
alwaysApply: true
---

# Communication method restrictions on mesh branches

On any branch whose name starts with `mesh/`, messages that already are, or are destined to become, Event Mesh
messages travel over Event Mesh. Source under `apps/` and `packages/` must not route them through the browser
channels below.

## No CustomEvent relays

Do not add a `window.dispatchEvent(new CustomEvent(...))` / `window.addEventListener` pair to relay a payload that
already is, or is destined to become, an Event Mesh message.

- `mesh.subscribe(topic, event, callback)` already supports any number of independent subscribers for the
  same topic/event (no scope filtering); a CustomEvent relay adds no capability mesh does not already provide.
- `event-mesh/mesh` is shared `singleton: true` in every app's `webpack.config.js`, so any micro frontend can
  call `mesh.subscribe` directly and reach the same client instance the gateway talks to.
- When several consumers need the same mesh-delivered payload, each one calls `mesh.subscribe` (directly, or
  through a shared `subscribeToX(listener)` wrapper) instead of fanning out through `window`.

Fixed in this repo: `apps/ecommerce-shell/src/events/cartLiveEvents.js` and
`apps/admin-shell/src/events/adminLiveEvents.js` used to dispatch a `CustomEvent` after receiving a mesh
message and re-subscribe to it with `window.addEventListener`. Both now call `mesh.subscribe` directly from
every consumer.

## No postMessage

Do not call `window.postMessage` or listen for `message` events.

- Iframe-bridge traffic goes through `createIframeBridge` on the Event Mesh client. The host registers a channel,
  and the gateway routes each frame message to the registering tab
  (`apps/mock-data-service/src/inbound/iframeBridgeHandler.js`).
- `packages/server-events/src/createFrameMessageEvents.js` keeps its path on every branch (see
  [branch-structure-parity.md](./branch-structure-parity.md)). On mesh it wraps the Event Mesh client; on `main`
  it wraps `postMessage`.

## No event streams

Do not open `EventSource` connections or serve `text/event-stream` (server-sent events) responses.

- Live updates (cart, stock, order status, likes, notifications, admin tables) reach the browser as gateway
  pushes on the Event Mesh client. The browser subscribes with `mesh.subscribe`, and the server publishes
  through the gateway from `apps/mock-data-service/src/inbound/` and `src/infrastructure/`.
- `packages/server-events/src/openEventConnection.js` keeps its path on every branch. On mesh it uses the
  Event Mesh client's single connection; on `main` it owns the `EventSource` registry. The SSE routes in
  `apps/mock-data-service/src/routes/` stay a `main` concern.

## Per-branch additions

This file is identical on every branch. Each row adds to the rows above it; the sections above apply from v01 on.

| Branch | Restrictions |
|---|---|
| `main` | None. Window events, `postMessage`, `EventSource`, and HTTP are used by design. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-01` | The sections above. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-02` | v01, plus no `BroadcastChannel`. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-03` | v02, plus no HTTP requests from client code to mock-data-service. |

### v02: no BroadcastChannel

Source under `apps/` and `packages/` must not use `BroadcastChannel`. Cross-tab delivery goes through Event Mesh:
the server pushes to every tab of the user, and the native `storage` event covers local state.

Done: `apps/ecommerce-shell/src/utils/cartSync.js` no longer opens a `BroadcastChannel`. Other tabs follow the
server `cart/live-changed` push and the native `storage` event.

### v03: no HTTP to mock-data-service

Client code under `apps/` and `packages/` must not call `fetch`, `XMLHttpRequest`, or an HTTP library against
mock-data-service. Commands, queries, and connection-ticket requests go through the shell transport
(`packages/server-events`), which on this branch sends them over the Event Mesh client's gateway connection.

- `packages/server-events` must not fall back to `fetch` on v03.
- mock-data-service's HTTP routes in `src/routes/` stay; `main` uses them.
- Loading bundles, `remoteEntry.js`, and static assets is not a mock-data-service request.

### Changing a comparison branch

- Replace a channel inside the module that already owns it. Do not add files, folders, or packages to make the
  switch (see [branch-structure-parity.md](./branch-structure-parity.md)).
- Never edit, skip, or gate a shared `*.test.js` or `e2e/**/*.spec.js` file to fit one branch (see
  [cross-branch-tests.md](./cross-branch-tests.md)). When a shared test fails on a branch only because a channel was
  removed, log it in `temp/cross-branch-test-conflicts.md` with the failing assertion, the reason, and a candidate
  assertion that passes on `main` and every mesh branch.
- Add a new branch-specific restriction as a row and subsection here, on `main` first (see
  [mesh-tracks-main.md](./mesh-tracks-main.md)). Do not add branch-only rule files.

## Scope

- Native DOM events (`popstate`, `storage`, `click`, `resize`) are allowed.
- Test doubles inside `*.test.js` and `e2e/**/*.spec.js` files are exempt.
- On `main`, `apps/ecommerce-shell/src/events/eventBus.js` wraps window events, `createFrameMessageEvents.js` wraps
  `postMessage`, and `openEventConnection.js` opens `EventSource` by design (see
  [branch-structure-parity.md](./branch-structure-parity.md)).
