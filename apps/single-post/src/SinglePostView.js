/**
 * Single post page view.
 * Role: Reads one post (with the viewer's like state when a token is present) and renders it,
 *   or the not-found and failure copy.
 * Not in this file: The post card and like control (src/SinglePostCard.js) or which channel
 *   carries the read (@shared/server-events).
 * Key dependencies: @shared/community-events requestPost; @shared/server-events createServerEvents.
 * See also: src/single-post.js.
 */

import React, { useState, useEffect } from "react";
import { requestPost } from "@shared/community-events";
import { createServerEvents } from "@shared/server-events";
import { SinglePostCard } from "./SinglePostCard";

/**
 * @param {{ request: Function } | undefined} transport - Host transport, if the host passed one.
 * @param {string} apiBaseUrl - Mock API base URL for the view's own transport.
 * @param {string | undefined} authToken - Viewer token for the view's own transport.
 * @returns {{ request: Function }} Transport for the post read.
 */
function resolveReadTransport(transport, apiBaseUrl, authToken) {
  return (
    transport ||
    createServerEvents({ getApiBaseUrl: () => apiBaseUrl, getAuthToken: () => authToken || "" })
  );
}

export function SinglePostView({
  postId,
  apiBaseUrl,
  authToken,
  transport,
  currentUserId,
  canLike,
}) {
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadPost() {
      if ((!apiBaseUrl && !transport) || !postId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);

      const outcome = await requestPost(
        resolveReadTransport(transport, apiBaseUrl, authToken),
        postId,
      );
      if (isCancelled) {
        return;
      }
      if (outcome.ok) {
        setPost(outcome.post);
      } else {
        setError(outcome.code === "not-found" ? "Post not found." : "Failed to load post");
      }
      setLoading(false);
    }

    void loadPost();

    return () => {
      isCancelled = true;
    };
  }, [postId, apiBaseUrl, authToken, transport]);

  if (loading) {
    return <div className="single-post-loading">Loading post...</div>;
  }

  if (error || !post) {
    return (
      <div className="single-post-error">
        {error || "Post not found."}
      </div>
    );
  }

  return (
    <div className="single-post-container">
      <SinglePostCard
        post={post}
        apiBaseUrl={apiBaseUrl}
        authToken={authToken}
        currentUserId={currentUserId}
        canLike={canLike}
      />
    </div>
  );
}
