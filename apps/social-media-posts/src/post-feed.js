import React from "react";
import { createRoot } from "react-dom/client";
import { PostCardView } from "./PostCardView";
import "./styles.css";

function PostFeedView({
  posts,
  title,
  layoutMode,
  currentUserId,
  apiBaseUrl,
  onLike,
  onAuthorClick,
  onPostClick,
}) {
  if (!Array.isArray(posts) || posts.length === 0) {
    return (
      <section className="post-feed-shell">
        <p>No posts available right now.</p>
      </section>
    );
  }

  const feedListClassName =
    layoutMode === "grid" ? "post-feed-list post-feed-grid" : "post-feed-list";
  const shouldRenderTitle = typeof title === "string" ? title.length > 0 : true;
  const feedTitle = typeof title === "string" ? title : "Latest Posts";

  return (
    <section className="post-feed-shell">
      {shouldRenderTitle && <h2 className="post-feed-title">{feedTitle}</h2>}
      <div className={feedListClassName}>
        {posts.map((post) => (
          <PostCardView
            key={post.id}
            post={post}
            layoutMode={layoutMode}
            currentUserId={currentUserId}
            apiBaseUrl={apiBaseUrl}
            onLike={onLike}
            onAuthorClick={onAuthorClick}
            onPostClick={onPostClick}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * Mounts the post feed.
 *
 * @param {HTMLElement} containerElement - Mount target.
 * @param {{ posts: object[], title?: string, layoutMode?: string, currentUserId?: string|null,
 *   apiBaseUrl?: string, onLike?: (postId: string) => Promise<object>, onAuthorClick?: Function,
 *   onPostClick?: (postId: string) => void }} props
 * @returns {() => void} Unmounts the feed.
 */
export function mountPostFeed(containerElement, props) {
  const root = createRoot(containerElement);
  root.render(
    <PostFeedView
      posts={props.posts}
      title={props.title}
      layoutMode={props.layoutMode}
      currentUserId={props.currentUserId}
      apiBaseUrl={props.apiBaseUrl}
      onLike={props.onLike}
      onAuthorClick={props.onAuthorClick}
      onPostClick={props.onPostClick}
    />,
  );

  return () => {
    root.unmount();
  };
}
