# Communication Details

This document is per-branch: each documented branch keeps its own version at this path. This copy describes only `minimal/main`: for each channel, its mount props and callbacks, bus contracts, endpoints, live-update streams, storage keys, URLs, and the channels each app uses. The legend, the restrictions per branch, and the summary of every documented branch are in [COMMUNICATION_METHODS.md](./COMMUNICATION_METHODS.md). Action ids refer to [ACTIONS.md](./ACTIONS.md). Paths are relative to `apps/` unless they start with `packages/`, `test/`, `scripts/` or `e2e/`.

`minimal/main` is `main` with as few communication methods as possible. It has no window or element `CustomEvent`s, no `BroadcastChannel`, no `sessionStorage`, and no globals on `window`. Contracts are written `topic:event`, with the same names as on `main`.

## 1. Mount props and callbacks

Each remote is loaded with Module Federation and exposes a `mount*(element, props)` function that returns a cleanup or a handle. This is the only shell ↔ remote contract. Every remote that publishes an intent or reads through the shell gets the shell transport as the `transport` prop and publishes on it (see [§2](#2-shell-in-memory-bus)).

| Remote | Props in | Callbacks out | Actions |
| --- | --- | --- | --- |
| global-layout header (`mountHeader`) | `state` (`appType`, cart total, item count, auth state, user name); `update(nextState)` on the returned handle | `onNavigate(path)`, `onLogout()`, `onNotificationsSlot(slot \| null)` | `header.*`, `notifications.bell-toggle` |
| product-list-page | `transport`, `apiBaseUrl`, `initialFilters`, `initialSort` | — (publishes `catalog:filters-apply-requested`) | `plp.*` |
| product-card (through list and showcase) | `transport`, `product` / `productId`, `apiBaseUrl`, `actionIntent` | — (publishes `catalog:product-open-requested`, `cart:item-add-requested`) | `product-card.*` |
| product-showcase | `transport`, `showcaseId` / `products` / `productIds`, `apiBaseUrl`, `title`, `displayMode`, `actionIntent`, `mountProductCard` | — (passes `transport` to each card) | `showcase.*` |
| product-details-page | `transport`, `apiBaseUrl`, `mountSimilarProducts` (shell mounts a showcase with `transport`) | — (publishes `cart:item-add-requested`) | `pdp.*` |
| banners | `transport`, `banner` / `bannerId`, `apiBaseUrl` | — (publishes `catalog:promotion-applied`) | `banner.apply-promotion` |
| checkout items / summary / apply coupon | `transport`, `productsById`, `cartItems`, `subtotal`, `discountAmount`, `apiBaseUrl`, `subscribeToCartChanges` | — (publishes `cart:item-*-requested`, `checkout:*`) | `checkout.*` |
| checkout empty (`mountCheckoutEmpty`) | — | `onGoShopping` | `checkout.empty-go-shopping` |
| account (profile, address) | `transport`, `user`, `address` | — (publishes `account:*-save-requested`) | `account.*-save` |
| login | `transport`, `apiBaseUrl`, `redirectAfterLogin` | `onLoginSuccess` | `login.*` |
| social-media-posts (`mountPostFeed`) | `transport`, `posts`, `currentUserId`, `layoutMode`, `title`, `emptyStateMessage`; `update(props)` on the handle | `onPostClick` (publishes `community:*`) | `posts.*` |
| single-post | `apiBaseUrl`, `authToken`, `postId`, `currentUserId`, `canLike` | `navigate` | `single-post.*` |
| order-details | `transport`, `apiBaseUrl`, `actor`, `title`, `message`, `type` | `onStatusRejected` | `order-details.*` |
| notifications | bell and page mounts | `navigate` | `notifications.*` |
| formulary (`mountFaqFormulary`, `mountNewPostFormulary`) | `userName`, `userEmail`, `authorId` (put in the iframe `src`) | `onFormSubmitted` | `formulary.*` |
| formulary sent, footer | — (Web Components with their own attributes) | — | — |

The social feed's showcase is mounted with `mountProductShowcase`; shells do not set element properties as the remote API.

## 2. Shell in-memory bus

`packages/server-events/src/createPageEvents.js` returns an in-memory bus: a `Map` of `topic.event` to subscribers. Each shell's `src/events/eventBus.js` creates one module-scope `pageBus` and passes it to `composeShellEvents`. `isLocalContract` routes the contracts below to the bus and everything else to the server transport. A throwing subscriber is logged and does not stop the others. `distributed` messages are dropped.

Shell contracts (`LOCAL_CONTRACTS`):

| Contract | What is sent | Actions |
| --- | --- | --- |
| `navigation:render-requested` | Re-render the current route | `eco.render-requested`, `admin.render-requested`, `social.render-requested` |
| `auth:session-changed` | Login, logout or profile refresh | `login.submit` |
| `auth:logout-requested` | User asked to log out | `header.logout`, `*.account-sign-out-everywhere`, `*.session-revoked` |
| `cart:item-add-requested` (ecommerce) | `{ productId, quantity }` | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:changed` (ecommerce) | No payload; subscribers read the cart from shell state | `checkout.coupon-apply`, `eco.cart-load`, `eco.cart-live` |
| `notifications:raised` | Toast `{ type, title, message, durationMs? }`, one bus per shell | `eco/admin/social.notification-toast` |

Page contracts (`isPageContract`: topic `catalog`, `community` or `checkout`, or `cart:item-update/remove-requested`, or `account:*-save-requested`), published by remotes on their `transport` prop:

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

## 3. postMessage (iframes)

`packages/server-events/src/createFrameMessageEvents.js`. The iframe page posts to `window.parent`. Only the mount function of the remote that owns the iframe listens: it calls `createFrameMessageEvents({ frame, origin })` and ignores messages whose `source` is not its iframe's window or whose `origin` is not the remote's origin. Shells never listen to `message`.

| Contract (`iframe-bridge`) | `postMessage` type | Sent by | Received by → shell | Actions |
| --- | --- | --- | --- | --- |
| `resized` | `iframe:resize` `{ frameId, height }` | formulary (faq / post), checkout empty page | `mountFaqFormulary`, `mountNewPostFormulary`, `mountCheckoutEmpty` resize their own iframe | `formulary.resize`, `checkout.empty-resize` |
| `faq-submitted` | `faq:form-submitted` | formulary (`type=faq`) | `mountFaqFormulary` → `onFormSubmitted` → ecommerce `faq:submit` | `formulary.faq-submit` |
| `post-submitted` | `post:form-submitted` | formulary (`type=post`) | `mountNewPostFormulary` → `onFormSubmitted` → social `community-posts:create` | `formulary.post-submit` |
| `go-shopping` | `checkout:go-shopping` | checkout empty page | `mountCheckoutEmpty` → `onGoShopping` | `checkout.empty-go-shopping` |

## 4. Server requests

Clients call `transport.request(topic, event, payload)`. Shared descriptors live in `packages/server-events/src/{catalog,post,account,order,event}Endpoints.js`; shell-only ones in `apps/*/src/events/eventEndpoints.js`. Only `packages/server-events` calls `fetch`. The session token goes in the `Authorization` header.

| Request | HTTP | Actions |
| --- | --- | --- |
| `catalog:products-list` | `GET /products?…` | `plp.load`, `plp.sort`, `eco.catalog-load`, `social.feed-load` |
| `catalog:product-get` | `GET /products/:id` | `pdp.load` |
| `catalog:categories-list` | `GET /categories` | `plp.load` |
| `catalog:showcases-list` / `showcase-get` | `GET /showcases[/:id]` | `eco.catalog-load`, `showcase.load`, `social.feed-load` |
| `catalog:banners-list` / `banner-get` | `GET /banners[/:id]` | `eco.catalog-load`, `banner.load`, `social.feed-load` |
| `community-posts:list` / `get` | `GET /posts[/:id]` | `social.feed-load`, `single-post.load` |
| `community-posts:create` | `POST /posts` | `formulary.post-submit` |
| `community-likes:toggle` | `POST /posts/:id/like` | `posts.like-toggle`, `single-post.like` |
| `auth:login` | `POST /auth/login` | `login.submit` |
| `account:me` / `account:update` | `GET` / `PUT /users/me` | `*.account-load`, `account.profile-save`, `account.address-save` |
| `session:sign-out-everywhere` | `POST /auth/sign-out-everywhere` | `*.account-sign-out-everywhere` |
| `cart:fetch` / `cart:save` | `GET` / `PUT /cart` | `eco.cart-load`, `*.add-to-cart`, `checkout.item-*`, `checkout.coupon-apply` |
| `stock:reserve` / `stock:set` | `POST` / `PUT /stock/reservations` | `*.add-to-cart`, `checkout.item-qty`, `checkout.item-remove` |
| `stock:watching` | `PUT /stock/watching` | `*.stock-watch` |
| `orders:list` / `get` / `place` | `GET /orders[/:id]`, `POST /orders` | `eco.account-orders-load`, `order-details.load`, `checkout.place-order` |
| `orders:status-change` | `PUT /orders/:id/status` | `order-details.ship/cancel/deliver/*-cancellation` |
| `admin-orders:list` / `admin-posts:list` | `GET /admin/orders`, `/admin/posts` | `admin.*-load`, `admin.dashboard-load` |
| `notification-inbox:fetch` / `mark-read` / `mark-all-read` | `GET /notifications`, `PUT /notifications/…/read` | `notifications.inbox-live`, `notifications.mark-read`, `notifications.mark-all-read` |
| `faq:submit` | `POST /faq` | `formulary.faq-submit` |
| `exports:csv` | `GET /exports/{orders,posts}.csv` | `eco.account-export-csv`, `social.account-export-csv` |

## 5. Live updates

`packages/server-events/src/openEventConnection.js` opens `EventSource` streams. Authenticated streams first get a one-time ticket (`POST …/connection-tickets`).

| Contract | Stream (SSE event) | Consumers | Actions |
| --- | --- | --- | --- |
| `stock:changed`, `stock:ready` | `/stock/stream?sessionId=` (`stock_changed`, `stock_stream_ready`) | product-card, product-details-page, checkout | `product-card.stock-watch`, `pdp.stock-watch`, `checkout.stock-watch` |
| `orders:status-changed` | `/orders/stream`, `/admin/orders/stream` (`orders.status-changed`) | order-details, admin orders table | `order-details.status-live`, `admin.tables-live` |
| `community-likes:changed` | likes stream (`community.post-likes-changed`) | social-media-posts, single-post | `posts.likes-watch`, `single-post.like` |
| `community-posts:created` | `/posts/stream` (`community.post-created`) | social-media-shell | `social.posts-live` |
| `session:revoked` | `/auth/session-stream` (`session.revoked`) | all shells | `eco/admin/social.session-revoked` |
| `notification-inbox:changed` | `/notifications/stream?shell=` (`notification-inbox.changed`) | notifications, shells | `notifications.inbox-live`, `*.notification-toast` |
| `admin-live:order-created` / `post-created` / `likes-changed` | `/admin/events` (`order_created`, `post_created`, `community.post-likes-changed`) | admin-shell | `admin.tables-live`, `admin.dashboard-load` |
| `cart:live-changed` | `/cart/events` (`cart_changed`) | ecommerce-shell | `eco.cart-live` |

## 6. localStorage and cross-tab sync

| Key | Owner | Use | Actions |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` | each shell's `src/notifications/sessionState.js` | Restores the session on boot | `login.submit`, `header.logout` |
| `{shell}:post-login-redirect` | `sessionState.js` | Where to go after login; removed once read and on logout | `header.cart`, `social.posts-go-to-login`, `login.submit` |
| `ecommerce-shell:plp-filters` | `src/utils/PLPFilterActions.js` | Restores the last PLP filters | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `ecommerce-shell:stock-session` | `packages/stock-events/src/guestStockSession.js` | Guest stock reservation session, shared by the browser's tabs | `*.add-to-cart`, `*.stock-watch` |

`{shell}` is `ecommerce-shell`, `social-media-shell` or `admin-shell`. Shell state lives in each shell's in-memory `appState`; nothing is mirrored on `window`.

Cross-tab cart (`apps/ecommerce-shell/src/utils/cartSync.js`, `eco.cart-live`):

| Mechanism | What it carries |
| --- | --- |
| SSE `cart:live-changed` (`/cart/events`) | The signed-in cart saved from any tab or device |
| Native `storage` event on `ecommerce-shell:auth-token` | Logout in another tab (the token is removed), which clears this tab's cart |

## 7. URL and history

| Item | Owner | Use | Actions |
| --- | --- | --- | --- |
| `history.pushState` + `navigation:render-requested` | ecommerce / admin `navigate.js` | In-shell navigation | `*-open`, `*-back`, `*-continue-shopping` |
| single-spa `navigateToUrl` | social `navigate.js` | In-shell navigation | `posts.open`, `social.*-open`, `social.account-back` |
| `history.replaceState` | shells' page renderers | Redirect to `/login` | — |
| `location.assign` to ecommerce | social `src/intents/catalogIntentHandlers.js` | Cross-shell redirect | `product-card.open`, `banner.apply-promotion` (social) |
| `?productId=` | product-details-page | Which product to show | `product-card.open` |
| `/order-details/:id` path | order-details (`useOrderDetails.js`) | Which order to show | `eco.account-order-open`, `admin.orders-row-open` |
| Iframe `src` query (`type`, `name`, `email`, `authorId`) | formulary | Form type and autofill | `formulary.*` |
| `popstate` | ecommerce / admin / social | Back/forward | — |

## 8. Channels per app

| App | Mount props / bus | Iframe | Server requests | Live updates | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | owns a bus; passes `transport` to remotes; handles shell, cart, catalog, checkout, account contracts; header callbacks | mounts the FAQ and empty-checkout remotes (they own the iframes) | catalog, cart, stock, orders, account, faq, exports, inbox | stock, cart, orders, session, inbox | auth, filters, redirect, stock session, `storage` event, `pushState` |
| social-media-shell | owns a bus; passes `transport`; handles shell, catalog, community contracts; header callbacks | mounts the new-post remote (it owns the iframe) | catalog, posts, likes, account, exports, inbox | posts, likes, session, inbox | auth, redirect, single-spa, `location.assign` |
| admin-shell | owns a bus; passes `transport`; shell contracts; header callbacks | — | admin lists, orders, account, inbox | admin-live, orders, session, inbox | auth, redirect, `pushState` |
| global-layout header | `mountHeader` props and callbacks | — | — | — | — |
| product-list-page | `transport` (filters intent); passes `transport` to cards | — | `catalog:products-list`, `categories-list` | — | — |
| product-card | `transport` (open, add-to-cart intents) | — | `stock:watching` | `stock:changed` | — |
| product-details-page | `transport` (add-to-cart intent) | — | `catalog:product-get`, `stock:watching` | `stock:changed` | `?productId=` |
| product-showcase | `transport`, passed to cards | — | `catalog:showcase-get` | — | — |
| banners | `transport` (promotion intent and read) | — | `catalog:banner-get` | — | — |
| checkout | `transport` (cart and checkout intents); `onGoShopping` | owns the empty-cart iframe | `stock:watching` | `stock:changed` | — |
| order-details | `transport`, `onStatusRejected` | — | `orders:get`, `orders:status-change` | `orders:status-changed` | path `:id` |
| login | `transport`, `onLoginSuccess` | — | `auth:login` | — | — |
| account | `transport` (save intents) | — | — | — | — |
| formulary | `onFormSubmitted` | owns the FAQ and new-post iframes; the iframe page sends resize, faq, post | — | — | iframe `src` query |
| notifications | `navigate` | — | `notification-inbox:*` | `notification-inbox:changed` | — |
| social-media-posts | `transport` (community intents), `onPostClick` | — | `community-likes:watching` | `community-likes:changed` | — |
| single-post | `navigate` | — | `community-posts:get`, `community-likes:toggle` | `community-likes:changed` | — |
| mock-data-service | — | — | serves the HTTP routes | serves SSE | — |

## 9. Tests that differ from main

Only tests tied to a channel `minimal/main` removed differ from `main` (see `.claude/rules/cross-branch-tests.md`, "minimal/main exception"). `e2e/**/*.spec.js` is identical to `main`.

| File | Why it differs |
| --- | --- |
| `test/support/installBrowserGlobals.js`, `test/support/installBrowserTestDoubles.js`, `test/support/README.md` | No `sessionStorage` double and no `window.__APP_SHELL_CART__` |
| `apps/admin-shell/src/pages/loginPage.test.js`, `apps/ecommerce-shell/src/pages/authenticationPages.test.js`, `apps/social-media-shell/src/pages/authenticationPages.test.js` | The post-login redirect is stored in `localStorage` |
| `apps/*-shell/src/events/eventBus.test.js` (3 files) | Remotes publish on `shellTransport` (the in-memory bus); header `host:*` event tests removed |
| `packages/server-events/src/createPageEvents.test.js` | Exists only on `minimal/main`: covers the in-memory bus |
| `apps/social-media-shell/src/pages/feedPage.test.js` | The feed showcase is checked through its `mountProductShowcase` props, not element `.config` |
| `apps/*-shell/src/utils/mountActions.test.js` (3 files) | The header is mounted through a fake `mountHeader` with callbacks |
| `apps/ecommerce-shell/src/pages/homePage.test.js`, `test/support/createPageDocument.js` | The FAQ is mounted through the formulary remote (`mountFaqFormulary`) |
| `scripts/test/federatedRemoteResolver.mjs`, `scripts/test/federatedRemoteStub.mjs` | Resolve and stub `global_layout_header/MountHeader` |
