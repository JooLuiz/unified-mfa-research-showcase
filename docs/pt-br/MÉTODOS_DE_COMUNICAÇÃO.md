# Métodos de Comunicação

Este documento resume todos os canais que os apps usam para falar entre si e com o mock-data-service, com uma coluna por branch documentada. Ele é igual em todas as branches documentadas, e a `main` é a fonte. Os detalhes de cada canal (contratos, endpoints, frames de atualização ao vivo, chaves de storage, URLs e os canais que cada app usa) ficam em [DETALHES_DA_COMUNICAÇÃO.md](./DETALHES_DA_COMUNICAÇÃO.md); cada branch mantém a sua própria versão desse arquivo, e os links abaixo apontam para a da `main`. Os ids de ação se referem a [AÇÕES.md](./AÇÕES.md).

[Métodos por branch](#métodos-por-branch) conta os métodos que cada branch usa e mostra quais ela removeu. [Canais por assunto](#canais-por-assunto) mostra o que trafega em cada canal.

## Legenda

| Chave | Branch |
| --- | --- |
| main | `main` |
| v01 | `mesh/mesh-frontend-with-vanilla-gateway-version-01` |
| v02 | `mesh/mesh-frontend-with-vanilla-gateway-version-02` |
| v03 | `mesh/mesh-frontend-with-vanilla-gateway-version-03` |
| v04 | `mesh/mesh-frontend-with-vanilla-gateway-version-04` |
| minimal/main | `minimal/main` |
| raw/main | `raw/main` |
| raw/minimal/main | `raw/minimal/main` |

- 🟦 = igual à `main`.
- 🟧 = usado, mas de forma diferente da `main`; a célula diz como.
- 🟥 = removido: a `main` usa, esta branch não; a célula diz o que o substituiu.
- 🟩 = adicionado: a `main` não usa, esta branch usa.
- — = não usado aqui nem na `main`.
- Os marcadores comparam todas as colunas com a `main`, inclusive as colunas raw.
- Na `main`, nas `mesh/*` e na `minimal/main`, os contratos são escritos como `topic:event`. O mesmo nome é usado nessas branches; só o canal por baixo muda. As branches raw não têm contratos: cada app chama o seu canal direto.

## Restrições por branch

- `main`: nenhuma. Eventos de window, `postMessage`, `EventSource` e HTTP são usados por design.
- De `.claude/rules/communication-methods-restrictions.md`:
  - v01: sem relays de CustomEvent, sem `postMessage`, sem `EventSource`.
  - v02: v01 mais sem `BroadcastChannel`.
  - v03: v02 mais sem HTTP do código cliente para o mock-data-service e sem globais na window.
  - v04: v03 mais sem `sessionStorage`, sem evento `storage`, sem callbacks de intenção entre shell e remote (as props de mount levam dados, o objeto `transport` e montadores de composição), e `localStorage` só para o registro de auth.
  - minimal/main (a sua subseção `minimal/main`): só props e callbacks de mount (o transport do shell vai como a prop `transport`), `postMessage` entre uma página de iframe e o remote dono dela, HTTP, SSE, `localStorage` com o seu evento `storage`, e URL e histórico. Sem `CustomEvent`s de window ou de elemento, sem propriedades de elemento como API shell ↔ remote, sem `BroadcastChannel`, sem `sessionStorage`, sem globais na `window`.
- raw/main: sem `packages/` compartilhados. Cada app chama `fetch`, `EventSource`, eventos de window e `postMessage` direto.
- raw/minimal/main (o seu `minimal-communication.md`): só props e callbacks de mount, `CustomEvent` na window, `postMessage` entre uma página de iframe e o remote dono dela, HTTP, SSE, URL e histórico, e `localStorage` com o seu evento `storage`. Sem eventos de elemento como API shell ↔ remote, sem `BroadcastChannel`, sem `sessionStorage`, sem globais na `window`.

## Métodos por branch

Uma linha por método de comunicação. Uma célula 🟥 diz o que substituiu o método naquela branch.

| Método | main | v01 | v02 | v03 | v04 | minimal/main | raw/main | raw/minimal/main | Detalhes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Props e callbacks de mount | alguns callbacks: `onLoginSuccess`, `onCancel`, `onGoShopping`, `onPostClick`, `navigate` (notificações, single-post), `onStatusRejected`, `onFormSubmitted` (novo post), `subscribeToCartChanges` (itens do checkout) | 🟧 só `onPostClick`, `navigate`, `onStatusRejected`, `onFormSubmitted` (novo post) e `subscribeToCartChanges`; o login e o checkout vazio usam Event Mesh | 🟧 igual à v01 | 🟧 igual à v01 | 🟧 sem callbacks de intenção: props de dados, o objeto `transport` e os montadores de composição `mountSimilarProducts` / `mountProductCard`; as intenções remote → shell usam Event Mesh | 🟧 todo contrato remote ↔ shell: a prop `transport`, `onNavigate` / `onLogout` / `onNotificationsSlot` do header, `onFormSubmitted` do formulary, mais os callbacks da `main` | 🟧 toda intenção remote → shell é um callback | 🟧 igual à raw/main, mais o header (`onNavigate`, `onLogout`) | sem seção única; veja as colunas de disparo em [AÇÕES.md](./AÇÕES.md) |
| `CustomEvent` na window | eventos do shell e contratos de página | 🟥 → Event Mesh, escopo `local` | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → barramento em memória do shell, que os remotes alcançam pela prop de mount `transport` | 🟦 | 🟦 | [§1](./DETALHES_DA_COMUNICAÇÃO.md#1-eventos-do-shell), [§2](./DETALHES_DA_COMUNICAÇÃO.md#2-contratos-de-página) |
| `CustomEvent` de elemento (header `host:*`) | `host:navigate`, `host:logout` | 🟥 → Event Mesh (`navigation:path-requested`, `auth:logout-requested`) | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → Event Mesh | 🟥 → callbacks do `mountHeader` | 🟦 | 🟥 → callbacks do `mountHeader` | [§3](./DETALHES_DA_COMUNICAÇÃO.md#3-eventos-do-elemento-header) |
| `postMessage` | fronteira do iframe | 🟥 → `createIframeBridge` sobre Event Mesh | 🟥 → ponte de iframe | 🟥 → ponte de iframe | 🟥 → ponte de iframe | 🟧 só entre a página do iframe e o mount do remote dono dela; os shells nunca escutam | 🟦 | 🟧 só entre a página do iframe e o remote dono dela | [§4](./DETALHES_DA_COMUNICAÇÃO.md#4-fronteira-do-iframe) |
| HTTP `fetch` | toda requisição ao servidor | 🟧 só leituras; escritas e estado ao vivo vão para o gateway | 🟧 igual à v01 | 🟥 → comandos do gateway | 🟥 → comandos do gateway | 🟦 | 🟦 | 🟦 | [§5](./DETALHES_DA_COMUNICAÇÃO.md#5-requisições-ao-servidor) |
| SSE `EventSource` | atualizações ao vivo, com troca de ticket | 🟥 → pushes do gateway | 🟥 → pushes do gateway | 🟥 → pushes do gateway | 🟥 → pushes do gateway | 🟦 | 🟧 um único endpoint `GET /events?channels=…`, token na query | 🟧 igual à raw/main | [§6](./DETALHES_DA_COMUNICAÇÃO.md#6-atualizações-ao-vivo) |
| Event Mesh (conexão com o gateway) | — | 🟩 eventos do shell, contratos de página, ponte de iframe, escritas, pushes | 🟩 igual à v01 | 🟩 igual à v01, mais todas as leituras | 🟩 igual à v03, mais as intenções de remote que substituíram callbacks e o push `session:ended` | — | — | — | as colunas mesh de todas as seções |
| `BroadcastChannel` | carrinho entre abas | 🟦 | 🟥 → push do servidor + `storage` | 🟥 → push do servidor + `storage` | 🟥 → push do servidor | 🟥 → SSE `cart_changed` + `storage` | 🟦 | 🟥 → SSE `cart.changed` + `storage` | [§7](./DETALHES_DA_COMUNICAÇÃO.md#7-carrinho-entre-abas) |
| `localStorage` | sessão, filtros | 🟦 | 🟦 | 🟦 | 🟧 só o registro de auth; filtros → URL | 🟦 | 🟦 | 🟦 | [§8](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) |
| Evento `storage` | logout em outra aba | 🟦 | 🟦 | 🟦 | 🟥 → push `session:ended` do servidor | 🟦 | 🟦 | 🟦 | [§7](./DETALHES_DA_COMUNICAÇÃO.md#7-carrinho-entre-abas) |
| `sessionStorage` | redirect pós-login | 🟦 | 🟦 | 🟦 | 🟥 → memória do módulo | 🟥 → `localStorage` | 🟦 | 🟥 → `localStorage` | [§8](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) |
| Global na window (`__APP_SHELL_CART__`) | carrinho atual | 🟦 | 🟦 | 🟥 → nada; ninguém lia (o checkout já recebe a prop `cartItems`) | 🟥 igual à v03 | 🟥 → prop `cartItems` | 🟦 | 🟥 → prop `cartItems` | [§8](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) |
| URL e histórico | `pushState`, single-spa, `location.assign` | 🟦 | 🟦 | 🟦 | 🟧 também guarda os filtros da lista de produtos (`/products?…`) | 🟦 | 🟦 | 🟦 | [§8](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) |
| **Métodos usados** | **12** | **9** | **8** | **6** | **4** | **7** | **12** | **8** | — |

## Canais por assunto

O que trafega em cada canal, por branch.

| Canal | main | v01 | v02 | v03 | v04 | minimal/main | raw/main | raw/minimal/main | Ações |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [Eventos do shell](./DETALHES_DA_COMUNICAÇÃO.md#1-eventos-do-shell) (render, auth, carrinho, notificações) | `CustomEvent` na window | 🟥 → Event Mesh, escopo `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → barramento em memória do shell | 🟦 `CustomEvent` na window | 🟦 `CustomEvent` na window | `*.render-requested`, `header.logout`, `login.submit`, `product-card.add-to-cart`, `pdp.add-to-cart`, `*.notification-toast` |
| [Contratos de página](./DETALHES_DA_COMUNICAÇÃO.md#2-contratos-de-página) (intenções remote → shell) | `CustomEvent` na window (`topic:event`) | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local` | 🟥 → Event Mesh, `local`, mais as intenções que substituíram callbacks (`community:post-opened`, `community:post-submitted`, `navigation:path-requested` das notificações) | 🟧 os mesmos contratos `topic:event`, publicados na prop de mount `transport` (barramento em memória do shell) | 🟧 sem contratos; callbacks de mount | 🟧 sem contratos; callbacks de mount | `plp.filters-*`, `plp.tag-remove`, `product-card.open`, `banner.apply-promotion`, `checkout.*`, `account.*-save`, `posts.*` |
| [Eventos do elemento header](./DETALHES_DA_COMUNICAÇÃO.md#3-eventos-do-elemento-header) | `host:navigate` / `host:logout` no elemento | 🟥 → publica `navigation:path-requested` / `auth:logout-requested` | 🟥 igual à v01 | 🟥 igual à v01 | 🟥 igual à v01 | 🟥 → callbacks do `mountHeader` | 🟦 `host:navigate` / `host:logout` no elemento | 🟥 → callbacks do `mountHeader` | `header.*` |
| [Fronteira do iframe](./DETALHES_DA_COMUNICAÇÃO.md#4-fronteira-do-iframe) | `window.postMessage` | 🟥 → `createIframeBridge` sobre Event Mesh (`distributed`) | 🟥 igual à v01 | 🟥 igual à v01 | 🟥 igual à v01 | 🟧 `window.postMessage`, só entre a página do iframe e o remote dono dela; os shells nunca escutam | 🟦 `window.postMessage` | 🟧 `window.postMessage`, só entre a página do iframe e o remote dono dela; os shells nunca escutam | `formulary.*`, `checkout.empty-*` |
| [Requisições ao servidor](./DETALHES_DA_COMUNICAÇÃO.md#5-requisições-ao-servidor) | HTTP (`fetch`) | 🟧 comandos do gateway para escritas e estado ao vivo; HTTP mantido para leituras | 🟧 igual à v01 | 🟥 → tudo por comandos do gateway, sem HTTP | 🟥 igual à v03 | 🟦 | 🟦 HTTP (`fetch`), chamado direto em cada app | 🟦 igual à raw/main | todo `*.load`, `login.submit`, `checkout.place-order`, `order-details.*`, `notifications.mark-*`, `*-export-csv` |
| [Atualizações ao vivo](./DETALHES_DA_COMUNICAÇÃO.md#6-atualizações-ao-vivo) | `EventSource` (SSE), com troca de ticket | 🟥 → pushes do gateway na conexão mesh | 🟥 igual à v01 | 🟥 igual à v01 (tickets também pelo gateway) | 🟥 igual à v03, mais `session:ended` para as outras abas de um token que fez logout | 🟦 | 🟧 `EventSource` num único endpoint `GET /events?channels=…`; canais privados levam o token na query, sem ticket | 🟧 igual à raw/main | `*.stock-watch`, `*.status-live`, `posts.likes-watch`, `notifications.inbox-live`, `*.session-revoked`, `admin.tables-live`, `social.posts-live`, `eco.cart-live` |
| [Carrinho entre abas](./DETALHES_DA_COMUNICAÇÃO.md#7-carrinho-entre-abas) | push do servidor + `BroadcastChannel` + evento `storage` | 🟦 push + `BroadcastChannel` + `storage` | 🟥 só push + `storage` | 🟥 só push + `storage` | 🟥 só push; um logout em outra aba chega como `session:ended` | 🟥 só SSE `cart_changed` + `storage` | 🟦 SSE `cart.changed` + `BroadcastChannel` + `storage` | 🟥 só SSE `cart.changed` + `storage` | `eco.cart-live` |
| [Web storage](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) | `localStorage` / `sessionStorage` | 🟦 | 🟦 | 🟦 | 🟧 `localStorage` só para o registro de auth; redirect em memória; filtros na URL | 🟥 só `localStorage` | 🟦 | 🟥 só `localStorage` | `login.submit`, `header.cart`, `plp.filters-*`, `social.posts-go-to-login` |
| [Estado global](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) | `window.__APP_SHELL_CART__` | 🟦 | 🟦 | 🟥 → nenhum; o checkout recebe o carrinho pela prop `cartItems` | 🟥 igual à v03 | 🟥 → o checkout recebe o carrinho pela prop `cartItems` | 🟦 | 🟥 → o checkout recebe o carrinho pela prop `cartItems` | `eco.cart-load`, `checkout.*` |
| [URL, histórico, query params](./DETALHES_DA_COMUNICAÇÃO.md#8-web-storage-estado-global-url) | `pushState`, single-spa, `location.assign` | 🟦 | 🟦 | 🟦 | 🟧 também os filtros da lista de produtos | 🟦 | 🟦 | 🟦 | `*-open`, `*-back`, `*-continue-shopping`, `*.not-found-home`, `product-card.open` (social) |
