/**
 * One post card of the feed.
 * Role: Renders the author, date, content, image, like button and comment count.
 * Not in this file: Feed layout (src/post-feed.js) or like state (src/PostLikeButton.js).
 * Key dependencies: React.
 * See also: src/post-feed.js.
 */

import React from "react";
import { PostLikeButton } from "./PostLikeButton";

function formatPostDate(isoDateString) {
  if (!isoDateString) {
    return "";
  }
  const dateValue = new Date(isoDateString);
  if (Number.isNaN(dateValue.getTime())) {
    return isoDateString;
  }
  return dateValue.toLocaleString();
}

function PostCardView({ post, layoutMode, currentUserId, apiBaseUrl, onLike, onAuthorClick }) {
  const author = post.author || {};
  const authorDisplayName = author.fullName || author.username || "Unknown user";
  const cardClassName =
    layoutMode === "grid" ? "post-card post-card-grid" : "post-card";

  return (
    <article className={cardClassName}>
      <header className="post-card-header">
        {author.avatarUrl && (
          <img
            className="post-card-avatar"
            src={author.avatarUrl}
            alt={`${authorDisplayName} avatar`}
            onClick={() => onAuthorClick && onAuthorClick(author)}
          />
        )}
        <div className="post-card-author">
          <button
            type="button"
            className="post-card-author-button"
            onClick={() => onAuthorClick && onAuthorClick(author)}
          >
            <strong>{authorDisplayName}</strong>
          </button>
          <span className="post-card-date">{formatPostDate(post.createdAt)}</span>
        </div>
      </header>
      <p className="post-card-content">{post.content}</p>
      {post.imageUrl && (
        <img className="post-card-image" src={post.imageUrl} alt="Post visual" />
      )}
      <footer className="post-card-footer">
        <PostLikeButton
          post={post}
          currentUserId={currentUserId}
          apiBaseUrl={apiBaseUrl}
          onLike={onLike}
        />
        <span className="post-card-comments">Comments: {post.comments || 0}</span>
      </footer>
    </article>
  );
}

export { PostCardView };
