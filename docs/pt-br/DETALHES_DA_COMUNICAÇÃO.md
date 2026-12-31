# Detalhes da Comunicação

Este documento é por branch: cada branch documentada mantém a sua própria versão neste caminho. Esta cópia descreve a `main` e as branches `mesh/*`: para cada canal, os contratos, endpoints, frames de atualização ao vivo, chaves de storage, URLs e os canais que cada app usa. A legenda, as restrições por branch e o resumo de todas as branches documentadas ficam em [MÉTODOS_DE_COMUNICAÇÃO.md](./MÉTODOS_DE_COMUNICAÇÃO.md). Os ids de ação se referem a [AÇÕES.md](./AÇÕES.md).

## Legenda

| Chave | Branch |
| --- | --- |
| main | `main` |
| v01 | `mesh/mesh-frontend-with-vanilla-gateway-version-01` |
| v02 | `mesh/mesh-frontend-with-vanilla-gateway-version-02` |
| v03 | `mesh/mesh-frontend-with-vanilla-gateway-version-03` |
| v04 | `mesh/mesh-frontend-with-vanilla-gateway-version-04` |

- 🟦 = igual à `main`.
- 🟧 = diferente da `main`; a célula diz como.
- Os contratos são escritos como `topic:event`. O mesmo nome é usado na `main` e em todas as branches `mesh/*`; só o canal por baixo muda.

## 1. Eventos do shell

Mapeados no `src/events/eventBus.js` de cada shell (`WINDOW_EVENT_BY_CONTRACT`). Nas branches mesh, o mesmo arquivo encapsula o cliente Event Mesh e publica com escopo `local`.

