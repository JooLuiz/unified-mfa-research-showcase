/**
 * Renders the all-posts table route for the admin shell.
 * Role: Loads every post via the admin API and renders a table whose rows open the post,
 *   kept live by new posts and like changes.
 * Not in this file: Auth guard (main.js) or post mutations.
 * Key dependencies: src/utils/fetchJson.js; src/notifications/notificationBus.js;
 *   src/live/adminLiveEvents.js.
 * See also: src/utils/renderActions.js (public barrel).
 */

import fetchJson from "../utils/fetchJson";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { notify } from "../notifications/notificationBus";
import { navigate } from "../utils/navigate";
import { watchAdminEvents } from "../live/adminLiveEvents";

const CONTENT_EXCERPT_LENGTH = 80;

function formatDate(isoDate) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoDate));
}

function buildExcerpt(content) {
  if (!content) {
    return "";
  }
  if (content.length <= CONTENT_EXCERPT_LENGTH) {
    return content;
  }
  return `${content.slice(0, CONTENT_EXCERPT_LENGTH)}…`;
}

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * Opens the post details page when a row is clicked or activated with Enter.
 *
 * @param {HTMLElement} tableMount - Element holding the posts table.
 */
function bindPostRowNavigation(tableMount) {
  const openRow = (target) => {
    const row = target.closest("tr[data-post-id]");
    if (row) {
      navigate(`/posts/${encodeURIComponent(row.dataset.postId)}`);
    }
  };
  tableMount.addEventListener("click", (event) => openRow(event.target));
  tableMount.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      openRow(event.target);
    }
  });
}

/**
 * Returns a safe numeric comment count from a post record.
 */
function getCommentCount(postRecord) {
  return Number.isFinite(postRecord.comments) ? postRecord.comments : 0;
}

function buildPostRow(postRecord) {
  const authorName =
    postRecord.author?.fullName || postRecord.author?.username || "Unknown author";
  return `
    <tr class="admin-row-link" data-post-id="${escapeAttribute(postRecord.id)}" tabindex="0">
      <td>${authorName}</td>
      <td>${formatDate(postRecord.createdAt)}</td>
      <td>${buildExcerpt(postRecord.content)}</td>
      <td class="admin-cell-number">${postRecord.likes ?? 0}</td>
      <td class="admin-cell-number">${getCommentCount(postRecord)}</td>
    </tr>
  `;
}

function renderPostsTable(tableMount, postsPayload) {
  if (postsPayload.items.length === 0) {
    tableMount.innerHTML = `<p class="admin-empty">No posts found.</p>`;
    return;
  }
  tableMount.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Author</th>
          <th>Created At</th>
          <th>Content</th>
          <th>Likes</th>
          <th>Comments</th>
        </tr>
      </thead>
      <tbody>${postsPayload.items.map(buildPostRow).join("")}</tbody>
    </table>
  `;
}

/**
 * Renders the posts page with a table of all users' posts, read again on each new post,
 * like change, or reconnect.
 *
 * @param {object} appState - Shell state holding the auth session.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {Array<() => void>} [cleanupFunctions] - Page cleanups run on the next render.
 * @returns {Promise<void>}
 * @sideEffects Fetches admin posts and renders the table; a failed first load shows an inline
 *   error and a toast, a failed live refresh keeps the current table.
 */
async function renderPostsPage(appState, pageMount, cleanupFunctions = []) {
  pageMount.innerHTML = `
    <section class="admin-table-page">
      <h2>All Posts</h2>
      <div id="postsTableMount">
        <p class="admin-loading">Loading posts…</p>
      </div>
    </section>
  `;
  const tableMount = pageMount.querySelector("#postsTableMount");
  bindPostRowNavigation(tableMount);
  let disposed = false;
  let latestRequestId = 0;
  const isCurrent = (requestId) => !disposed && requestId === latestRequestId;

  async function loadAndRender(isFirstLoad) {
    const requestId = ++latestRequestId;
    try {
      const postsPayload = await fetchJson(`${MOCK_API_BASE_URL}/admin/posts`, {
        headers: { Authorization: `Bearer ${appState.authToken}` },
      });
      if (isCurrent(requestId)) {
        renderPostsTable(tableMount, postsPayload);
      }
    } catch (error) {
      if (!isCurrent(requestId)) {
        return;
      }
      if (!isFirstLoad) {
        console.warn("Posts live refresh failed", error);
        return;
      }
      tableMount.innerHTML = `<p class="admin-error">Unable to load posts.</p>`;
      notify({
        type: "error",
        title: "Posts unavailable",
        message: "Unable to load all posts.",
      });
    }
  }

  cleanupFunctions.push(
    watchAdminEvents({
      authToken: appState.authToken,
      eventNames: ["post.created", "post.likes-changed"],
      onChange: () => void loadAndRender(false),
    }),
    () => {
      disposed = true;
    },
  );
  await loadAndRender(true);
}

export { renderPostsPage };
