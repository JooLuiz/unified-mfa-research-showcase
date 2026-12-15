/**
 * Post details view.
 * Role: Renders the loading, not-found and error states, and the post with its like button.
 * Not in this file: Data loading and like requests (src/useSinglePost.js).
 * Key dependencies: React.
 * See also: src/single-post.js.
 */

import React from "react";
import { useSinglePost } from "./useSinglePost";

const SIGN_IN_REASON = "Sign in to like posts";
const OWN_POST_REASON = "You cannot like your own post";

function formatPostDate(isoDateString) {
  const dateValue = new Date(isoDateString);
  return Number.isNaN(dateValue.getTime()) ? isoDateString || "" : dateValue.toLocaleString();
}

function findDisabledReason(post, currentUserId) {
  if (!currentUserId) {
    return SIGN_IN_REASON;
  }
  return post.authorId === currentUserId ? OWN_POST_REASON : "";
}

function StatusMessage({ children }) {
  return <section className="single-post single-post-status">{children}</section>;
}

/**
 * @param {{ postId: string|null, apiBaseUrl?: string, authToken?: string|null, currentUserId?: string|null }} props
 */
function SinglePostView({ postId, apiBaseUrl, authToken, currentUserId }) {
  const { status, post, likes, liked, pending, likeError, toggleLike } = useSinglePost({
    postId,
    apiBaseUrl,
    authToken,
  });

  if (status === "loading") {
    return <StatusMessage>Loading post...</StatusMessage>;
  }
  if (status === "not-found") {
    return <StatusMessage>This post does not exist.</StatusMessage>;
  }
  if (status === "error") {
    return <StatusMessage>Unable to load this post right now.</StatusMessage>;
  }

  const author = post.author || {};
  const authorName = author.fullName || author.username || "Unknown user";
  const disabledReason = findDisabledReason(post, currentUserId);
  const likeClassName = liked ? "single-post-like single-post-like-active" : "single-post-like";

  return (
    <article className="single-post">
      <header className="single-post-header">
        {author.avatarUrl && (
          <img className="single-post-avatar" src={author.avatarUrl} alt={`${authorName} avatar`} />
        )}
        <div className="single-post-author">
          <strong>{authorName}</strong>
          <span className="single-post-date">{formatPostDate(post.createdAt)}</span>
        </div>
      </header>
      <p className="single-post-content">{post.content}</p>
      {post.imageUrl && <img className="single-post-image" src={post.imageUrl} alt="Post visual" />}
      <footer className="single-post-footer">
        <span title={disabledReason || undefined}>
          <button
            type="button"
            className={likeClassName}
            disabled={Boolean(disabledReason) || pending}
            aria-pressed={liked}
            onClick={toggleLike}
          >
            {liked ? "Liked" : "Like"} ({likes})
          </button>
        </span>
        <span className="single-post-comments">Comments: {post.comments || 0}</span>
      </footer>
      {likeError && <p className="single-post-error">{likeError}</p>}
    </article>
  );
}

export { SinglePostView };
