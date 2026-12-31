# Communication Details

This document is per-branch: each documented branch keeps its own version at this path. This copy describes `main` and the `mesh/*` branches: for each channel, its contracts, endpoints, live-update frames, storage keys, URLs, and the channels each app uses. The legend, the restrictions per branch, and the summary of every documented branch are in [COMMUNICATION_METHODS.md](./COMMUNICATION_METHODS.md). Action ids refer to [ACTIONS.md](./ACTIONS.md).

## Legend

| Key | Branch |
| --- | --- |
| main | `main` |
| v01 | `mesh/mesh-frontend-with-vanilla-gateway-version-01` |
| v02 | `mesh/mesh-frontend-with-vanilla-gateway-version-02` |
| v03 | `mesh/mesh-frontend-with-vanilla-gateway-version-03` |
| v04 | `mesh/mesh-frontend-with-vanilla-gateway-version-04` |

- 🟦 = same as `main`.
- 🟧 = differs from `main`; the cell says how.
- Contracts are written `topic:event`. The same name is used on `main` and every `mesh/*` branch; only the channel under it changes.

## 1. Shell events

Mapped in each shell's `src/events/eventBus.js` (`WINDOW_EVENT_BY_CONTRACT`). On mesh branches the same file wraps the Event Mesh client and publishes with `local` scope.

