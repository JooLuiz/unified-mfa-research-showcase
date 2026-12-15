/**
 * One post card of the feed.
 * Role: Renders the author, date, content, image, like button and comment count,
 * and opens the post through onPostClick from a card click or the "View post" button.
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

function PostCardView({
  post,
  layoutMode,
  currentUserId,
  apiBaseUrl,
  onLike,
  onAuthorClick,
  onPostClick,
}) {
  const author = post.author || {};
  const authorDisplayName = author.fullName || author.username || "Unknown user";
  const baseClassName =
    layoutMode === "grid" ? "post-card post-card-grid" : "post-card";
  const cardClassName = onPostClick ? `${baseClassName} post-card-clickable` : baseClassName;

  function selectAuthor(event) {
    event.stopPropagation();
    if (onAuthorClick) {
      onAuthorClick(author);
    }
  }

  function handleCardClick() {
    // A drag that selects post text ends in a click; keep the reader on the page.
    if (window.getSelection()?.toString()) {
      return;
    }
    onPostClick(post.id);
  }

  function openPostFromButton(event) {
    event.stopPropagation();
    onPostClick(post.id);
  }

  return (
    <article className={cardClassName} onClick={onPostClick ? handleCardClick : undefined}>
      <header className="post-card-header">
        {author.avatarUrl && (
          <img
            className="post-card-avatar"
            src={author.avatarUrl}
            alt={`${authorDisplayName} avatar`}
            onClick={selectAuthor}
          />
        )}
        <div className="post-card-author">
          <button
            type="button"
            className="post-card-author-button"
            onClick={selectAuthor}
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
        {onPostClick && (
          <button
            type="button"
            className="post-card-action post-card-open"
            onClick={openPostFromButton}
          >
            View post
          </button>
        )}
      </footer>
    </article>
  );
}

export { PostCardView };
