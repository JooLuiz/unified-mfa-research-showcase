/**
 * Catalog read descriptors.
 * Role: Maps catalog product, category, showcase, and banner reads onto server requests.
 * Not in this file: Catalog intents between remotes and shells (@shared/catalog-events contracts).
 * Key dependencies: src/createResourceRead.js.
 * See also: src/eventEndpoints.js; @shared/catalog-events catalogReads.
 */

import { createResourceRead } from "./createResourceRead.js";

/**
 * @param {string} id
 * @returns {string}
 */
function segment(id) {
  return encodeURIComponent(id || "");
}

const catalogReadEndpoints = {
  "catalog:products-list": createResourceRead({
    key: "products",
    path(payload) {
      return payload.query ? `/products?${payload.query}` : "/products";
    },
  }),
  "catalog:product-get": createResourceRead({
    key: "product",
    path(payload) {
      return `/products/${segment(payload.productId)}`;
    },
  }),
  "catalog:categories-list": createResourceRead({
    key: "categories",
    path() {
      return "/categories";
    },
  }),
  "catalog:showcases-list": createResourceRead({
    key: "showcases",
    path() {
      return "/showcases";
    },
  }),
  "catalog:showcase-get": createResourceRead({
    key: "showcase",
    path(payload) {
      return `/showcases/${segment(payload.showcaseId)}`;
    },
  }),
  "catalog:banners-list": createResourceRead({
    key: "banners",
    path() {
      return "/banners";
    },
  }),
  "catalog:banner-get": createResourceRead({
    key: "banner",
    path(payload) {
      return `/banners/${segment(payload.bannerId)}`;
    },
  }),
};

export { catalogReadEndpoints };
