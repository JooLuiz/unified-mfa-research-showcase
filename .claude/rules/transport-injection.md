---
description: Clients take an injected transport and do not open fetch, EventSource, or Event Mesh themselves
alwaysApply: true
---

# Transport injection

Client modules in `packages/` and shell command modules in `apps/*/src/commands/` must accept a transport as their first argument. They must not import `@event-mesh/core/mesh`, call `fetch`, construct `EventSource`, or read `window` events directly.

- The shell creates the transport in `src/events/eventBus.js` with `createShellTransport` and passes it to each client.
- On `main` the transport wraps `fetch` and `EventSource` in `packages/server-events`. On `mesh` the same path wraps the Event Mesh client.
- Exception: `packages/server-events` is the transport itself and may import `@event-mesh/core/mesh` on mesh branches. It also owns the iframe channel (`createFrameMessageEvents`): `postMessage` on `main`, Event Mesh on mesh branches. So `packages/iframe-bridge` stays transport-injected.
- On `minimal/main`, the local half of the shell transport is the in-memory bus that `createPageEvents()` returns,
  not window events. Remotes receive the shell transport as the `transport` mount prop and publish on it; they do not
  build their own, except in their standalone dev bootstrap. The remote mount that owns an iframe creates
  `createFrameMessageEvents`; shells do not.
- Tests use `createRecordingTransport` from `test/support/`.
- Shared command and stream URLs live in `packages/server-events/src/eventEndpoints.js`. Shell-only routes live in `apps/*/src/events/eventEndpoints.js`.
