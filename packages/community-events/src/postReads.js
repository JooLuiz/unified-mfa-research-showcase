/**
 * Community post reads on an injected transport.
 * Role: Requests the post feed and one post and resolves the transport outcome
 *   ({ ok, posts | post } or { ok: false, code }).
 * Not in this file: Which channel carries the request (@shared/server-events) or community intents
 *   (src/createCommunityEvents.js).
 * Key dependencies: A transport with request().
 * See also: packages/server-events/src/postEndpoints.js.
 */

const COMMUNITY_POSTS_TOPIC = "community-posts";

/**
 * @param {{ request: Function }} transport
 * @returns {Promise<{ ok: true, posts: { total: number, items: object[] } } | { ok: false, code: string }>}
 */
function requestPosts(transport) {
  return transport.request({ topic: COMMUNITY_POSTS_TOPIC, event: "list", payload: {} });
}

/**
 * @param {{ request: Function }} transport
 * @param {string} postId
 * @returns {Promise<{ ok: true, post: object } | { ok: false, code: string }>}
 */
function requestPost(transport, postId) {
  return transport.request({ topic: COMMUNITY_POSTS_TOPIC, event: "get", payload: { postId } });
}

export { requestPost, requestPosts };
