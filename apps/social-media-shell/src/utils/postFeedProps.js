/**
 * Shared props for every PostFeed mount in the social media shell.
 * Role: Passes the viewer, the API URL and the like/author callbacks to the feed MFE.
 * Not in this file: Feed layout props (title, posts, layoutMode) chosen by each page.
 * Key dependencies: src/commands/likeCommands.js.
 * See also: src/pages/feedPage.js, src/pages/postsPage.js, src/pages/accountPage.js.
 */

import { MOCK_API_BASE_URL } from "./constants";
import { togglePostLike } from "../commands/likeCommands";

/**
 * @param {object} appState - Shell state with the session.
 * @returns {{ currentUserId: string|null, apiBaseUrl: string, onLike: Function, onAuthorClick: Function }}
 */
function buildPostFeedProps(appState) {
  return {
    currentUserId: appState.authToken ? appState.currentUser?.id || null : null,
    apiBaseUrl: MOCK_API_BASE_URL,
    onLike: (postId) => togglePostLike(appState, postId),
    // posts.author-select: no author route yet, so the handler stays empty.
    onAuthorClick: () => {},
  };
}

export { buildPostFeedProps };
