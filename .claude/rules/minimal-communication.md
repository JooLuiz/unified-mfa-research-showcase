---
description: raw/minimal/main uses as few different communication methods as possible
alwaysApply: true
---

# Minimal communication

`raw/minimal/main` keeps the number of different communication methods as small as possible. Every action and every component's nature (iframes, Web Components, stacks, single-spa) stays the same; only how they talk is restricted.

Allowed methods:

- Mount props and callbacks: the only contract between a shell and a remote loaded with Module Federation.
- Window `CustomEvent`: signals inside a shell. Data travels in `detail`.
- `postMessage`: only between an iframe page and the mount function of the remote that owns it. Shells never listen to `message`.
- HTTP `fetch` to `mock-data-service`.
- Server-sent events (`EventSource`) from `mock-data-service`.
- URL and history (`pushState`, `replaceState`, `popstate`, single-spa routing in the social shell).
- `localStorage` and its `storage` event, for persistence and cross-tab sync.

Not allowed:

- Element `CustomEvent`s or element properties as the shell ↔ remote API (use mount props and callbacks).
- `BroadcastChannel`.
- `sessionStorage`.
- Globals on `window` used to share state.

See [independent-branch.md](./independent-branch.md).
