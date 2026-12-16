/**
 * Renders the account route with profile, address, and own-posts sections.
 * Role: Composes the account MFE mounts and the current user's post feed. The posts section
 *   re-renders on its own when posts change live; the profile and address forms are kept.
 * Not in this file: Account HTTP updates (src/commands/accountCommands.js) or post creation (src/pages/postsPage.js).
 * Key dependencies: GET /api/users/me (src/commands/accountLoad.js); account/AccountProfile and account/AccountAddress remotes.
 * See also: src/utils/renderActions.js (public barrel).
 */

import { navigate } from "../utils/navigate";
import {
  isAuthenticated,
  rememberPostLoginRedirect,
} from "../utils/authActions";
import { persistAccountUpdate } from "../commands/accountCommands";
import { loadCurrentUser } from "../commands/accountLoad";
import { requestCsvExport } from "../exports/requestCsvExport";
import { notify } from "../notifications/notificationBus";
import { buildPostFeedProps } from "../utils/postFeedProps";
import { keepPostSectionLive } from "../live/postsLive";
import { signOutEverywhere } from "../commands/sessionCommands";

/**
 * Renders the "My Posts" card with its export button and the user's post feed.
 *
 * @param {object} appState - Shell state holding the session and posts.
 * @param {HTMLElement} accountPostsMount - Section container (replaced on each render).
 * @param {object} modules - Loaded remote module mount functions.
 * @returns {Array<() => void>} Cleanups for the section.
 */
function renderOwnPostsSection(appState, accountPostsMount, modules) {
  const currentUserId = appState.currentUser?.id;
  const currentUserPosts = (appState.posts || []).filter(
    (post) => post.authorId === currentUserId,
  );

  accountPostsMount.innerHTML = `
    <section class="account-card">
      <header class="account-card-header">
        <div>
          <h2 class="account-card-title">My Posts</h2>
          <p class="account-card-subtitle">${
            currentUserPosts.length === 0
              ? "You have not shared any posts yet."
              : `${currentUserPosts.length} post${currentUserPosts.length === 1 ? "" : "s"} shared.`
          }</p>
        </div>
        <button id="exportPostsButton" class="account-action-button" type="button">
          Export CSV
        </button>
      </header>
      ${currentUserPosts.length > 0 ? '<div id="accountPostsFeedMount"></div>' : ""}
    </section>
  `;
  const sectionCleanups = [];
  const exportPostsButton = accountPostsMount.querySelector("#exportPostsButton");
  const handlePostsExport = async () => {
    const exportResult = await requestCsvExport({
      endpointPath: "/exports/posts.csv",
      fileName: "my-posts.csv",
      authToken: appState.authToken,
    });
    notify(
      exportResult.ok
        ? {
            type: "success",
            title: "Posts exported",
            message: "Your posts have been downloaded as a CSV file.",
          }
        : {
            type: "error",
            title: "Post export failed",
            message: "Your posts could not be exported. Please try again.",
          },
    );
  };
  if (exportPostsButton) {
    exportPostsButton.addEventListener("click", handlePostsExport);
    sectionCleanups.push(() => {
      exportPostsButton.removeEventListener("click", handlePostsExport);
    });
  }

  if (currentUserPosts.length === 0) {
    return sectionCleanups;
  }

  const accountPostsFeedMount = accountPostsMount.querySelector(
    "#accountPostsFeedMount",
  );

  sectionCleanups.push(
    modules.mountPostFeed(accountPostsFeedMount, {
      title: "",
      layoutMode: "grid",
      posts: currentUserPosts,
      ...buildPostFeedProps(appState),
    }),
  );
  return sectionCleanups;
}

/**
 * Renders the account page with profile, address, and "My Posts" sections.
 *
 * @param {object} appState - Shell state holding the authenticated session and posts.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {object} modules - Loaded remote module mount functions.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 */
async function renderAccountPage(appState, pageMount, modules, activeCleanupFunctions) {
  if (!isAuthenticated(appState)) {
    rememberPostLoginRedirect("/account");
    navigate("/login");
    return;
  }

  pageMount.innerHTML = `
    <section class="account-page">
      <div class="account-page-header">
        <h2>My Account</h2>
        <div class="account-page-actions">
          <button id="backToFeedButton" class="account-action-button" type="button">Back to feed</button>
          <button id="signOutEverywhereButton" class="account-action-button" type="button">Sign out everywhere</button>
        </div>
      </div>
      <div id="accountProfileMount"></div>
      <div id="accountAddressMount"></div>
      <div id="accountPostsMount" class="account-posts-section"></div>
    </section>
  `;

  const backToFeedButton = pageMount.querySelector("#backToFeedButton");
  if (backToFeedButton) {
    backToFeedButton.addEventListener("click", () => navigate("/"));
  }
  const signOutEverywhereButton = pageMount.querySelector("#signOutEverywhereButton");
  signOutEverywhereButton?.addEventListener("click", async () => {
    signOutEverywhereButton.disabled = true;
    if (!(await signOutEverywhere(appState))) {
      signOutEverywhereButton.disabled = false;
    }
  });

  const accountProfileMount = pageMount.querySelector("#accountProfileMount");
  const accountAddressMount = pageMount.querySelector("#accountAddressMount");
  const accountPostsMount = pageMount.querySelector("#accountPostsMount");

  let disposed = false;
  activeCleanupFunctions.push(() => {
    disposed = true;
  });
  const [, accountProfileModule, accountAddressModule] = await Promise.all([
    loadCurrentUser(appState),
    import("account/AccountProfile"),
    import("account/AccountAddress"),
  ]);
  if (disposed) {
    return;
  }

  activeCleanupFunctions.push(
    accountProfileModule.mountAccountProfile(accountProfileMount, {
      user: appState.currentUser,
      onSaveProfile: (profilePayload) =>
        persistAccountUpdate(appState, profilePayload),
    }),
  );

  activeCleanupFunctions.push(
    accountAddressModule.mountAccountAddress(accountAddressMount, {
      address: appState.currentUser?.address,
      onSaveAddress: (addressPayload) =>
        persistAccountUpdate(appState, { address: addressPayload }),
    }),
  );

  keepPostSectionLive(activeCleanupFunctions, () =>
    renderOwnPostsSection(appState, accountPostsMount, modules),
  );
}

export { renderAccountPage };
