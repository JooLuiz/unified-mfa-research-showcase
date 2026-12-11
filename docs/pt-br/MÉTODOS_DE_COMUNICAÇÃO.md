# Métodos de Comunicação

Este documento lista todos os canais que os apps usam para falar entre si e com o mock-data-service, e como cada canal muda entre as branches de comparação. Os ids de ação se referem a [AÇÕES.md](./AÇÕES.md).

## Legenda

| Chave | Branch |
| --- | --- |
| main | `main` |
| v01 | `mesh/mesh-frontend-with-vanilla-gateway-version-01` |
| v02 | `mesh/mesh-frontend-with-vanilla-gateway-version-02` |
| v03 | `mesh/mesh-frontend-with-vanilla-gateway-version-03` |

- 🟦 = igual à `main`.
- 🟧 = diferente da `main`; a célula diz como.
- Os contratos são escritos como `topic:event`. O mesmo nome é usado em todas as branches; só o canal por baixo muda.
- As restrições por branch vêm de `.claude/rules/communication-methods-restrictions-on-mesh-branches.md`:
  - v01: sem relays de CustomEvent, sem `postMessage`, sem `EventSource`.
  - v02: v01 mais sem `BroadcastChannel`.
  - v03: v02 mais sem HTTP do código cliente para o mock-data-service.

## 1. Matriz resumo

| Canal | main | v01 | v02 | v03 | Ações |
| --- | --- | --- | --- | --- | --- |
| Eventos do shell (render, auth, carrinho, notificações) | `CustomEvent` na window | 🟧 Event Mesh, escopo `local` | 🟧 Event Mesh, `local` | 🟧 Event Mesh, `local` | `*.render-requested`, `header.logout`, `login.submit`, `product-card.add-to-cart`, `pdp.add-to-cart`, `*.notification-toast` |
| Contratos de página (intenções remote → shell) | `CustomEvent` na window (`topic:event`) | 🟧 Event Mesh, `local` | 🟧 Event Mesh, `local` | 🟧 Event Mesh, `local` | `plp.filters-*`, `plp.tag-remove`, `product-card.open`, `banner.apply-promotion`, `checkout.*`, `account.*-save`, `posts.*` |
| Eventos do elemento header | `host:navigate` / `host:logout` no elemento | 🟧 publica `navigation:path-requested` / `auth:logout-requested` | 🟧 igual à v01 | 🟧 igual à v01 | `header.*` |
| Fronteira do iframe | `window.postMessage` | 🟧 `createIframeBridge` sobre Event Mesh (`distributed`) | 🟧 igual à v01 | 🟧 igual à v01 | `formulary.*`, `checkout.empty-*` |
| Requisições ao servidor | HTTP (`fetch`) | 🟧 comandos do gateway para escritas e estado ao vivo; HTTP mantido para leituras | 🟧 igual à v01 | 🟧 tudo por comandos do gateway, sem HTTP | todo `*.load`, `login.submit`, `checkout.place-order`, `order-details.*`, `notifications.mark-*`, `*-export-csv` |
| Atualizações ao vivo | `EventSource` (SSE), com troca de ticket | 🟧 pushes do gateway na conexão mesh | 🟧 igual à v01 | 🟧 igual à v01 (tickets também pelo gateway) | `*.stock-watch`, `*.status-live`, `posts.likes-watch`, `notifications.inbox-live`, `*.session-revoked`, `admin.tables-live`, `social.posts-live`, `eco.cart-live` |
| Carrinho entre abas | push do servidor + `BroadcastChannel` + evento `storage` | 🟦 push + `BroadcastChannel` + `storage` | 🟧 só push + `storage` | 🟧 só push + `storage` | `eco.cart-live` |
| Web storage | `localStorage` / `sessionStorage` | 🟦 | 🟦 | 🟦 | `login.submit`, `header.cart`, `plp.filters-*`, `social.posts-go-to-login` |
| Estado global | `window.__APP_SHELL_CART__` | 🟦 | 🟦 | 🟦 | `eco.cart-load`, `checkout.*` |
| URL, histórico, query params | `pushState`, single-spa, `location.assign` | 🟦 | 🟦 | 🟦 | `*-open`, `*-back`, `*-continue-shopping`, `*.not-found-home`, `product-card.open` (social) |

