/**
 * Live like counts for the post feed.
 * Role: Shares one EventSource on the public `likes` channel across every card on the page
 * and tells subscribers the new count of their post. After a reconnect it loads the watched
 * counts again, since events sent while offline are lost (a count that arrives live during
 * the reload wins over the reloaded one).
 * Not in this file: Rendering or the like request (src/PostLikeButton.js, the shell's onLike).
 * Key dependencies: Mock data service GET /api/events?channels=likes (`post.likes-changed`)
 * and GET /api/posts.
 * See also: src/PostLikeButton.js.
 */

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

const listenersByPost = new Map();
let eventSource = null;
let seenDuringReload = null;

function notifyLikes(postId, likes) {
  for (const listener of listenersByPost.get(postId) || []) {
    listener(likes);
  }
}

async function reloadWatchedLikes(apiBaseUrl) {
  seenDuringReload = new Set();
  try {
    const response = await fetch(`${apiBaseUrl}/posts`);
    if (!response.ok) {
      return;
    }
    const { items } = await response.json();
    for (const post of items) {
      if (listenersByPost.has(post.id) && !seenDuringReload.has(post.id)) {
        notifyLikes(post.id, Number(post.likes) || 0);
      }
    }
  } catch (error) {
    console.warn("reloadWatchedLikes - error", error);
  } finally {
    seenDuringReload = null;
  }
}

function openEvents(apiBaseUrl) {
  if (eventSource) {
    return;
  }
  let lostConnection = false;
  eventSource = new EventSource(`${apiBaseUrl}/events?channels=likes`);
  eventSource.addEventListener("open", () => {
    if (lostConnection) {
      lostConnection = false;
      void reloadWatchedLikes(apiBaseUrl);
    }
  });
  eventSource.addEventListener("error", () => {
    lostConnection = true;
  });
  eventSource.addEventListener("post.likes-changed", (event) => {
    const { postId, likes } = JSON.parse(event.data);
    seenDuringReload?.add(postId);
    notifyLikes(postId, likes);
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
