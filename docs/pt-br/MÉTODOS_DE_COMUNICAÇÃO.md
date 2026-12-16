# Métodos de Comunicação

Este documento lista todos os canais que os apps usam para falar entre si e com o `mock-data-service`. Os ids de ação se referem a [AÇÕES.md](./AÇÕES.md). Os caminhos são relativos a `apps/`.

## 1. Resumo

| Canal | Usado para | Ações |
| --- | --- | --- |
| [Props de montagem e callbacks](#2-props-de-montagem-e-callbacks) | Dados do shell → remote; intenções do remote → shell | `plp.*`, `product-card.*`, `pdp.add-to-cart`, `checkout.*`, `account.*-save`, `login.submit`, `posts.*`, `banner.apply-promotion` |
| [`CustomEvent` na window](#3-customevents-na-window) | Sinais do shell inteiro: render, auth, cart, toasts, posts ao vivo | `*.render-requested`, `login.submit`, `header.logout`, `*.add-to-cart`, `*.notification-toast`, `*.session-revoked` |
| [`CustomEvent` no elemento](#4-customevents-no-elemento-header) | Web component do header → shell que o hospeda | `header.*` |
| [`postMessage`](#5-postmessage-iframes) | Páginas em iframe → sua função de montagem | `formulary.*`, `checkout.empty-*` |
| [HTTP (`fetch`)](#6-requisições-http) | Leituras e escritas no `mock-data-service` | todos os `*.load`, saves, likes, pedidos, exportações |
| [Server-sent events (`EventSource`)](#7-server-sent-events) | Atualizações ao vivo enviadas pelo `mock-data-service` | `*.stock-watch`, `*.status-live`, `*.likes-watch`, `*-live`, `*.session-revoked`, `notifications.inbox-live` |
| [`BroadcastChannel` + evento `storage`](#8-sincronização-entre-abas) | Estado do cart e do login entre abas | `eco.cart-live` |
| [Web storage](#9-web-storage) | Sessão, filtros, ordenação, cart do visitante, redirects | `login.submit`, `plp.*`, `header.cart`, `social.posts-go-to-login` |
| [Estado global](#10-estado-global) | `window.__APP_SHELL_CART__` | `eco.cart-load`, `checkout.*` |
| [URL, histórico, query params](#11-url-histórico-e-query-params) | Rotas, ids na URL, redirects entre shells | `*-open`, `*-back`, `*.not-found-home`, `banner.apply-promotion` |

## 2. Props de montagem e callbacks

Cada remote é carregado com Module Federation e expõe uma função `mount*(element, props)` que retorna um cleanup. O shell passa dados e callbacks como props; o remote chama os callbacks para pedir que o shell aja.

| Remote | Principais props de entrada | Callbacks de saída | Ações |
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
| single-post | `postId`, `apiBaseUrl`, `authToken`, `currentUserId` | — (carrega e curte sozinho) | `single-post.*` |
| order-details | `orderId`, `apiBaseUrl`, `authToken`, `viewerRole` | — (carrega e muda o status sozinho) | `order-details.*` |
| notifications | `startNotificationInbox({ apiBaseUrl, authToken, app })` | `onNew` (toast), `onOpenLink` | `notifications.*`, `*.notification-toast` |
| formulary | `userName`, `userEmail`, `authorId` (repassados para o `src` do iframe) | `onFormSubmitted` | `formulary.*` |

## 3. CustomEvents na window

Disparados e tratados na `window` dentro do mesmo shell.

| Evento | Payload | Disparado por | Tratado por | Ações |
| --- | --- | --- | --- | --- |
| `global:renderApp` | — | `navigate.js` de cada shell, guards de auth, criação de post | `main.js` de cada shell (`renderApp()`) | `*.render-requested` |
| `auth:changed` | — | `authActions.js` de cada shell (`setAuthSession`, `refreshCurrentUserFromApi`) | `main.js` de cada shell (ressincroniza os streams ao vivo e re-renderiza) | `login.submit` |
| `auth:logout-request` | — | `mountActions.js` de cada shell (`host:logout` do header), `sessionLive.js` | `main.js` de cada shell (limpa o auth e navega) | `header.logout`, `*.session-revoked` |
| `auth:session-revoked` | — | `fetchJson.js` / `authActions.js` de cada shell (`401 session_revoked`), `sessionLive.js`, `sessionCommands.js` | `sessionLive.js` de cada shell (toast "Session ended" e depois logout) | `*.session-revoked`, `*.account-sign-out-everywhere` |
| `{shell}:notification` | `{ type, title, message, durationMs? }` | `notificationBus.js` de cada shell (`notify`) | `notificationCenter.js` de cada shell (toast) | `*.notification-toast`, `*.toast-open` |
| `cart:add-item` | `{ productId, quantity }` | `cartActions.js` do ecommerce (a partir dos callbacks de product-card, PDP e vitrine) | `main.js` do ecommerce | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:updateGlobalCart` | — | `cartQueue.js` do ecommerce | `main.js` do ecommerce (escreve `__APP_SHELL_CART__`), `checkout-items.ts` do checkout | `checkout.*`, `eco.cart-load` |
| `cart:remote-applied` | — | `cartSync.js` do ecommerce (cart vindo de outra aba ou do servidor) | `checkoutPage.js` do ecommerce (re-renderiza) | `eco.cart-live` |
| `social:posts-changed` | `{ reason: "created" \| "reloaded" }` | `postsLive.js` do social | `postsLive.js` do social (`keepPostSectionLive` re-renderiza só as listas de posts) | `social.posts-live` |

`{shell}` é `ecommerce-shell`, `social-media-shell` ou `admin-shell`.

## 4. CustomEvents no elemento (header)

Disparados no elemento `react-header-mfe`; cada shell escuta em `mountActions.js` ou `serverInbox.js`. O shell devolve dados preenchendo `headerElement.state` (`appType`, total do cart, quantidade de itens, estado do auth, nome do usuário).

| Evento | Payload | Reação do shell | Ações |
| --- | --- | --- | --- |
| `host:navigate` | `{ path }` | `navigate(path)` | `header.logo`, `header.nav-link`, `header.account`, `header.login`, `header.cart` |
| `host:logout` | — | dispara `auth:logout-request` | `header.logout` |
| `host:notifications-slot` | `{ element }` | monta o sino de notificações no slot | `notifications.bell-toggle` |

## 5. postMessage (iframes)

A página do iframe envia para `window.parent`; a função de montagem do remote escuta e chama o callback do shell.

| `type` da mensagem | Enviado por | Payload | Recebido por → shell | Ações |
| --- | --- | --- | --- | --- |
| `iframe:resize` | formulary (faq / post), página de checkout vazio | `{ frameId, height }` | `mountFaqFormulary`, `mountNewPostFormulary`, `mountCheckoutEmpty`, `homePage.js` do ecommerce → redimensionam o iframe | `formulary.resize`, `checkout.empty-resize` |
| `faq:form-submitted` | formulary (`type=faq`) | `{ name, email, contactMethod, question }` | `mountFaqFormulary` → `POST /faq` do ecommerce | `formulary.faq-submit` |
| `post:form-submitted` | formulary (`type=post`) | `{ content, imageUrl }` | `mountNewPostFormulary` → `POST /posts` do social | `formulary.post-submit` |
| `checkout:go-shopping` | página de checkout vazio | — | `mountCheckoutEmpty` → o ecommerce navega para `/products` | `checkout.empty-go-shopping` |

## 6. Requisições HTTP

Todas as chamadas vão para `http://localhost:4000/api`. Chamadas autenticadas enviam `Authorization: Bearer <token>`; qualquer chamada com sessão revogada recebe `401 { code: "session_revoked" }`.

### Catálogo e promoções

| Requisição | Chamada por | Ações |
| --- | --- | --- |
| `GET /products` | `loadData.js` do ecommerce e do social | `eco.catalog-load`, `social.feed-load` |
| `GET /products?searchQuery&minPrice&maxPrice&categoryIds&sortBy` | `productListApi.js` do product-list-page | `plp.load`, `plp.filters-apply`, `plp.sort` |
| `GET /products/:id` | product-card, `product-loader.ts` do product-details-page | `product-card.*`, `pdp.load` |
| `GET /categories` | product-list-page | `plp.load` |
| `GET /showcases`, `GET /showcases/:id` | `loadData.js` do ecommerce e do social; `showcase-loader.ts` do product-showcase | `eco.catalog-load`, `showcase.load` |
| `GET /banners`, `GET /banners/:id` | `loadData.js` do ecommerce e do social; `promotional-banner.js` do banners | `eco.catalog-load`, `banner.load` |

### Estoque e cart (ecommerce)

| Requisição | Chamada por | Ações |
| --- | --- | --- |
| `GET /stock?productIds=…` | watchers de estoque do product-card, product-details-page e checkout | `*.stock-watch` |
| `PUT /stock/reservations/:productId` `{ quantity, sessionId }` | `stockCommands.js` do ecommerce (409 `{ available }` quando falta estoque) | `*.add-to-cart`, `checkout.item-qty`, `checkout.item-remove` |
| `POST /stock/reservations/claim` `{ sessionId }` | `stockCommands.js` do ecommerce depois do login | `login.submit` |
| `GET /cart`, `PUT /cart` `{ items, appliedCoupon }` | `cartCommands.js` do ecommerce | `eco.cart-load`, `*.add-to-cart`, `checkout.*` |

### Pedidos

| Requisição | Chamada por | Ações |
| --- | --- | --- |
| `POST /orders` | `orderCommands.js` do ecommerce | `checkout.place-order` |
| `GET /orders` | `accountPage.js` do ecommerce | `eco.account-orders-load` |
| `GET /orders/:id` | `useOrderDetails.js` do order-details | `order-details.load` |
| `PUT /orders/:id/status` | `orderStatusActions.js` do order-details | `order-details.ship`, `.deliver`, `.cancel`, `.request-cancellation`, `.accept-cancellation`, `.decline-cancellation` |

### Posts e likes

| Requisição | Chamada por | Ações |
| --- | --- | --- |
| `GET /posts` | `loadData.js` do social; `likesWatcher.js` do social-media-posts (recarrega após reconexão) | `social.feed-load`, `posts.likes-watch` |
| `GET /posts/:id` | `postApi.js` do single-post | `single-post.load` |
| `POST /posts` | `postCommands.js` do social | `formulary.post-submit` |
| `POST /posts/:id/like` | `likeCommands.js` do social; `postApi.js` do single-post | `posts.like-toggle`, `single-post.like` |

### Conta, sessão e admin

| Requisição | Chamada por | Ações |
| --- | --- | --- |
| `POST /auth/login` | `login-form.js` do login | `login.submit` |
| `POST /auth/sign-out-everywhere` | `sessionCommands.js` de cada shell | `*.account-sign-out-everywhere` |
| `GET /users/me` | `accountLoad.js` de cada shell (página de conta), `authActions.js` (bootstrap), `sessionLive.js` (checagem na reconexão) | `*.account-load` |
| `PUT /users/me` | `accountCommands.js` de cada shell | `account.profile-save`, `account.address-save` |
| `GET /admin/orders`, `GET /admin/posts` | `ordersPage.js`, `postsPage.js`, `dashboardPage.js` do admin | `admin.orders-load`, `admin.posts-load`, `admin.dashboard-load` |

### Notificações, FAQ e exportações

| Requisição | Chamada por | Ações |
| --- | --- | --- |
| `GET /notifications?app=` | `inboxApi.js` do notifications | `notifications.inbox-live` |
| `PUT /notifications/:id/read`, `PUT /notifications/read-all?app=` | `inboxApi.js` do notifications | `notifications.mark-read`, `notifications.mark-all-read` |
| `POST /faq` | `faqCommands.js` do ecommerce | `formulary.faq-submit` |
| `GET /exports/orders.csv`, `GET /exports/posts.csv` | `requestCsvExport.js` do ecommerce e do social | `eco.account-export-csv`, `social.account-export-csv` |

## 7. Server-sent events

Um único endpoint: `GET /events?channels=a,b[&token=…]`. O `EventSource` não envia headers, então os canais privados recebem o token na query. Canais públicos: `stock`, `likes`, `posts`. Todo stream começa com um evento `ready`; os watchers recarregam seus dados depois de uma reconexão.

| Canal | Evento(s) | Consumidor | Ações |
| --- | --- | --- | --- |
| `stock` (público) | `stock.changed { productId, available }` | watchers de estoque do product-card, product-details-page e checkout | `*.stock-watch` |
| `likes` (público) | `post.likes-changed` | social-media-posts, single-post, `postsLive.js` do social | `posts.likes-watch`, `single-post.like` |
| `posts` (público) | `post.created` | `postsLive.js` do social | `social.posts-live` |
| `cart` (token) | `cart.changed { sourceTabId, … }` | `cartLive.js` do ecommerce | `eco.cart-live` |
| `orders` (token) | `order.status-changed`, `order.created` (admins) | `useOrderStatusLive.js` do order-details; `adminLiveEvents.js` do admin | `order-details.status-live`, `admin.tables-live` |
| `posts`, `likes` (admin, token) | `post.created`, `post.likes-changed` | `adminLiveEvents.js` do admin | `admin.tables-live`, `admin.dashboard-load` |
| `notifications` (token) | `notification.created`, `notification.read`, `notification.read-all` | `inboxStore.js` do notifications; `serverInbox.js` dos shells (toasts) | `notifications.inbox-live`, `*.notification-toast` |
| `session` (token) | `session.revoked { reason }` | `sessionLive.js` de cada shell | `*.session-revoked` |

## 8. Sincronização entre abas

| Mecanismo | Dono | O que carrega | Ações |
| --- | --- | --- | --- |
| `BroadcastChannel("ecommerce-shell:cart")` | `cartSync.js` do ecommerce | `{ ownerId, cart, sourceTabId }` para as outras abas do mesmo navegador | `eco.cart-live` |
| Evento `storage` em `ecommerce-shell:auth-token` / `auth-user` | `cartLive.js` do ecommerce | Logout ou login em outra aba | `eco.cart-live` |
| SSE `cart.changed` | `cartLive.js` do ecommerce | Cart salvo em qualquer dispositivo; o `sourceTabId` ignora o eco da própria aba | `eco.cart-live` |

## 9. Web storage

### localStorage

| Chave | Dono | Conteúdo | Ações |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` | `authActions.js` de cada shell | Token e JSON do usuário, restaurados no boot | `login.submit`, `header.logout`, `*.account-load` |
| `ecommerce-shell:plp-filters` | `PLPFilterActions.js` do ecommerce | `{ searchQuery, minPrice, maxPrice, categoryIds }` | `plp.filters-*`, `plp.tag-remove` |
| `ecommerce-shell:plp-sort` | `PLPFilterActions.js` do ecommerce | `price-asc` \| `price-desc` \| `name-asc` | `plp.sort` |
| `ecommerce-shell:visitor-session` | `visitorSession.js` do ecommerce | Id do visitante, dono das reservas de estoque | `*.add-to-cart` |
| `ecommerce-shell:visitor-cart` | `visitorSession.js` do ecommerce | Cart do visitante; mesclado ao cart salvo no login | `eco.cart-load`, `login.submit` |

### sessionStorage

| Chave | Dono | Conteúdo | Ações |
| --- | --- | --- | --- |
| `{shell}:post-login-redirect` | `authActions.js` de cada shell | Caminho a abrir depois do login | `header.cart`, `social.posts-go-to-login`, `login.submit` |

## 10. Estado global

| Item | Escrito por | Lido por | Ações |
| --- | --- | --- | --- |
| `window.__APP_SHELL_CART__` | `main.js`, `cartQueue.js` do ecommerce | `checkout-items.ts` do checkout | `eco.cart-load`, `checkout.*` |

## 11. URL, histórico e query params

| Item | Dono | Uso | Ações |
| --- | --- | --- | --- |
| `history.pushState` + `global:renderApp` | `navigate.js` do ecommerce e do admin | Navegação dentro do shell | `*-open`, `*-back`, `*-continue-shopping`, `*.not-found-home` |
| `navigateToUrl` do single-spa | `navigate.js` do social | Navegação dentro do shell | `posts.open`, `social.*` |
| `history.replaceState` | guards de auth dos shells; `plpUrlFilters.js` do ecommerce | Redirect para `/login`; manter a query de `/products` em sincronia com filtros e ordenação | `plp.*` |
| `popstate` | `main.js` de todos os shells | Re-render no voltar / avançar | — |
| `/products?searchQuery&minPrice&maxPrice&categoryIds&sortBy` | `plpFilterQuery.js`, `plpUrlFilters.js` do ecommerce | Estado da PLP compartilhável; links de banner vindos do social | `plp.*`, `banner.apply-promotion` |
| `/product?productId=` | product-details-page | Qual produto mostrar | `product-card.open` |
| `/order-details/:id` (ecommerce), `/orders/:id` (admin) | rotas dos shells; order-details via prop `orderId` | Qual pedido mostrar | `eco.account-order-open`, `admin.orders-row-open` |
| `/posts/:id` (social, admin) | `singlePostPage.js` dos shells; single-post via prop `postId` | Qual post mostrar | `posts.open`, `social.account-post-open`, `admin.posts-row-open` |
| `location.assign` / `location.href` para `http://localhost:4200` | `feedPage.js`, `postsPage.js` do social | Redirect entre shells para `/product?productId=` ou `/products` filtrado | `product-card.open` (social), `banner.apply-promotion` (social) |
| Query do `src` do iframe (`type`, `name`, `email`, `authorId`) | formulary | Tipo do formulário e preenchimento automático | `formulary.*` |

## 12. Canais por app

| App | Eventos | Iframe | HTTP | SSE | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | eventos de render, auth, sessão, cart e notificação; eventos do header | hospeda os iframes de FAQ e de checkout vazio | catálogo, estoque, cart, pedidos, conta, faq, exportações, sessão | cart, session | auth, filtros, ordenação, chaves do visitante, redirect, `__APP_SHELL_CART__`, `BroadcastChannel`, `pushState` |
| social-media-shell | render, auth, sessão, notificação, `social:posts-changed`; eventos do header | hospeda o iframe de novo post | catálogo, posts, likes, conta, exportações, sessão | posts, likes, session | auth, redirect, single-spa, `location.assign` |
| admin-shell | render, auth, sessão, notificação; eventos do header | — | listas do admin, conta, sessão | orders, posts, likes, session | auth, redirect, `pushState` |
| global-layout header | dispara `host:navigate`, `host:logout`, `host:notifications-slot` | — | — | — | — |
| global-layout footer | — | — | — | — | — |
| product-list-page | callbacks | — | produtos, categorias | — | — |
| product-card | callbacks | — | produto, estoque | stock | — |
| product-showcase | callbacks | — | vitrine | — | — |
| product-details-page | callbacks | — | produto, estoque | stock | lê `?productId=` |
| banners | callbacks | — | banner | — | — |
| checkout | callbacks; escuta `cart:updateGlobalCart` | a página de cart vazio envia resize e go-shopping | estoque | stock | lê `__APP_SHELL_CART__` |
| order-details | — | — | pedido, mudança de status | orders | prop `orderId` |
| login | callbacks | — | login | — | — |
| account | callbacks | — | — | — | — |
| formulary | callbacks | a página do iframe envia resize, faq e post | — | — | lê a query do `src` do iframe |
| notifications | callback `onOpenLink` | — | inbox, marcar como lida | notifications | — |
| social-media-posts | callbacks | — | posts (recarga) | likes | — |
| single-post | — | — | post, like | likes | prop `postId` |
| mock-data-service | — | — | serve todas as rotas acima | serve `/events` | — |
