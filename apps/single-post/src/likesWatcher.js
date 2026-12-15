/**
 * Live like count for the single post page.
 * Role: Shares one EventSource on the public `likes` channel across every mount on the page
 * and tells subscribers the new count of their post.
 * Not in this file: Rendering or the like request (src/useSinglePost.js, src/postApi.js).
 * Key dependencies: Mock data service GET /api/events?channels=likes (`post.likes-changed`).
 * See also: src/useSinglePost.js.
 */

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

const listenersByPost = new Map();
let eventSource = null;

function openEvents(apiBaseUrl) {
  if (eventSource) {
    return;
  }
  eventSource = new EventSource(`${apiBaseUrl}/events?channels=likes`);
  eventSource.addEventListener("post.likes-changed", (event) => {
    const { postId, likes } = JSON.parse(event.data);
    for (const listener of listenersByPost.get(postId) || []) {
      listener(likes);
    }
  });
}

function closeEventsWhenIdle() {
  if (eventSource && listenersByPost.size === 0) {
    eventSource.close();
    eventSource = null;
  }
}

/**
 * Calls the listener with the post's like count on every change.
 *
 * @param {string} postId - Post to watch.
 * @param {(likes: number) => void} listener - Receives the new count.
 * @param {string} [apiBaseUrl] - Mock data service base URL.
 * @returns {() => void} Stops watching.
 */
function watchPostLikes(postId, listener, apiBaseUrl) {
  openEvents(apiBaseUrl || DEFAULT_API_BASE_URL);
  const listeners = listenersByPost.get(postId) || new Set();
  listeners.add(listener);
  listenersByPost.set(postId, listeners);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      listenersByPost.delete(postId);
    }
    closeEventsWhenIdle();
  };
}

export { watchPostLikes };
