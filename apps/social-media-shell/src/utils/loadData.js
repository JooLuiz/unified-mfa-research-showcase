/**
 * Loads the feed and catalog data the social shell renders.
 * Role: Reads posts, banners, products, and showcases through the shell transport and stores them
 *   on appState. The shell transport sends the session token, so the feed marks the viewer's likes.
 * Not in this file: How the reads travel (src/events/eventBus.js shellTransport).
 * Key dependencies: @shared/catalog-events; @shared/community-events; src/utils/requireOutcome.js.
 * See also: src/main.js.
 */

import { requestBanners, requestProducts, requestShowcases } from "@shared/catalog-events";
import { requestPosts } from "@shared/community-events";
import { shellTransport } from "../events/eventBus";
import requireOutcome from "./requireOutcome";

async function loadMockData(appState) {
  const [postsPage, banners, productsPage, showcases] = await Promise.all([
    requireOutcome(requestPosts(shellTransport), "posts"),
    requireOutcome(requestBanners(shellTransport), "banners"),
    requireOutcome(requestProducts(shellTransport), "products"),
    requireOutcome(requestShowcases(shellTransport), "showcases"),
  ]);

  appState.posts = postsPage.items;
  appState.banners = banners;
  appState.products = productsPage.items;
  appState.productsById = appState.products.reduce((accumulator, product) => {
    accumulator[product.id] = product;
    return accumulator;
  }, {});
  appState.showcases = showcases;
}

export default loadMockData;
