/**
 * Renders the social feed route.
 * Role: Composes the trending posts feed with the featured-products showcase web component.
 *   The trending feed re-renders after a live reload (a new post has no likes, so it cannot trend).
 * Not in this file: Post creation (src/pages/postsPage.js) or post persistence (src/commands/postCommands.js).
 * Key dependencies: angular-product-showcase custom element; ecommerce shell base URL for product redirects.
 * See also: src/utils/renderActions.js (public barrel).
 */

import { ECOMMERCE_SHELL_BASE_URL } from "../utils/constants";
import { buildPostFeedProps } from "../utils/postFeedProps";
import { keepPostSectionLive } from "../live/postsLive";

const TRENDING_LIKES_THRESHOLD = 100;

function getTrendingPosts(posts) {
  return posts.filter((post) => (post.likes || 0) >= TRENDING_LIKES_THRESHOLD);
}

/**
 * Renders the feed page with trending posts and an optional product showcase.
 *
 * @param {object} appState - Shell state holding posts, showcases, and productsById.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {object} modules - Loaded remote module mount functions.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 */
async function renderFeedPage(appState, pageMount, modules, activeCleanupFunctions) {
  pageMount.innerHTML = `
    <section class="social-home-page">
      <div id="trendingPostsMount"></div>
    </section>
  `;

  const trendingPostsMount = pageMount.querySelector("#trendingPostsMount");

  keepPostSectionLive(activeCleanupFunctions, () => [
    modules.mountPostFeed(trendingPostsMount, {
      title: "Trending Posts",
      layoutMode: "grid",
      posts: getTrendingPosts(appState.posts),
      ...buildPostFeedProps(appState),
    }),
  ], { reasons: ["reloaded"] });

  const firstShowcase = appState.showcases[0];
  const showcaseProducts = (firstShowcase?.productIds || [])
    .map((productId) => appState.productsById[productId])
    .filter(Boolean);

  if (showcaseProducts.length > 0) {
    const redirectToProductDetails = (productId) =>
      window.location.assign(
        `${ECOMMERCE_SHELL_BASE_URL}/product?productId=${productId}`,
      );

    const showcaseElement = document.createElement("angular-product-showcase");
    showcaseElement.config = {
      title: firstShowcase?.showcaseTitle || "Featured Products",
      products: showcaseProducts,
      actionLabel: "See More",
      hideQuantity: true,
      displayMode: "modal",
      defaultCollapsed: false,
      onProductClick: redirectToProductDetails,
      onAddToCart: (showcasePayload) => {
        redirectToProductDetails(showcasePayload.productId);
      },
    };
    pageMount.appendChild(showcaseElement);

    activeCleanupFunctions.push(() => {
      if (showcaseElement.parentNode) {
        showcaseElement.parentNode.removeChild(showcaseElement);
      }
    });
  }
}

export { renderFeedPage };
