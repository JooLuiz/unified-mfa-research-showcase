# Unified MFE Research Showcase

A monorepo demonstrating a domain-driven micro frontend architecture using:

- Module Federation (Webpack)
- Web Components
- Iframes
- A Vanilla JS Host Shell pattern (one shell per product line)
- A Mock Data Service

The workspaces are organized by **business domain**, not by technology stack. A single domain may host multiple stacks (see `global-layout`).

## Hosts (Application Shells)

- `apps/ecommerce-shell` (Vanilla JS host, port `4200`) - The e-commerce experience.
- `apps/social-media-shell` (Vanilla JS host, port `4500`) - The social media experience that reuses domain MFEs (account, banners) and adds a posts feed.
- `apps/admin-shell` (Vanilla JS host, port `4600`) - The admin experience with a read-only view of all orders and all posts.

## Domain Micro Frontends

| Domain                      | Stack   | Port | Module Federation Name | Notes                                                                                                                |
| --------------------------- | ------- | ---- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `apps/global-layout/header` | React   | 4301 | `global_layout_header` | Header Web Component (`react-header-mfe`).                                                                           |
| `apps/global-layout/footer` | Vue     | 4302 | `global_layout_footer` | Footer Web Component (`vue-footer-mfe`).                                                                             |
| `apps/product-card`         | Vue     | 4303 | `product_card`         | Reusable card mounted by Product List, Showcase and PDP.                                                             |
| `apps/product-showcase`     | Angular | 4304 | `product_showcase`     | Showcase Web Component that mounts Vue Product Cards.                                                                |
| `apps/product-list-page`    | React   | 4305 | `product_list_page`    | PLP with filters; mounts Vue Product Cards.                                                                          |
| `apps/product-details-page` | Angular | 4306 | `product_details_page` | PDP that mounts the Angular Product Showcase.                                                                        |
| `apps/banners`              | React   | 4307 | `banners`              | Promotional Banner remote, reused across both shells.                                                                |
| `apps/formulary`            | Vue     | 4308 | `formulary`            | Agnostic iframe formulary (Vue) configured via `?type=faq` or `?type=post`, plus `vue-formulary-sent` Web Component. |
| `apps/checkout`             | Angular | 4309 | `checkout`             | Checkout Items, Summary, Apply Coupon, plus Empty Checkout iframe page.                                              |
| `apps/account`              | Vue     | 4310 | `account`              | Account Profile and Address components, reused across both shells.                                                   |
| `apps/login`                | React   | 4311 | `login`                | Login form, used to authenticate against the mock service.                                                           |
| `apps/social-media-posts`   | React   | 4312 | `social_media_posts`   | Post feed for the social media shell.                                                                                |
| `apps/order-details`        | Vue     | 4313 | `order_details`        | Order details viewer used by the e-commerce shell `/order-details/{orderId}` route.                                  |

## Shared Packages

| Package                 | Path                     | Notes                                                                                         |
| ----------------------- | ------------------------ | --------------------------------------------------------------------------------------------- |
| `@shared/notifications` | `packages/notifications` | Event Mesh-backed notification publisher and persistent toast center. |
| `@shared/shell-events`  | `packages/shell-events`  | Shared local mesh contracts for shell auth and navigation coordination. |
| `@shared/iframe-bridge` | `packages/iframe-bridge` | Channel-scoped distributed mesh adapter for isolated iframe pages. |

## Mock Data Service (`apps/mock-data-service`, port `4000`)

Base URL: `http://localhost:4000/api`

- `GET /products`, `GET /products/:productId`
- `GET /categories`, `GET /showcases`, `GET /banners`
- `POST /auth/login` - returns `{ token, user }` for the mock users.
- `POST /auth/connection-ticket` - requires `Authorization: Bearer <token>`; returns a plain-text one-time connection ticket.
- `GET /users/me` - requires `Authorization: Bearer <token>` header.
- `PUT /users/me` - updates the current user (full name, gender, address) and persists to `users.json`.
- `GET /posts` - returns the social media feed with embedded authors.
- `POST /posts` - creates a new post for the authenticated user and persists to `posts.json`.
- `POST /faq` - persists FAQ answers to `faq-answers.json`.
- `GET /orders` - returns the orders placed by the authenticated user. Order creation is over Event Mesh (`orders.requested`) and removes that user's saved cart; see `MESH_IMPLEMENTATIONS/notifications.md`.
- `GET /cart` - returns the authenticated user's saved cart (`items`, `appliedCoupon`, `updatedAt`). An unknown user gets an empty cart. Requires a Bearer token. Replacing the cart is `cart-sync.upsert` on Event Mesh.
- `GET /exports/:requestId/download` - downloads the completed CSV for the job owner. Export jobs are created over authenticated Event Mesh (`exports.requested`); see `MESH_IMPLEMENTATIONS/csv-exports.md`.
- `GET /admin/orders` - returns all users' orders with embedded customers. Requires an admin Bearer token.
- `GET /admin/posts` - returns all users' posts with embedded authors. Requires an admin Bearer token.
- `GET /health`

