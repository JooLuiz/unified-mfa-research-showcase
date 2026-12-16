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

## Mock Data Service (`apps/mock-data-service`, port `4000`)

Base URL: `http://localhost:4000/api`

- `GET /products`, `GET /products/:productId`
- `GET /categories`, `GET /showcases`, `GET /banners`
- `POST /auth/login` - returns `{ token, user }` for the mock users.
- `POST /auth/sign-out-everywhere` - revokes every session of the Bearer token's user (this one included), ends their live streams with `session.revoked`, and returns `204`.
- Any request whose Bearer token belongs to a revoked session gets `401 { code: "session_revoked" }`.
- `GET /users/me` - requires `Authorization: Bearer <token>` header.
- `PUT /users/me` - updates the current user (full name, gender, address) and persists to `users.json`.
- `GET /posts` - returns the social media feed with embedded authors.
- `POST /posts` - creates a new post for the authenticated user and persists to `posts.json`.
- `POST /faq` - persists FAQ answers to `faq-answers.json`.
- `POST /orders` - persists an order for the authenticated user to `orders.json`.
- `GET /orders` - returns the orders placed by the authenticated user.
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

## Main Routes

E-commerce shell (`http://localhost:4200`):

- `/` - Home (Banner + Showcase + FAQ iframe).
- `/products` - Product List Page with filters and sorting. Active filters and sort are mirrored in the URL (`?searchQuery=&minPrice=&maxPrice=&categoryIds=a,b&sortBy=price-asc`), so the link can be shared.
- `/promotions` - Promotional banner aggregation.
- `/product?productId=p-01` - Product Details Page.
- `/checkout` - Checkout (Items + Summary + Coupon, or Angular empty-cart iframe). Auth-guarded.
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
- `/posts` - Table of all users' posts; clicking a row (or pressing Enter) opens the post. Admin-guarded.
- `/posts/:id` - Post details via the `single-post` remote. Admin-guarded.
- `/account` - Editable personal profile and address data only. Admin-guarded.
- `/login` - Login form; only accounts with the admin role can proceed.

## Communication Methods

- **Module Federation** - all domain MFEs are exposed via Webpack's `ModuleFederationPlugin` and consumed by the two shells.
- **Web Components** - Header (React), Footer (Vue), Product Showcase (Angular), Formulary Sent (Vue) are exposed as custom HTML elements.
- **Mount Props & Callbacks** - Every remote, the header included (`mountHeader`), is mounted with props and reports back through callbacks; this is the only shell ↔ remote contract.
- **Iframes** - FAQ formulary, new-post formulary (Vue) and Empty Checkout (Angular) are isolated in iframe pages; they `postMessage` only to the mount function of the remote that owns them, never to the shell.
- **Event-Emitter** - Shells dispatch and listen to native `CustomEvent` channels (`cart:add-item`, `cart:updateGlobalCart`, `auth:changed`, `auth:logout-request`, `global:renderApp`); data travels in `detail` (e.g. `cart:updateGlobalCart` carries `{ cartItems }`).
- **Local Notifications** - Each shell owns a page-local `CustomEvent` notification bus and persistent toast center for HTTP command outcomes. These notifications do not cross browser tabs or reach the backend.
- **API-Based** - Both shells fetch data from the mock service via the native `fetch` API.
- **CSV Exports** - The account pages request authenticated CSV attachments directly over HTTP; this is the no-event-mesh control group for a future event-driven export completion flow.
- **Admin Reads** - The admin shell reads all orders and posts over HTTP with an admin Bearer token; this is also part of the no-event-mesh control group.
- **Web Storage** - PLP filters, auth tokens, visitor cart and post-login redirects are persisted in `localStorage`; its `storage` event syncs the visitor cart and login state across tabs.
- **Shell State** - Each shell keeps an in-memory `appState` object; nothing is shared through `window` globals.
- **Query Params** - PDP uses `?productId=`; cross-host banner redirects pass filters as query params.
- **URL Changes** - Routing uses `history.pushState` and `popstate`; protected routes redirect to `/login`.

## Authentication & Cross-Host Routing

- Login state lives in `localStorage` under `ecommerce-shell:auth-token`, `social-media-shell:auth-token`, and `admin-shell:auth-token`.
- Each shell exposes its own auth-guarded routes. Direct URL access without a token redirects to `/login`, then back to the requested page. The admin shell additionally requires the admin role; customer logins are rejected with a toast.
- Banners on the social media shell use `window.location.href` to hard-redirect users to `http://localhost:4200/products` with the banner's filters as query parameters.

## License

This project is licensed under the MIT License. See `LICENSE`.
