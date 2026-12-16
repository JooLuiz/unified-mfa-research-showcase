# Communication Methods

This document lists every channel the apps use to talk to each other and to `mock-data-service`. Action ids refer to [ACTIONS.md](./ACTIONS.md). Paths are relative to `apps/`.

## 1. Summary

| Channel | Used for | Actions |
| --- | --- | --- |
| [Mount props and callbacks](#2-mount-props-and-callbacks) | Shell → remote data; remote → shell intents | `plp.*`, `product-card.*`, `pdp.add-to-cart`, `checkout.*`, `account.*-save`, `login.submit`, `posts.*`, `banner.apply-promotion` |
| [Window `CustomEvent`](#3-window-customevents) | Shell-wide signals: render, auth, cart, toasts, live posts | `*.render-requested`, `login.submit`, `header.logout`, `*.add-to-cart`, `*.notification-toast`, `*.session-revoked` |
| [Element `CustomEvent`](#4-element-customevents-header) | Header web component → its host shell | `header.*` |
| [`postMessage`](#5-postmessage-iframes) | Iframe pages → their mount function | `formulary.*`, `checkout.empty-*` |
| [HTTP (`fetch`)](#6-http-requests) | Reads and writes to `mock-data-service` | every `*.load`, saves, likes, orders, exports |
| [Server-sent events (`EventSource`)](#7-server-sent-events) | Live updates pushed by `mock-data-service` | `*.stock-watch`, `*.status-live`, `*.likes-watch`, `*-live`, `*.session-revoked`, `notifications.inbox-live` |
| [`BroadcastChannel` + `storage` event](#8-cross-tab-sync) | Cart and login state across tabs | `eco.cart-live` |
| [Web storage](#9-web-storage) | Session, filters, sort, visitor cart, redirects | `login.submit`, `plp.*`, `header.cart`, `social.posts-go-to-login` |
| [Global state](#10-global-state) | `window.__APP_SHELL_CART__` | `eco.cart-load`, `checkout.*` |
| [URL, history, query params](#11-url-history-and-query-params) | Routing, ids in the URL, cross-shell redirects | `*-open`, `*-back`, `*.not-found-home`, `banner.apply-promotion` |

## 2. Mount props and callbacks

Each remote is loaded with Module Federation and exposes a `mount*(element, props)` function that returns a cleanup. The shell passes data and callbacks as props; the remote calls the callbacks to ask the shell to act.

| Remote | Main props in | Callbacks out | Actions |
| --- | --- | --- | --- |
| product-list-page | `apiBaseUrl`, `initialFilters`, `initialSort` | `onFiltersChange`, `onSortChange`, `onProductClick`, `onAddToCart` | `plp.*`, `product-card.open` |
| product-card | `product` / `productId`, `apiBaseUrl`, `actionIntent` | `onProductClick`, `onAddToCart` | `product-card.*` |
| product-showcase | `products` / `productIds` / `showcaseId`, `displayMode`, `actionIntent`, `mountProductCard` | `onProductClick`, `onAddToCart` | `showcase.*` |
| product-details-page | `apiBaseUrl`, `mountSimilarProducts` | `onAddToCart` | `pdp.*` |
| banners | `banner` / `bannerId`, `apiBaseUrl` | `onApplyPromotion` | `banner.apply-promotion` |
| checkout | `productsById`, `subtotal`, `discountAmount`, `apiBaseUrl` | `onQuantityChange`, `onRemoveItem`, `onCouponApplied`, `onPlaceOrder`, `onGoShopping` | `checkout.*` |
| account | `user`, `address` | `onSaveProfile`, `onSaveAddress` | `account.*-save` |
| login | `apiBaseUrl`, `redirectAfterLogin` | `onLoginSuccess`, `onCancel` | `login.*` |
| social-media-posts | `posts`, `apiBaseUrl`, `currentUserId`, `layoutMode` | `onPostClick`, `onLike`, `onAuthorClick` | `posts.*` |
| single-post | `postId`, `apiBaseUrl`, `authToken`, `currentUserId` | — (loads and likes on its own) | `single-post.*` |
| order-details | `orderId`, `apiBaseUrl`, `authToken`, `viewerRole` | — (loads and changes status on its own) | `order-details.*` |
| notifications | `startNotificationInbox({ apiBaseUrl, authToken, app })` | `onNew` (toast), `onOpenLink` | `notifications.*`, `*.notification-toast` |
| formulary | `userName`, `userEmail`, `authorId` (passed on to the iframe `src`) | `onFormSubmitted` | `formulary.*` |

## 3. Window CustomEvents

Dispatched and handled on `window` inside the same shell.

| Event | Payload | Dispatched by | Handled by | Actions |
| --- | --- | --- | --- | --- |
| `global:renderApp` | — | each shell's `navigate.js`, auth guards, post creation | each shell's `main.js` (`renderApp()`) | `*.render-requested` |
| `auth:changed` | — | each shell's `authActions.js` (`setAuthSession`, `refreshCurrentUserFromApi`) | each shell's `main.js` (resyncs live streams, re-renders) | `login.submit` |
| `auth:logout-request` | — | each shell's `mountActions.js` (header `host:logout`), `sessionLive.js` | each shell's `main.js` (clears auth, navigates) | `header.logout`, `*.session-revoked` |
| `auth:session-revoked` | — | each shell's `fetchJson.js` / `authActions.js` (`401 session_revoked`), `sessionLive.js`, `sessionCommands.js` | each shell's `sessionLive.js` ("Session ended" toast, then logout) | `*.session-revoked`, `*.account-sign-out-everywhere` |
| `{shell}:notification` | `{ type, title, message, durationMs? }` | each shell's `notificationBus.js` (`notify`) | each shell's `notificationCenter.js` (toast) | `*.notification-toast`, `*.toast-open` |
| `cart:add-item` | `{ productId, quantity }` | ecommerce `cartActions.js` (from product-card, PDP, showcase callbacks) | ecommerce `main.js` | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:updateGlobalCart` | — | ecommerce `cartQueue.js` | ecommerce `main.js` (writes `__APP_SHELL_CART__`), checkout `checkout-items.ts` | `checkout.*`, `eco.cart-load` |
| `cart:remote-applied` | — | ecommerce `cartSync.js` (cart from another tab or the server) | ecommerce `checkoutPage.js` (re-renders) | `eco.cart-live` |
| `social:posts-changed` | `{ reason: "created" \| "reloaded" }` | social `postsLive.js` | social `postsLive.js` (`keepPostSectionLive` re-renders post lists only) | `social.posts-live` |

`{shell}` is `ecommerce-shell`, `social-media-shell` or `admin-shell`.

## 4. Element CustomEvents (header)

Dispatched on the `react-header-mfe` element; each shell listens in `mountActions.js` or `serverInbox.js`. The shell sends data back by setting `headerElement.state` (`appType`, cart total, item count, auth state, user name).

| Event | Payload | Shell reaction | Actions |
| --- | --- | --- | --- |
| `host:navigate` | `{ path }` | `navigate(path)` | `header.logo`, `header.nav-link`, `header.account`, `header.login`, `header.cart` |
| `host:logout` | — | dispatches `auth:logout-request` | `header.logout` |
| `host:notifications-slot` | `{ element }` | mounts the notifications bell into the slot | `notifications.bell-toggle` |

## 5. postMessage (iframes)

The iframe page posts to `window.parent`; the remote's mount function listens and calls the shell's callback.

| Message `type` | Sent by | Payload | Received by → shell | Actions |
| --- | --- | --- | --- | --- |
| `iframe:resize` | formulary (faq / post), checkout empty page | `{ frameId, height }` | `mountFaqFormulary`, `mountNewPostFormulary`, `mountCheckoutEmpty`, ecommerce `homePage.js` → resize the iframe | `formulary.resize`, `checkout.empty-resize` |
| `faq:form-submitted` | formulary (`type=faq`) | `{ name, email, contactMethod, question }` | `mountFaqFormulary` → ecommerce `POST /faq` | `formulary.faq-submit` |
| `post:form-submitted` | formulary (`type=post`) | `{ content, imageUrl }` | `mountNewPostFormulary` → social `POST /posts` | `formulary.post-submit` |
| `checkout:go-shopping` | checkout empty page | — | `mountCheckoutEmpty` → ecommerce navigates to `/products` | `checkout.empty-go-shopping` |

## 6. HTTP requests

All calls go to `http://localhost:4000/api`. Authenticated calls send `Authorization: Bearer <token>`; any call with a revoked session gets `401 { code: "session_revoked" }`.

### Catalog and promotions

| Request | Called by | Actions |
| --- | --- | --- |
| `GET /products` | ecommerce and social `loadData.js` | `eco.catalog-load`, `social.feed-load` |
| `GET /products?searchQuery&minPrice&maxPrice&categoryIds&sortBy` | product-list-page `productListApi.js` | `plp.load`, `plp.filters-apply`, `plp.sort` |
| `GET /products/:id` | product-card, product-details-page `product-loader.ts` | `product-card.*`, `pdp.load` |
| `GET /categories` | product-list-page | `plp.load` |
| `GET /showcases`, `GET /showcases/:id` | ecommerce and social `loadData.js`; product-showcase `showcase-loader.ts` | `eco.catalog-load`, `showcase.load` |
| `GET /banners`, `GET /banners/:id` | ecommerce and social `loadData.js`; banners `promotional-banner.js` | `eco.catalog-load`, `banner.load` |

### Stock and cart (ecommerce)

| Request | Called by | Actions |
| --- | --- | --- |
| `GET /stock?productIds=…` | product-card, product-details-page, checkout stock watchers | `*.stock-watch` |
| `PUT /stock/reservations/:productId` `{ quantity, sessionId }` | ecommerce `stockCommands.js` (409 `{ available }` when short) | `*.add-to-cart`, `checkout.item-qty`, `checkout.item-remove` |
| `POST /stock/reservations/claim` `{ sessionId }` | ecommerce `stockCommands.js` after login | `login.submit` |
| `GET /cart`, `PUT /cart` `{ items, appliedCoupon }` | ecommerce `cartCommands.js` | `eco.cart-load`, `*.add-to-cart`, `checkout.*` |

### Orders

| Request | Called by | Actions |
| --- | --- | --- |
| `POST /orders` | ecommerce `orderCommands.js` | `checkout.place-order` |
| `GET /orders` | ecommerce `accountPage.js` | `eco.account-orders-load` |
| `GET /orders/:id` | order-details `useOrderDetails.js` | `order-details.load` |
| `PUT /orders/:id/status` | order-details `orderStatusActions.js` | `order-details.ship`, `.deliver`, `.cancel`, `.request-cancellation`, `.accept-cancellation`, `.decline-cancellation` |

### Posts and likes

| Request | Called by | Actions |
| --- | --- | --- |
| `GET /posts` | social `loadData.js`; social-media-posts `likesWatcher.js` (reload after reconnect) | `social.feed-load`, `posts.likes-watch` |
| `GET /posts/:id` | single-post `postApi.js` | `single-post.load` |
| `POST /posts` | social `postCommands.js` | `formulary.post-submit` |
| `POST /posts/:id/like` | social `likeCommands.js`; single-post `postApi.js` | `posts.like-toggle`, `single-post.like` |

### Account, session and admin

| Request | Called by | Actions |
| --- | --- | --- |
| `POST /auth/login` | login `login-form.js` | `login.submit` |
| `POST /auth/sign-out-everywhere` | each shell's `sessionCommands.js` | `*.account-sign-out-everywhere` |
| `GET /users/me` | each shell's `accountLoad.js` (account page), `authActions.js` (bootstrap), `sessionLive.js` (reconnect check) | `*.account-load` |
| `PUT /users/me` | each shell's `accountCommands.js` | `account.profile-save`, `account.address-save` |
| `GET /admin/orders`, `GET /admin/posts` | admin `ordersPage.js`, `postsPage.js`, `dashboardPage.js` | `admin.orders-load`, `admin.posts-load`, `admin.dashboard-load` |

### Notifications, FAQ and exports

| Request | Called by | Actions |
| --- | --- | --- |
| `GET /notifications?app=` | notifications `inboxApi.js` | `notifications.inbox-live` |
| `PUT /notifications/:id/read`, `PUT /notifications/read-all?app=` | notifications `inboxApi.js` | `notifications.mark-read`, `notifications.mark-all-read` |
| `POST /faq` | ecommerce `faqCommands.js` | `formulary.faq-submit` |
| `GET /exports/orders.csv`, `GET /exports/posts.csv` | ecommerce and social `requestCsvExport.js` | `eco.account-export-csv`, `social.account-export-csv` |

## 7. Server-sent events

One endpoint: `GET /events?channels=a,b[&token=…]`. `EventSource` cannot send headers, so private channels take the token in the query. Public channels: `stock`, `likes`, `posts`. Every stream starts with a `ready` event; watchers reload their data after a reconnect.

| Channel | Event(s) | Consumer | Actions |
| --- | --- | --- | --- |
| `stock` (public) | `stock.changed { productId, available }` | product-card, product-details-page, checkout stock watchers | `*.stock-watch` |
| `likes` (public) | `post.likes-changed` | social-media-posts, single-post, social `postsLive.js` | `posts.likes-watch`, `single-post.like` |
| `posts` (public) | `post.created` | social `postsLive.js` | `social.posts-live` |
| `cart` (token) | `cart.changed { sourceTabId, … }` | ecommerce `cartLive.js` | `eco.cart-live` |
| `orders` (token) | `order.status-changed`, `order.created` (admins) | order-details `useOrderStatusLive.js`; admin `adminLiveEvents.js` | `order-details.status-live`, `admin.tables-live` |
| `posts`, `likes` (admin, token) | `post.created`, `post.likes-changed` | admin `adminLiveEvents.js` | `admin.tables-live`, `admin.dashboard-load` |
| `notifications` (token) | `notification.created`, `notification.read`, `notification.read-all` | notifications `inboxStore.js`; shells' `serverInbox.js` (toasts) | `notifications.inbox-live`, `*.notification-toast` |
| `session` (token) | `session.revoked { reason }` | each shell's `sessionLive.js` | `*.session-revoked` |

## 8. Cross-tab sync

| Mechanism | Owner | What it carries | Actions |
| --- | --- | --- | --- |
| `BroadcastChannel("ecommerce-shell:cart")` | ecommerce `cartSync.js` | `{ ownerId, cart, sourceTabId }` to other tabs of the same browser | `eco.cart-live` |
| `storage` event on `ecommerce-shell:auth-token` / `auth-user` | ecommerce `cartLive.js` | Logout or login in another tab | `eco.cart-live` |
| SSE `cart.changed` | ecommerce `cartLive.js` | Cart saved from any device; `sourceTabId` skips the tab's own echo | `eco.cart-live` |

## 9. Web storage

### localStorage

| Key | Owner | Content | Actions |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` | each shell's `authActions.js` | Token and user JSON, restored on boot | `login.submit`, `header.logout`, `*.account-load` |
| `ecommerce-shell:plp-filters` | ecommerce `PLPFilterActions.js` | `{ searchQuery, minPrice, maxPrice, categoryIds }` | `plp.filters-*`, `plp.tag-remove` |
| `ecommerce-shell:plp-sort` | ecommerce `PLPFilterActions.js` | `price-asc` \| `price-desc` \| `name-asc` | `plp.sort` |
| `ecommerce-shell:visitor-session` | ecommerce `visitorSession.js` | Visitor id that owns stock reservations | `*.add-to-cart` |
| `ecommerce-shell:visitor-cart` | ecommerce `visitorSession.js` | Visitor cart; merged into the saved cart on login | `eco.cart-load`, `login.submit` |

### sessionStorage

| Key | Owner | Content | Actions |
| --- | --- | --- | --- |
| `{shell}:post-login-redirect` | each shell's `authActions.js` | Path to open after login | `header.cart`, `social.posts-go-to-login`, `login.submit` |

## 10. Global state

| Item | Written by | Read by | Actions |
| --- | --- | --- | --- |
| `window.__APP_SHELL_CART__` | ecommerce `main.js`, `cartQueue.js` | checkout `checkout-items.ts` | `eco.cart-load`, `checkout.*` |

## 11. URL, history and query params

| Item | Owner | Use | Actions |
| --- | --- | --- | --- |
| `history.pushState` + `global:renderApp` | ecommerce and admin `navigate.js` | In-shell navigation | `*-open`, `*-back`, `*-continue-shopping`, `*.not-found-home` |
| single-spa `navigateToUrl` | social `navigate.js` | In-shell navigation | `posts.open`, `social.*` |
| `history.replaceState` | shells' auth guards; ecommerce `plpUrlFilters.js` | Redirect to `/login`; keep `/products` query in step with filters and sort | `plp.*` |
| `popstate` | all shells' `main.js` | Back / forward re-render | — |
| `/products?searchQuery&minPrice&maxPrice&categoryIds&sortBy` | ecommerce `plpFilterQuery.js`, `plpUrlFilters.js` | Shareable PLP state; banner links from social | `plp.*`, `banner.apply-promotion` |
| `/product?productId=` | product-details-page | Which product to show | `product-card.open` |
| `/order-details/:id` (ecommerce), `/orders/:id` (admin) | shells' routes; order-details via `orderId` prop | Which order to show | `eco.account-order-open`, `admin.orders-row-open` |
| `/posts/:id` (social, admin) | shells' `singlePostPage.js`; single-post via `postId` prop | Which post to show | `posts.open`, `social.account-post-open`, `admin.posts-row-open` |
| `location.assign` / `location.href` to `http://localhost:4200` | social `feedPage.js`, `postsPage.js` | Cross-shell redirect to `/product?productId=` or filtered `/products` | `product-card.open` (social), `banner.apply-promotion` (social) |
| Iframe `src` query (`type`, `name`, `email`, `authorId`) | formulary | Form type and autofill | `formulary.*` |

## 12. Channels per app

| App | Events | Iframe | HTTP | SSE | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | render, auth, session, cart, notification events; header events | hosts FAQ and empty-checkout iframes | catalog, stock, cart, orders, account, faq, exports, session | cart, session | auth, filters, sort, visitor keys, redirect, `__APP_SHELL_CART__`, `BroadcastChannel`, `pushState` |
| social-media-shell | render, auth, session, notification, `social:posts-changed`; header events | hosts new-post iframe | catalog, posts, likes, account, exports, session | posts, likes, session | auth, redirect, single-spa, `location.assign` |
| admin-shell | render, auth, session, notification; header events | — | admin lists, account, session | orders, posts, likes, session | auth, redirect, `pushState` |
| global-layout header | dispatches `host:navigate`, `host:logout`, `host:notifications-slot` | — | — | — | — |
| global-layout footer | — | — | — | — | — |
| product-list-page | callbacks | — | products, categories | — | — |
| product-card | callbacks | — | product, stock | stock | — |
| product-showcase | callbacks | — | showcase | — | — |
| product-details-page | callbacks | — | product, stock | stock | reads `?productId=` |
| banners | callbacks | — | banner | — | — |
| checkout | callbacks; listens to `cart:updateGlobalCart` | empty-cart page posts resize, go-shopping | stock | stock | reads `__APP_SHELL_CART__` |
| order-details | — | — | order, status change | orders | `orderId` prop |
| login | callbacks | — | login | — | — |
| account | callbacks | — | — | — | — |
| formulary | callbacks | iframe page posts resize, faq, post | — | — | reads iframe `src` query |
| notifications | `onOpenLink` callback | — | inbox, mark read | notifications | — |
| social-media-posts | callbacks | — | posts (reload) | likes | — |
| single-post | — | — | post, like | likes | `postId` prop |
| mock-data-service | — | — | serves every route above | serves `/events` | — |
