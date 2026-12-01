/**
 * Serves read-only catalog routes for the mock data service.
 * Role: Handles GET /products(+/:productId), /categories, /showcases(+/:showcaseId), and /banners(+/:bannerId), mounted at /api.
 *   Maps each catalog use case outcome onto an HTTP status.
 * Not in this file: Filtering, lookup, and availability (src/domain/catalog.js).
 * Key dependencies: src/domain/catalog.js.
 * See also: src/server.js.
 */

const express = require("express");
const {
  PRODUCTS_UNAVAILABLE_CODE,
  getBanner,
  getProduct,
  getShowcase,
  listBanners,
  listCategories,
  listProducts,
  listShowcases,
} = require("../domain/catalog");

/**
 * Registers one GET route that runs a catalog use case and sends its result.
 *
 * @param {import("express").Router} router - Catalog router.
 * @param {string} path - Route path.
 * @param {{ run: (request: import("express").Request) => Promise<{ ok: boolean, result?: unknown, code?: string }>, failureMessage: string, notFoundMessage?: string }} routeInput - Use case and response messages.
 * @returns {void}
 */
function serveCatalogRead(router, path, { run, failureMessage, notFoundMessage }) {
  router.get(path, async (request, response) => {
    try {
      const outcome = await run(request);
      if (outcome.ok) {
        response.json(outcome.result);
        return;
      }
      if (outcome.code === PRODUCTS_UNAVAILABLE_CODE || !notFoundMessage) {
        response.status(500).json({ message: failureMessage });
        return;
      }
      response.status(404).json({ message: notFoundMessage });
    } catch (error) {
      response.status(500).json({ message: failureMessage, details: error.message });
    }
  });
}

/**
 * Creates the catalog router.
 *
 * @param {{ readJsonFile: (fileName: string) => Promise<any> }} jsonStore - JSON file store bound to the data directory.
 * @returns {import("express").Router} Router with catalog GET routes.
 */
function createCatalogRouter(jsonStore) {
  const router = express.Router();

  serveCatalogRead(router, "/products", {
    run: (request) => listProducts({ jsonStore, query: request.query }),
    failureMessage: "Unable to load products",
  });
  serveCatalogRead(router, "/products/:productId", {
    run: (request) => getProduct({ jsonStore, productId: request.params.productId }),
    failureMessage: "Unable to load product",
    notFoundMessage: "Product not found",
  });
  serveCatalogRead(router, "/categories", {
    run: () => listCategories({ jsonStore }),
    failureMessage: "Unable to load categories",
  });
  serveCatalogRead(router, "/showcases", {
    run: () => listShowcases({ jsonStore }),
    failureMessage: "Unable to load showcases",
  });
  serveCatalogRead(router, "/showcases/:showcaseId", {
    run: (request) => getShowcase({ jsonStore, showcaseId: request.params.showcaseId }),
    failureMessage: "Unable to load showcase",
    notFoundMessage: "Showcase not found",
  });
  serveCatalogRead(router, "/banners", {
    run: () => listBanners({ jsonStore }),
    failureMessage: "Unable to load banners",
  });
  serveCatalogRead(router, "/banners/:bannerId", {
    run: (request) => getBanner({ jsonStore, bannerId: request.params.bannerId }),
    failureMessage: "Unable to load banner",
    notFoundMessage: "Banner not found",
  });

  return router;
}

module.exports = { createCatalogRouter };
