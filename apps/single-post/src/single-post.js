import React from "react";
import { createRoot } from "react-dom/client";
import { SinglePostView } from "./SinglePostView";
import "./styles.css";

/**
 * Mounts the post details view.
 *
 * @param {HTMLElement} containerElement - Mount target.
 * @param {{ postId: string|null, apiBaseUrl?: string, authToken?: string|null, currentUserId?: string|null }} props
 * @returns {() => void} Unmounts the view.
 */
export function mountSinglePost(containerElement, props) {
  const root = createRoot(containerElement);
  root.render(
    <SinglePostView
      postId={props.postId}
      apiBaseUrl={props.apiBaseUrl}
      authToken={props.authToken}
      currentUserId={props.currentUserId}
    />,
  );

  return () => {
    root.unmount();
  };
}
