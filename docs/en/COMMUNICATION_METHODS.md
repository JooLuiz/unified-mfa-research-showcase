# Communication Methods

This document summarizes every channel the apps use to talk to each other and to mock-data-service, with one column per documented branch. It is the same on every documented branch, and `main` is its source. The details of each channel (contracts, endpoints, live-update frames, storage keys, URLs, and the channels each app uses) are in [COMMUNICATION_DETAILS.md](./COMMUNICATION_DETAILS.md); each branch keeps its own version of that file, and the links below point to the `main` one. Action ids refer to [ACTIONS.md](./ACTIONS.md).

[Methods per branch](#methods-per-branch) counts the methods each branch uses and shows which ones it removed. [Channels by concern](#channels-by-concern) shows what travels on each channel.

## Legend

| Key | Branch |
| --- | --- |
| main | `main` |
| v01 | `mesh/mesh-frontend-with-vanilla-gateway-version-01` |
| v02 | `mesh/mesh-frontend-with-vanilla-gateway-version-02` |
| v03 | `mesh/mesh-frontend-with-vanilla-gateway-version-03` |
| v04 | `mesh/mesh-frontend-with-vanilla-gateway-version-04` |
| minimal/main | `minimal/main` |
| raw/main | `raw/main` |
| raw/minimal/main | `raw/minimal/main` |

- 🟦 = same as `main`.
- 🟧 = used, but differently from `main`; the cell says how.
- 🟥 = removed: `main` uses it, this branch does not; the cell names what replaced it.
- 🟩 = added: `main` does not use it, this branch does.
- — = not used here and not used on `main`.
- The markers compare every column, raw columns included, with `main`.
- On `main`, `mesh/*` and `minimal/main`, contracts are written `topic:event`. The same name is used on those branches; only the channel under it changes. The raw branches have no contracts: each app calls its channel directly.

## Restrictions per branch

- `main`: none. Window events, `postMessage`, `EventSource`, and HTTP are used by design.
- From `.claude/rules/communication-methods-restrictions.md`:
  - v01: no CustomEvent relays, no `postMessage`, no `EventSource`.
  - v02: v01 plus no `BroadcastChannel`.
  - v03: v02 plus no HTTP from client code to mock-data-service and no window globals.
  - v04: v03 plus no `sessionStorage`, no `storage` event, no intent callbacks between a shell and a remote (mount props carry data, the `transport` object, and composition mounters), and `localStorage` only for the auth record.
  - minimal/main (its `minimal/main` subsection): only mount props and callbacks (the shell transport travels as the `transport` prop), `postMessage` between an iframe page and the remote that owns it, HTTP, SSE, `localStorage` with its `storage` event, and URL and history. No window or element `CustomEvent`s, no element properties as the shell ↔ remote API, no `BroadcastChannel`, no `sessionStorage`, no globals on `window`.
- raw/main: no shared `packages/`. Each app calls `fetch`, `EventSource`, window events, and `postMessage` directly.
- raw/minimal/main (its `minimal-communication.md`): only mount props and callbacks, window `CustomEvent`, `postMessage` between an iframe page and the remote that owns it, HTTP, SSE, URL and history, and `localStorage` with its `storage` event. No element events as the shell ↔ remote API, no `BroadcastChannel`, no `sessionStorage`, no globals on `window`.

## Methods per branch

One row per communication method. A 🟥 cell names what replaced the method on that branch.

| Method | main | v01 | v02 | v03 | v04 | minimal/main | raw/main | raw/minimal/main | Details |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mount props and callbacks | some callbacks: `onLoginSuccess`, `onCancel`, `onGoShopping`, `onPostClick`, `navigate` (notifications, single-post), `onStatusRejected`, `onFormSubmitted` (new post), `subscribeToCartChanges` (checkout items) | 🟧 only `onPostClick`, `navigate`, `onStatusRejected`, `onFormSubmitted` (new post), and `subscribeToCartChanges`; login and the empty checkout use Event Mesh | 🟧 same as v01 | 🟧 same as v01 | 🟧 no intent callbacks: data props, the `transport` object, and the composition mounters `mountSimilarProducts` / `mountProductCard`; remote → shell intents use Event Mesh | 🟧 every remote ↔ shell contract: the `transport` prop, header `onNavigate` / `onLogout` / `onNotificationsSlot`, formulary `onFormSubmitted`, plus `main`'s callbacks | 🟧 every remote → shell intent is a callback | 🟧 same as raw/main, plus the header (`onNavigate`, `onLogout`) | no single section; see the trigger columns in [ACTIONS.md](./ACTIONS.md) |
| Window `CustomEvent` | shell events and page contracts | 🟥 → Event Mesh, `local` scope | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → shell in-memory bus, reached by remotes through the `transport` mount prop | 🟦 | 🟦 | [§1](./COMMUNICATION_DETAILS.md#1-shell-events), [§2](./COMMUNICATION_DETAILS.md#2-page-contracts) |
| Element `CustomEvent` (header `host:*`) | `host:navigate`, `host:logout` | 🟥 → Event Mesh (`navigation:path-requested`, `auth:logout-requested`) | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → `mountHeader` callbacks | 🟦 | 🟥 → `mountHeader` callbacks | [§3](./COMMUNICATION_DETAILS.md#3-header-element-events) |
| `postMessage` | iframe boundary | 🟥 → `createIframeBridge` over Event Mesh | 🟥 → iframe bridge | 🟥 → iframe bridge | 🟥 → iframe bridge | 🟧 only between the iframe page and the remote mount that owns it; shells never listen | 🟦 | 🟧 only between the iframe page and the remote that owns it | [§4](./COMMUNICATION_DETAILS.md#4-iframe-boundary) |
| HTTP `fetch` | every server request | 🟧 reads only; writes and live state go to the gateway | 🟧 same as v01 | 🟥 → gateway commands | 🟥 → gateway commands | 🟦 | 🟦 | 🟦 | [§5](./COMMUNICATION_DETAILS.md#5-server-requests) |
| SSE `EventSource` | live updates, with ticket exchange | 🟥 → gateway pushes | 🟥 → gateway pushes | 🟥 → gateway pushes | 🟥 → gateway pushes | 🟦 | 🟧 one `GET /events?channels=…` endpoint, token in the query | 🟧 same as raw/main | [§6](./COMMUNICATION_DETAILS.md#6-live-updates) |
| Event Mesh (gateway connection) | — | 🟩 shell events, page contracts, iframe bridge, writes, pushes | 🟩 same as v01 | 🟩 same as v01, plus every read | 🟩 same as v03, plus the remote intents that replaced callbacks and the `session:ended` push | — | — | — | the mesh columns of every section |
| `BroadcastChannel` | cart between tabs | 🟦 | 🟥 → server push + `storage` | 🟥 → server push + `storage` | 🟥 → server push | 🟥 → SSE `cart_changed` + `storage` | 🟦 | 🟥 → SSE `cart.changed` + `storage` | [§7](./COMMUNICATION_DETAILS.md#7-cross-tab-cart) |
| `localStorage` | session, filters | 🟦 | 🟦 | 🟦 | 🟧 auth record only; filters → URL | 🟦 | 🟦 | 🟦 | [§8](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) |
| `storage` event | logout in another tab | 🟦 | 🟦 | 🟦 | 🟥 → server `session:ended` push | 🟦 | 🟦 | 🟦 | [§7](./COMMUNICATION_DETAILS.md#7-cross-tab-cart) |
| `sessionStorage` | post-login redirect | 🟦 | 🟦 | 🟦 | 🟥 → module memory | 🟥 → `localStorage` | 🟦 | 🟥 → `localStorage` | [§8](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) |
| Window global (`__APP_SHELL_CART__`) | current cart | 🟦 | 🟦 | 🟥 → nothing; nothing read it (checkout already gets the `cartItems` prop) | 🟥 same as v03 | 🟥 → `cartItems` prop | 🟦 | 🟥 → `cartItems` prop | [§8](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) |
| URL and history | `pushState`, single-spa, `location.assign` | 🟦 | 🟦 | 🟦 | 🟧 also holds the product-list filters (`/products?…`) | 🟦 | 🟦 | 🟦 | [§8](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) |
| **Methods used** | **12** | **9** | **8** | **6** | **4** | **7** | **12** | **8** | — |

## Channels by concern

What travels on each channel, per branch.

| Channel | main | v01 | v02 | v03 | v04 | minimal/main | raw/main | raw/minimal/main | Actions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [Shell events](./COMMUNICATION_DETAILS.md#1-shell-events) (render, auth, cart, notifications) | window `CustomEvent` | 🟥 → Event Mesh, `local` scope | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → shell in-memory bus | 🟦 window `CustomEvent` | 🟦 window `CustomEvent` | `*.render-requested`, `header.logout`, `login.submit`, `product-card.add-to-cart`, `pdp.add-to-cart`, `*.notification-toast` |
| [Page contracts](./COMMUNICATION_DETAILS.md#2-page-contracts) (remote → shell intents) | window `CustomEvent` (`topic:event`) | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local`, plus the intents that replaced callbacks (`community:post-opened`, `community:post-submitted`, `navigation:path-requested` from notifications) | 🟧 same `topic:event` contracts, published on the `transport` mount prop (shell in-memory bus) | 🟧 no contracts; mount callbacks | 🟧 no contracts; mount callbacks | `plp.filters-*`, `plp.tag-remove`, `product-card.open`, `banner.apply-promotion`, `checkout.*`, `account.*-save`, `posts.*` |
| [Header element events](./COMMUNICATION_DETAILS.md#3-header-element-events) | `host:navigate` / `host:logout` on the element | 🟥 → publishes `navigation:path-requested` / `auth:logout-requested` | 🟥 same as v01 | 🟥 same as v01 | 🟥 same as v01 | 🟥 → `mountHeader` callbacks | 🟦 `host:navigate` / `host:logout` on the element | 🟥 → `mountHeader` callbacks | `header.*` |
| [Iframe boundary](./COMMUNICATION_DETAILS.md#4-iframe-boundary) | `window.postMessage` | 🟥 → `createIframeBridge` over Event Mesh (`distributed`) | 🟥 same as v01 | 🟥 same as v01 | 🟥 same as v01 | 🟧 `window.postMessage`, only between the iframe page and the remote that owns it; shells never listen | 🟦 `window.postMessage` | 🟧 `window.postMessage`, only between the iframe page and the remote that owns it; shells never listen | `formulary.*`, `checkout.empty-*` |
| [Server requests](./COMMUNICATION_DETAILS.md#5-server-requests) | HTTP (`fetch`) | 🟧 gateway commands for writes and live state; HTTP kept for reads | 🟧 same as v01 | 🟥 → all gateway commands, no HTTP | 🟥 same as v03 | 🟦 | 🟦 HTTP (`fetch`), called directly in each app | 🟦 same as raw/main | every `*.load`, `login.submit`, `checkout.place-order`, `order-details.*`, `notifications.mark-*`, `*-export-csv` |
| [Live updates](./COMMUNICATION_DETAILS.md#6-live-updates) | `EventSource` (SSE), with ticket exchange | 🟥 → gateway pushes on the mesh connection | 🟥 same as v01 | 🟥 same as v01 (tickets also via gateway) | 🟥 same as v03, plus `session:ended` to the other tabs of a logged-out token | 🟦 | 🟧 `EventSource` on one `GET /events?channels=…` endpoint; private channels take the token in the query, no ticket | 🟧 same as raw/main | `*.stock-watch`, `*.status-live`, `posts.likes-watch`, `notifications.inbox-live`, `*.session-revoked`, `admin.tables-live`, `social.posts-live`, `eco.cart-live` |
| [Cross-tab cart](./COMMUNICATION_DETAILS.md#7-cross-tab-cart) | server push + `BroadcastChannel` + `storage` event | 🟦 push + `BroadcastChannel` + `storage` | 🟥 push + `storage` only | 🟥 push + `storage` only | 🟥 push only; a logout in another tab arrives as `session:ended` | 🟥 SSE `cart_changed` + `storage` only | 🟦 SSE `cart.changed` + `BroadcastChannel` + `storage` | 🟥 SSE `cart.changed` + `storage` only | `eco.cart-live` |
| [Web storage](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) | `localStorage` / `sessionStorage` | 🟦 | 🟦 | 🟦 | 🟧 `localStorage` auth record only; redirect in memory; filters in the URL | 🟥 `localStorage` only | 🟦 | 🟥 `localStorage` only | `login.submit`, `header.cart`, `plp.filters-*`, `social.posts-go-to-login` |
| [Global state](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) | `window.__APP_SHELL_CART__` | 🟦 | 🟦 | 🟥 → none; checkout gets the cart as the `cartItems` prop | 🟥 same as v03 | 🟥 → checkout gets the cart as the `cartItems` prop | 🟦 | 🟥 → checkout gets the cart as the `cartItems` prop | `eco.cart-load`, `checkout.*` |
| [URL, history, query params](./COMMUNICATION_DETAILS.md#8-web-storage-global-state-url) | `pushState`, single-spa, `location.assign` | 🟦 | 🟦 | 🟦 | 🟧 also the product-list filters | 🟦 | 🟦 | 🟦 | `*-open`, `*-back`, `*-continue-shopping`, `*.not-found-home`, `product-card.open` (social) |