| Contract | What is sent | main method | v01 – v04 | Actions |
| --- | --- | --- | --- | --- |
| `navigation:render-requested` | Re-render the current route | `global:renderApp` | 🟧 mesh `local` | `eco.render-requested`, `admin.render-requested`, `social.render-requested` |
| `auth:session-changed` | Login, logout or profile refresh | `auth:changed` | 🟧 mesh `local` | `login.submit` |
| `auth:logout-requested` | User asked to log out | `auth:logout-request` | 🟧 mesh `local` | `header.logout`, `*.account-sign-out-everywhere`, `*.session-revoked` |
| `cart:item-add-requested` | `{ productId, quantity }` | `cart:add-item` | 🟧 mesh `local` | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:changed` | Full cart array | `cart:updateGlobalCart` | 🟧 mesh `local` | `checkout.coupon-apply`, `eco.cart-load` |
| `notifications:raised` | Toast `{ type, title, message, durationMs? }` | `{shell}:notification` (one name per shell) | 🟧 mesh `local`, one name for all shells | `eco/admin/social.notification-toast` |

## 2. Page contracts

`packages/server-events/src/createPageEvents.js`. A contract is a page contract when its topic is `catalog`, `community` or `checkout`, or it is `cart:item-update/remove-requested` or `account:*-save-requested`. On `main` the window event name is `topic:event` (except the two legacy cart names above). On mesh the same path wraps the Event Mesh client.

| Contract | Published by | Handled by | Actions |
| --- | --- | --- | --- |
| `catalog:filters-apply-requested` | product-list-page | ecommerce-shell | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `catalog:product-open-requested` | product-card | ecommerce / social shell | `product-card.open`, `product-card.action-open-product` |
| `catalog:promotion-applied` | banners | ecommerce / social shell | `banner.apply-promotion` |
| `cart:item-update-requested` | checkout | ecommerce-shell | `checkout.item-qty` |
| `cart:item-remove-requested` | checkout | ecommerce-shell | `checkout.item-remove` |
| `checkout:coupon-applied` | checkout | ecommerce-shell | `checkout.coupon-apply` |
| `checkout:place-order-requested` | checkout | ecommerce-shell | `checkout.place-order` |
| `account:profile-save-requested` | account | shell | `account.profile-save` |
| `account:address-save-requested` | account | shell | `account.address-save` |
| `community:post-liked` | social-media-posts | social-media-shell | `posts.like-toggle` |
| `community:author-selected` | social-media-posts | social-media-shell (empty handler) | `posts.author-select` |
| `community:post-opened` | social-media-posts (v04 only; `main` to v03 call `onPostClick`) | social-media-shell | `posts.open` |
| `community:post-submitted` | formulary (v04 only; `main` to v03 call `onFormSubmitted`) | social-media-shell | `formulary.post-submit` |

All rows: main = window `CustomEvent`; 🟧 v01 – v04 = Event Mesh `local`.

🟧 v04 has no intent callbacks between a shell and a remote. Besides the two `community` rows above, the notifications bell and page publish `navigation:path-requested` (instead of `navigate`), order-details raises the "Status change rejected" toast itself with `notifications:raised` (instead of `onStatusRejected`), and checkout items subscribes to `cart:changed` (instead of `subscribeToCartChanges`).

## 3. Header element events

| main | v01 – v04 | Actions |
| --- | --- | --- |
| `host:navigate` `CustomEvent` on the header element; the shell calls `navigate(path)` | 🟧 header publishes `navigation:path-requested` | `header.logo`, `header.nav-link`, `header.account`, `header.login`, `header.cart` |
| `host:logout` on the header element; the shell publishes `auth:logout-requested` | 🟧 header publishes `auth:logout-requested` directly | `header.logout` |

## 4. Iframe boundary

`packages/server-events/src/createFrameMessageEvents.js` keeps its path on `main` and every `mesh/*` branch.

| Contract (`iframe-bridge`) | main `postMessage` type | v01 – v04 | Actions |
| --- | --- | --- | --- |
| `resized` | `iframe:resize` | 🟧 `createIframeBridge`, routed by the gateway (`distributed`) | `formulary.resize`, `checkout.empty-resize` |
| `faq-submitted` | `faq:form-submitted` | 🟧 same | `formulary.faq-submit` |
| `post-submitted` | `post:form-submitted` | 🟧 same | `formulary.post-submit` |
| `go-shopping` | `checkout:go-shopping` | 🟧 same | `checkout.empty-go-shopping` |

## 5. Server requests

Clients call `transport.request(topic, event, payload)`. Shared descriptors live in `packages/server-events/src/{catalog,post,account,order,event}Endpoints.js`; shell-only ones in `apps/*/src/events/eventEndpoints.js`. Only `packages/server-events` calls `fetch`.

- **HTTP** = `fetch` to mock-data-service.
- **GW** = gateway command over the Event Mesh connection.

| Request | main | v01 | v02 | v03 | v04 | Actions |
| --- | --- | --- | --- | --- | --- | --- |
| `catalog:products-list` | `GET /products?…` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `plp.load`, `plp.sort`, `eco.catalog-load`, `social.feed-load` |
| `catalog:product-get` | `GET /products/:id` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `pdp.load` |
| `catalog:categories-list` | `GET /categories` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `plp.load` |
| `catalog:showcases-list` / `showcase-get` | `GET /showcases[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `eco.catalog-load`, `showcase.load`, `social.feed-load` |
| `catalog:banners-list` / `banner-get` | `GET /banners[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `eco.catalog-load`, `banner.load`, `social.feed-load` |
| `community-posts:list` / `get` | `GET /posts[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `social.feed-load`, `single-post.load` |
| `auth:login` | `POST /auth/login` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `login.submit` |
| `account:me` | `GET /users/me` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `*.account-load` |
| `account:update` | `PUT /users/me` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `account.profile-save`, `account.address-save` |
| `orders:list` / `get` | `GET /orders[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `eco.account-orders-load`, `order-details.load` |
| `admin-orders:list` / `admin-posts:list` | `GET /admin/orders`, `/admin/posts` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `admin.*-load`, `admin.dashboard-load` |
| `session:sign-out-everywhere` | `POST /auth/sign-out-everywhere` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `*.account-sign-out-everywhere` |
| `notification-inbox:fetch` | `GET /notifications` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `notifications.inbox-live` |
| `cart:fetch` | `GET /cart` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `eco.cart-load` |
| `faq:submit` | `POST /faq` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `formulary.faq-submit` |
| `community-posts:create` | `POST /posts` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | 🟧 GW | `formulary.post-submit` |
| `cart:save` | `PUT /cart` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `*.add-to-cart`, `checkout.item-*`, `checkout.coupon-apply` |
| `stock:reserve` | `POST /stock/reservations` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `*.add-to-cart` |
| `stock:set` | `PUT /stock/reservations` | 🟧 GW, sent as `stock:release` | 🟧 same | 🟧 same | 🟧 same | `checkout.item-qty`, `checkout.item-remove` |
| `stock:watching` | `PUT /stock/watching` | 🟧 GW publish | 🟧 same | 🟧 same | 🟧 same | `*.stock-watch` |
| `orders:place` | `POST /orders` | 🟧 GW (`orders:requested`) | 🟧 same | 🟧 same | 🟧 same | `checkout.place-order` |
| `orders:status-change` | `PUT /orders/:id/status` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `order-details.ship/cancel/deliver/*-cancellation` |
| `community-likes:toggle` | `POST /posts/:id/like` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `posts.like-toggle`, `single-post.like` |
| `notification-inbox:mark-read` / `mark-all-read` | `PUT /notifications/…/read` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `notifications.mark-read`, `notifications.mark-all-read` |
| `exports:csv` | `GET /exports/{orders,posts}.csv` | 🟧 GW job (`exports:requested`) + HTTP `GET /exports/:jobId/download` | 🟧 same as v01 | 🟧 GW job, CSV delivered over mesh | 🟧 same as v03 | `eco.account-export-csv`, `social.account-export-csv` |
| `auth:connection-ticket` | — | — | — | 🟧 GW only (v03 opens no HTTP ticket route) | 🟧 same as v03 | — |

> ACTIONS.md says social CSV export on v01 is still plain HTTP. On the v01 code, `apps/social-media-shell/src/events/eventEndpoints.js` already requests an export job through the gateway and downloads over HTTP, the same as ecommerce.

## 6. Live updates

On `main`, `packages/server-events/src/openEventConnection.js` opens `EventSource` streams. Authenticated streams first get a one-time ticket (`POST …/connection-tickets`). 🟧 On v01 – v04 the same path subscribes to gateway pushes on the single Event Mesh connection; no `EventSource` exists.

| Contract | main stream (SSE event) | Consumers | Actions |
| --- | --- | --- | --- |
| `stock:changed`, `stock:ready` | `/stock/stream?sessionId=` (`stock_changed`, `stock_stream_ready`) | product-card, product-details-page, checkout | `product-card.stock-watch`, `pdp.stock-watch`, `checkout.stock-watch` |
| `orders:status-changed` | `/orders/stream`, `/admin/orders/stream` (`orders.status-changed`) | order-details, admin orders table | `order-details.status-live`, `admin.tables-live` |
| `community-likes:changed` | likes stream (`community.post-likes-changed`) | social-media-posts, single-post | `posts.likes-watch`, `single-post.like` |
| `community-posts:created` | `/posts/stream` (`community.post-created`) | social-media-shell | `social.posts-live` |
| `session:revoked` | `/auth/session-stream` (`session.revoked`) | all shells | `eco/admin/social.session-revoked` |
| `session:ended` | — (🟧 v04 only: gateway push to the other connections of a token after one of them publishes `session:logged-out`) | ecommerce-shell | `header.logout` |
| `notification-inbox:changed` | `/notifications/stream?shell=` (`notification-inbox.changed`) | notifications, shells | `notifications.inbox-live`, `*.notification-toast` |
| `admin-live:order-created` / `post-created` / `likes-changed` | `/admin/events` (`order_created`, `post_created`, `community.post-likes-changed`) | admin-shell | `admin.tables-live`, `admin.dashboard-load` |
| `cart:live-changed` | `/cart/events` (`cart_changed`) | ecommerce-shell | `eco.cart-live` |

## 7. Cross-tab cart

`apps/ecommerce-shell/src/utils/cartSync.js`.

| Mechanism | main | v01 | v02 | v03 | v04 |
| --- | --- | --- | --- | --- | --- |
| Server push `cart:live-changed` | SSE `/cart/events` | 🟧 gateway push | 🟧 gateway push | 🟧 gateway push | 🟧 gateway push |
| `BroadcastChannel` between tabs | yes | 🟦 yes | 🟧 removed | 🟧 removed | 🟧 removed |
| Native `storage` event (logout in another tab) | yes | 🟦 | 🟦 | 🟦 | 🟧 removed → server `session:ended` push |

## 8. Web storage, global state, URL

Same on `main` and every `mesh/*` branch, except the cells marked 🟧.

| Item | Owner | Use | Actions |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` (localStorage) | `src/notifications/sessionState.js` in each shell | Restores the session on boot | `login.submit`, `header.logout` |
| `ecommerce-shell:plp-filters` (localStorage) | `src/utils/PLPFilterActions.js` | Restores the last PLP filters; 🟧 v04: kept in the `/products` URL query instead | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `{shell}:post-login-redirect` (sessionStorage) | `sessionState.js` | Where to go after login; 🟧 v04: module memory | `header.cart`, `social.posts-go-to-login`, `login.submit` |
| `ecommerce-shell:stock-session` (sessionStorage) | `packages/stock-events/src/guestStockSession.js` | Guest stock session id; 🟧 v04: module memory | `*.stock-watch`, `*.add-to-cart` |
| `window.__APP_SHELL_CART__` | `main.js`, `cartActions.js`, `cartSync.js` | Current cart for the shell; 🟧 v03 and v04: removed (nothing read it) | `eco.cart-load`, `checkout.*` |
| `history.pushState` + render request | ecommerce / admin `navigate.js` | In-shell navigation | `*-open`, `*-back`, `*-continue-shopping` |
| single-spa `navigateToUrl` | social `navigate.js` | In-shell navigation | `posts.open`, `social.*-open`, `social.account-back` |
| `location.assign` to ecommerce | social `src/intents/catalogIntentHandlers.js` | Cross-shell redirect | `product-card.open`, `banner.apply-promotion` (social) |
| `?productId=` | product-details-page | Which product to show | `product-card.open` |
| `/order-details/:id` path | order-details (`useOrderDetails.js`) | Which order to show | `eco.account-order-open`, `admin.orders-row-open` |
| Iframe `src` query (`type`, `name`, `email`, `authorId`) | formulary | Form type and autofill | `formulary.*` |
| `popstate` | ecommerce / admin / social | Back/forward | — |

The session token is sent by the host transport (`Authorization` header on `main`, the mesh connection on mesh branches). Remotes such as order-details no longer read `{shell}:auth-token` themselves.

## 9. Channels per app

| App | Shell / page events | Iframe | Server requests | Live updates | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | publishes and handles all shell, cart, catalog, checkout, account contracts | hosts FAQ and empty-checkout iframes | catalog, cart, stock, orders, account, faq, exports, inbox | stock, cart, orders, session, inbox | auth, filters, redirect, `__APP_SHELL_CART__`, `pushState` | (🟧 v03/v04: no `__APP_SHELL_CART__`; v04: filters in the URL, redirect in memory)
| social-media-shell | shell + catalog/community contracts | hosts new-post iframe | catalog, posts, likes, account, exports, inbox | posts, likes, session, inbox | auth, redirect, single-spa, `location.assign` |
| admin-shell | shell contracts | — | admin lists, orders, account, inbox | admin-live, orders, session, inbox | auth, redirect, `pushState` |
| global-layout (header) | `host:*` on main; 🟧 mesh publishes directly | — | — | — | — |
| product-list-page | `catalog:filters-apply-requested` | — | `catalog:products-list`, `categories-list` | — | — |
| product-card | `catalog:product-open-requested`, `cart:item-add-requested` | — | `stock:watching` | `stock:changed` | — |
| product-details-page | `cart:item-add-requested` | — | `catalog:product-get`, `stock:watching` | `stock:changed` | `?productId=` |
| product-showcase | — | — | `catalog:showcase-get` | — | — |
| banners | `catalog:promotion-applied` | — | `catalog:banner-get` | — | — |
| checkout | `cart:item-*`, `checkout:*`; 🟧 v04: subscribes to `cart:changed` | empty-cart iframe | `stock:watching` | `stock:changed` | — |
| order-details | — (🟧 v04: `notifications:raised` for a rejected status change) | — | `orders:get`, `orders:status-change` | `orders:status-changed` | path `:id` |
| login | `auth:session-changed` (mesh), callbacks (main) | — | `auth:login` | — | auth keys (mesh) |
| account | `account:*-save-requested` | — | — | — | — |
| formulary | — (🟧 v04: `community:post-submitted`) | sends resize, faq, post | — | — | iframe `src` query |
| notifications | — (🟧 v04: publishes `navigation:path-requested`) | — | `notification-inbox:*` | `notification-inbox:changed` | — |
| social-media-posts | `community:post-liked`, `community:author-selected`; 🟧 v04: `community:post-opened` | — | `community-likes:watching` | `community-likes:changed` | — |
| single-post | — | — | `community-posts:get`, `community-likes:toggle` | `community-likes:changed` | — |
| mock-data-service | — | gateway routes frames on mesh | serves HTTP routes (main) and gateway commands (mesh) | serves SSE (main) and pushes (mesh) | — |
