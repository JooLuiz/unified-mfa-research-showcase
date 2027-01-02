---
description: Per-branch communication restrictions — no CustomEvent relays, postMessage, or event streams on mesh/* branches, plus no BroadcastChannel from v02, no HTTP to mock-data-service or window globals from v03, and no sessionStorage, storage event, intent callbacks, or non-auth localStorage on v04; minimal/main keeps only mount props, owner-scoped postMessage, HTTP, SSE, localStorage/storage, and URL
alwaysApply: true
---

# Communication method restrictions

Every section of this file applies to `mesh/*` branches, except the `minimal/main` subsection. `minimal/main` is
not in the mesh chain: only its own subsection under [Per-branch additions](#per-branch-additions) applies to it.

On any branch whose name starts with `mesh/`, messages that already are, or are destined to become, Event Mesh
messages travel over Event Mesh. Source under `apps/` and `packages/` must not route them through the browser
channels below.

## No CustomEvent relays

Do not add a `window.dispatchEvent(new CustomEvent(...))` / `window.addEventListener` pair to relay a payload that
already is, or is destined to become, an Event Mesh message.

- `mesh.subscribe(topic, event, callback)` already supports any number of independent subscribers for the
  same topic/event (no scope filtering); a CustomEvent relay adds no capability mesh does not already provide.
- `@event-mesh/core/mesh` is shared `singleton: true` in every app's `webpack.config.js`, so any micro frontend can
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

This file is identical on every branch. Each mesh row adds to the rows above it; the sections above apply from v01
on. The `minimal/main` row stands alone.

| Branch | Restrictions |
|---|---|
| `main` | None. Window events, `postMessage`, `EventSource`, and HTTP are used by design. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-01` | The sections above. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-02` | v01, plus no `BroadcastChannel`. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-03` | v02, plus no HTTP requests from client code to mock-data-service and no window globals. |
| `mesh/mesh-frontend-with-vanilla-gateway-version-04` | v03, plus no `sessionStorage`, no `storage` event, no intent callbacks between a shell and a remote, and `localStorage` only for the auth record. |
| `minimal/main` | Not in the mesh chain. Only the methods listed in [minimal/main](#minimalmain-minimal-communication). |

### v02: no BroadcastChannel

Source under `apps/` and `packages/` must not use `BroadcastChannel`. Cross-tab delivery goes through Event Mesh:
the server pushes to every tab of the user, and the native `storage` event covers local state.

Done: `apps/ecommerce-shell/src/utils/cartSync.js` no longer opens a `BroadcastChannel`. Other tabs follow the
server `cart/live-changed` push and the native `storage` event.

### v03: no HTTP to mock-data-service, no window globals

Client code under `apps/` and `packages/` must not call `fetch`, `XMLHttpRequest`, or an HTTP library against
mock-data-service. Commands, queries, and connection-ticket requests go through the shell transport
(`packages/server-events`), which on this branch sends them over the Event Mesh client's gateway connection.

- `packages/server-events` must not fall back to `fetch` on v03.
- mock-data-service's HTTP routes in `src/routes/` stay; `main` uses them.
- Loading bundles, `remoteEntry.js`, and static assets is not a mock-data-service request.

Source under `apps/` and `packages/` must not put shared state on `window` (`window.__*`). Done: the write-only
`window.__APP_SHELL_CART__` is gone; checkout gets the cart through the `cartItems` mount prop.

### v04: no sessionStorage, storage event, or intent callbacks

Source under `apps/` and `packages/` on v04:

- Must not use `sessionStorage`. The post-login redirect and the guest stock id live in module memory
  (`src/notifications/sessionState.js`, `packages/stock-events/src/guestStockSession.js`).
- Must not listen for the `storage` event. Cross-tab state comes from gateway pushes: a logout publishes
  `session/logged-out`, and the server sends `session/ended` to the other connections that hold the same token
  (`apps/mock-data-service/src/infrastructure/sessionEvents.js`).
- No shell passes a function-valued intent callback to a remote. Mount props carry data (container, snapshots
  such as `cartItems`, config such as `apiBaseUrl`, flags such as `cardsClickable`), the shell `transport` object,
  and composition mounters (`mountSimilarProducts`, `mountProductCard`). Remote → shell intents go through
  Event Mesh.
- Uses `localStorage` only for the auth record (token and user). UI state such as the product-list filters lives
  in the URL.

### minimal/main: minimal communication

`minimal/main` is `main` with as few communication methods as possible. It tracks `main` by merge and is not part of
the mesh chain (see [mesh-tracks-main.md](./mesh-tracks-main.md)). Every action and every app's nature (Web
Components, iframes, single-spa, Angular/Vue/React remotes) stays the same; only how they talk is restricted.

Allowed:

- Mount props and callbacks: the only contract between a shell and a remote. The shell transport travels as the
  `transport` mount prop, and remotes publish their intents on it.
- `postMessage`, only between an iframe page and the remote mount function that owns the iframe. The mount checks
  `event.source` against its own iframe and `event.origin` against the remote's origin. Shells never listen to
  `message`.
- HTTP from client code to mock-data-service, through the shell transport.
- Server-sent events (`EventSource`) from mock-data-service, through the shell transport.
- `localStorage` and its `storage` event, for persistence and cross-tab sync.
- URL and history (`pushState`, `replaceState`, `popstate`, single-spa routing).

Not allowed:

- Window `CustomEvent`s. Signals inside a shell use the in-memory bus that `createPageEvents()` returns.
- Element `CustomEvent`s or element properties as the shell ↔ remote API. A Web Component may still take props
  from its own remote's mount function.
- `BroadcastChannel`. Cross-tab cart sync uses the SSE cart push and the `storage` event.
- `sessionStorage`. Use `localStorage`.
- Globals on `window` used to share state.

Scope: native DOM events are allowed, and test doubles inside `*.test.js` files are exempt.

### Changing a comparison branch

- Replace a channel inside the module that already owns it. Do not add files, folders, or packages to make the
  switch (see [branch-structure-parity.md](./branch-structure-parity.md)).
- Never edit, skip, or gate a shared `*.test.js` or `e2e/**/*.spec.js` file to fit one branch (see
  [cross-branch-tests.md](./cross-branch-tests.md)). When a shared test fails on a branch only because a channel was
  removed, log it in `temp/cross-branch-test-conflicts.md` with the failing assertion, the reason, and a candidate
  assertion that passes on `main` and every mesh branch. `minimal/main` follows its own exception in that rule.
- Add a new branch-specific restriction as a row and subsection here, on `main` first (see
  [mesh-tracks-main.md](./mesh-tracks-main.md)). Do not add branch-only rule files.

## Scope

- Native DOM events (`popstate`, `storage`, `click`, `resize`) are allowed.
- Test doubles inside `*.test.js` and `e2e/**/*.spec.js` files are exempt.
- On `main`, `apps/ecommerce-shell/src/events/eventBus.js` wraps window events, `createFrameMessageEvents.js` wraps
  `postMessage`, and `openEventConnection.js` opens `EventSource` by design (see
  [branch-structure-parity.md](./branch-structure-parity.md)).
