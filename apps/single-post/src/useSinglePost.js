/**
 * State of the single-post MFE.
 * Role: Loads the post, keeps the like count live and toggles the viewer's like.
 * Not in this file: Rendering (src/SinglePostView.js) or HTTP details (src/postApi.js).
 * Key dependencies: React; src/likesWatcher.js.
 * See also: src/single-post.js.
 */

import { useCallback, useEffect, useState } from "react";
import { fetchPost, requestLikeToggle } from "./postApi";
import { watchPostLikes } from "./likesWatcher";

/**
 * @param {{ postId: string|null, apiBaseUrl?: string, authToken?: string|null }} props
 * @returns {{ status: "loading"|"ready"|"not-found"|"error", post: object|null,
 *   likes: number, liked: boolean, pending: boolean, likeError: string, toggleLike: () => Promise<void> }}
 */
function useSinglePost({ postId, apiBaseUrl, authToken }) {
  const [status, setStatus] = useState("loading");
  const [post, setPost] = useState(null);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [pending, setPending] = useState(false);
  const [likeError, setLikeError] = useState("");

  useEffect(() => {
    if (!postId) {
      setStatus("not-found");
      return undefined;
    }
    let isCurrent = true;
    setStatus("loading");
    fetchPost({ apiBaseUrl, postId, authToken })
      .then((loadedPost) => {
        if (!isCurrent) {
          return;
        }
        setPost(loadedPost);
        setLikes(loadedPost.likes || 0);
        setLiked(Boolean(loadedPost.likedByCurrentUser));
        setStatus("ready");
      })
      .catch((error) => {
        if (isCurrent) {
          setStatus(error.status === 404 ? "not-found" : "error");
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [postId, apiBaseUrl, authToken]);

  useEffect(() => {
    if (!postId) {
      return undefined;
    }
    return watchPostLikes(postId, setLikes, apiBaseUrl);
  }, [postId, apiBaseUrl]);

  const toggleLike = useCallback(async () => {
    if (!authToken || pending) {
      return;
    }
    setPending(true);
    setLikeError("");
    try {
      const result = await requestLikeToggle({ apiBaseUrl, postId, authToken });
      setLikes(result.likes);
      setLiked(result.liked);
    } catch (error) {
      console.warn("useSinglePost.toggleLike - error", error);
      setLikeError("Like not saved. Please try again.");
    } finally {
      setPending(false);
    }
  }, [apiBaseUrl, postId, authToken, pending]);

  return { status, post, likes, liked, pending, likeError, toggleLike };
}

export { useSinglePost };
