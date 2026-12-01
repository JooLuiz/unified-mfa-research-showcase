---
description: Forbid CustomEvent relays, postMessage, and event streams on mesh/* branches; Event Mesh carries those messages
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

## Scope

- Native DOM events (`popstate`, `storage`, `click`, `resize`) are allowed.
- Test doubles inside `*.test.js` and `e2e/**/*.spec.js` files are exempt.
- `main` is not restricted: `apps/ecommerce-shell/src/events/eventBus.js` wraps window events,
  `createFrameMessageEvents.js` wraps `postMessage`, and `openEventConnection.js` opens `EventSource` there by design (see
  [branch-structure-parity.md](./branch-structure-parity.md)).
