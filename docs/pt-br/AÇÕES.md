## Ações do Sistema

Aqui todas as ações do sistema estão mapeadas em algumas organizações, diferentes, em específico por app, por fluxo completo no shell e por capacidade de domínio.

### Ações do Sistema por Apps

#### product-list-page:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| plp.search | Digitar buscar | - (estado local) | - (estado local) | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.price-range | Preço mín./máx. | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.category-toggle | marcar/desmarcar categoria | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.filters-clear | Limpar todos os filtros (clear) | Publica **_catalog:filters-apply-requested_** com filtros vazios e o shell salva no **_localStorage_**. | Chama **_onFiltersChange_** com filtros vazios. O shell salva no **_localStorage_** e limpa a query de **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.filters-apply | Aplicar filtros (apply) | Publica **_catalog:filters-apply-requested_** com os filtros. O shell salva os filtros no estado e no **_localStorage_**. | Chama **_onFiltersChange_** com os filtros. O shell salva no estado e no **_localStorage_** e espelha na URL de **_/products_** (**_history.replaceState_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.tag-remove | Remover tag de filtro | Publica **_catalog:filters-apply-requested_** sem o filtro removido. O shell trata igual ao Apply. | Chama **_onFiltersChange_** sem o filtro removido. O shell trata igual ao Aplicar. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.sort | Ordenar | Muda a query e lê **_catalog:products-list_** de novo com **_sortBy_** | Lê **_GET /products?…&sortBy_** de novo e chama **_onSortChange_**. O shell salva o **_plpSortBy_** no **_localStorage_** e na URL (**_?sortBy=_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.load-more | Carregar mais itens | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.mobile-filters-toggle | Abrir/Fechar filtros (mobile) | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| plp.load | Carregar lista | Lê **_catalog:categories-list_** e **_catalog:products-list_** (no main, **_GET /categories_** e **_GET /products?query_**). | **_GET /categories_** e **_GET /products?query_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### product-card:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| product-card.qty | Quantidade +/-/digitada | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| product-card.open | Clicar na imagem ou no nome | Publica **_catalog:product-open-requested_**. O shell do ecommerce navega para **_/product?productId=_**; o social redireciona para essa página no ecommerce. | Chama **_onProductClick_**. O ecommerce navega para **_/product?productId=_**; o social redireciona para lá com **_location.assign_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| product-card.add-to-cart | Adicionar item ao carrinho | Publica **_cart:item-add-requested_**. O shell reserva estoque com **_stock:reserve_**, salva o carrinho com **_cart:save_** (se o usuário estiver logado; para visitante, o carrinho só fica local e a reserva é feita pela **_sessão de estoque do visitante (sessionId)_**) e mostra um toast (se a reserva falha, o shell mostra o toast de erro "Stock issue"; se dá certo, "Item added"). No social, redireciona para o produto no ecommerce. | Chama **_onAddToCart_**, que dispara o evento **_cart:add-item_** na window. O shell envia **_PUT /stock/reservations/:productId_** (visitante: pelo **_sessionId_**), **_PUT /cart_** se logado, e mostra "Item added" ou "Stock issue". No social o botão é "See More" (ver action-open-product). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| product-card.action-open-product | Botão de ação com actionIntent igual a open-product (ex.: "See More" no feed do social) | Publica **_catalog:product-open-requested_**, e o shell abre o produto no ecommerce. | Com **_actionIntent_** **_open-product_** o botão chama **_onProductClick_** (sem bloqueio por estoque); o social redireciona para o produto no ecommerce. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| product-card.stock-watch | Estoque ao vivo | No **_main_**, **_PUT /stock/watching_**; no **_mesh_**, publica **_stock:watching_**. | **_GET /stock?productIds=_** e SSE **_stock.changed_** no canal público **_stock_** (sem **_PUT /stock/watching_**; o card filtra pelo **_productId_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### product-details-page:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| pdp.qty | Quantidade +/-/digitada | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| pdp.add-to-cart | Adicionar item ao carrinho (Add to cart) | Publica **_cart:item-add-requested_**. O shell reserva estoque com **_stock:reserve_**, salva o carrinho com **_cart:save_** (se o usuário estiver logado; para visitante, o carrinho só fica local e a reserva é feita pela **_sessão de estoque do visitante (sessionId)_**) e mostra um toast (se a reserva falha, o shell mostra o toast de erro "Stock issue"; se dá certo, "Item added"). | Chama **_onAddToCart_** → evento **_cart:add-item_** na window. Mesmo fluxo do shell que product-card.add-to-cart. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| pdp.load | Carregar produto | Lê **_catalog:product-get_** (no main, **_GET /products/:id_**). | **_GET /products/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| pdp.stock-watch | Estoque ao vivo (sem estoque, os controles somem) | No **_main_**, **_PUT /stock/watching_**; no **_mesh_**, publica **_stock:watching_**. | **_GET /stock?productIds=_** e SSE **_stock.changed_** no canal público **_stock_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### product-showcase:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| showcase.toggle | Mostrar/Esconder (modo modal)(apenar o social-media-shell usa isso) | - | - (estado local, `displayMode: "modal"`) | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| showcase.load | Carregar showcase | Lê **_catalog:showcase-get_** (no main, GET **_/showcases/:id_**) e monta um **_product-card_** por produto.<br>No social, o shell já passa os produtos (lidos em social.feed-load), e a vitrine não faz leitura própria. | **_GET /showcases/:id_** e monta um **_product-card_** por produto via **_mountProductCard_**. No social o shell passa os produtos como props. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### banners:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| banner.apply-promotion | Clicar no banner ou no CTA | Publica **_catalog:promotion-applied_** com os filtros. O ecommerce aplica os filtros e navega para **_/products_**; No social, redireciona para **_/products_** do ecommerce. | Chama **_onApplyPromotion_**. O ecommerce aplica os filtros e navega para **_/products_**; o social redireciona com **_location.href_** para **_/products?searchQuery=…&categoryIds=…_** do ecommerce. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| banner.load | Carregar banner | Lê **_catalog:banner-get_** (no main, **_GET /banners/:id_**). | **_GET /banners/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### checkout:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| checkout.item-qty | Quantidade +/-/digitada | Publica **_cart:item-update-requested_**. O shell ajusta a reserva com **_stock:set_** (mesh: **_stock:release_**) e salva o carrinho com **_cart:save_** (se o usuário estiver logado; para visitante, o carrinho só fica local e a reserva é feita pela **_sessão de estoque do visitante (sessionId)_**) (se falha, mostra "Stock issue"). | Chama **_onQuantityChange_**. O shell envia **_PUT /stock/reservations/:productId_** e **_PUT /cart_** (logado) e dispara **_cart:updateGlobalCart_** (se falhar, "Stock issue"). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| checkout.item-remove | Remover item do carrinho | Publica **_cart:item-remove-requested_**. O shell libera o estoque com **_stock:set_** (mesh: **_stock:release_**) e salva o carrinho com **_cart:save_** (se o usuário estiver logado; para visitante, o carrinho só fica local e a reserva é feita pela **_sessão de estoque do visitante (sessionId)_**) (se falha, mostra "Stock issue"; se dá certo, mostra "Item removed" e, quando o carrinho fica vazio, renderiza a página de novo). | Chama **_onRemoveItem_**. O shell libera o estoque (**_PUT /stock/reservations/:productId_** com 0), envia **_PUT /cart_** (logado), mostra "Item removed" e re-renderiza quando o carrinho fica vazio. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| checkout.coupon-apply | Aplicar cupom no carrinho | Publica **_checkout:coupon-applied_**. O shell atualiza o total, publica **_cart:changed_** e salva o carrinho com **_cart:save_** (se o usuário estiver logado; para visitante, o carrinho só fica local e a reserva é feita pela **_sessão de estoque do visitante (sessionId)_**). | Chama **_onCouponApplied_** (cupom validado no cliente). O shell atualiza o total, dispara **_cart:updateGlobalCart_** e envia **_PUT /cart_** (logado). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| checkout.place-order | Fechar o pedido | Publica **_checkout:place-order-requested_**. O shell envia **_orders:place_** (no main, **_POST /orders_**) (mesh: **_orders:requested_**), limpa o carrinho e navega para **_/order-placed_**. Se falhar, mostra o toast "Order not placed". | Chama **_onPlaceOrder_**. O shell envia **_POST /orders_**, limpa o carrinho e navega para **_/order-placed_**; se falhar, "Order not placed". | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| checkout.empty-go-shopping | "Go Shopping" no iframe de carrinho vazio | O módulo host do checkout recebe **_go-shopping_** do iframe e chama **_onGoShopping_**, que o shell passou ao montar. O shell então navega para **_/products_**. | O iframe envia **_postMessage_** **_checkout:go-shopping_**; o **_mountCheckoutEmpty_** chama **_onGoShopping_** e o shell navega para **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| checkout.empty-resize | Iframe ajusta a altura | O próprio módulo host do checkout recebe **_iframe-bridge:resized_** e ajusta a altura do iframe. O shell não participa. | O iframe envia **_postMessage_** **_iframe:resize_**; o **_mountCheckoutEmpty_** ajusta a altura, sem o shell. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| checkout.stock-watch | Acompanhar o estoque dos itens do carrinho | Publica **_stock:watching_** com os produtos do carrinho e escuta **_stock:changed_** para atualizar o disponível e limitar o "+" e o input | **_GET /stock?productIds=_** para os itens do carrinho e SSE **_stock.changed_** no canal público **_stock_**; limita o "+" e o input. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### order-details:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| order-details.load | Carregar pedido | Lê **_orders:get_** (no main, **_GET /orders/:id_**). | **_GET /orders/:id_** com a prop **_authToken_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.status-live | Status ao vivo | Escuta **_orders:status-changed_**. | SSE **_order.status-changed_** no canal **_orders_** (token na query). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.request-cancellation | Cliente pede cancelamento (pedido placed) | Envia **_orders:status-change_** com o status **_cancellation-requested_**. Gera uma notificação para os admins, no admin-shell. | **_PUT /orders/:id/status_** com status **_cancellation-requested_**. O servidor notifica os admins (admin-shell). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.ship | Admin envia o pedido (placed) | Envia **_orders:status-change_** com o status **_shipped_**. Gera uma notificação para o cliente, no ecommerce. | **_PUT /orders/:id/status_** com status **_shipped_**. O servidor notifica o cliente (ecommerce). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.cancel | Admin cancela o pedido (placed) | Envia **_orders:status-change_** com o status **_cancelled_**. Gera uma notificação para o cliente, no ecommerce.<br>O estoque volta quando o pedido é cancelado. | **_PUT /orders/:id/status_** com status **_cancelled_**. O estoque volta. O servidor notifica o cliente (ecommerce). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.deliver | Admin marca como entregue (shipped) | Envia **_orders:status-change_** com o status **_delivered_**. Gera uma notificação para o cliente, no ecommerce. | **_PUT /orders/:id/status_** com status **_delivered_**. O servidor notifica o cliente (ecommerce). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.accept-cancellation | Admin aceita o cancelamento | Envia **_orders:status-change_** com o status **_cancelled_**. O estoque volta. Gera uma notificação para o cliente, no ecommerce. | **_PUT /orders/:id/status_** com status **_cancelled_**. O estoque volta. O servidor notifica o cliente (ecommerce). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| order-details.decline-cancellation | Admin recusa o cancelamento | Envia **_orders:status-change_** com o status **_placed_**. Gera uma notificação para o cliente, no ecommerce. | **_PUT /orders/:id/status_** com status **_placed_**. O servidor notifica o cliente (ecommerce). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### global-layout/header:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| header.logo | Logo redirect para "/" | Pede navegação para o caminho do link. No **_main_**, **_CustomEvent host:navigate_** no elemento do header; no **_mesh_**, publica **_navigation:path-requested_**. O shell navega para o caminho. | CustomEvent **_host:navigate_** no elemento do header com **_{ path }_**; o shell chama **_navigate(path)_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| header.nav-link | Products/Promotions no Ecommerce; Posts no Social Media; Orders/Posts no Admin | Pede navegação para o caminho do link. No **_main_**, **_CustomEvent host:navigate_** no elemento do header; no **_mesh_**, publica **_navigation:path-requested_**. O shell navega para o caminho. | CustomEvent **_host:navigate_** no elemento do header com **_{ path }_**; o shell chama **_navigate(path)_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| header.mobile-menu | Abrir/fechar menu mobile | - | - | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| header.account | Account | Pede navegação para o caminho do link. No **_main_**, **_CustomEvent host:navigate_** no elemento do header; no **_mesh_**, publica **_navigation:path-requested_**. O shell navega para o caminho. | CustomEvent **_host:navigate_** no elemento do header com **_{ path }_**; o shell chama **_navigate(path)_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| header.login | Login | Pede navegação para o caminho do link. No **_main_**, **_CustomEvent host:navigate_** no elemento do header; no **_mesh_**, publica **_navigation:path-requested_**. O shell navega para o caminho. | CustomEvent **_host:navigate_** no elemento do header com **_{ path }_**; o shell chama **_navigate(path)_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| header.cart | Cart | Pede navegação para o caminho do link. No **_main_**, **_CustomEvent host:navigate_** no elemento do header; no **_mesh_**, publica **_navigation:path-requested_**. O shell navega para o caminho. Sem login, **_/checkout_** é rota protegida: o shell guarda **_/checkout_** como **_post-login-redirect_**, vai para **_/login_** e publica **_navigation:render-requested_**. | CustomEvent **_host:navigate_** no elemento do header com **_{ path }_**; o shell chama **_navigate(path)_**. Sem login, **_/checkout_** é protegida: o shell guarda em **_{shell}:post-login-redirect_** (sessionStorage) e vai para **_/login_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| header.logout | Logout | No main, **_CustomEvent host:logout_** no header, e o shell publica **_auth:logout-requested_**; no mesh, o header publica **_auth:logout-requested_** direto. O shell navega para **_/_** (no admin, **_/login_**). | CustomEvent **_host:logout_** no elemento do header; o shell dispara **_auth:logout-request_**, limpa a sessão e navega para **_/_** (admin: **_/login_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### global-layout/footer