## Event Mesh

Event Mesh transports authenticated backend commands (`orders.requested`, `exports.requested`, `cart-sync.upsert`), saved-cart pushes (`cart-sync.watching` then targeted `cart-sync.changed`), shell-local UI coordination, and channel-scoped iframe relays. Ecommerce and social-media start a restricted guest WebSocket connection for iframe bridge traffic, then upgrade to an authenticated connection after login. Admin remains local-only when logged out. See [`MESH_IMPLEMENTATIONS/iframe-bridge.md`](./MESH_IMPLEMENTATIONS/iframe-bridge.md) for bridge contracts and delivery scope.

### Demo accounts

| Username       | Password      | Role     |
| -------------- | ------------- | -------- |
| `alice.parker` | `password123` | admin    |
| `bruno.silva`  | `password123` | customer |
| `carla.nguyen` | `password123` | customer |

## Local Setup

### Prerequisites

- Node.js 20+
- npm 10+

### Install dependencies

```bash
npm install
```

### Run everything

```bash
npm run dev
```

This starts every domain MFE, the mock data service and all three shells in parallel.

### Build all apps

```bash
npm run build
```

### Run unit tests

```bash
npm test
```

Runs the shared domain and package contract tests with Node's test runner and prints a coverage table. The report covers `apps/mock-data-service/src/domain` and `packages/*/src`. Transport adapters are outside that set, so the same command is the check on every comparison branch.

`npm test` hides console output from unit files that passed. `npm run test:logs` prints that output. `npm run test:coverage` and `npm run coverage` use the quiet unit command.

### Run end-to-end tests

```bash
npm run e2e
```

### Run end-to-end coverage

```bash
npm run e2e:coverage
```

The Playwright process needs Node.js `>= 22.15`. Stop any dev servers first. This command starts its own, with inline source maps, and does not reuse an existing `npm run dev`.

`npm run e2e:coverage` collects Chromium JavaScript coverage with Playwright's `page.coverage` API. `monocart-reporter` merges those entries and writes the v8 report to `coverage/.v8/e2e/index.html` and the raw export to `coverage/.v8/e2e/raw`. `coverage/e2e/index.html` is the Playwright result page. `npm run e2e` does not collect coverage.

The report lists shell, micro frontend, and shared package files that ran in the browser. Cross-origin iframe documents — the FAQ formulary, empty checkout, and the new-post form — are also outside the report, because page coverage stays on the page that owns the test. When this command starts the mock data service, that process writes its own V8 files to `coverage/.v8/server`. The browser report does not include them.

### Combined unit and end-to-end coverage

Three reports, each runnable on its own:

- `npm run test:coverage` runs the unit suite with `NODE_V8_COVERAGE` and writes `coverage/unit/index.html` and `coverage/unit/raw`.
- `npm run e2e:coverage` writes `coverage/.v8/e2e/index.html` and `coverage/.v8/e2e/raw` as described above, and the mock server writes `coverage/.v8/server`. `coverage/e2e/index.html` is the Playwright result page.
- `npm run coverage` runs both, then merges the unit raw directory, the browser raw directory, and the server V8 files into `coverage/combined/index.html` with `scripts/coverage/combineCoverage.js`.

The combined report unions those source sets. Files reached by more than one run (the `packages/*/src` contracts, and server files hit by both unit tests and the running mock service) are merged, not double-counted. It leaves out tests, declarations, `*.types.ts`, app `polyfills.ts`, `bootstrap-app.ts`, and standalone MFE preview entries. Shell bootstrap files and package `src/index.js` stay in the report. Raw V8 files live under `coverage/.v8/` and `coverage/unit/raw`, and are gitignored with the rest of `coverage/`.

## Main Routes

E-commerce shell (`http://localhost:4200`):

- `/` - Home (Banner + Showcase + FAQ iframe).
- `/products` - Product List Page with filters.
- `/promotions` - Promotional banner aggregation.
- `/product?productId=p-01` - Product Details Page.
- `/checkout` - Checkout (Items + Summary + Coupon, or Angular empty-cart iframe). Auth-guarded.

