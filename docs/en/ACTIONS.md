## System Actions

Here all system actions are mapped in a few different organizations: specifically by app, by complete flow in the shell, and by domain capability.

### System Actions by App

#### product-list-page:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| plp.search | Type search | - (local state) | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.price-range | Min./max. price | - | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.category-toggle | Check/uncheck category | - | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.filters-clear | Clear all filters (clear) | Publishes **_catalog:filters-apply-requested_** with empty filters and the shell saves to **_localStorage_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.filters-apply | Apply filters (apply) | Publishes **_catalog:filters-apply-requested_** with the filters. The shell saves the filters in state and in **_localStorage_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.tag-remove | Remove filter tag | Publishes **_catalog:filters-apply-requested_** without the removed filter. The shell handles it the same as Apply. | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.sort | Sort | Changes the query and reads **_catalog:products-list_** again with **_sortBy_** | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.load-more | Load more items | - | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.mobile-filters-toggle | Open/Close filters (mobile) | - | main, mesh/v01, mesh/v02, mesh/v03 |
| plp.load | Load list | Reads **_catalog:categories-list_** and **_catalog:products-list_** (on main, **_GET /categories_** and **_GET /products?query_**). | main, mesh/v01, mesh/v02, mesh/v03 |

#### product-card:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| product-card.qty | Quantity +/-/typed | - | main, mesh/v01, mesh/v02, mesh/v03 |
| product-card.open | Click the image or the name | Publishes **_catalog:product-open-requested_**. The ecommerce shell navigates to **_/product?productId=_**; social redirects to that page on ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |
| product-card.add-to-cart | Add item to cart | Publishes **_cart:item-add-requested_**. The shell reserves stock with **_stock:reserve_**, saves the cart with **_cart:save_** (if the user is logged in; for a visitor, the cart stays local only and the reservation is made by the **_visitor stock session (sessionId)_**) and shows a toast (if the reservation fails, the shell shows the "Stock issue" error toast; if it succeeds, "Item added"). On social, redirects to the product on ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |
| product-card.action-open-product | Action button with actionIntent equal to open-product (e.g.: "See More" in the social feed) | Publishes **_catalog:product-open-requested_**, and the shell opens the product on ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |
| product-card.stock-watch | Live stock | On **_main_**, **_PUT /stock/watching_**; on **_mesh_**, publishes **_stock:watching_**. | main, mesh/v01, mesh/v02, mesh/v03 |