Não tem ações

#### login:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| login.submit | Fazer login | Envia **_auth:login_** (no main, **_POST /auth/login_**). Se falhar, mostra "Invalid credentials". No main, chama o callback **_onLoginSuccess_**, e o shell grava a sessão, publica **_auth:session-changed_** e navega para o **_post-login-redirect ({shell}:post-login-redirect no sessionStorage)_**. No mesh, o próprio login grava a sessão no **_localStorage_**, publica **_auth:session-changed_** e navega com **_navigation:path-requested_**. Os 3 shells mostram o toast "Signed in". O admin recusa quem não é admin com o toast "Access denied" (no main é o shell que recusa, no mesh é o login). O ecommerce mescla o carrinho de visitante. | **_POST /auth/login_**; se falhar, "Invalid credentials". Chama **_onLoginSuccess_**: o shell guarda a sessão (**_auth:changed_**), mostra "Signed in" e navega para o **_post-login-redirect_**. O ecommerce assume o estoque do visitante (**_POST /stock/reservations/claim_**) e mescla o carrinho do visitante. O admin rejeita não-admins com "Access denied". | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| login.cancel | Cancelar login | No main, chama o callback **_onCancel_**; no mesh, publica **_navigation:path-requested_** com **_/_**. O shell navega para **_/_**. | Chama **_onCancel_**; o shell navega para **_/_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### account:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| account.profile-save | Salvar perfil (nome, gênero) | Publica **_account:profile-save-requested_**. O shell envia **_account:update_** (no main, **_PUT /users/me_**) e mostra um toast de sucesso ou erro. | Chama **_onSaveProfile_**. O shell envia **_PUT /users/me_** e mostra um toast de sucesso ou erro. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| account.address-save | Salvar o endereço | Publica **_account:address-save-requested_**. O shell envia **_account:update_** (no main, **_PUT /users/me_**) e mostra um toast de sucesso ou erro. | Chama **_onSaveAddress_**. O shell envia **_PUT /users/me_** e mostra um toast de sucesso ou erro. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### formulary (iframe):

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| formulary.faq-submit | Enviar FAQ (nome, email, contato, pergunta) | Envia **_faq-submitted_** pelo **_iframe-bridge_**. O ecommerce envia **_faq:submit_** (no main, **_POST /faq_**) e mostra o aviso. | O iframe envia **_postMessage_** **_faq:form-submitted_**; o **_mountFaqFormulary_** chama **_onFormSubmitted_** e o ecommerce envia **_POST /faq_** e mostra o aviso. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| formulary.post-submit | Enviar novo post | Envia **_post-submitted_** pelo **_iframe-bridge_**. O social envia **_community-posts:create_** (no main, **_POST /posts_**) e mostra o toast "Post published". | O iframe envia **_postMessage_** **_post:form-submitted_**; o **_mountNewPostFormulary_** chama **_onFormSubmitted_** e o social envia **_POST /posts_** e mostra "Post published". | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| formulary.resize | Ajustar a altura | Ecommerce (FAQ): o shell ajusta a altura do iframe. Social (novo post): o módulo host do formulary ajusta a altura, sem o shell. | O iframe envia **_postMessage_** **_iframe:resize_**. Ecommerce (FAQ): o **_homePage.js_** do shell ajusta a altura. Social (novo post): o **_mountNewPostFormulary_** ajusta, sem o shell. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### notifications:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| notifications.bell-toggle | Abrir/fechar o sino (fecha ao clicar fora) | - | - (estado local; o sino é montado no slot que o header anuncia com **_host:notifications-slot_**) | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| notifications.item-open | Clicar num item redireciona para o link da notificação (varia a depender da notificação) | Chama o callback **_onOpenLink_** com o link da notificação. O shell navega para esse link. Marca a notificação como lida. | Chama **_onOpenLink_** com o link; o shell navega. Marca como lida com **_PUT /notifications/:id/read_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| notifications.see-all | Clicar em "See all" redireciona para a página "/notifications" | O shell navega para **_/notifications_**. | O shell navega para **_/notifications_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| notifications.mark-read | Marcar uma notificação como lida | Envia **_notification-inbox:mark-read_** (no main, **_PUT /notifications/:id/read_**). | **_PUT /notifications/:id/read_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| notifications.mark-all-read | Marcar todas as notificações como lidas | Envia **_notification-inbox:mark-all-read_** (no main, **_PUT /notifications/read-all_**). | **_PUT /notifications/read-all?app=_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| notifications.inbox-live | Inbox das notificações ao vivo | Lê **_notification-inbox:fetch_** e escuta **_notification-inbox:changed_**. | **_GET /notifications?app=_** e SSE **_notification.created_**, **_notification.read_**, **_notification.read-all_** no canal **_notifications_** (token na query). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### social-media-posts:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| posts.open | Clicar no post, leva para a página de detalhes do post | Chama o callback **_onPostClick_**; o shell navega para **_/posts/:id_** (no feed, em **_/posts_** e na lista de posts da conta). | Chama **_onPostClick_**; o shell navega para **_/posts/:id_** (feed, **_/posts_** e lista de posts da conta). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| posts.author-select | Clicar no autor ou no avatar da pessoa que publicou o post, atualmente não tem efeito nenhum | Publica **_community:author-selected_**. O **_social-media-shell_** escuta, mas o handler está vazio (ainda não existe rota de autor) | Chama **_onAuthorClick_**; o handler do social é vazio. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| posts.like-toggle | Curtir/Descurtir um post | Publica **_community:post-liked_**. O social envia **_community-likes:toggle_** (no main, **_POST /posts/:id/like_**). Mostra o toast "Post Liked" só ao curtir. Sem login, ou no próprio post, o botão fica desabilitado e o motivo aparece no tooltip ("Sign in to like posts" / "You cannot like your own post"). | Chama **_onLike_**. O social envia **_POST /posts/:id/like_** e mostra "Post Liked" só ao curtir. Sem login, ou no próprio post, o botão fica desabilitado com o motivo no tooltip. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| posts.likes-watch | Atualização de curtidas de um post ao vivo | Publica **_community-likes:watching_** com o post e escuta **_community-likes:changed_** no mesh. No main, assina o canal de curtidas por **_SSE_** | SSE **_post.likes-changed_** no canal público **_likes_**; relê **_GET /posts_** após reconexão. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### single-post:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| single-post.load | Carregar detalhes do post | Lê **_community-posts:get_** (no main, **_GET /posts/:id_**). | **_GET /posts/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| single-post.like | Curtir/Descurtir um post na página de detalhes de um post | Envia **_community-likes:toggle_** direto, sem publicar **_community:post-liked_**, e escuta **_community-likes:changed_**. | **_POST /posts/:id/like_** direto, e SSE **_post.likes-changed_** no canal público **_likes_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### ecommerce-shell

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| eco.account-continue-shopping | "Continue Shopping" na tela de Account | Navega para /products. | Navega para **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.account-sign-out-everywhere | Desloga o usuário em todos os lugares | Envia **_session:sign-out-everywhere_** (no main, **_POST /auth/sign-out-everywhere_**) e publica **_auth:logout-requested_**, o que desloga a aba atual. Os outros shells e abas do usuário recebem **_session:revoked_** e também fazem logout. | **_POST /auth/sign-out-everywhere_**, depois **_auth:logout-request_** desloga a aba atual. Os outros shells e abas do usuário recebem SSE **_session.revoked_** e também deslogam. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.account-order-open | Clicar em um pedido da lista de pedidos do usuário | Navega para **_/order-details/:id_**. | Navega para **_/order-details/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.account-export-csv | Exportar os pedidos para CSV | Envia **_exports:csv_** para pedidos (no main, **_GET /exports/orders.csv_**) (no **_mesh: exports:requested_**), baixa my-orders.csv e mostra o toast "Orders exported" (ou "Order export failed").<br>Na **_mesh/v01_** e na **_mesh/v02_**, a mesh publica **_exports:requested_** e depois baixa o arquivo por **_GET /exports/:jobId/download (HTTP)_**<br>Na **_mesh/v03_**, o CSV vem pelo próprio canal mesh. | **_GET /exports/orders.csv_**, baixa **_my-orders.csv_** e mostra "Orders exported" (ou "Order export failed"). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.checkout-continue-shopping | "Continue Shopping" na página de pedido feito (**_/order-placed_**) | Navega para **_/products_**. | Navega para **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.order-back | Voltar dos detalhes do pedido para a tela de my account | Navega para **_/account_**. | Navega para **_/account_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.not-found-home | Voltar para a home em uma página não encontrada | Navega para **_/_**. | Página de not found inline; "Go Home" chama **_navigate("/")_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.toast-open | Clicar no toast de notificação | Navega para o link da notificação. Marca a notificação como lida. | O toast chama **_onOpenLink_**; o shell navega para o link e marca como lida (**_PUT /notifications/:id/read_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.cart-load | Carregar o carrinho salvo | Lê **_cart:fetch_** (no main, **_GET /cart_**) e publica **_cart:changed_** com o carrinho. Só funciona para usuários logados | **_GET /cart_** no boot e após o login (só logado), depois **_cart:updateGlobalCart_**. Visitantes restauram **_ecommerce-shell:visitor-cart_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.account-load | Carregar o perfil na tela de Account | Lê **_account:me_** (no main, **_GET /users/me_**). | **_GET /users/me_** (**_accountLoad.js_**); guarda o usuário atualizado sem **_auth:changed_**. Se falhar, usa o usuário salvo e mostra "Profile unavailable". | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.account-orders-load | Carregar os pedidos em My Account | Lê **_orders:list_** (no main, **_GET /orders_**). | **_GET /orders_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.cart-live | Carrinho ao vivo entre abas | Escuta **_cart:live-changed_** (push do servidor; na mesh vem do gateway como **_cart-sync:changed_**) e substitui o carrinho local. Na **_main_** e na **_mesh/v01_** também recebe as mudanças de outras abas pelo **_BroadcastChannel_**. O evento nativo storage só trata logout feito em outra aba e limpa o carrinho e a sessão. | SSE **_cart.changed_** no canal **_cart_** (o **_sourceTabId_** ignora o eco da própria aba), **_BroadcastChannel("ecommerce-shell:cart")_** entre abas, e o evento **_storage_** para login/logout em outra aba; dispara **_cart:remote-applied_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.session-revoked | Sessão revogada em outro lugar | Escuta **_session:revoked_** (no main, **_session.revoked por SSE_**), publica **_auth:logout-requested_** e desloga a aba. Mostra o toast "Session ended". | SSE **_session.revoked_** no canal **_session_**, reconexão recusada ou **_401 session_revoked_** disparam **_auth:session-revoked_**; o shell mostra "Session ended" e dispara **_auth:logout-request_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.notification-toast | Mostrar toast de notificação | Quando notification-**_inbox:changed_** traz um item novo, o shell publica **_notifications:raised_** e o app de notifications mostra o toast. | O inbox de notificações chama **_onNew_** para um item novo (SSE **_notification.created_**); o **_notify_** do shell dispara **_{shell}:notification_** e a central mostra o toast. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.render-requested | Pedir um novo render da página atual (gatilho: todo **_navigate()_** publica **_navigation:render-requested_**. envio do FAQ também publica) | Publica **_navigation:render-requested_**. O shell escuta e renderiza a rota atual de novo. | **_navigate()_** empilha a entrada no histórico e dispara **_global:renderApp_**; o **_main.js_** renderiza a rota atual de novo. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| eco.catalog-load | Carregar o catálogo no boot | Lê **_catalog:products-list_**, **_catalog:showcases-list_** e **_catalog:banners-list_**. Daí saem os produtos do carrinho e o **_bannerId/showcaseId_** da home | **_GET /products_**, **_GET /showcases_** e **_GET /banners_** no boot. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### admin-shell:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| admin.orders-row-open | Clicar em um pedido da lista de pedidos | Navega para **_/order-details/:id_**. | Clique ou Enter na linha navega para **_/orders/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.posts-row-open | Clicar em um post da lista de posts | Navega para **_/posts/:id_**. | Clique ou Enter na linha navega para **_/posts/:id_**, que monta o remote **_single-post_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.order-back | Voltar dos detalhes do pedido para a lista de pedidos | Navega para **_/orders_**. | Navega para **_/orders_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.account-back | Voltar para o dashboard admin da página de account | Navega para **_/_**. | Navega para **_/_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.account-sign-out-everywhere | Desloga o usuário em todos os lugares | Envia **_session:sign-out-everywhere_** (no main, **_POST /auth/sign-out-everywhere_**) e publica **_auth:logout-requested_**, o que desloga a aba atual. Os outros shells e abas do usuário recebem **_session:revoked_** e também fazem logout. | **_POST /auth/sign-out-everywhere_**, depois **_auth:logout-request_** desloga a aba atual. Os outros shells e abas do usuário recebem SSE **_session.revoked_** e também deslogam. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.not-found-home | Voltar para a home em uma página não encontrada | Navega para **_/_**. | Página de not found inline; "Go Home" chama **_navigate("/")_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.toast-open | Clicar no toast de notificação | Navega para o link da notificação. Marca a notificação como lida. | O toast chama **_onOpenLink_**; o shell navega para o link e marca como lida (**_PUT /notifications/:id/read_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.orders-load | Carregar a tabela de pedidos | Lê **_admin-orders:list_** (no main, **_GET /admin/orders_**). | **_GET /admin/orders_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.posts-load | Carregar a tabela de posts | Lê **_admin-posts:list_** (no main, **_GET /admin/posts_**). | **_GET /admin/posts_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.account-load | Carregar o perfil na tela de Account | Lê **_account:me_** (no main, **_GET /users/me_**). | **_GET /users/me_** (**_accountLoad.js_**); guarda o usuário atualizado sem **_auth:changed_**. Se falhar, usa o usuário salvo e mostra "Profile unavailable". | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.tables-live | Tabelas ao vivo | Escuta **_admin-live_** com **_order-created_**, **_post-created_** e **_likes-changed_** (no main, **_order_created, post_created e community.post-likes-changed por SSE_**). A tabela de pedidos também escuta **_orders:status-changed_**. Com isso, atualiza as tabelas. | SSE nos canais **_orders,posts,likes_** (token na query): **_order.created_**, **_order.status-changed_**, **_post.created_**, **_post.likes-changed_**; cada tabela relê sua lista. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.session-revoked | Sessão revogada em outro lugar | Escuta **_session:revoked_**, publica **_auth:logout-requested_** e navega para **_/login_**. Mostra o toast "Session ended". | SSE **_session.revoked_** no canal **_session_**, reconexão recusada ou **_401 session_revoked_** disparam **_auth:session-revoked_**; o shell mostra "Session ended" e dispara **_auth:logout-request_**. Navega para **_/login_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.notification-toast | Mostrar toast de notificação | Quando notification-**_inbox:changed_** traz um item novo, o shell publica **_notifications:raised_** e o app de notifications mostra o toast. | O inbox de notificações chama **_onNew_** para um item novo (SSE **_notification.created_**); o **_notify_** do shell dispara **_{shell}:notification_** e a central mostra o toast. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.render-requested | Pedir um novo render da página atual (gatilho: todo **_navigate()_** publica **_navigation:render-requested_**.) | Publica **_navigation:render-requested_**. O shell escuta e renderiza a rota atual de novo. | **_navigate()_** empilha a entrada no histórico e dispara **_global:renderApp_**; o **_main.js_** renderiza a rota atual de novo. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| admin.dashboard-load | Carregar o resumo de pedidos e posts do dashboard | Lê **_admin-orders:list_** e **_admin-posts:list_** (no main, **_GET /admin/orders_** e **_GET /admin/posts_**). Escuta **_admin-live_** e lê os dois de novo a cada pedido ou post novo. | **_GET /admin/orders_** e **_GET /admin/posts_**; relê os dois em SSE **_order.created_** e **_post.created_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### social-media-shell:

| id | ação | dispara no main e mesh/* | dispara no raw/main | branches c/ a ação |
| --- | --- | --- | --- | --- |
| social.account-back | Voltar para a home da página de account | Navega para **_/_**. | Navega para **_/_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.account-sign-out-everywhere | Desloga o usuário em todos os lugares | Envia **_session:sign-out-everywhere_** (no main, **_POST /auth/sign-out-everywhere_**) e publica **_auth:logout-requested_**, o que desloga a aba atual. Os outros shells e abas do usuário recebem **_session:revoked_** e também fazem logout. | **_POST /auth/sign-out-everywhere_**, depois **_auth:logout-request_** desloga a aba atual. Os outros shells e abas do usuário recebem SSE **_session.revoked_** e também deslogam. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.account-export-csv | Exportar os posts para CSV | Envia **_exports:csv_** para posts (no main, **_GET /exports/posts.csv_**) (no **_mesh: exports:requested_**), baixa **_my-posts.csv_** e mostra um toast.<br>Na **_mesh/v01_** ainda é **_GET /exports/posts.csv_** por **_HTTP_**, igual à **_main_**.<br>Na **_mesh/v02_** e na **_mesh/v03_**, vai pela mesh (**_exports:requested_**). | **_GET /exports/posts.csv_**, baixa **_my-posts.csv_** e mostra um toast. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.account-post-open | Clicar em um post da lista de posts | Navega para **_/posts/:id_**. | A lista de posts da conta chama **_onPostClick_**; navega para **_/posts/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.toast-open | Clicar no toast de notificação | Navega para o link da notificação. Marca a notificação como lida. | O toast chama **_onOpenLink_**; o shell navega para o link e marca como lida (**_PUT /notifications/:id/read_**). | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.feed-load | Carregar o feed e a lista de posts do usuário | Lê **_community-posts:list_**, **_catalog:showcases-list_**, **_catalog:products-list_** e **_catalog:banners-list_** (no main, **_GET /posts_**, **_GET /showcases_**, **_GET /products_** e **_GET /banners_**). | **_GET /posts_**, **_GET /showcases_**, **_GET /products_** e **_GET /banners_** no boot. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.account-load | Carregar o perfil na tela de Account | Lê **_account:me_** (no main, **_GET /users/me_**). | **_GET /users/me_** (**_accountLoad.js_**); guarda o usuário atualizado sem **_auth:changed_**. Se falhar, usa o usuário salvo e mostra "Profile unavailable". A lista de posts vem do feed carregado. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.posts-live | Post novo aparece no feed | Escuta **_community-posts:created_** (no main, **_community.post-created por SSE_**) e adiciona o post à lista. | SSE **_post.created_** no canal público **_posts_**; dispara **_social:posts-changed_** e só as listas de posts re-renderizam. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.session-revoked | Sessão revogada em outro lugar | Escuta **_session:revoked_**, publica **_auth:logout-requested_** e desloga a aba. Mostra o toast "Session ended". | SSE **_session.revoked_** no canal **_session_**, reconexão recusada ou **_401 session_revoked_** disparam **_auth:session-revoked_**; o shell mostra "Session ended" e dispara **_auth:logout-request_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.notification-toast | Mostrar toast de notificação | Quando notification-**_inbox:changed_** traz um item novo, o shell publica **_notifications:raised_** e o app de notifications mostra o toast. | O inbox de notificações chama **_onNew_** para um item novo (SSE **_notification.created_**); o **_notify_** do shell dispara **_{shell}:notification_** e a central mostra o toast. Um like envia ao autor "New like" com link para **_/posts/:id_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.render-requested | Pedir um novo render da página atual (gatilho: troca entre dois /posts/:id, porque o roteamento é feito pelo single-spa) | Publica **_navigation:render-requested_**. O shell escuta e renderiza a rota atual de novo. | Evento **_global:renderApp_** na window; o shell recarrega o page app do single-spa da rota atual. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.posts-go-to-login | "Log in to create a post" no lugar do formulário de post (sem login) | O botão fica em **_/posts_**, navega para **_/login_** e guarda **_/posts_** como **_post-login-redirect_**. | Guarda **_/posts_** em **_social-media-shell:post-login-redirect_** (sessionStorage) e navega para **_/login_**. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| social.posts-banners | Intercalar banners entre os grupos de posts | Monta banners com os dados já carregados, sem leitura própria | Monta os banners com os dados já carregados, sem leitura própria. | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

### Ações por Fluxo Completo no Shell

#### ecommerce-shell

##### E1. Navegar no catálogo

- **Pré-condição:** O usuário estar logado.
- **Falhas:** rota desconhecida mostra a página não encontrada.

| passo | ação (id)                 | app                  | resultado visível                                                                                 | branches                           |
| ----- | ------------------------- | -------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1     | eco.catalog-load          | eco.catalog-load     | Carrega os dados dos produtos, showcases e banners                                                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | eco.cart-load             | ecommerce-shell      | Contador do carrinho com o carrinho salvo (somente para usuários logados)                         | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | banner.load               | banners              | Banner da home                                                                                    | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | showcase.load             | product-showcase     | Vitrine com um product-card por produto                                                           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | product-card.stock-watch  | product-card         | Estoque do card atualiza ao vivo                                                                  | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | header.mobile-menu        | global-layout        | Menu mobile abre/fecha                                                                            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | header.nav-link           | global-layout        | Navega para **_/promotions_**                                                                     | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | banner.apply-promotion    | banners              | Filtros da promoção aplicados, navega para **_/products_**                                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | plp.load                  | product-list-page    | Categorias e produtos filtrados                                                                   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 10    | plp.mobile-filters-toggle | product-list-page    | Painel de filtros abre/fecha (mobile)                                                             | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 11    | plp.search                | product-list-page    | Termo digitado                                                                                    | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 12    | plp.price-range           | product-list-page    | Preço mín./máx. preenchido                                                                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 13    | plp.category-toggle       | product-list-page    | Categoria marcada/desmarcada                                                                      | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 14    | plp.filters-apply         | product-list-page    | Lista filtrada, tags de filtro visíveis                                                           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 15    | plp.tag-remove            | product-list-page    | Lista sem o filtro removido                                                                       | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 16    | plp.filters-clear         | product-list-page    | Todos os filtros limpos                                                                           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 17    | plp.sort                  | product-list-page    | Lista reordenada                                                                                  | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 18    | plp.load-more             | product-list-page    | Mais itens na lista                                                                               | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 19    | product-card.qty          | product-card         | Quantidade alterada no card                                                                       | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 20    | product-card.open         | product-card         | Navega para **_/product?productId=_**                                                             | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 21    | pdp.load                  | product-details-page | Detalhes do produto                                                                               | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 22    | pdp.stock-watch           | product-details-page | Estoque ao vivo; sem estoque, os controles somem                                                  | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 23    | pdp.qty                   | product-details-page | Quantidade alterada                                                                               | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 24    | header.logo               | global-layout        | Volta para **_/_**                                                                                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 25    | eco.not-found-home        | ecommerce-shell      | Acessar rota inexistente → página não encontrada.<br>Da página não encontrada, volta para **_/_** | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### E2. Comprar como visitante e fazer login

- **Pré-condição:** visitante, produto com estoque.
- **Efeitos em outros lugares:** o pedido aparece ao vivo nas tabelas do admin (A1/A2) e no estoque dos cards.
- **Falhas:** reserva sem estoque → toast "Stock issue"; pedido recusado → toast "Order not placed"; login errado → "Invalid credentials".

| passo | ação (id)                      | app                                    | resultado visível                                                                                             | branches                           |
| ----- | ------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1     | product-card.add-to-cart       | product-card → ecommerce-shell         | Toast "Item added", contador do carrinho sobe                                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | product-card.open              | product-card → product-details-page    | Abre a página de detalhes do produto                                                                          | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | pdp.add-to-cart                | product-details-page → ecommerce-shell | Toast "Item added" (ou "Stock issue")                                                                         | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | header.login                   | global-layout                          | Navega para **_/login_**                                                                                      | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | login.cancel                   | login                                  | Volta para **_/_**                                                                                            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | header.cart                    | global-layout → login                  | Tenta acessar **_/checkout_**, mas por estar deslogado, leva para **_/login_**                                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | login.submit                   | login → ecommerce-shell                | Sessão aberta, carrinho de visitante mesclado, navega para o **_post-login-redirect_**                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | checkout.stock-watch           | checkout                               | Volta para **_/checkout_** após o login, carrinho mesclado, quantidade e total atualizados (ou "Stock issue") | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | checkout.item-qty              | checkout → ecommerce-shell             | Atualiza a quantidade de determinado item na tela de checkout, leva em conta o estoque do item                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 10    | checkout.coupon-apply          | checkout → ecommerce-shell             | Total com desconto                                                                                            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 11    | checkout.place-order           | checkout → ecommerce-shell             | Carrinho limpo, navega para **_/order-placed_** (ou "Order not placed")                                       | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 12    | eco.checkout-continue-shopping | ecommerce-shell                        | Da tela de order placed, navega para **_/products_**                                                          | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 13    | product-card.add-to-cart       | product-card → ecommerce-shell         | Toast "Item added", contador do carrinho sobe                                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 14    | header.cart                    | global-layout → checkout               | Acessa **_/checkout_**                                                                                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 15    | checkout.item-remove           | checkout → ecommerce-shell             | Toast "Item removed"                                                                                          | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 16    | eco.render-requested           | ecommerce-shell                        | Carrinho vazio: a página renderiza de novo com o iframe vazio                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 17    | checkout.empty-resize          | checkout (iframe) → ecommerce-shell    | Iframe com a altura certa                                                                                     | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 18    | checkout.empty-go-shopping     | checkout (iframe) → ecommerce-shell    | Navega para **_/products_**                                                                                   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### E3. Conta e acompanhamento do pedido

- **Pré-condição:** logado, com pelo menos um pedido `placed`.
- **Efeitos em outros lugares:** o pedido de cancelamento aparece para o admin (A2) e gera notificação para os admins (T2).
- **Falhas:** salvar conta com erro → toast de erro.

| passo | ação (id)                          | app                       | resultado visível                                                | branches                           |
| ----- | ---------------------------------- | ------------------------- | ---------------------------------------------------------------- | ---------------------------------- |
| 1     | header.account                     | global-layout             | Navega para **_/account_**                                       | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | eco.account-load                   | ecommerce-shell           | Perfil preenchido                                                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | account.profile-save               | account → ecommerce-shell | Toast de sucesso                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | account.address-save               | account → ecommerce-shell | Toast de sucesso                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | eco.account-orders-load            | ecommerce-shell           | Lista de pedidos                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | eco.account-export-csv             | ecommerce-shell           | Download de **_my-orders.csv_** e toast                          | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | eco.account-order-open             | ecommerce-shell           | Navega para **_/order-details/:id_**                             | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | order-details.load                 | order-details             | Detalhes do pedido                                               | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | order-details.status-live          | order-details             | Status muda ao vivo quando o admin age                           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 10    | order-details.request-cancellation | order-details             | Status "Cancellation requested", admins recebem notificação (T2) | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 11    | eco.order-back                     | ecommerce-shell           | Volta para **_/account_**                                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 12    | eco.account-continue-shopping      | ecommerce-shell           | Navega para **_/products_**                                      | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### E4. Enviar FAQ

- **Pré-condição:** nenhuma. O formulário fica num iframe na home.

| passo | ação (id)            | app                                  | resultado visível         | branches                           |
| ----- | -------------------- | ------------------------------------ | ------------------------- | ---------------------------------- |
| 1     | formulary.resize     | formulary (iframe) → ecommerce-shell | Iframe com a altura certa | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | formulary.faq-submit | formulary (iframe) → ecommerce-shell | Aviso de envio            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### E5. Carrinho em várias abas

- **Pré-condição:** duas abas do ecommerce com o mesmo usuário.

| passo | ação (id)                | app             | resultado visível                         | branches                                                                                                                               |
| ----- | ------------------------ | --------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | product-card.add-to-cart | product-card    | Aba A: carrinho atualizado                | main, mesh/v01, mesh/v02, mesh/v03, raw/main                                                                                                     |
| 2     | eco.cart-live            | ecommerce-shell | Aba B: carrinho atualizado sem recarregar | main, mesh/v01, mesh/v02, mesh/v03, raw/main (BroadcastChannel no `main`, na v01 e no `raw/main`; a partir da v02, só o push `cart/live-changed` e o `storage`) |

#### admin-shell

##### A1. Login e dashboard

- **Pré-condição:** usuário admin.
- **Falhas:** login de quem não é admin → recusado com toast com a mensagem "Access denied".

| passo | ação (id)              | app                 | resultado visível                                                                                 | branches                           |
| ----- | ---------------------- | ------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1     | admin.render-requested | admin-shell → login | Abrir **_/_** sem login → redirect para **_/login_**                                              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | login.submit           | login → admin-shell | Sessão admin aberta, navega para o **_post-login-redirect_**                                      | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | admin.dashboard-load   | admin-shell         | Resumo de pedidos e posts                                                                         | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | admin.tables-live      | admin-shell         | Resumo e tabelas atualizam com pedido/post/curtida nova                                           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | header.account         | global-layout       | Navega para **_/account_**                                                                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | admin.account-load     | admin-shell         | Perfil preenchido                                                                                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | admin.account-back     | admin-shell         | Volta para o dashboard                                                                            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | admin.not-found-home   | admin-shell         | Acessar rota inexistente → página não encontrada.<br>Da página não encontrada, volta para **_/_** | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | header.logout          | global-layout       | Sessão encerrada, navega para **_/login_**                                                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### A2. Ciclo de vida do pedido

- **Pré-condição:** admin logado; quatro pedidos: dois `placed`, dois `cancellation-requested`.
- Fluxo:
  - pedido 1: ship → deliver
  - pedido 2: cancel
  - pedido 3: accept cancellation
  - pedido 4: decline cancellation
- **Efeitos em outros lugares:** o cliente vê o status ao vivo (E3) e recebe notificação (T2); cancelar devolve o estoque.

| passo | ação (id)                          | app           | resultado visível                                     | branches                           |
| ----- | ---------------------------------- | ------------- | ----------------------------------------------------- | ---------------------------------- |
| 1     | header.nav-link                    | global-layout | Navega para /orders                                   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | admin.orders-load                  | admin-shell   | Tabela de pedidos                                     | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | admin.orders-row-open              | admin-shell   | Navega para /order-details/:id                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | order-details.ship                 | order-details | `placed` → `shipped`                                  | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | order-details.deliver              | order-details | `shipped` → `delivered`                               | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | order-details.cancel               | order-details | `placed` → `cancelled`, estoque volta                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | order-details.accept-cancellation  | order-details | `cancellation-requested` → `cancelled`, estoque volta | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | order-details.decline-cancellation | order-details | `cancellation-requested` → `placed`                   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | admin.order-back                   | admin-shell   | Volta para **_/orders_**                              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### A3. Posts

- **Pré-condição:** admin logado; pelo menos um post na plataforma.

| passo | ação (id)            | app                       | resultado visível            | branches                           |
| ----- | -------------------- | ------------------------- | ---------------------------- | ---------------------------------- |
| 1     | admin.posts-load     | admin-shell               | Tabela de posts              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | admin.posts-row-open | admin-shell → single-post | Navega para **_/posts/:id_** | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | single-post.load     | single-post               | Mostra os detalhes do post   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### social-media-shell

##### S1. Feed e post

- **Pré-condição:** nenhuma.
- **Efeitos em outros lugares:** produto aberto no feed leva ao ecommerce (E1).

| passo | ação (id)                        | app                                     | resultado visível                                                         | branches                           |
| ----- | -------------------------------- | --------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------- |
| 1     | social.feed-load                 | social-media-shell                      | Feed com os posts                                                         | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | showcase.load                    | product-showcase                        | Vitrine "Featured Products" com um card por produto e o botão "See More". | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | showcase.toggle                  | product-showcase                        | Vitrine aparece/some (modo modal)                                         | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | posts.likes-watch                | social-media-posts                      | Curtidas atualizam ao vivo                                                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | posts.author-select              | social-media-posts                      | Nada acontece (handler vazio)                                             | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | posts.open                       | social-media-posts → social-media-shell | Navega para **_/posts/:id_**                                              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | single-post.load                 | single-post                             | Detalhes do post                                                          | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | single-post.like                 | single-post                             | Curtida alterna, contador ao vivo                                         | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | product-card.action-open-product | product-card → social-media-shell       | "See More" abre o produto no ecommerce                                    | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### S2. Curtir e publicar

- **Pré-condição:** começa como visitante no feed: botão Like desabilitado.
- **Efeitos em outros lugares:** o post novo aparece ao vivo no feed de outras abas e nas tabelas do admin (A1).
- **Falhas:** curtir sem login → "Sign in to like posts".

| passo | ação (id)                | app                                       | resultado visível                                                                                                                                   | branches                           |
| ----- | ------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1     | posts.like-toggle        | social-media-posts → social-media-shell   | Tooltip mostrando "Sign in to like posts"                                                                                                           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | header.nav-link          | global-layout/header → social-media-shell | Navega para **_/posts_**; O usuário consegue ver os posts, mas no lugar do formulário para um fazer um novo post aparece o convite para fazer login | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | social.posts-banners     | social-media-shell                        | Vê banners entre os posts (**_social.posts-banners_**). Se clicar (**_banner.apply-promotion_**), vai para **_/products_** do ecommerce.            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | social.posts-go-to-login | social-media-shell → login                | Navega para **_/login_**                                                                                                                            | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | login.submit             | login → social-media-shell                | Sessão aberta, navega para o post-login-redirect (nesse caso, volta para **_/posts_**)                                                              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | posts.like-toggle        | social-media-posts → social-media-shell   | Toast "Post Liked"; o autor recebe notificação (T2). Se estiver deslogado, mostra um tooltip com a mensagem "Sign in to like posts"                 | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | formulary.post-submit    | formulary (iframe) → social-media-shell   | Toast "Post published"                                                                                                                              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | social.render-requested  | social-media-shell                        | A página renderiza de novo com o post                                                                                                               | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 9     | social.posts-live        | social-media-shell                        | Outra aba: o post novo aparece no feed                                                                                                              | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 10    | admin.tables-live        | admin-shell                               | Admin: o post novo aparece na tabela                                                                                                                | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### S3. Conta

- **Pré-condição:** logado, com posts publicados.

| passo | ação (id)                 | app                | resultado visível                  | branches                           |
| ----- | ------------------------- | ------------------ | ---------------------------------- | ---------------------------------- |
| 1     | social.account-load       | social-media-shell | Perfil e lista de posts do usuário | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | social.account-export-csv | social-media-shell | Download de my-posts.csv e toast   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | social.account-post-open  | social-media-shell | Navega para /posts/:id             | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | social.account-back       | social-media-shell | Volta para /                       | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

#### transversais

##### T1. Sair de todos os lugares

- **Pré-condição:** o mesmo usuário logado em várias abas e shells.

| passo | ação (id)                                                                                                | app                  | resultado visível                                      | branches                           |
| ----- | -------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------ | ---------------------------------- |
| 1     | eco.account-sign-out-everywhere / admin.account-sign-out-everywhere / social.account-sign-out-everywhere | shell de origem      | A aba atual desloga                                    | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | eco.session-revoked / social.session-revoked                                                             | outros shells e abas | Toast "Session ended", deslogam e vão para **_/_**     | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | admin.session-revoked                                                                                    | admin-shell          | Toast "Session ended", desloga e vai para **_/login_** | main, mesh/v01, mesh/v02, mesh/v03, raw/main |

##### T2. Notificações

- **Pré-condição:**
  - Mudança de status pelo admin (o cliente é notificado, no ecommerce), pedido de cancelamento (os admins são notificados), ou curtida num post (o autor é notificado, no social).
  - Pedido feito notifica o cliente (ecommerce) e os admins.
  - Post novo notifica os admins.

| passo | ação (id)                                                                     | app                   | resultado visível                           | branches                           |
| ----- | ----------------------------------------------------------------------------- | --------------------- | ------------------------------------------- | ---------------------------------- |
| 1     | eco.notification-toast / admin.notification-toast / social.notification-toast | shell                 | Toast da notificação                        | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 2     | eco.toast-open / admin.toast-open / social.toast-open                         | shell                 | Navega para o link da notificação           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 3     | notifications.inbox-live                                                      | notifications         | Sino com o contador de não lidas atualizado | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 4     | notifications.bell-toggle                                                     | notifications         | Lista do sino abre/fecha                    | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 5     | notifications.item-open                                                       | notifications → shell | Navega para o link da notificação           | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 6     | notifications.mark-read                                                       | notifications         | Item marcado como lido                      | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 7     | notifications.see-all                                                         | notifications → shell | Navega para /notifications                  | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
| 8     | notifications.mark-all-read                                                   | notifications         | Todos marcados como lidos                   | main, mesh/v01, mesh/v02, mesh/v03, raw/main |