| Contrato | O que é enviado | Método na main | v01 – v04 | Ações |
| --- | --- | --- | --- | --- |
| `navigation:render-requested` | Renderizar a rota atual de novo | `global:renderApp` | 🟧 mesh `local` | `eco.render-requested`, `admin.render-requested`, `social.render-requested` |
| `auth:session-changed` | Login, logout ou atualização do perfil | `auth:changed` | 🟧 mesh `local` | `login.submit` |
| `auth:logout-requested` | Usuário pediu logout | `auth:logout-request` | 🟧 mesh `local` | `header.logout`, `*.account-sign-out-everywhere`, `*.session-revoked` |
| `cart:item-add-requested` | `{ productId, quantity }` | `cart:add-item` | 🟧 mesh `local` | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:changed` | Array completo do carrinho | `cart:updateGlobalCart` | 🟧 mesh `local` | `checkout.coupon-apply`, `eco.cart-load` |
| `notifications:raised` | Toast `{ type, title, message, durationMs? }` | `{shell}:notification` (um nome por shell) | 🟧 mesh `local`, um nome para todos os shells | `eco/admin/social.notification-toast` |

## 2. Contratos de página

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
| `community:post-opened` | social-media-posts (só v04; da `main` à v03 chamam `onPostClick`) | social-media-shell | `posts.open` |
| `community:post-submitted` | formulary (só v04; da `main` à v03 chamam `onFormSubmitted`) | social-media-shell | `formulary.post-submit` |

Todas as linhas: main = `CustomEvent` na window; 🟧 v01 – v04 = Event Mesh `local`.

🟧 A v04 não tem callbacks de intenção entre shell e remote. Além das duas linhas `community` acima, o sino e a página de notificações publicam `navigation:path-requested` (em vez de `navigate`), o order-details mostra o toast "Status change rejected" sozinho com `notifications:raised` (em vez de `onStatusRejected`), e os itens do checkout assinam `cart:changed` (em vez de `subscribeToCartChanges`).

## 3. Eventos do elemento header

| main | v01 – v04 | Ações |
| --- | --- | --- |
| `CustomEvent` `host:navigate` no elemento header; o shell chama `navigate(path)` | 🟧 o header publica `navigation:path-requested` | `header.logo`, `header.nav-link`, `header.account`, `header.login`, `header.cart` |
| `host:logout` no elemento header; o shell publica `auth:logout-requested` | 🟧 o header publica `auth:logout-requested` direto | `header.logout` |

## 4. Fronteira do iframe

`packages/server-events/src/createFrameMessageEvents.js` mantém o caminho na `main` e em todas as branches `mesh/*`.

| Contrato (`iframe-bridge`) | Tipo `postMessage` na main | v01 – v04 | Ações |
| --- | --- | --- | --- |
| `resized` | `iframe:resize` | 🟧 `createIframeBridge`, roteado pelo gateway (`distributed`) | `formulary.resize`, `checkout.empty-resize` |
| `faq-submitted` | `faq:form-submitted` | 🟧 igual | `formulary.faq-submit` |
| `post-submitted` | `post:form-submitted` | 🟧 igual | `formulary.post-submit` |
| `go-shopping` | `checkout:go-shopping` | 🟧 igual | `checkout.empty-go-shopping` |

## 5. Requisições ao servidor

Os clientes chamam `transport.request(topic, event, payload)`. Os descritores compartilhados ficam em `packages/server-events/src/{catalog,post,account,order,event}Endpoints.js`; os exclusivos de cada shell, em `apps/*/src/events/eventEndpoints.js`. Só `packages/server-events` chama `fetch`.

- **HTTP** = `fetch` para o mock-data-service.
- **GW** = comando do gateway pela conexão Event Mesh.

| Requisição | main | v01 | v02 | v03 | v04 | Ações |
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
| `stock:set` | `PUT /stock/reservations` | 🟧 GW, enviado como `stock:release` | 🟧 igual | 🟧 igual | 🟧 igual | `checkout.item-qty`, `checkout.item-remove` |
| `stock:watching` | `PUT /stock/watching` | 🟧 publish no GW | 🟧 igual | 🟧 igual | 🟧 igual | `*.stock-watch` |
| `orders:place` | `POST /orders` | 🟧 GW (`orders:requested`) | 🟧 igual | 🟧 igual | 🟧 igual | `checkout.place-order` |
| `orders:status-change` | `PUT /orders/:id/status` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `order-details.ship/cancel/deliver/*-cancellation` |
| `community-likes:toggle` | `POST /posts/:id/like` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `posts.like-toggle`, `single-post.like` |
| `notification-inbox:mark-read` / `mark-all-read` | `PUT /notifications/…/read` | 🟧 GW | 🟧 GW | 🟧 GW | 🟧 GW | `notifications.mark-read`, `notifications.mark-all-read` |
| `exports:csv` | `GET /exports/{orders,posts}.csv` | 🟧 job no GW (`exports:requested`) + HTTP `GET /exports/:jobId/download` | 🟧 igual à v01 | 🟧 job no GW, CSV entregue pela mesh | 🟧 igual à v03 | `eco.account-export-csv`, `social.account-export-csv` |
| `auth:connection-ticket` | — | — | — | 🟧 só GW (a v03 não abre rota HTTP de ticket) | 🟧 igual à v03 | — |

> O AÇÕES.md diz que o export CSV do social na v01 ainda é HTTP puro. No código da v01, `apps/social-media-shell/src/events/eventEndpoints.js` já pede um job de export pelo gateway e baixa por HTTP, igual ao ecommerce.

## 6. Atualizações ao vivo

Na `main`, `packages/server-events/src/openEventConnection.js` abre streams `EventSource`. Streams autenticados primeiro pegam um ticket de uso único (`POST …/connection-tickets`). 🟧 Da v01 à v04, o mesmo caminho assina os pushes do gateway na única conexão Event Mesh; não existe `EventSource`.

| Contrato | Stream na main (evento SSE) | Consumidores | Ações |
| --- | --- | --- | --- |
| `stock:changed`, `stock:ready` | `/stock/stream?sessionId=` (`stock_changed`, `stock_stream_ready`) | product-card, product-details-page, checkout | `product-card.stock-watch`, `pdp.stock-watch`, `checkout.stock-watch` |
| `orders:status-changed` | `/orders/stream`, `/admin/orders/stream` (`orders.status-changed`) | order-details, tabela de pedidos do admin | `order-details.status-live`, `admin.tables-live` |
| `community-likes:changed` | stream de curtidas (`community.post-likes-changed`) | social-media-posts, single-post | `posts.likes-watch`, `single-post.like` |
| `community-posts:created` | `/posts/stream` (`community.post-created`) | social-media-shell | `social.posts-live` |
| `session:revoked` | `/auth/session-stream` (`session.revoked`) | todos os shells | `eco/admin/social.session-revoked` |
| `session:ended` | — (🟧 só v04: push do gateway para as outras conexões de um token depois que uma delas publica `session:logged-out`) | ecommerce-shell | `header.logout` |
| `notification-inbox:changed` | `/notifications/stream?shell=` (`notification-inbox.changed`) | notifications, shells | `notifications.inbox-live`, `*.notification-toast` |
| `admin-live:order-created` / `post-created` / `likes-changed` | `/admin/events` (`order_created`, `post_created`, `community.post-likes-changed`) | admin-shell | `admin.tables-live`, `admin.dashboard-load` |
| `cart:live-changed` | `/cart/events` (`cart_changed`) | ecommerce-shell | `eco.cart-live` |

## 7. Carrinho entre abas

`apps/ecommerce-shell/src/utils/cartSync.js`.

| Mecanismo | main | v01 | v02 | v03 | v04 |
| --- | --- | --- | --- | --- | --- |
| Push do servidor `cart:live-changed` | SSE `/cart/events` | 🟧 push do gateway | 🟧 push do gateway | 🟧 push do gateway | 🟧 push do gateway |
| `BroadcastChannel` entre abas | sim | 🟦 sim | 🟧 removido | 🟧 removido | 🟧 removido |
| Evento nativo `storage` (logout em outra aba) | sim | 🟦 | 🟦 | 🟦 | 🟧 removido → push `session:ended` do servidor |

## 8. Web storage, estado global, URL

Iguais na `main` e em todas as branches `mesh/*`, exceto as células marcadas com 🟧.

| Item | Dono | Uso | Ações |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` (localStorage) | `src/notifications/sessionState.js` de cada shell | Restaura a sessão no boot | `login.submit`, `header.logout` |
| `ecommerce-shell:plp-filters` (localStorage) | `src/utils/PLPFilterActions.js` | Restaura os últimos filtros da PLP; 🟧 v04: ficam na query da URL `/products` | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `{shell}:post-login-redirect` (sessionStorage) | `sessionState.js` | Para onde ir depois do login; 🟧 v04: memória do módulo | `header.cart`, `social.posts-go-to-login`, `login.submit` |
| `ecommerce-shell:stock-session` (sessionStorage) | `packages/stock-events/src/guestStockSession.js` | Id da sessão de estoque do visitante; 🟧 v04: memória do módulo | `*.stock-watch`, `*.add-to-cart` |
| `window.__APP_SHELL_CART__` | `main.js`, `cartActions.js`, `cartSync.js` | Carrinho atual do shell; 🟧 v03 e v04: removido (ninguém lia) | `eco.cart-load`, `checkout.*` |
| `history.pushState` + pedido de render | `navigate.js` do ecommerce / admin | Navegação dentro do shell | `*-open`, `*-back`, `*-continue-shopping` |
| `navigateToUrl` do single-spa | `navigate.js` do social | Navegação dentro do shell | `posts.open`, `social.*-open`, `social.account-back` |
| `location.assign` para o ecommerce | `src/intents/catalogIntentHandlers.js` do social | Redirect entre shells | `product-card.open`, `banner.apply-promotion` (social) |
| `?productId=` | product-details-page | Qual produto mostrar | `product-card.open` |
| Caminho `/order-details/:id` | order-details (`useOrderDetails.js`) | Qual pedido mostrar | `eco.account-order-open`, `admin.orders-row-open` |
| Query do `src` do iframe (`type`, `name`, `email`, `authorId`) | formulary | Tipo de formulário e autopreenchimento | `formulary.*` |
| `popstate` | ecommerce / admin / social | Voltar/avançar | — |

O token da sessão é enviado pelo transport do host (header `Authorization` na `main`, a conexão mesh nas branches mesh). Remotes como o order-details não leem mais o `{shell}:auth-token` por conta própria.

## 9. Canais por app

| App | Eventos de shell / página | Iframe | Requisições ao servidor | Atualizações ao vivo | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | publica e trata todos os contratos de shell, carrinho, catálogo, checkout e conta | hospeda os iframes do FAQ e do checkout vazio | catálogo, carrinho, estoque, pedidos, conta, faq, exports, inbox | estoque, carrinho, pedidos, sessão, inbox | auth, filtros, redirect, `__APP_SHELL_CART__`, `pushState` | (🟧 v03/v04: sem `__APP_SHELL_CART__`; v04: filtros na URL, redirect em memória)
| social-media-shell | contratos de shell + catalog/community | hospeda o iframe de novo post | catálogo, posts, curtidas, conta, exports, inbox | posts, curtidas, sessão, inbox | auth, redirect, single-spa, `location.assign` |
| admin-shell | contratos de shell | — | listas do admin, pedidos, conta, inbox | admin-live, pedidos, sessão, inbox | auth, redirect, `pushState` |
| global-layout (header) | `host:*` na main; 🟧 na mesh publica direto | — | — | — | — |
| product-list-page | `catalog:filters-apply-requested` | — | `catalog:products-list`, `categories-list` | — | — |
| product-card | `catalog:product-open-requested`, `cart:item-add-requested` | — | `stock:watching` | `stock:changed` | — |
| product-details-page | `cart:item-add-requested` | — | `catalog:product-get`, `stock:watching` | `stock:changed` | `?productId=` |
| product-showcase | — | — | `catalog:showcase-get` | — | — |
| banners | `catalog:promotion-applied` | — | `catalog:banner-get` | — | — |
| checkout | `cart:item-*`, `checkout:*`; 🟧 v04: assina `cart:changed` | iframe de carrinho vazio | `stock:watching` | `stock:changed` | — |
| order-details | — (🟧 v04: `notifications:raised` para uma mudança de status rejeitada) | — | `orders:get`, `orders:status-change` | `orders:status-changed` | caminho `:id` |
| login | `auth:session-changed` (mesh), callbacks (main) | — | `auth:login` | — | chaves de auth (mesh) |
| account | `account:*-save-requested` | — | — | — | — |
| formulary | — (🟧 v04: `community:post-submitted`) | envia resize, faq, post | — | — | query do `src` do iframe |
| notifications | — (🟧 v04: publica `navigation:path-requested`) | — | `notification-inbox:*` | `notification-inbox:changed` | — |
| social-media-posts | `community:post-liked`, `community:author-selected`; 🟧 v04: `community:post-opened` | — | `community-likes:watching` | `community-likes:changed` | — |
| single-post | — | — | `community-posts:get`, `community-likes:toggle` | `community-likes:changed` | — |
| mock-data-service | — | o gateway roteia os frames na mesh | serve as rotas HTTP (main) e os comandos do gateway (mesh) | serve SSE (main) e pushes (mesh) | — |
