/**
 * Renders the social feed route.
 * Role: Composes the trending posts feed with the featured-products showcase remote,
 *   kept live by patching likes/likedByCurrentUser and recomputing the trending list whenever
 *   a like is toggled anywhere, or whenever anyone publishes a new post.
 * Not in this file: Post creation (src/pages/postsPage.js), or the like and product-open outcomes,
 *   which arrive as community and catalog intents (src/intents/*.js, registered by src/main.js).
 * Key dependencies: product-showcase remote (mountProductShowcase, given the shell transport as a mount prop);
 *   @shared/post-like-events.
 * See also: src/utils/renderActions.js (public barrel).
 */

import { subscribeToPostLikesChanged, subscribeToPostCreated } from "@shared/post-like-events";
import { shellTransport } from "../events/eventBus";
import { navigate } from "../utils/navigate";

const TRENDING_LIKES_THRESHOLD = 1;
const EMPTY_TRENDING_MESSAGE = "No trending posts yet.";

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


  const handlePostClick = (post) => {
    if (post?.id) {
      navigate(`/posts/${encodeURIComponent(post.id)}`);
    }
  };

  const trendingPostFeedHandle = modules.mountPostFeed(trendingPostsMount, {
    transport: shellTransport,
    title: "Trending Posts",
    layoutMode: "grid",
    posts: getTrendingPosts(appState.posts),
    currentUserId: appState.currentUser?.id,
    emptyStateMessage: EMPTY_TRENDING_MESSAGE,
    onPostClick: handlePostClick,
  });
  activeCleanupFunctions.push(trendingPostFeedHandle);

  // Re-renders the mounted trending feed from the latest appState.posts. Shared by the
  // likes-changed and post-created subscriptions below so both live pushes stay in sync.
  const renderTrendingFeed = () =>
    trendingPostFeedHandle.update({
      title: "Trending Posts",
      layoutMode: "grid",
      posts: getTrendingPosts(appState.posts),
      currentUserId: appState.currentUser?.id,
      emptyStateMessage: EMPTY_TRENDING_MESSAGE,
      onPostClick: handlePostClick,
    });

  activeCleanupFunctions.push(
    subscribeToPostLikesChanged(shellTransport, ({ postId, likes, likerId, liked }) => {
      appState.posts = appState.posts.map((post) => {
        if (post.id !== postId) {
          return post;
        }
        const likedByCurrentUser =
          likerId === appState.currentUser?.id ? liked : post.likedByCurrentUser;
        return { ...post, likes, likedByCurrentUser };
      });
      renderTrendingFeed();
    }),
  );

  // appState.posts was already prepended by the global subscription in main.js; this one only
  // re-renders. New posts start at 0 likes, so they typically will not surface here until liked.
  activeCleanupFunctions.push(
    subscribeToPostCreated(shellTransport, renderTrendingFeed),
  );

  const firstShowcase = appState.showcases[0];
  const showcaseProducts = (firstShowcase?.productIds || [])
    .map((productId) => appState.productsById[productId])
    .filter(Boolean);

  if (showcaseProducts.length > 0) {
    const showcaseMount = document.createElement("div");
    showcaseMount.className = "feed-showcase-mount";
    pageMount.appendChild(showcaseMount);
    const unmountShowcase = modules.mountProductShowcase(showcaseMount, {
      transport: shellTransport,
      title: firstShowcase?.showcaseTitle || "Featured Products",
      products: showcaseProducts,
      actionLabel: "See More",
      hideQuantity: true,
      displayMode: "modal",
      defaultCollapsed: false,
      // Cards publish catalog intents; the shell's catalog handlers open the product in the store.
      actionIntent: "open-product",
    });

    activeCleanupFunctions.push(() => {
      if (typeof unmountShowcase === "function") {
        unmountShowcase();
      }
      if (showcaseMount.parentNode) {
        showcaseMount.parentNode.removeChild(showcaseMount);
      }
    });
  }
}

export { renderFeedPage };
