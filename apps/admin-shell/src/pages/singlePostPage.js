/**
 * Renders the post details route (/posts/:id) for the admin shell.
 * Role: Mounts the single-post remote for the post in the URL, with a link back to /posts.
 * Not in this file: Loading the post and liking it (single-post MFE does both directly).
 * Key dependencies: single_post/SinglePost remote; src/utils/navigate.js.
 * See also: src/pages/postsPage.js.
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import { navigate } from "../utils/navigate";
import { notify } from "../notifications/notificationBus";

const SINGLE_POST_PATTERN = /^\/posts\/([^/]+)\/?$/;

/**
 * Reads the post id from a post details path.
 *
 * @param {string} pathName - Current pathname.
 * @returns {string} Decoded post id, or "" when the path is not a post details path.
 */
function readAdminPostId(pathName) {
  const match = SINGLE_POST_PATTERN.exec(pathName);
  if (!match) {
    return "";
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}

/**
 * Renders the post details page.
 *
 * @param {object} appState - Shell state holding the authenticated admin session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {string} postId - Post to show.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 * @sideEffects Loads the single-post remote and mounts it; registers its cleanup.
 */
async function renderSinglePostPage(appState, pageMount, postId, activeCleanupFunctions) {
  pageMount.innerHTML = `
    <section class="single-post-page">
      <div class="account-page-header">
        <h2>Post Details</h2>
        <button id="backToPostsButton" class="account-action-button" type="button">
          Back to posts
        </button>
      </div>
      <div id="singlePostMount"></div>
    </section>
  `;

  pageMount
    .querySelector("#backToPostsButton")
    .addEventListener("click", () => navigate("/posts"));

  const singlePostMount = pageMount.querySelector("#singlePostMount");
  let singlePostModule;
  try {
    singlePostModule = await import("single_post/SinglePost");
  } catch (error) {
    console.warn("renderSinglePostPage - remote load failed", error);
    if (singlePostMount.isConnected) {
      singlePostMount.innerHTML = `<p class="admin-error">Unable to load the post.</p>`;
      notify({
        type: "error",
        title: "Post unavailable",
        message: "Unable to load the post.",
      });
    }
    return;
  }
  if (!singlePostMount.isConnected) {
    return;
  }

  activeCleanupFunctions.push(
    singlePostModule.mountSinglePost(singlePostMount, {
      postId,
      apiBaseUrl: MOCK_API_BASE_URL,
      authToken: appState.authToken,
      currentUserId: appState.currentUser?.id || null,
    }),
  );
}

export { readAdminPostId, renderSinglePostPage };
