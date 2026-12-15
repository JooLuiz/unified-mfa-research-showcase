/**
 * HTTP calls of the single-post MFE.
 * Role: Reads one post and toggles the viewer's like, straight against the mock data service.
 * Not in this file: State or rendering (src/useSinglePost.js, src/SinglePostView.js).
 * Key dependencies: GET /api/posts/:id and POST /api/posts/:id/like.
 * See also: src/useSinglePost.js.
 */

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

class PostRequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function buildPostUrl(apiBaseUrl, postId) {
  return `${apiBaseUrl || DEFAULT_API_BASE_URL}/posts/${encodeURIComponent(postId)}`;
}

function buildAuthHeaders(authToken) {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

async function readJson(response) {
  if (!response.ok) {
    throw new PostRequestError(response.status, `Request failed: ${response.status}`);
  }
  return response.json();
}

/**
 * @param {{ apiBaseUrl?: string, postId: string, authToken?: string|null }} options
 * @returns {Promise<object>} Post with author and likedByCurrentUser. Throws PostRequestError (404 when missing).
 */
async function fetchPost({ apiBaseUrl, postId, authToken }) {
  const response = await fetch(buildPostUrl(apiBaseUrl, postId), {
    headers: buildAuthHeaders(authToken),
  });
  return readJson(response);
}

/**
 * @param {{ apiBaseUrl?: string, postId: string, authToken: string }} options
 * @returns {Promise<{ postId: string, likes: number, liked: boolean }>} New like state.
 */
async function requestLikeToggle({ apiBaseUrl, postId, authToken }) {
  const response = await fetch(`${buildPostUrl(apiBaseUrl, postId)}/like`, {
    method: "POST",
    headers: buildAuthHeaders(authToken),
  });
  return readJson(response);
}

export { fetchPost, requestLikeToggle, PostRequestError };
