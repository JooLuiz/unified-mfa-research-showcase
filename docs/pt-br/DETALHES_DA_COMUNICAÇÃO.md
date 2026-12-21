# Detalhes da Comunicação

Este documento é por branch: cada branch documentada mantém a sua própria versão neste caminho. Esta cópia descreve apenas a `minimal/main`: para cada canal, as props e callbacks de mount, os contratos do barramento, endpoints, streams de atualização ao vivo, chaves de storage, URLs e os canais que cada app usa. A legenda, as restrições por branch e o resumo de todas as branches documentadas ficam em [MÉTODOS_DE_COMUNICAÇÃO.md](./MÉTODOS_DE_COMUNICAÇÃO.md). Os ids de ação se referem a [AÇÕES.md](./AÇÕES.md). Os caminhos são relativos a `apps/`, exceto os que começam com `packages/`, `test/`, `scripts/` ou `e2e/`.

A `minimal/main` é a `main` com o mínimo possível de métodos de comunicação. Ela não tem `CustomEvent`s de window nem de elemento, `BroadcastChannel`, `sessionStorage` nem globais em `window`. Os contratos são escritos `topic:event`, com os mesmos nomes da `main`.

## 1. Props e callbacks de mount

Cada remote é carregado com Module Federation e expõe uma função `mount*(element, props)` que retorna um cleanup ou um handle. Esse é o único contrato entre shell e remote. Todo remote que publica uma intenção ou lê pelo shell recebe o transporte do shell na prop `transport` e publica nele (veja a [§2](#2-barramento-em-memória-do-shell)).

| Remote | Props de entrada | Callbacks de saída | Ações |
| --- | --- | --- | --- |
| header do global-layout (`mountHeader`) | `state` (`appType`, total do carrinho, quantidade de itens, estado de auth, nome do usuário); `update(nextState)` no handle retornado | `onNavigate(path)`, `onLogout()`, `onNotificationsSlot(slot \| null)` | `header.*`, `notifications.bell-toggle` |
| product-list-page | `transport`, `apiBaseUrl`, `initialFilters`, `initialSort` | — (publica `catalog:filters-apply-requested`) | `plp.*` |
| product-card (pela lista e pela vitrine) | `transport`, `product` / `productId`, `apiBaseUrl`, `actionIntent` | — (publica `catalog:product-open-requested`, `cart:item-add-requested`) | `product-card.*` |
| product-showcase | `transport`, `showcaseId` / `products` / `productIds`, `apiBaseUrl`, `title`, `displayMode`, `actionIntent`, `mountProductCard` | — (repassa `transport` a cada card) | `showcase.*` |
| product-details-page | `transport`, `apiBaseUrl`, `mountSimilarProducts` (o shell monta uma vitrine com `transport`) | — (publica `cart:item-add-requested`) | `pdp.*` |
| banners | `transport`, `banner` / `bannerId`, `apiBaseUrl` | — (publica `catalog:promotion-applied`) | `banner.apply-promotion` |
| checkout items / summary / apply coupon | `transport`, `productsById`, `cartItems`, `subtotal`, `discountAmount`, `apiBaseUrl`, `subscribeToCartChanges` | — (publica `cart:item-*-requested`, `checkout:*`) | `checkout.*` |
| checkout vazio (`mountCheckoutEmpty`) | — | `onGoShopping` | `checkout.empty-go-shopping` |
| account (perfil, endereço) | `transport`, `user`, `address` | — (publica `account:*-save-requested`) | `account.*-save` |
| login | `transport`, `apiBaseUrl`, `redirectAfterLogin` | `onLoginSuccess` | `login.*` |
| social-media-posts (`mountPostFeed`) | `transport`, `posts`, `currentUserId`, `layoutMode`, `title`, `emptyStateMessage`; `update(props)` no handle | `onPostClick` (publica `community:*`) | `posts.*` |
| single-post | `apiBaseUrl`, `authToken`, `postId`, `currentUserId`, `canLike` | `navigate` | `single-post.*` |
| order-details | `transport`, `apiBaseUrl`, `actor`, `title`, `message`, `type` | `onStatusRejected` | `order-details.*` |
| notifications | mounts do sino e da página | `navigate` | `notifications.*` |
| formulary (`mountFaqFormulary`, `mountNewPostFormulary`) | `userName`, `userEmail`, `authorId` (vão no `src` do iframe) | `onFormSubmitted` | `formulary.*` |
| formulary sent, footer | — (Web Components com os próprios atributos) | — | — |

A vitrine do feed social é montada com `mountProductShowcase`; os shells não definem propriedades de elemento como API do remote.

## 2. Barramento em memória do shell

`packages/server-events/src/createPageEvents.js` retorna um barramento em memória: um `Map` de `topic.event` para assinantes. O `src/events/eventBus.js` de cada shell cria um `pageBus` no escopo do módulo e o passa para `composeShellEvents`. `isLocalContract` envia os contratos abaixo para o barramento e todo o resto para o transporte do servidor. Um assinante que lança erro é registrado no log e não interrompe os outros. Mensagens `distributed` são descartadas.

Contratos do shell (`LOCAL_CONTRACTS`):

| Contrato | O que é enviado | Ações |
| --- | --- | --- |
| `navigation:render-requested` | Renderizar de novo a rota atual | `eco.render-requested`, `admin.render-requested`, `social.render-requested` |
| `auth:session-changed` | Login, logout ou atualização do perfil | `login.submit` |
| `auth:logout-requested` | O usuário pediu para sair | `header.logout`, `*.account-sign-out-everywhere`, `*.session-revoked` |
| `cart:item-add-requested` (ecommerce) | `{ productId, quantity }` | `product-card.add-to-cart`, `pdp.add-to-cart` |
| `cart:changed` (ecommerce) | Sem payload; os assinantes leem o carrinho do estado do shell | `checkout.coupon-apply`, `eco.cart-load`, `eco.cart-live` |
| `notifications:raised` | Toast `{ type, title, message, durationMs? }`, um barramento por shell | `eco/admin/social.notification-toast` |

Contratos de página (`isPageContract`: tópico `catalog`, `community` ou `checkout`, ou `cart:item-update/remove-requested`, ou `account:*-save-requested`), publicados pelos remotes na prop `transport`:

| Contrato | Publicado por | Tratado por | Ações |
| --- | --- | --- | --- |
| `catalog:filters-apply-requested` | product-list-page | ecommerce-shell | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `catalog:product-open-requested` | product-card | shell ecommerce / social | `product-card.open`, `product-card.action-open-product` |
| `catalog:promotion-applied` | banners | shell ecommerce / social | `banner.apply-promotion` |
| `cart:item-update-requested` | checkout | ecommerce-shell | `checkout.item-qty` |
| `cart:item-remove-requested` | checkout | ecommerce-shell | `checkout.item-remove` |
| `checkout:coupon-applied` | checkout | ecommerce-shell | `checkout.coupon-apply` |
| `checkout:place-order-requested` | checkout | ecommerce-shell | `checkout.place-order` |
| `account:profile-save-requested` | account | shell | `account.profile-save` |
| `account:address-save-requested` | account | shell | `account.address-save` |
| `community:post-liked` | social-media-posts | social-media-shell | `posts.like-toggle` |
| `community:author-selected` | social-media-posts | social-media-shell (handler vazio) | `posts.author-select` |

## 3. postMessage (iframes)

`packages/server-events/src/createFrameMessageEvents.js`. A página do iframe posta para `window.parent`. Só a função de mount do remote dono do iframe escuta: ela chama `createFrameMessageEvents({ frame, origin })` e ignora mensagens cujo `source` não é a window do seu iframe ou cujo `origin` não é a origem do remote. Os shells nunca escutam `message`.

| Contrato (`iframe-bridge`) | Tipo do `postMessage` | Enviado por | Recebido por → shell | Ações |
| --- | --- | --- | --- | --- |
| `resized` | `iframe:resize` `{ frameId, height }` | formulary (faq / post), página do checkout vazio | `mountFaqFormulary`, `mountNewPostFormulary`, `mountCheckoutEmpty` redimensionam o próprio iframe | `formulary.resize`, `checkout.empty-resize` |
| `faq-submitted` | `faq:form-submitted` | formulary (`type=faq`) | `mountFaqFormulary` → `onFormSubmitted` → `faq:submit` do ecommerce | `formulary.faq-submit` |
| `post-submitted` | `post:form-submitted` | formulary (`type=post`) | `mountNewPostFormulary` → `onFormSubmitted` → `community-posts:create` do social | `formulary.post-submit` |
| `go-shopping` | `checkout:go-shopping` | página do checkout vazio | `mountCheckoutEmpty` → `onGoShopping` | `checkout.empty-go-shopping` |

## 4. Requisições ao servidor

Os clientes chamam `transport.request(topic, event, payload)`. Os descritores compartilhados ficam em `packages/server-events/src/{catalog,post,account,order,event}Endpoints.js`; os exclusivos de cada shell, em `apps/*/src/events/eventEndpoints.js`. Só `packages/server-events` chama `fetch`. O token da sessão vai no header `Authorization`.

| Requisição | HTTP | Ações |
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

## 5. Atualizações ao vivo

`packages/server-events/src/openEventConnection.js` abre streams `EventSource`. Os streams autenticados pegam antes um ticket de uso único (`POST …/connection-tickets`).

| Contrato | Stream (evento SSE) | Consumidores | Ações |
| --- | --- | --- | --- |
| `stock:changed`, `stock:ready` | `/stock/stream?sessionId=` (`stock_changed`, `stock_stream_ready`) | product-card, product-details-page, checkout | `product-card.stock-watch`, `pdp.stock-watch`, `checkout.stock-watch` |
| `orders:status-changed` | `/orders/stream`, `/admin/orders/stream` (`orders.status-changed`) | order-details, tabela de pedidos do admin | `order-details.status-live`, `admin.tables-live` |
| `community-likes:changed` | stream de likes (`community.post-likes-changed`) | social-media-posts, single-post | `posts.likes-watch`, `single-post.like` |
| `community-posts:created` | `/posts/stream` (`community.post-created`) | social-media-shell | `social.posts-live` |
| `session:revoked` | `/auth/session-stream` (`session.revoked`) | todos os shells | `eco/admin/social.session-revoked` |
| `notification-inbox:changed` | `/notifications/stream?shell=` (`notification-inbox.changed`) | notifications, shells | `notifications.inbox-live`, `*.notification-toast` |
| `admin-live:order-created` / `post-created` / `likes-changed` | `/admin/events` (`order_created`, `post_created`, `community.post-likes-changed`) | admin-shell | `admin.tables-live`, `admin.dashboard-load` |
| `cart:live-changed` | `/cart/events` (`cart_changed`) | ecommerce-shell | `eco.cart-live` |

## 6. localStorage e sincronização entre abas

| Chave | Dono | Uso | Ações |
| --- | --- | --- | --- |
| `{shell}:auth-token`, `{shell}:auth-user` | `src/notifications/sessionState.js` de cada shell | Restaura a sessão ao iniciar | `login.submit`, `header.logout` |
| `{shell}:post-login-redirect` | `sessionState.js` | Para onde ir depois do login; removida depois de lida e no logout | `header.cart`, `social.posts-go-to-login`, `login.submit` |
| `ecommerce-shell:plp-filters` | `src/utils/PLPFilterActions.js` | Restaura os últimos filtros da PLP | `plp.filters-apply`, `plp.filters-clear`, `plp.tag-remove` |
| `ecommerce-shell:stock-session` | `packages/stock-events/src/guestStockSession.js` | Sessão de reserva de estoque do visitante, compartilhada pelas abas do navegador | `*.add-to-cart`, `*.stock-watch` |

`{shell}` é `ecommerce-shell`, `social-media-shell` ou `admin-shell`. O estado do shell fica no `appState` em memória de cada shell; nada é espelhado em `window`.

Carrinho entre abas (`apps/ecommerce-shell/src/utils/cartSync.js`, `eco.cart-live`):

| Mecanismo | O que carrega |
| --- | --- |
| SSE `cart:live-changed` (`/cart/events`) | O carrinho do usuário logado salvo em qualquer aba ou dispositivo |
| Evento nativo `storage` em `ecommerce-shell:auth-token` | Logout em outra aba (o token é removido), que limpa o carrinho desta aba |

## 7. URL e histórico

| Item | Dono | Uso | Ações |
| --- | --- | --- | --- |
| `history.pushState` + `navigation:render-requested` | `navigate.js` do ecommerce / admin | Navegação dentro do shell | `*-open`, `*-back`, `*-continue-shopping` |
| `navigateToUrl` do single-spa | `navigate.js` do social | Navegação dentro do shell | `posts.open`, `social.*-open`, `social.account-back` |
| `history.replaceState` | page renderers dos shells | Redireciona para `/login` | — |
| `location.assign` para o ecommerce | `src/intents/catalogIntentHandlers.js` do social | Redirecionamento entre shells | `product-card.open`, `banner.apply-promotion` (social) |
| `?productId=` | product-details-page | Qual produto mostrar | `product-card.open` |
| Caminho `/order-details/:id` | order-details (`useOrderDetails.js`) | Qual pedido mostrar | `eco.account-order-open`, `admin.orders-row-open` |
| Query do `src` do iframe (`type`, `name`, `email`, `authorId`) | formulary | Tipo do formulário e preenchimento automático | `formulary.*` |
| `popstate` | ecommerce / admin / social | Voltar/avançar | — |

## 8. Canais por app

| App | Props de mount / barramento | Iframe | Requisições ao servidor | Atualizações ao vivo | Storage / URL |
| --- | --- | --- | --- | --- | --- |
| ecommerce-shell | tem um barramento; passa `transport` aos remotes; trata os contratos de shell, cart, catalog, checkout e account; callbacks do header | monta os remotes do FAQ e do checkout vazio (eles são donos dos iframes) | catalog, cart, stock, orders, account, faq, exports, inbox | stock, cart, orders, session, inbox | auth, filtros, redirect, sessão de estoque, evento `storage`, `pushState` |
| social-media-shell | tem um barramento; passa `transport`; trata os contratos de shell, catalog e community; callbacks do header | monta o remote de novo post (ele é dono do iframe) | catalog, posts, likes, account, exports, inbox | posts, likes, session, inbox | auth, redirect, single-spa, `location.assign` |
| admin-shell | tem um barramento; passa `transport`; contratos de shell; callbacks do header | — | listas do admin, orders, account, inbox | admin-live, orders, session, inbox | auth, redirect, `pushState` |
| header do global-layout | props e callbacks do `mountHeader` | — | — | — | — |
| product-list-page | `transport` (intenção de filtros); repassa `transport` aos cards | — | `catalog:products-list`, `categories-list` | — | — |
| product-card | `transport` (intenções de abrir e adicionar ao carrinho) | — | `stock:watching` | `stock:changed` | — |
| product-details-page | `transport` (intenção de adicionar ao carrinho) | — | `catalog:product-get`, `stock:watching` | `stock:changed` | `?productId=` |
| product-showcase | `transport`, repassado aos cards | — | `catalog:showcase-get` | — | — |
| banners | `transport` (intenção de promoção e leitura) | — | `catalog:banner-get` | — | — |
| checkout | `transport` (intenções de cart e checkout); `onGoShopping` | dono do iframe do carrinho vazio | `stock:watching` | `stock:changed` | — |
| order-details | `transport`, `onStatusRejected` | — | `orders:get`, `orders:status-change` | `orders:status-changed` | caminho `:id` |
| login | `transport`, `onLoginSuccess` | — | `auth:login` | — | — |
| account | `transport` (intenções de salvar) | — | — | — | — |
| formulary | `onFormSubmitted` | dono dos iframes do FAQ e de novo post; a página do iframe envia resize, faq, post | — | — | query do `src` do iframe |
| notifications | `navigate` | — | `notification-inbox:*` | `notification-inbox:changed` | — |
| social-media-posts | `transport` (intenções de community), `onPostClick` | — | `community-likes:watching` | `community-likes:changed` | — |
| single-post | `navigate` | — | `community-posts:get`, `community-likes:toggle` | `community-likes:changed` | — |
| mock-data-service | — | — | serve as rotas HTTP | serve SSE | — |

## 9. Testes que diferem da main

Só diferem da `main` os testes ligados a um canal que a `minimal/main` removeu (veja `.claude/rules/cross-branch-tests.md`, "minimal/main exception"). `e2e/**/*.spec.js` é idêntico à `main`.

| Arquivo | Por que difere |
| --- | --- |
| `test/support/installBrowserGlobals.js`, `test/support/installBrowserTestDoubles.js`, `test/support/README.md` | Sem dublê de `sessionStorage` e sem `window.__APP_SHELL_CART__` |
| `apps/admin-shell/src/pages/loginPage.test.js`, `apps/ecommerce-shell/src/pages/authenticationPages.test.js`, `apps/social-media-shell/src/pages/authenticationPages.test.js` | O redirect pós-login fica no `localStorage` |
| `apps/*-shell/src/events/eventBus.test.js` (3 arquivos) | Os remotes publicam no `shellTransport` (o barramento em memória); os testes dos eventos `host:*` do header foram removidos |
| `packages/server-events/src/createPageEvents.test.js` | Existe só na `minimal/main`: cobre o barramento em memória |
| `apps/social-media-shell/src/pages/feedPage.test.js` | A vitrine do feed é verificada pelas props do `mountProductShowcase`, não pelo `.config` do elemento |
| `apps/*-shell/src/utils/mountActions.test.js` (3 arquivos) | O header é montado por um `mountHeader` falso com callbacks |
| `apps/ecommerce-shell/src/pages/homePage.test.js`, `test/support/createPageDocument.js` | O FAQ é montado pelo remote do formulary (`mountFaqFormulary`) |
| `scripts/test/federatedRemoteResolver.mjs`, `scripts/test/federatedRemoteStub.mjs` | Resolvem e simulam `global_layout_header/MountHeader` |
