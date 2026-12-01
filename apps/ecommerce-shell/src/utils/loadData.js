/**
 * Loads the catalog data the ecommerce shell renders on every page.
 * Role: Reads products, showcases, and banners through the shell transport and stores them on appState.
 * Not in this file: How the reads travel (src/events/eventBus.js shellTransport).
 * Key dependencies: @shared/catalog-events; src/utils/requireOutcome.js.
 * See also: src/main.js.
 */

import { requestBanners, requestProducts, requestShowcases } from "@shared/catalog-events";
import { shellTransport } from "../events/eventBus";
import requireOutcome from "./requireOutcome";

async function loadMockData(appState) {
  const [productsPage, showcases, banners] = await Promise.all([
    requireOutcome(requestProducts(shellTransport), "products"),
    requireOutcome(requestShowcases(shellTransport), "showcases"),
    requireOutcome(requestBanners(shellTransport), "banners"),
  ]);

  appState.products = productsPage.items;
  appState.productsById = appState.products.reduce((accumulator, product) => {
    accumulator[product.id] = product;
    return accumulator;
  }, {});
  appState.showcases = showcases;
  appState.banners = banners;
}

export default loadMockData;