A signed-in shopper has one saved cart. Reloading or opening another ecommerce-shell tab shows that cart, including an applied coupon. Placing an order removes the saved cart. Signing out clears it in the open tabs only; the saved cart returns on the next sign-in. Items added before sign-in stay in that tab and are merged into the saved cart at login. A refresh before sign-in still starts from an empty cart.
- `/order-placed` - Order confirmation.
- `/login` - Login form.
- `/account` - Profile, address, and "My Orders" list. Auth-guarded.
- `/order-details/{orderId}` - Vue Order Details MFE for an individual order. Auth-guarded.

Social media shell (`http://localhost:4500`):

- `/` - Home page with trending posts (grid layout) and the Angular Product Showcase.
- `/posts` - Full posts feed with promotional banners interleaved every 4 posts. Authenticated users can also create new posts via the agnostic Vue formulary iframe; unauthenticated users see a login prompt.
- `/login` - Login form.
- `/account` - Profile, address, and "My Posts" list (grid of the logged-in user's posts). Auth-guarded.

Admin shell (`http://localhost:4600`):

- `/` - Dashboard with total orders, total posts, and total revenue. Admin-guarded.
- `/orders` - Read-only table of all users' orders. Admin-guarded.
- `/posts` - Read-only table of all users' posts. Admin-guarded.
- `/account` - Editable personal profile and address data only. Admin-guarded.
- `/login` - Login form; only accounts with the admin role can proceed.

## Communication Methods

- **Module Federation** - all domain MFEs are exposed via Webpack's `ModuleFederationPlugin` and consumed by the two shells.
- **Web Components** - Header (React), Footer (Vue), Product Showcase (Angular), Formulary Sent (Vue) are exposed as custom HTML elements.
- **Iframes** - FAQ formulary (Vue) and Empty Checkout (Angular) are isolated in iframe pages and communicate through a targeted distributed Event Mesh relay.
- **Event Mesh** - The `@event-mesh/core` npm package. The mock service hosts the gateway on port `3004`; shells configure the mesh client at bootstrap. Catalog, checkout, account, community, and login remotes publish local intents without host callbacks or JWT on mesh (`MESH_IMPLEMENTATIONS/remote-intents.md`). Other feature write-ups live in `MESH_IMPLEMENTATIONS/`.
- **Local Notifications** - Each shell owns a persistent toast center from `@shared/notifications` that subscribes to `notifications.raised` on Event Mesh. Producers call `publishNotification()`, which publishes on mesh (`scope: "local"`). Ecommerce and social-media start with a restricted guest WebSocket mesh and upgrade on login; admin starts local-only and upgrades when authenticated. Backend order placement replies with targeted `notifications.raised` events. Details: `MESH_IMPLEMENTATIONS/notifications.md`.
- **API-Based** - Both shells fetch data from the mock service via the native `fetch` API.
- **CSV Exports** - Account pages create an authenticated export job over HTTP, wait for `exports.completed` / `exports.failed` on Event Mesh, then download the CSV with a second authenticated HTTP request. Details: `MESH_IMPLEMENTATIONS/csv-exports.md`.
- **Admin Reads** - The admin shell reads all orders and posts over HTTP with an admin Bearer token; this is also part of the no-event-mesh control group.
- **Web Storage** - Auth tokens, PLP filters, and post-login redirects remain `localStorage`/`sessionStorage` caches for reload. Live redirect and PLP filter coordination uses local Event Mesh; Order Details receives auth via host-injected `getAuthToken`. Details: `MESH_IMPLEMENTATIONS/storage-coordination.md`.
- **Global State** - Each shell keeps an in-memory `appState` object. Same-tab cart coordination uses local `cart.changed`. The saved cart for a signed-in user is replaced with `cart-sync.upsert` and pushed to that user's other sockets as `cart-sync.changed` (not `window.__APP_SHELL_CART__`).
- **Query Params** - PDP uses `?productId=`; cross-host banner redirects pass filters as query params.
- **URL Changes** - Routing uses `history.pushState` and `popstate`; protected routes redirect to `/login`.

## Authentication & Cross-Host Routing

- Login state lives in `localStorage` under `ecommerce-shell:auth-token`, `social-media-shell:auth-token`, and `admin-shell:auth-token`.
- Each shell exposes its own auth-guarded routes. Direct URL access without a token redirects to `/login`, then back to the requested page. The admin shell additionally requires the admin role; customer logins are rejected with a toast.
- Banners on the social media shell use `window.location.href` to hard-redirect users to `http://localhost:4200/products` with the banner's filters as query parameters.

## License

This project is licensed under the MIT License. See `LICENSE`.
