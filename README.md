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

| Domain | Stack | Port | Module Federation Name | Notes |
| --- | --- | --- | --- | --- |
| `apps/global-layout/header` | React | 4301 | `global_layout_header` | Header Web Component (`react-header-mfe`). |
| `apps/global-layout/footer` | Vue | 4302 | `global_layout_footer` | Footer Web Component (`vue-footer-mfe`). |
| `apps/product-card` | Vue | 4303 | `product_card` | Reusable card mounted by Product List, Showcase and PDP. |
| `apps/product-showcase` | Angular | 4304 | `product_showcase` | Showcase Web Component that mounts Vue Product Cards. |
| `apps/product-list-page` | React | 4305 | `product_list_page` | PLP with filters; mounts Vue Product Cards. |
| `apps/product-details-page` | Angular | 4306 | `product_details_page` | PDP that mounts the Angular Product Showcase. |
| `apps/banners` | React | 4307 | `banners` | Promotional Banner remote, reused across both shells. |
| `apps/formulary` | Vue | 4308 | `formulary` | Agnostic iframe formulary (Vue) configured via `?type=faq` or `?type=post`, plus `vue-formulary-sent` Web Component. |
| `apps/checkout` | Angular | 4309 | `checkout` | Checkout Items, Summary, Apply Coupon, plus Empty Checkout iframe page. |
| `apps/account` | Vue | 4310 | `account` | Account Profile and Address components, reused across both shells. |
| `apps/login` | React | 4311 | `login` | Login form, used to authenticate against the mock service. |
| `apps/social-media-posts` | React | 4312 | `social_media_posts` | Post feed for the social media shell. |
| `apps/order-details` | Vue | 4313 | `order_details` | Order details viewer used by the e-commerce shell `/order-details/{orderId}` route. |

## Shared Packages

| Package | Path | Notes |
| --- | --- | --- |
| `@shared/notifications` | `packages/notifications` | Shell-local notification bus and toast center, bound per shell to a namespaced event channel. |

## Mock Data Service (`apps/mock-data-service`, port `4000`)

Base URL: `http://localhost:4000/api`

- `GET /products`, `GET /products/:productId`
- `GET /categories`, `GET /showcases`, `GET /banners`
- `POST /auth/login` - returns `{ token, user }` for the mock users.
- `GET /users/me` - requires `Authorization: Bearer <token>` header.
- `PUT /users/me` - updates the current user (full name, gender, address) and persists to `users.json`.
- `GET /posts` - returns the social media feed with embedded authors.
- `POST /posts` - creates a new post for the authenticated user and persists to `posts.json`.
- `POST /faq` - persists FAQ answers to `faq-answers.json`.
- `POST /orders` - persists an order for the authenticated user to `orders.json` and removes that user's saved cart.
- `GET /orders` - returns the orders placed by the authenticated user.
- `GET /cart` - returns the authenticated user's saved cart (`items`, `appliedCoupon`). An unknown user gets an empty cart. Requires a Bearer token.
- `PUT /cart` - replaces the authenticated user's saved cart. Items are `{ productId, quantity }` with a whole quantity of at least 1. `appliedCoupon` is `null` or `{ code, discountPercentage }`. Other signed-in browsers for that user receive the saved cart on the cart stream.
- `POST /cart/connection-tickets` - exchanges a Bearer token for a one-time ticket. Any signed-in user, including an admin, can request one.
- `GET /cart/events?ticket=` - Server-Sent Events stream of `cart_changed` for that ticket's user. The first event is the current cart. Placing an order pushes an empty cart with a new `updatedAt`.
- `GET /exports/orders.csv` - downloads the authenticated user's order history as CSV.
- `GET /exports/posts.csv` - downloads the authenticated user's posts as CSV.
- `GET /admin/orders` - returns all users' orders with embedded customers. Requires an admin Bearer token.
- `GET /admin/posts` - returns all users' posts with embedded authors. Requires an admin Bearer token.
- `GET /health`

### Demo accounts

| Username | Password | Role |
| --- | --- | --- |
| `alice.parker` | `password123` | admin |
| `bruno.silva` | `password123` | customer |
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
- **Mount Props and Callbacks** - The only shell ↔ remote contract. Each remote's `mount*(element, props)` gets data and callbacks; remotes that publish intents get the shell transport as the `transport` prop. The header is mounted with `mountHeader` and talks back through `onNavigate`, `onLogout`, and `onNotificationsSlot`.
- **Iframes** - FAQ formulary (Vue), New Post formulary (Vue), and Empty Checkout (Angular) are isolated in iframe pages. They use `window.postMessage` only with the remote mount that owns the iframe, which checks the message's `source` and `origin`; shells never listen to `message`.
- **In-Memory Shell Bus** - Each shell owns one in-memory bus (`createPageEvents()` in `@shared/server-events`) for `topic:event` contracts such as `navigation:render-requested`, `auth:session-changed`, `cart:item-add-requested`, and the catalog, checkout, account, and community intents remotes publish on their `transport` prop. There are no window or element `CustomEvent`s.
- **Local Notifications** - Each shell owns a page-local notification bus (`notifications:raised` on its in-memory shell bus) and persistent toast center for HTTP command outcomes. The bus and toast center come from the shared `packages/notifications` workspace (`@shared/notifications`), but each shell binds it to its own bus, so notifications do not cross shells, browser tabs, or reach the backend. A future event-mesh integration should adapt completion events into each shell's bus rather than being handled inside the toast UI.
- **API-Based** - Both shells fetch data from the mock service via the native `fetch` API.
- **CSV Exports** - The account pages request authenticated CSV attachments directly over HTTP; this is the no-event-mesh control group for a future event-driven export completion flow.
- **Admin Reads** - The admin shell reads all orders and posts over HTTP with an admin Bearer token; this is also part of the no-event-mesh control group.
- **Web Storage** - PLP filters, auth tokens, post-login redirects, and the guest stock session are persisted in `localStorage`; its `storage` event syncs logout across tabs. `sessionStorage` is not used.
- **Global State** - Each shell keeps an in-memory `appState` object; nothing is shared through `window` globals. Cross-tab cart sync uses the server cart push and the `storage` event, not `BroadcastChannel`.
- **Query Params** - PDP uses `?productId=`; cross-host banner redirects pass filters as query params.
- **URL Changes** - Routing uses `history.pushState` and `popstate`; protected routes redirect to `/login`.

## Authentication & Cross-Host Routing

- Login state lives in `localStorage` under `ecommerce-shell:auth-token`, `social-media-shell:auth-token`, and `admin-shell:auth-token`.
- Each shell exposes its own auth-guarded routes. Direct URL access without a token redirects to `/login`, then back to the requested page. The admin shell additionally requires the admin role; customer logins are rejected with a toast.
- Banners on the social media shell use `window.location.href` to hard-redirect users to `http://localhost:4200/products` with the banner's filters as query parameters.

## License

This project is licensed under the MIT License. See `LICENSE`.