#### product-details-page:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| pdp.qty | Quantity +/-/typed | - | main, mesh/v01, mesh/v02, mesh/v03 |
| pdp.add-to-cart | Add item to cart (Add to cart) | Publishes **_cart:item-add-requested_**. The shell reserves stock with **_stock:reserve_**, saves the cart with **_cart:save_** (if the user is logged in; for a visitor, the cart stays local only and the reservation is made by the **_visitor stock session (sessionId)_**) and shows a toast (if the reservation fails, the shell shows the "Stock issue" error toast; if it succeeds, "Item added"). | main, mesh/v01, mesh/v02, mesh/v03 |
| pdp.load | Load product | Reads **_catalog:product-get_** (on main, **_GET /products/:id_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| pdp.stock-watch | Live stock (out of stock, the controls disappear) | On **_main_**, **_PUT /stock/watching_**; on **_mesh_**, publishes **_stock:watching_**. | main, mesh/v01, mesh/v02, mesh/v03 |

#### product-showcase:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| showcase.toggle | Show/Hide (modal mode)(only social-media-shell uses this) | - | main, mesh/v01, mesh/v02, mesh/v03 |
| showcase.load | Load showcase | Reads **_catalog:showcase-get_** (on main, GET **_/showcases/:id_**) and builds one **_product-card_** per product.<br>On social, the shell already passes the products (read in social.feed-load), and the showcase does no read of its own. | main, mesh/v01, mesh/v02, mesh/v03 |

#### banners:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| banner.apply-promotion | Click the banner or the CTA | Publishes **_catalog:promotion-applied_** with the filters. Ecommerce applies the filters and navigates to **_/products_**; on social, redirects to ecommerce's **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| banner.load | Load banner | Reads **_catalog:banner-get_** (on main, **_GET /banners/:id_**). | main, mesh/v01, mesh/v02, mesh/v03 |

#### checkout:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| checkout.item-qty | Quantity +/-/typed | Publishes **_cart:item-update-requested_**. The shell adjusts the reservation with **_stock:set_** (mesh: **_stock:release_**) and saves the cart with **_cart:save_** (if the user is logged in; for a visitor, the cart stays local only and the reservation is made by the **_visitor stock session (sessionId)_**) (if it fails, shows "Stock issue"). | main, mesh/v01, mesh/v02, mesh/v03 |
| checkout.item-remove | Remove item from cart | Publishes **_cart:item-remove-requested_**. The shell releases the stock with **_stock:set_** (mesh: **_stock:release_**) and saves the cart with **_cart:save_** (if the user is logged in; for a visitor, the cart stays local only and the reservation is made by the **_visitor stock session (sessionId)_**) (if it fails, shows "Stock issue"; if it succeeds, shows "Item removed" and, when the cart becomes empty, renders the page again). | main, mesh/v01, mesh/v02, mesh/v03 |
| checkout.coupon-apply | Apply coupon to cart | Publishes **_checkout:coupon-applied_**. The shell updates the total, publishes **_cart:changed_** and saves the cart with **_cart:save_** (if the user is logged in; for a visitor, the cart stays local only and the reservation is made by the **_visitor stock session (sessionId)_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| checkout.place-order | Place the order | Publishes **_checkout:place-order-requested_**. The shell sends **_orders:place_** (on main, **_POST /orders_**) (mesh: **_orders:requested_**), clears the cart and navigates to **_/order-placed_**. If it fails, shows the "Order not placed" toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| checkout.empty-go-shopping | "Go Shopping" in the empty cart iframe | The checkout host module receives **_go-shopping_** from the iframe and calls **_onGoShopping_**, which the shell passed when mounting. The shell then navigates to **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| checkout.empty-resize | Iframe adjusts its height | The checkout host module itself receives **_iframe-bridge:resized_** and adjusts the iframe height. The shell does not take part. | main, mesh/v01, mesh/v02, mesh/v03 |
| checkout.stock-watch | Track the stock of the cart items | Publishes **_stock:watching_** with the cart products and listens to **_stock:changed_** to update the available amount and limit the "+" and the input | main, mesh/v01, mesh/v02, mesh/v03 |

#### order-details:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| order-details.load | Load order | Reads **_orders:get_** (on main, **_GET /orders/:id_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.status-live | Live status | Listens to **_orders:status-changed_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.request-cancellation | Customer requests cancellation (order placed) | Sends **_orders:status-change_** with status **_cancellation-requested_**. Generates a notification for the admins, in admin-shell. | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.ship | Admin ships the order (placed) | Sends **_orders:status-change_** with status **_shipped_**. Generates a notification for the customer, in ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.cancel | Admin cancels the order (placed) | Sends **_orders:status-change_** with status **_cancelled_**. Generates a notification for the customer, in ecommerce.<br>Stock returns when the order is cancelled. | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.deliver | Admin marks as delivered (shipped) | Sends **_orders:status-change_** with status **_delivered_**. Generates a notification for the customer, in ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.accept-cancellation | Admin accepts the cancellation | Sends **_orders:status-change_** with status **_cancelled_**. Stock returns. Generates a notification for the customer, in ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |
| order-details.decline-cancellation | Admin declines the cancellation | Sends **_orders:status-change_** with status **_placed_**. Generates a notification for the customer, in ecommerce. | main, mesh/v01, mesh/v02, mesh/v03 |

#### global-layout/header:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| header.logo | Logo redirects to "/" | Requests navigation to the link path. On **_main_**, **_CustomEvent host:navigate_** on the header element; on **_mesh_**, publishes **_navigation:path-requested_**. The shell navigates to the path. | main, mesh/v01, mesh/v02, mesh/v03 |
| header.nav-link | Products/Promotions on Ecommerce; Posts on Social Media; Orders/Posts on Admin | Requests navigation to the link path. On **_main_**, **_CustomEvent host:navigate_** on the header element; on **_mesh_**, publishes **_navigation:path-requested_**. The shell navigates to the path. | main, mesh/v01, mesh/v02, mesh/v03 |
| header.mobile-menu | Open/close mobile menu | - | main, mesh/v01, mesh/v02, mesh/v03 |
| header.account | Account | Requests navigation to the link path. On **_main_**, **_CustomEvent host:navigate_** on the header element; on **_mesh_**, publishes **_navigation:path-requested_**. The shell navigates to the path. | main, mesh/v01, mesh/v02, mesh/v03 |
| header.login | Login | Requests navigation to the link path. On **_main_**, **_CustomEvent host:navigate_** on the header element; on **_mesh_**, publishes **_navigation:path-requested_**. The shell navigates to the path. | main, mesh/v01, mesh/v02, mesh/v03 |
| header.cart | Cart | Requests navigation to the link path. On **_main_**, **_CustomEvent host:navigate_** on the header element; on **_mesh_**, publishes **_navigation:path-requested_**. The shell navigates to the path. Without login, **_/checkout_** is a protected route: the shell stores **_/checkout_** as **_post-login-redirect_**, goes to **_/login_** and publishes **_navigation:render-requested_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| header.logout | Logout | On main, **_CustomEvent host:logout_** on the header, and the shell publishes **_auth:logout-requested_**; on mesh, the header publishes **_auth:logout-requested_** directly. The shell navigates to **_/_** (on admin, **_/login_**). | main, mesh/v01, mesh/v02, mesh/v03 |

#### global-layout/footer

Has no actions

#### login:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| login.submit | Log in | Sends **_auth:login_** (on main, **_POST /auth/login_**). If it fails, shows "Invalid credentials". On main, calls the **_onLoginSuccess_** callback, and the shell stores the session, publishes **_auth:session-changed_** and navigates to the **_post-login-redirect ({shell}:post-login-redirect in sessionStorage)_**. On mesh, login itself stores the session in **_localStorage_**, publishes **_auth:session-changed_** and navigates with **_navigation:path-requested_**. All 3 shells show the "Signed in" toast. Admin rejects non-admins with the "Access denied" toast (on main the shell rejects, on mesh login does). Ecommerce merges the visitor cart. | main, mesh/v01, mesh/v02, mesh/v03 |
| login.cancel | Cancel login | On main, calls the **_onCancel_** callback; on mesh, publishes **_navigation:path-requested_** with **_/_**. The shell navigates to **_/_**. | main, mesh/v01, mesh/v02, mesh/v03 |

#### account:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| account.profile-save | Save profile (name, gender) | Publishes **_account:profile-save-requested_**. The shell sends **_account:update_** (on main, **_PUT /users/me_**) and shows a success or error toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| account.address-save | Save the address | Publishes **_account:address-save-requested_**. The shell sends **_account:update_** (on main, **_PUT /users/me_**) and shows a success or error toast. | main, mesh/v01, mesh/v02, mesh/v03 |

#### formulary (iframe):

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| formulary.faq-submit | Submit FAQ (name, email, contact, question) | Sends **_faq-submitted_** through the **_iframe-bridge_**. Ecommerce sends **_faq:submit_** (on main, **_POST /faq_**) and shows the notice. | main, mesh/v01, mesh/v02, mesh/v03 |
| formulary.post-submit | Submit new post | Sends **_post-submitted_** through the **_iframe-bridge_**. Social sends **_community-posts:create_** (on main, **_POST /posts_**) and shows the "Post published" toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| formulary.resize | Adjust the height | Ecommerce (FAQ): the shell adjusts the iframe height. Social (new post): the formulary host module adjusts the height, without the shell. | main, mesh/v01, mesh/v02, mesh/v03 |

#### notifications:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| notifications.bell-toggle | Open/close the bell (closes on outside click) | - | main, mesh/v01, mesh/v02, mesh/v03 |
| notifications.item-open | Clicking an item redirects to the notification link (varies depending on the notification) | Calls the **_onOpenLink_** callback with the notification link. The shell navigates to that link. Marks the notification as read. | main, mesh/v01, mesh/v02, mesh/v03 |
| notifications.see-all | Clicking "See all" redirects to the "/notifications" page | The shell navigates to **_/notifications_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| notifications.mark-read | Mark a notification as read | Sends **_notification-inbox:mark-read_** (on main, **_PUT /notifications/:id/read_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| notifications.mark-all-read | Mark all notifications as read | Sends **_notification-inbox:mark-all-read_** (on main, **_PUT /notifications/read-all_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| notifications.inbox-live | Live notification inbox | Reads **_notification-inbox:fetch_** and listens to **_notification-inbox:changed_**. | main, mesh/v01, mesh/v02, mesh/v03 |

#### social-media-posts:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| posts.open | Clicking the post leads to the post details page | Calls the **_onPostClick_** callback; the shell navigates to **_/posts/:id_** (in the feed, in **_/posts_** and in the account's post list). | main, mesh/v01, mesh/v02, mesh/v03 |
| posts.author-select | Clicking the author or the avatar of the person who published the post, currently has no effect | Publishes **_community:author-selected_**. **_social-media-shell_** listens, but the handler is empty (there is no author route yet) | main, mesh/v01, mesh/v02, mesh/v03 |
| posts.like-toggle | Like/Unlike a post | Publishes **_community:post-liked_**. Social sends **_community-likes:toggle_** (on main, **_POST /posts/:id/like_**). Shows the "Post Liked" toast only when liking. Without login, or on your own post, the button is disabled and the reason appears in the tooltip ("Sign in to like posts" / "You cannot like your own post"). | main, mesh/v01, mesh/v02, mesh/v03 |
| posts.likes-watch | Live update of a post's likes | Publishes **_community-likes:watching_** with the post and listens to **_community-likes:changed_** on mesh. On main, subscribes to the likes channel via **_SSE_** | main, mesh/v01, mesh/v02, mesh/v03 |

#### single-post:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| single-post.load | Load post details | Reads **_community-posts:get_** (on main, **_GET /posts/:id_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| single-post.like | Like/Unlike a post on a post's details page | Sends **_community-likes:toggle_** directly, without publishing **_community:post-liked_**, and listens to **_community-likes:changed_**. | main, mesh/v01, mesh/v02, mesh/v03 |

#### ecommerce-shell

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| eco.account-continue-shopping | "Continue Shopping" on the Account screen | Navigates to /products. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.account-sign-out-everywhere | Signs the user out everywhere | Sends **_session:sign-out-everywhere_** (on main, **_POST /auth/sign-out-everywhere_**) and publishes **_auth:logout-requested_**, which logs out the current tab. The user's other shells and tabs receive **_session:revoked_** and also log out. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.account-order-open | Click an order in the user's order list | Navigates to **_/order-details/:id_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.account-export-csv | Export orders to CSV | Sends **_exports:csv_** for orders (on main, **_GET /exports/orders.csv_**) (on **_mesh: exports:requested_**), downloads my-orders.csv and shows the "Orders exported" toast (or "Order export failed").<br>On **_mesh/v01_** and **_mesh/v02_**, mesh publishes **_exports:requested_** and then downloads the file via **_GET /exports/:jobId/download (HTTP)_**<br>On **_mesh/v03_**, the CSV comes through the mesh channel itself. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.checkout-continue-shopping | "Continue Shopping" on the order placed page (**_/order-placed_**) | Navigates to **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.order-back | Go back from order details to the my account screen | Navigates to **_/account_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.not-found-home | Go back home from a not found page | Navigates to **_/_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.toast-open | Click the notification toast | Navigates to the notification link. Marks the notification as read. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.cart-load | Load the saved cart | Reads **_cart:fetch_** (on main, **_GET /cart_**) and publishes **_cart:changed_** with the cart. Only works for logged-in users | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.account-load | Load the profile on the Account screen | Reads **_account:me_** (on main, **_GET /users/me_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.account-orders-load | Load the orders in My Account | Reads **_orders:list_** (on main, **_GET /orders_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.cart-live | Live cart across tabs | Listens to **_cart:live-changed_** (server push; on mesh it comes from the gateway as **_cart-sync:changed_**) and replaces the local cart. On **_main_** and **_mesh/v01_** it also receives changes from other tabs through **_BroadcastChannel_**. The native storage event only handles logout done in another tab and clears the cart and the session. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.session-revoked | Session revoked elsewhere | Listens to **_session:revoked_** (on main, **_session.revoked via SSE_**), publishes **_auth:logout-requested_** and logs out the tab. Shows the "Session ended" toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.notification-toast | Show notification toast | When notification-**_inbox:changed_** brings a new item, the shell publishes **_notifications:raised_** and the notifications app shows the toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.render-requested | Request a new render of the current page (trigger: every **_navigate()_** publishes **_navigation:render-requested_**. FAQ submission also publishes it) | Publishes **_navigation:render-requested_**. The shell listens and renders the current route again. | main, mesh/v01, mesh/v02, mesh/v03 |
| eco.catalog-load | Load the catalog on boot | Reads **_catalog:products-list_**, **_catalog:showcases-list_** and **_catalog:banners-list_**. This is where the cart products and the home's **_bannerId/showcaseId_** come from | main, mesh/v01, mesh/v02, mesh/v03 |

#### admin-shell:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| admin.orders-row-open | Click an order in the order list | Navigates to **_/order-details/:id_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.posts-row-open | Click a post in the post list | Navigates to **_/posts/:id_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.order-back | Go back from order details to the order list | Navigates to **_/orders_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.account-back | Go back to the admin dashboard from the account page | Navigates to **_/_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.account-sign-out-everywhere | Signs the user out everywhere | Sends **_session:sign-out-everywhere_** (on main, **_POST /auth/sign-out-everywhere_**) and publishes **_auth:logout-requested_**, which logs out the current tab. The user's other shells and tabs receive **_session:revoked_** and also log out. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.not-found-home | Go back home from a not found page | Navigates to **_/_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.toast-open | Click the notification toast | Navigates to the notification link. Marks the notification as read. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.orders-load | Load the orders table | Reads **_admin-orders:list_** (on main, **_GET /admin/orders_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.posts-load | Load the posts table | Reads **_admin-posts:list_** (on main, **_GET /admin/posts_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.account-load | Load the profile on the Account screen | Reads **_account:me_** (on main, **_GET /users/me_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.tables-live | Live tables | Listens to **_admin-live_** with **_order-created_**, **_post-created_** and **_likes-changed_** (on main, **_order_created, post_created and community.post-likes-changed via SSE_**). The orders table also listens to **_orders:status-changed_**. With that, it updates the tables. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.session-revoked | Session revoked elsewhere | Listens to **_session:revoked_**, publishes **_auth:logout-requested_** and navigates to **_/login_**. Shows the "Session ended" toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.notification-toast | Show notification toast | When notification-**_inbox:changed_** brings a new item, the shell publishes **_notifications:raised_** and the notifications app shows the toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.render-requested | Request a new render of the current page (trigger: every **_navigate()_** publishes **_navigation:render-requested_**.) | Publishes **_navigation:render-requested_**. The shell listens and renders the current route again. | main, mesh/v01, mesh/v02, mesh/v03 |
| admin.dashboard-load | Load the dashboard's orders and posts summary | Reads **_admin-orders:list_** and **_admin-posts:list_** (on main, **_GET /admin/orders_** and **_GET /admin/posts_**). Listens to **_admin-live_** and reads both again on each new order or post. | main, mesh/v01, mesh/v02, mesh/v03 |

#### social-media-shell:

| id | action | triggers | branches with the action |
| --- | --- | --- | --- |
| social.account-back | Go back home from the account page | Navigates to **_/_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.account-sign-out-everywhere | Signs the user out everywhere | Sends **_session:sign-out-everywhere_** (on main, **_POST /auth/sign-out-everywhere_**) and publishes **_auth:logout-requested_**, which logs out the current tab. The user's other shells and tabs receive **_session:revoked_** and also log out. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.account-export-csv | Export posts to CSV | Sends **_exports:csv_** for posts (on main, **_GET /exports/posts.csv_**) (on **_mesh: exports:requested_**), downloads **_my-posts.csv_** and shows a toast.<br>On **_mesh/v01_** it is still **_GET /exports/posts.csv_** via **_HTTP_**, same as **_main_**.<br>On **_mesh/v02_** and **_mesh/v03_**, it goes through mesh (**_exports:requested_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| social.account-post-open | Click a post in the post list | Navigates to **_/posts/:id_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.toast-open | Click the notification toast | Navigates to the notification link. Marks the notification as read. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.feed-load | Load the feed and the user's post list | Reads **_community-posts:list_**, **_catalog:showcases-list_**, **_catalog:products-list_** and **_catalog:banners-list_** (on main, **_GET /posts_**, **_GET /showcases_**, **_GET /products_** and **_GET /banners_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| social.account-load | Load the profile on the Account screen | Reads **_account:me_** (on main, **_GET /users/me_**). | main, mesh/v01, mesh/v02, mesh/v03 |
| social.posts-live | New post appears in the feed | Listens to **_community-posts:created_** (on main, **_community.post-created via SSE_**) and adds the post to the list. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.session-revoked | Session revoked elsewhere | Listens to **_session:revoked_**, publishes **_auth:logout-requested_** and logs out the tab. Shows the "Session ended" toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.notification-toast | Show notification toast | When notification-**_inbox:changed_** brings a new item, the shell publishes **_notifications:raised_** and the notifications app shows the toast. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.render-requested | Request a new render of the current page (trigger: switching between two /posts/:id, because routing is done by single-spa) | Publishes **_navigation:render-requested_**. The shell listens and renders the current route again. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.posts-go-to-login | "Log in to create a post" in place of the post form (without login) | The button is on **_/posts_**, navigates to **_/login_** and stores **_/posts_** as **_post-login-redirect_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| social.posts-banners | Interleave banners between groups of posts | Builds banners with the already loaded data, without a read of its own | main, mesh/v01, mesh/v02, mesh/v03 |

### Actions by Complete Flow in the Shell

#### ecommerce-shell

##### E1. Browse the catalog

- **Precondition:** The user is logged in.
- **Failures:** unknown route shows the not found page.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | eco.catalog-load | eco.catalog-load | Loads the products, showcases and banners data | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | eco.cart-load | ecommerce-shell | Cart counter with the saved cart (only for logged-in users) | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | banner.load | banners | Home banner | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | showcase.load | product-showcase | Showcase with one product-card per product | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | product-card.stock-watch | product-card | Card stock updates live | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | header.mobile-menu | global-layout | Mobile menu opens/closes | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | header.nav-link | global-layout | Navigates to **_/promotions_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | banner.apply-promotion | banners | Promotion filters applied, navigates to **_/products_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | plp.load | product-list-page | Categories and filtered products | main, mesh/v01, mesh/v02, mesh/v03 |
| 10 | plp.mobile-filters-toggle | product-list-page | Filters panel opens/closes (mobile) | main, mesh/v01, mesh/v02, mesh/v03 |
| 11 | plp.search | product-list-page | Term typed | main, mesh/v01, mesh/v02, mesh/v03 |
| 12 | plp.price-range | product-list-page | Min./max. price filled in | main, mesh/v01, mesh/v02, mesh/v03 |
| 13 | plp.category-toggle | product-list-page | Category checked/unchecked | main, mesh/v01, mesh/v02, mesh/v03 |
| 14 | plp.filters-apply | product-list-page | Filtered list, filter tags visible | main, mesh/v01, mesh/v02, mesh/v03 |
| 15 | plp.tag-remove | product-list-page | List without the removed filter | main, mesh/v01, mesh/v02, mesh/v03 |
| 16 | plp.filters-clear | product-list-page | All filters cleared | main, mesh/v01, mesh/v02, mesh/v03 |
| 17 | plp.sort | product-list-page | List reordered | main, mesh/v01, mesh/v02, mesh/v03 |
| 18 | plp.load-more | product-list-page | More items in the list | main, mesh/v01, mesh/v02, mesh/v03 |
| 19 | product-card.qty | product-card | Quantity changed on the card | main, mesh/v01, mesh/v02, mesh/v03 |
| 20 | product-card.open | product-card | Navigates to **_/product?productId=_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 21 | pdp.load | product-details-page | Product details | main, mesh/v01, mesh/v02, mesh/v03 |
| 22 | pdp.stock-watch | product-details-page | Live stock; out of stock, the controls disappear | main, mesh/v01, mesh/v02, mesh/v03 |
| 23 | pdp.qty | product-details-page | Quantity changed | main, mesh/v01, mesh/v02, mesh/v03 |
| 24 | header.logo | global-layout | Goes back to **_/_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 25 | eco.not-found-home | ecommerce-shell | Access a nonexistent route → not found page.<br>From the not found page, goes back to **_/_** | main, mesh/v01, mesh/v02, mesh/v03 |

##### E2. Buy as a visitor and log in

- **Precondition:** visitor, product in stock.
- **Effects elsewhere:** the order appears live in the admin tables (A1/A2) and in the cards' stock.
- **Failures:** reservation without stock → "Stock issue" toast; order rejected → "Order not placed" toast; wrong login → "Invalid credentials".

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | product-card.add-to-cart | product-card → ecommerce-shell | "Item added" toast, cart counter goes up | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | product-card.open | product-card → product-details-page | Opens the product details page | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | pdp.add-to-cart | product-details-page → ecommerce-shell | "Item added" toast (or "Stock issue") | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | header.login | global-layout | Navigates to **_/login_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | login.cancel | login | Goes back to **_/_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | header.cart | global-layout → login | Tries to access **_/checkout_**, but since logged out, leads to **_/login_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | login.submit | login → ecommerce-shell | Session opened, visitor cart merged, navigates to the **_post-login-redirect_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | checkout.stock-watch | checkout | Returns to **_/checkout_** after login, cart merged, quantity and total updated (or "Stock issue") | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | checkout.item-qty | checkout → ecommerce-shell | Updates the quantity of a given item on the checkout screen, taking the item's stock into account | main, mesh/v01, mesh/v02, mesh/v03 |
| 10 | checkout.coupon-apply | checkout → ecommerce-shell | Discounted total | main, mesh/v01, mesh/v02, mesh/v03 |
| 11 | checkout.place-order | checkout → ecommerce-shell | Cart cleared, navigates to **_/order-placed_** (or "Order not placed") | main, mesh/v01, mesh/v02, mesh/v03 |
| 12 | eco.checkout-continue-shopping | ecommerce-shell | From the order placed screen, navigates to **_/products_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 13 | product-card.add-to-cart | product-card → ecommerce-shell | "Item added" toast, cart counter goes up | main, mesh/v01, mesh/v02, mesh/v03 |
| 14 | header.cart | global-layout → checkout | Accesses **_/checkout_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 15 | checkout.item-remove | checkout → ecommerce-shell | "Item removed" toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 16 | eco.render-requested | ecommerce-shell | Empty cart: the page renders again with the empty iframe | main, mesh/v01, mesh/v02, mesh/v03 |
| 17 | checkout.empty-resize | checkout (iframe) → ecommerce-shell | Iframe with the right height | main, mesh/v01, mesh/v02, mesh/v03 |
| 18 | checkout.empty-go-shopping | checkout (iframe) → ecommerce-shell | Navigates to **_/products_** | main, mesh/v01, mesh/v02, mesh/v03 |

##### E3. Account and order tracking

- **Precondition:** logged in, with at least one `placed` order.
- **Effects elsewhere:** the cancellation request appears for the admin (A2) and generates a notification for the admins (T2).
- **Failures:** saving the account with an error → error toast.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | header.account | global-layout | Navigates to **_/account_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | eco.account-load | ecommerce-shell | Profile filled in | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | account.profile-save | account → ecommerce-shell | Success toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | account.address-save | account → ecommerce-shell | Success toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | eco.account-orders-load | ecommerce-shell | Order list | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | eco.account-export-csv | ecommerce-shell | Download of **_my-orders.csv_** and toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | eco.account-order-open | ecommerce-shell | Navigates to **_/order-details/:id_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | order-details.load | order-details | Order details | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | order-details.status-live | order-details | Status changes live when the admin acts | main, mesh/v01, mesh/v02, mesh/v03 |
| 10 | order-details.request-cancellation | order-details | Status "Cancellation requested", admins receive a notification (T2) | main, mesh/v01, mesh/v02, mesh/v03 |
| 11 | eco.order-back | ecommerce-shell | Goes back to **_/account_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 12 | eco.account-continue-shopping | ecommerce-shell | Navigates to **_/products_** | main, mesh/v01, mesh/v02, mesh/v03 |

##### E4. Submit FAQ

- **Precondition:** none. The form is in an iframe on the home page.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | formulary.resize | formulary (iframe) → ecommerce-shell | Iframe with the right height | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | formulary.faq-submit | formulary (iframe) → ecommerce-shell | Submission notice | main, mesh/v01, mesh/v02, mesh/v03 |

##### E5. Cart across multiple tabs

- **Precondition:** two ecommerce tabs with the same user.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | product-card.add-to-cart | product-card | Tab A: cart updated | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | eco.cart-live | ecommerce-shell | Tab B: cart updated without reloading | main, mesh/v01, mesh/v02, mesh/v03 (BroadcastChannel on `main` and v01; from v02 on, only the `cart/live-changed` push and `storage`) |

#### admin-shell

##### A1. Login and dashboard

- **Precondition:** admin user.
- **Failures:** login by a non-admin → rejected with a toast with the message "Access denied".

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | admin.render-requested | admin-shell → login | Open **_/_** without login → redirect to **_/login_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | login.submit | login → admin-shell | Admin session opened, navigates to the **_post-login-redirect_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | admin.dashboard-load | admin-shell | Orders and posts summary | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | admin.tables-live | admin-shell | Summary and tables update with a new order/post/like | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | header.account | global-layout | Navigates to **_/account_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | admin.account-load | admin-shell | Profile filled in | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | admin.account-back | admin-shell | Goes back to the dashboard | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | admin.not-found-home | admin-shell | Access a nonexistent route → not found page.<br>From the not found page, goes back to **_/_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | header.logout | global-layout | Session ended, navigates to **_/login_** | main, mesh/v01, mesh/v02, mesh/v03 |

##### A2. Order lifecycle

- **Precondition:** admin logged in; four orders: two `placed`, two `cancellation-requested`.
- Flow:
  - order 1: ship → deliver
  - order 2: cancel
  - order 3: accept cancellation
  - order 4: decline cancellation
- **Effects elsewhere:** the customer sees the status live (E3) and receives a notification (T2); cancelling returns the stock.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | header.nav-link | global-layout | Navigates to /orders | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | admin.orders-load | admin-shell | Orders table | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | admin.orders-row-open | admin-shell | Navigates to /order-details/:id | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | order-details.ship | order-details | `placed` → `shipped` | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | order-details.deliver | order-details | `shipped` → `delivered` | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | order-details.cancel | order-details | `placed` → `cancelled`, stock returns | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | order-details.accept-cancellation | order-details | `cancellation-requested` → `cancelled`, stock returns | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | order-details.decline-cancellation | order-details | `cancellation-requested` → `placed` | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | admin.order-back | admin-shell | Goes back to **_/orders_** | main, mesh/v01, mesh/v02, mesh/v03 |

##### A3. Posts

- **Precondition:** admin logged in; at least one post on the platform.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | admin.posts-load | admin-shell | Posts table | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | admin.posts-row-open | admin-shell → single-post | Navigates to **_/posts/:id_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | single-post.load | single-post | Shows the post details | main, mesh/v01, mesh/v02, mesh/v03 |

#### social-media-shell

##### S1. Feed and post

- **Precondition:** none.
- **Effects elsewhere:** a product opened from the feed leads to ecommerce (E1).

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | social.feed-load | social-media-shell | Feed with the posts | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | showcase.load | product-showcase | "Featured Products" showcase with one card per product and the "See More" button. | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | showcase.toggle | product-showcase | Showcase appears/disappears (modal mode) | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | posts.likes-watch | social-media-posts | Likes update live | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | posts.author-select | social-media-posts | Nothing happens (empty handler) | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | posts.open | social-media-posts → social-media-shell | Navigates to **_/posts/:id_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | single-post.load | single-post | Post details | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | single-post.like | single-post | Like toggles, live counter | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | product-card.action-open-product | product-card → social-media-shell | "See More" opens the product on ecommerce | main, mesh/v01, mesh/v02, mesh/v03 |

##### S2. Like and publish

- **Precondition:** starts as a visitor on the feed: Like button disabled.
- **Effects elsewhere:** the new post appears live in the feed of other tabs and in the admin tables (A1).
- **Failures:** liking without login → "Sign in to like posts".

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | posts.like-toggle | social-media-posts → social-media-shell | Tooltip showing "Sign in to like posts" | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | header.nav-link | global-layout/header → social-media-shell | Navigates to **_/posts_**; the user can see the posts, but in place of the form to create a new post, an invitation to log in appears | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | social.posts-banners | social-media-shell | Sees banners between the posts (**_social.posts-banners_**). If clicked (**_banner.apply-promotion_**), goes to ecommerce's **_/products_**. | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | social.posts-go-to-login | social-media-shell → login | Navigates to **_/login_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | login.submit | login → social-media-shell | Session opened, navigates to the post-login-redirect (in this case, back to **_/posts_**) | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | posts.like-toggle | social-media-posts → social-media-shell | "Post Liked" toast; the author receives a notification (T2). If logged out, shows a tooltip with the message "Sign in to like posts" | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | formulary.post-submit | formulary (iframe) → social-media-shell | "Post published" toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | social.render-requested | social-media-shell | The page renders again with the post | main, mesh/v01, mesh/v02, mesh/v03 |
| 9 | social.posts-live | social-media-shell | Another tab: the new post appears in the feed | main, mesh/v01, mesh/v02, mesh/v03 |
| 10 | admin.tables-live | admin-shell | Admin: the new post appears in the table | main, mesh/v01, mesh/v02, mesh/v03 |

##### S3. Account

- **Precondition:** logged in, with published posts.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | social.account-load | social-media-shell | Profile and the user's post list | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | social.account-export-csv | social-media-shell | Download of my-posts.csv and toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | social.account-post-open | social-media-shell | Navigates to /posts/:id | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | social.account-back | social-media-shell | Goes back to / | main, mesh/v01, mesh/v02, mesh/v03 |

#### cross-cutting

##### T1. Sign out everywhere

- **Precondition:** the same user logged in on several tabs and shells.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | eco.account-sign-out-everywhere / admin.account-sign-out-everywhere / social.account-sign-out-everywhere | origin shell | The current tab logs out | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | eco.session-revoked / social.session-revoked | other shells and tabs | "Session ended" toast, they log out and go to **_/_** | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | admin.session-revoked | admin-shell | "Session ended" toast, logs out and goes to **_/login_** | main, mesh/v01, mesh/v02, mesh/v03 |

##### T2. Notifications

- **Precondition:**
  - Status change by the admin (the customer is notified, in ecommerce), cancellation request (the admins are notified), or a like on a post (the author is notified, in social).
  - A placed order notifies the customer (ecommerce) and the admins.
  - A new post notifies the admins.

| step | action (id) | app | visible result | branches |
| --- | --- | --- | --- | --- |
| 1 | eco.notification-toast / admin.notification-toast / social.notification-toast | shell | Notification toast | main, mesh/v01, mesh/v02, mesh/v03 |
| 2 | eco.toast-open / admin.toast-open / social.toast-open | shell | Navigates to the notification link | main, mesh/v01, mesh/v02, mesh/v03 |
| 3 | notifications.inbox-live | notifications | Bell with the unread counter updated | main, mesh/v01, mesh/v02, mesh/v03 |
| 4 | notifications.bell-toggle | notifications | Bell list opens/closes | main, mesh/v01, mesh/v02, mesh/v03 |
| 5 | notifications.item-open | notifications → shell | Navigates to the notification link | main, mesh/v01, mesh/v02, mesh/v03 |
| 6 | notifications.mark-read | notifications | Item marked as read | main, mesh/v01, mesh/v02, mesh/v03 |
| 7 | notifications.see-all | notifications → shell | Navigates to /notifications | main, mesh/v01, mesh/v02, mesh/v03 |
| 8 | notifications.mark-all-read | notifications | All marked as read | main, mesh/v01, mesh/v02, mesh/v03 |
