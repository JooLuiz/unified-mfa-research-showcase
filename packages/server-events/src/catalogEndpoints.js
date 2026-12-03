/**
 * Catalog read descriptors.
 * Role: Maps catalog product, category, showcase, and banner reads onto server requests.
 * Not in this file: Catalog intents between remotes and shells (@shared/catalog-events contracts).
 * Key dependencies: src/createResourceRead.js.
 * See also: src/eventEndpoints.js; @shared/catalog-events catalogReads.
 */

import { createResourceRead } from "./createResourceRead.js";

const catalogReadEndpoints = {
  "catalog:products-list": createResourceRead({
    request: "catalog:products-list",
    key: "products",
    fields: ["query"],
  }),
  "catalog:product-get": createResourceRead({
    request: "catalog:product-get",
    key: "product",
    fields: ["productId"],
  }),
  "catalog:categories-list": createResourceRead({ request: "catalog:categories-list", key: "categories" }),
  "catalog:showcases-list": createResourceRead({ request: "catalog:showcases-list", key: "showcases" }),
  "catalog:showcase-get": createResourceRead({
    request: "catalog:showcase-get",
    key: "showcase",
    fields: ["showcaseId"],
  }),
  "catalog:banners-list": createResourceRead({ request: "catalog:banners-list", key: "banners" }),
  "catalog:banner-get": createResourceRead({
    request: "catalog:banner-get",
    key: "banner",
    fields: ["bannerId"],
  }),
};

export { catalogReadEndpoints };