## 2. Eventos do shell

Mapeados no `src/events/eventBus.js` de cada shell (`WINDOW_EVENT_BY_CONTRACT`). Nas branches mesh, o mesmo arquivo encapsula o cliente Event Mesh e publica com escopo `local`.

| Contrato | O que é enviado | Método na main | v01 / v02 / v03 | Ações |
| --- | --- | --- | --- | --- |
| `navigation:render-requested` | Renderizar a rota atual de novo | `global:renderApp` | 🟧 mesh `local` | `eco.render-requested`, `admin.render-requested`, `social.render-requested` |
| `auth:session-changed` | Login, logout ou atualização do perfil | `auth:changed` | 🟧 mesh `local` | `login.submit` |
| `auth:logout-requested` | Usuário pediu logout | `auth:logout-request` | 🟧 mesh `local` | `header.logout`, `*.account-sign-out-everywhere`, `*.session-revoked` |
| `cart:item-add-requested` | `{ productId, quantity }` | `cart:add-item` | 🟧 mesh `local` | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:changed` | Array completo do carrinho | `cart:updateGlobalCart` | 🟧 mesh `local` | `checkout.coupon-apply`, `eco.cart-load` |
| `notifications:raised` | Toast `{ type, title, message, durationMs? }` | `{shell}:notification` (um nome por shell) | 🟧 mesh `local`, um nome para todos os shells | `eco/admin/social.notification-toast` |

## 3. Contratos de página

`packages/server-events/src/createPageEvents.js`. Um contrato é de página quando o topic é `catalog`, `community` ou `checkout`, ou quando é `cart:item-update/remove-requested` ou `account:*-save-requested`. Na `main`, o nome do evento na window é `topic:event` (exceto os dois nomes legados de carrinho acima). Na mesh, o mesmo caminho encapsula o cliente Event Mesh.

| Contrato | Publicado por | Tratado por | Ações |
| --- | --- | --- | --- |
| `catalog:filters-apply-requested` | product-list-page | ecommerce-shell | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `catalog:product-open-requested` | product-card | shell do ecommerce / social | `product-card.open`, `product-card.action-open-product` |
| `catalog:promotion-applied` | banners | shell do ecommerce / social | `banner.apply-promotion` |
| `cart:item-update-requested` | checkout | ecommerce-shell | `checkout.item-qty` |
| `cart:item-remove-requested` | checkout | ecommerce-shell | `checkout.item-remove` |
| `checkout:coupon-applied` | checkout | ecommerce-shell | `checkout.coupon-apply` |
| `checkout:place-order-requested` | checkout | ecommerce-shell | `checkout.place-order` |
| `account:profile-save-requested` | account | shell | `account.profile-save` |
| `account:address-save-requested` | account | shell | `account.address-save` |
| `community:post-liked` | social-media-posts | social-media-shell | `posts.like-toggle` |
| `community:author-selected` | social-media-posts | social-media-shell (handler vazio) | `posts.author-select` |

Todas as linhas: main = `CustomEvent` na window; 🟧 v01/v02/v03 = Event Mesh `local`.

## 4. Eventos do elemento header

| main | v01 / v02 / v03 | Ações |
| --- | --- | --- |
| `CustomEvent` `host:navigate` no elemento header; o shell chama `navigate(path)` | 🟧 o header publica `navigation:path-requested` | `header.logo`, `header.nav-link`, `header.account`, `header.login`, `header.cart` |
| `host:logout` no elemento header; o shell publica `auth:logout-requested` | 🟧 o header publica `auth:logout-requested` direto | `header.logout` |

## 5. Fronteira do iframe

`packages/server-events/src/createFrameMessageEvents.js` mantém o caminho em todas as branches.

| Contrato (`iframe-bridge`) | Tipo `postMessage` na main | v01 / v02 / v03 | Ações |
| --- | --- | --- | --- |
| `resized` | `iframe:resize` | 🟧 `createIframeBridge`, roteado pelo gateway (`distributed`) | `formulary.resize`, `checkout.empty-resize` |
| `faq-submitted` | `faq:form-submitted` | 🟧 igual | `formulary.faq-submit` |
| `post-submitted` | `post:form-submitted` | 🟧 igual | `formulary.post-submit` |
| `go-shopping` | `checkout:go-shopping` | 🟧 igual | `checkout.empty-go-shopping` |

## 6. Requisições ao servidor

Os clientes chamam `transport.request(topic, event, payload)`. Os descritores compartilhados ficam em `packages/server-events/src/{catalog,post,account,order,event}Endpoints.js`; os exclusivos de cada shell, em `apps/*/src/events/eventEndpoints.js`. Só `packages/server-events` chama `fetch`.

- **HTTP** = `fetch` para o mock-data-service.
- **GW** = comando do gateway pela conexão Event Mesh.

| Requisição | main | v01 | v02 | v03 | Ações |
| --- | --- | --- | --- | --- | --- |
| `catalog:products-list` | `GET /products?…` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `plp.load`, `plp.sort`, `eco.catalog-load`, `social.feed-load` |
| `catalog:product-get` | `GET /products/:id` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `pdp.load` |
| `catalog:categories-list` | `GET /categories` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `plp.load` |
| `catalog:showcases-list` / `showcase-get` | `GET /showcases[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `eco.catalog-load`, `showcase.load`, `social.feed-load` |
| `catalog:banners-list` / `banner-get` | `GET /banners[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `eco.catalog-load`, `banner.load`, `social.feed-load` |
| `community-posts:list` / `get` | `GET /posts[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `social.feed-load`, `single-post.load` |
| `auth:login` | `POST /auth/login` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `login.submit` |
| `account:me` | `GET /users/me` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `*.account-load` |
| `account:update` | `PUT /users/me` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `account.profile-save`, `account.address-save` |
| `orders:list` / `get` | `GET /orders[/:id]` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `eco.account-orders-load`, `order-details.load` |
| `admin-orders:list` / `admin-posts:list` | `GET /admin/orders`, `/admin/posts` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `admin.*-load`, `admin.dashboard-load` |
| `session:sign-out-everywhere` | `POST /auth/sign-out-everywhere` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `*.account-sign-out-everywhere` |
| `notification-inbox:fetch` | `GET /notifications` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `notifications.inbox-live` |
| `cart:fetch` | `GET /cart` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `eco.cart-load` |
| `faq:submit` | `POST /faq` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `formulary.faq-submit` |
| `community-posts:create` | `POST /posts` | 🟦 HTTP | 🟦 HTTP | 🟧 GW | `formulary.post-submit` |
| `cart:save` | `PUT /cart` | 🟧 GW | 🟧 GW | 🟧 GW | `*.add-to-cart`, `checkout.item-*`, `checkout.coupon-apply` |
| `stock:reserve` | `POST /stock/reservations` | 🟧 GW | 🟧 GW | 🟧 GW | `*.add-to-cart` |
| `stock:set` | `PUT /stock/reservations` | 🟧 GW, enviado como `stock:release` | 🟧 igual | 🟧 igual | `checkout.item-qty`, `checkout.item-remove` |
| `stock:watching` | `PUT /stock/watching` | 🟧 publish no GW | 🟧 igual | 🟧 igual | `*.stock-watch` |
| `orders:place` | `POST /orders` | 🟧 GW (`orders:requested`) | 🟧 igual | 🟧 igual | `checkout.place-order` |
| `orders:status-change` | `PUT /orders/:id/status` | 🟧 GW | 🟧 GW | 🟧 GW | `order-details.ship/cancel/deliver/*-cancellation` |
| `community-likes:toggle` | `POST /posts/:id/like` | 🟧 GW | 🟧 GW | 🟧 GW | `posts.like-toggle`, `single-post.like` |
| `notification-inbox:mark-read` / `mark-all-read` | `PUT /notifications/…/read` | 🟧 GW | 🟧 GW | 🟧 GW | `notifications.mark-read`, `notifications.mark-all-read` |
| `exports:csv` | `GET /exports/{orders,posts}.csv` | 🟧 job no GW (`exports:requested`) + HTTP `GET /exports/:jobId/download` | 🟧 igual à v01 | 🟧 job no GW, CSV entregue pela mesh | `eco.account-export-csv`, `social.account-export-csv` |
| `auth:connection-ticket` | — | — | — | 🟧 só GW (a v03 não abre rota HTTP de ticket) | — |

> O AÇÕES.md diz que o export CSV do social na v01 ainda é HTTP puro. No código da v01, `apps/social-media-shell/src/events/eventEndpoints.js` já pede um job de export pelo gateway e baixa por HTTP, igual ao ecommerce.

## 7. Atualizações ao vivo

Na `main`, `packages/server-events/src/openEventConnection.js` abre streams `EventSource`. Streams autenticados primeiro pegam um ticket de uso único (`POST …/connection-tickets`). 🟧 Na v01/v02/v03, o mesmo caminho assina os pushes do gateway na única conexão Event Mesh; não existe `EventSource`.

| Contrato | Stream na main (evento SSE) | Consumidores | Ações |
| --- | --- | --- | --- |
| `stock:changed`, `stock:ready` | `/stock/stream?sessionId=` (`stock_changed`, `stock_stream_ready`) | product-card, product-details-page, checkout | `product-card.stock-watch`, `pdp.stock-watch`, `checkout.stock-watch` |
| `orders:status-changed` | `/orders/stream`, `/admin/orders/stream` (`orders.status-changed`) | order-details, tabela de pedidos do admin | `order-details.status-live`, `admin.tables-live` |
| `community-likes:changed` | stream de curtidas (`community.post-likes-changed`) | social-media-posts, single-post | `posts.likes-watch`, `single-post.like` |
| `community-posts:created` | `/posts/stream` (`community.post-created`) | social-media-shell | `social.posts-live` |
| `session:revoked` | `/auth/session-stream` (`session.revoked`) | todos os shells | `eco/admin/social.session-revoked` |
| `notification-inbox:changed` | `/notifications/stream?shell=` (`notification-inbox.changed`) | notifications, shells | `notifications.inbox-live`, `*.notification-toast` |
| `admin-live:order-created` / `post-created` / `likes-changed` | `/admin/events` (`order_created`, `post_created`, `community.post-likes-changed`) | admin-shell | `admin.tables-live`, `admin.dashboard-load` |
| `cart:live-changed` | `/cart/events` (`cart_changed`) | ecommerce-shell | `eco.cart-live` |

## 8. Carrinho entre abas

`apps/ecommerce-shell/src/utils/cartSync.js`.

| Mecanismo | main | v01 | v02 | v03 |
| --- | --- | --- | --- | --- |
| Push do servidor `cart:live-changed` | SSE `/cart/events` | 🟧 push do gateway | 🟧 push do gateway | 🟧 push do gateway |
| `BroadcastChannel` entre abas | sim | 🟦 sim | 🟧 removido | 🟧 removido |
| Evento nativo `storage` (logout em outra aba) | sim | 🟦 | 🟦 | 🟦 |

## 9. Web storage, estado global, URL (iguais em todas as branches)

| Item | Dono | Uso | Ações |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` (localStorage) | `src/notifications/sessionState.js` de cada shell | Restaura a sessão no boot | `login.submit`, `header.logout` |
| `ecommerce-shell:plp-filters` (localStorage) | `src/utils/PLPFilterActions.js` | Restaura os últimos filtros da PLP | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `{shell}:post-login-redirect` (sessionStorage) | `sessionState.js` | Para onde ir depois do login | `header.cart`, `social.posts-go-to-login`, `login.submit` |
| `window.__APP_SHELL_CART__` | `main.js`, `cartActions.js`, `cartSync.js` | Carrinho atual do shell | `eco.cart-load`, `checkout.*` |
| `history.pushState` + pedido de render | `navigate.js` do ecommerce / admin | Navegação dentro do shell | `*-open`, `*-back`, `*-continue-shopping` |
| `navigateToUrl` do single-spa | `navigate.js` do social | Navegação dentro do shell | `posts.open`, `social.*-open`, `social.account-back` |
| `location.assign` para o ecommerce | `src/intents/catalogIntentHandlers.js` do social | Redirect entre shells | `product-card.open`, `banner.apply-promotion` (social) |
| `?productId=` | product-details-page | Qual produto mostrar | `product-card.open` |
| Caminho `/order-details/:id` | order-details (`useOrderDetails.js`) | Qual pedido mostrar | `eco.account-order-open`, `admin.orders-row-open` |
| Query do `src` do iframe (`type`, `name`, `email`, `authorId`) | formulary | Tipo de formulário e autopreenchimento | `formulary.*` |
| `popstate` | ecommerce / admin / social | Voltar/avançar | — |

O token da sessão é enviado pelo transport do host (header `Authorization` na `main`, a conexão mesh nas branches mesh). Remotes como o order-details não leem mais o `{shell}:auth-token` por conta própria.

## 10. Canais por app

| App | Eventos de shell / página | Iframe | Requisições ao servidor | Atualizações ao vivo | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | publica e trata todos os contratos de shell, carrinho, catálogo, checkout e conta | hospeda os iframes do FAQ e do checkout vazio | catálogo, carrinho, estoque, pedidos, conta, faq, exports, inbox | estoque, carrinho, pedidos, sessão, inbox | auth, filtros, redirect, `__APP_SHELL_CART__`, `pushState` |
| social-media-shell | contratos de shell + catalog/community | hospeda o iframe de novo post | catálogo, posts, curtidas, conta, exports, inbox | posts, curtidas, sessão, inbox | auth, redirect, single-spa, `location.assign` |
| admin-shell | contratos de shell | — | listas do admin, pedidos, conta, inbox | admin-live, pedidos, sessão, inbox | auth, redirect, `pushState` |
| global-layout (header) | `host:*` na main; 🟧 na mesh publica direto | — | — | — | — |
| product-list-page | `catalog:filters-apply-requested` | — | `catalog:products-list`, `categories-list` | — | — |
| product-card | `catalog:product-open-requested`, `cart:item-add-requested` | — | `stock:watching` | `stock:changed` | — |
| product-details-page | `cart:item-add-requested` | — | `catalog:product-get`, `stock:watching` | `stock:changed` | `?productId=` |
| product-showcase | — | — | `catalog:showcase-get` | — | — |
| banners | `catalog:promotion-applied` | — | `catalog:banner-get` | — | — |
| checkout | `cart:item-*`, `checkout:*` | iframe de carrinho vazio | `stock:watching` | `stock:changed` | — |
| order-details | — | — | `orders:get`, `orders:status-change` | `orders:status-changed` | caminho `:id` |
| login | `auth:session-changed` (mesh), callbacks (main) | — | `auth:login` | — | chaves de auth (mesh) |
| account | `account:*-save-requested` | — | — | — | — |
| formulary | — | envia resize, faq, post | — | — | query do `src` do iframe |
| notifications | — | — | `notification-inbox:*` | `notification-inbox:changed` | — |
| social-media-posts | `community:post-liked`, `community:author-selected` | — | `community-likes:watching` | `community-likes:changed` | — |
| single-post | — | — | `community-posts:get`, `community-likes:toggle` | `community-likes:changed` | — |
| mock-data-service | — | o gateway roteia os frames na mesh | serve as rotas HTTP (main) e os comandos do gateway (mesh) | serve SSE (main) e pushes (mesh) | — |
