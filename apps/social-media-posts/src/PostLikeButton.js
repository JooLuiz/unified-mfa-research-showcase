/**
 * Like button of a feed card.
 * Role: Shows the live count and the viewer's like state, explains why liking is disabled,
 * and asks the shell to toggle the like through the onLike callback.
 * Not in this file: The HTTP request and toasts (social-media-shell), the SSE connection (src/likesWatcher.js).
 * Key dependencies: React.
 * See also: src/PostCardView.js.
 */

import React, { useEffect, useState } from "react";
import { watchPostLikes } from "./likesWatcher";

const SIGN_IN_REASON = "Sign in to like posts";
const OWN_POST_REASON = "You cannot like your own post";

function findDisabledReason(post, currentUserId) {
  if (!currentUserId) {
    return SIGN_IN_REASON;
  }
  return post.authorId === currentUserId ? OWN_POST_REASON : "";
}

/**
 * @param {{ post: object, currentUserId?: string|null, apiBaseUrl?: string,
 *   onLike?: (postId: string) => Promise<{ ok: boolean, liked?: boolean, likes?: number }>|void }} props
 */
function PostLikeButton({ post, currentUserId, apiBaseUrl, onLike }) {
  const [likes, setLikes] = useState(post.likes || 0);
  const [liked, setLiked] = useState(Boolean(post.likedByCurrentUser));
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setLikes(post.likes || 0);
    setLiked(Boolean(post.likedByCurrentUser));
  }, [post.id, post.likes, post.likedByCurrentUser]);

  useEffect(() => watchPostLikes(post.id, setLikes, apiBaseUrl), [post.id, apiBaseUrl]);

  const disabledReason = findDisabledReason(post, currentUserId);

  async function handleClick() {
    if (disabledReason || pending || !onLike) {
      return;
    }
    setPending(true);
    try {
      const result = await onLike(post.id);
      if (result && result.ok) {
        setLiked(Boolean(result.liked));
        setLikes(result.likes);
      }
    } finally {
      setPending(false);
    }
  }

  const className = liked ? "post-card-action post-card-action-liked" : "post-card-action";
  return (
    // The span stops the click so liking (or clicking a disabled button) never opens the post.
    <span
      className="post-card-like"
      title={disabledReason || undefined}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className={className}
        disabled={Boolean(disabledReason) || pending}
        aria-pressed={liked}
        onClick={handleClick}
      >
        {liked ? "Liked" : "Like"} ({likes})
      </button>
    </span>
  );
}

export { PostLikeButton };
