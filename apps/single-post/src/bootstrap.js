import { mountSinglePost } from "./single-post";

const rootContainer = document.getElementById("root");
if (rootContainer) {
  const postId = new URLSearchParams(window.location.search).get("postId") || "post-01";
  mountSinglePost(rootContainer, { postId });
}
