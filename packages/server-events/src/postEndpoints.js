/**
 * Community post read descriptors.
 * Role: Maps the post feed and single-post reads onto server requests. The viewer token, when
 *   present, lets the server mark the viewer's own likes.
 * Not in this file: Post creation or like toggles (src/eventEndpoints.js and shell endpoint maps).
 * Key dependencies: src/createResourceRead.js.
 * See also: src/eventEndpoints.js; @shared/community-events postReads.
 */

import { createResourceRead } from "./createResourceRead.js";

const postReadEndpoints = {
  "community-posts:list": createResourceRead({
    key: "posts",
    path() {
      return "/posts";
    },
  }),
  "community-posts:get": createResourceRead({
    key: "post",
    path(payload) {
      return `/posts/${encodeURIComponent(payload.postId || "")}`;
    },
  }),
};

export { postReadEndpoints };
