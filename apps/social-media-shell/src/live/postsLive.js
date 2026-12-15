/**
 * Live posts for the social media shell.
 * Role: Follows post.created and post.likes-changed on the public `posts` and `likes` SSE
 *   channels and keeps the shell's posts (and their like counts) current, reloads the posts
 *   after a reconnect (events sent while offline are lost) without losing events that arrive
 *   during the reload, and lets pages re-render only their post lists.
 * Not in this file: Rendering the lists (src/pages/) or creating posts (src/commands/postCommands.js).
 * Key dependencies: Mock data service GET /api/events?channels=posts,likes; src/utils/loadData.js.
 * See also: src/main.js (starts it once).
 */

import { MOCK_API_BASE_URL } from "../utils/constants";
import { reloadPosts } from "../utils/loadData";

const POSTS_CHANGED_EVENT = "social:posts-changed";
const CHANGE_REASONS = ["created", "reloaded"];

let eventSource = null;
let eventsDuringReload = null;

function announcePostsChanged(reason) {
  window.dispatchEvent(new CustomEvent(POSTS_CHANGED_EVENT, { detail: { reason } }));
}

/**
 * Adds a new post unless the shell already has it.
 *
 * @returns {boolean} Whether the post was added.
 */
function addPostIfMissing(appState, createdPost) {
  if ((appState.posts || []).some((post) => post.id === createdPost.id)) {
    return false;
  }
  appState.posts = [createdPost, ...(appState.posts || [])];
  return true;
}

/** Writes a live like count into the shell's posts, so later renders show it. */
function applyLikes(appState, { postId, likes }) {
  appState.posts = (appState.posts || []).map((post) =>
    post.id === postId ? { ...post, likes } : post,
  );
}

function applyEvent(appState, liveEvent) {
  if (liveEvent.type === "post.created") {
    return addPostIfMissing(appState, liveEvent.data);
  }
  applyLikes(appState, liveEvent.data);
  return false;
}

function handleLiveEvent(appState, liveEvent) {
  eventsDuringReload?.push(liveEvent);
  if (applyEvent(appState, liveEvent)) {
    announcePostsChanged("created");
  }
}

/** Reloads the posts, then replays the events that arrived during the reload. */
async function reloadAfterReconnect(appState) {
  eventsDuringReload = [];
  await reloadPosts(appState);
  eventsDuringReload.forEach((liveEvent) => applyEvent(appState, liveEvent));
  eventsDuringReload = null;
  announcePostsChanged("reloaded");
}

/**
 * Opens the live posts connection for the lifetime of the shell.
 *
 * @param {{ posts: object[] }} appState - Shell state; `posts` is updated in place.
 * @returns {void}
 */
function startPostsLive(appState) {
  if (eventSource) {
    return;
  }
  let lostConnection = false;
  eventSource = new EventSource(`${MOCK_API_BASE_URL}/events?channels=posts,likes`);
  eventSource.addEventListener("open", () => {
    if (lostConnection) {
      lostConnection = false;
      void reloadAfterReconnect(appState);
    }
  });
  eventSource.addEventListener("error", () => {
    lostConnection = true;
  });
  eventSource.addEventListener("post.created", (event) => {
    handleLiveEvent(appState, { type: "post.created", data: JSON.parse(event.data) });
  });
  eventSource.addEventListener("post.likes-changed", (event) => {
    handleLiveEvent(appState, { type: "post.likes-changed", data: JSON.parse(event.data) });
  });
}

/**
 * Renders a post section now and again whenever the posts change for one of the given
 * reasons, without touching the rest of the page (so drafts in forms are kept).
 *
 * @param {Array<() => void>} activeCleanupFunctions - Page cleanups run on unmount.
 * @param {() => Array<() => void>} renderSection - Renders the section and returns its cleanups.
 * @param {{ reasons?: string[] }} [options] - Reasons that re-render ("created", "reloaded").
 * @returns {void}
 */
function keepPostSectionLive(activeCleanupFunctions, renderSection, { reasons = CHANGE_REASONS } = {}) {
  let sectionCleanups = renderSection();
  const runSectionCleanups = () => {
    sectionCleanups.forEach((cleanup) => {
      if (typeof cleanup === "function") {
        cleanup();
      }
    });
    sectionCleanups = [];
  };
  const handlePostsChanged = (event) => {
    if (!reasons.includes(event.detail?.reason)) {
      return;
    }
    runSectionCleanups();
    sectionCleanups = renderSection();
  };
  window.addEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
  activeCleanupFunctions.push(() => {
    window.removeEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
    runSectionCleanups();
  });
}

export { startPostsLive, keepPostSectionLive };
