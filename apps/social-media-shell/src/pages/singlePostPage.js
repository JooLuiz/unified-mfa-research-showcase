/**
 * Renders the post details route (/posts/:id).
 * Role: Mounts the single-post MFE for the post in the URL, with a link back to /posts.
 * Not in this file: Loading the post and liking it (single-post MFE does both directly).
 * Key dependencies: single_post/SinglePost remote.
 * See also: src/utils/renderActions.js (public barrel).
 */

import { navigate } from "../utils/navigate";
import { MOCK_API_BASE_URL } from "../utils/constants";

const SINGLE_POST_PATH = /^\/posts\/([^/]+)\/?$/;

/**
 * Post id in a /posts/:id path.
 *
 * @param {string} pathName - Location pathname.
 * @returns {string|null} Decoded post id, or null for other paths.
 */
function readSinglePostId(pathName) {
  const match = SINGLE_POST_PATH.exec(pathName);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * @param {object} appState - Shell state with the session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {object} modules - Loaded remote module mount functions.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 */
async function renderSinglePostPage(appState, pageMount, modules, activeCleanupFunctions) {
  pageMount.innerHTML = `
    <section class="single-post-page">
      <button id="singlePostBackButton" class="account-action-button" type="button">
        Back to posts
      </button>
      <div id="singlePostMount"></div>
    </section>
  `;

  const backButton = pageMount.querySelector("#singlePostBackButton");
  const handleBack = () => navigate("/posts");
  backButton.addEventListener("click", handleBack);
  activeCleanupFunctions.push(() => backButton.removeEventListener("click", handleBack));

  activeCleanupFunctions.push(
    modules.mountSinglePost(pageMount.querySelector("#singlePostMount"), {
      postId: readSinglePostId(window.location.pathname),
      apiBaseUrl: MOCK_API_BASE_URL,
      authToken: appState.authToken,
      currentUserId: appState.authToken ? appState.currentUser?.id || null : null,
    }),
  );
}

export { renderSinglePostPage, readSinglePostId };
