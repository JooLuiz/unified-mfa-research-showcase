/**
 * Serves stock routes for the mock data service.
 * Role: Exposes free stock and per-owner reservations, mounted at /api, and publishes stock.changed.
 * Not in this file: Reservation math (src/domain/stockLedger.js) or the SSE connection (src/infrastructure/eventHub.js).
 * Key dependencies: the stock ledger, the event hub, and the session registry.
 * See also: src/routes/orderRoutes.js (commits reservations into orders).
 */

const express = require("express");
const { extractUserIdFromToken } = require("../domain/auth");
const { INSUFFICIENT_STOCK } = require("../domain/stockLedger");
const { buildSessionRevokedBody } = require("../infrastructure/requireActiveSession");

/** Owner marker for a request whose token belongs to a revoked session. */
const REVOKED_OWNER = Symbol("revoked-session");

/**
 * Resolves who owns a reservation: the logged-in user, or the visitor session.
 * A token of a revoked session never falls back to the visitor (it would leave the reservation stuck).
 *
 * @param {import("express").Request} request - Incoming request.
 * @param {object} sessionRegistry - Session registry.
 * @returns {string | symbol | null} Owner key, REVOKED_OWNER, or null when neither is present.
 */
function resolveStockOwner(request, sessionRegistry) {
  const authorization = request.headers.authorization;
  const userId = extractUserIdFromToken(authorization);
  if (userId) {
    return sessionRegistry.isSessionActive(authorization) ? userId : REVOKED_OWNER;
  }
  const sessionId = request.body?.sessionId;
  return typeof sessionId === "string" && sessionId ? `visitor:${sessionId}` : null;
}

/**
 * Publishes the current free stock of each product on the public stock channel.
 *
 * @param {object} eventHub - Event hub.
 * @param {object} stockLedger - Stock ledger.
 * @param {string[]} productIds - Products whose stock changed.
 */
function publishStockChanges(eventHub, stockLedger, productIds) {
  for (const productId of productIds) {
    eventHub.publish({
      channel: "stock",
      event: "stock.changed",
      data: { productId, available: stockLedger.available(productId) },
    });
  }
}

/**
 * Creates the stock router.
 *
 * @param {{ stockLedger: object, eventHub: object, sessionRegistry: object }} dependencies
 * @returns {import("express").Router} Router with the stock routes.
 */
function createStockRouter({ stockLedger, eventHub, sessionRegistry }) {
  const router = express.Router();

  /** GET /stock?productIds=a,b. Auth: none. Output: { items: [{ productId, available }] }. */
  router.get("/stock", (request, response) => {
    const rawIds = typeof request.query.productIds === "string" ? request.query.productIds : "";
    const productIds = rawIds.split(",").map((id) => id.trim()).filter(Boolean);
    const items = productIds.map((productId) => ({
      productId,
      available: stockLedger.available(productId),
    }));
    response.json({ items });
  });

  /**
   * PUT /stock/reservations/:productId. Auth: Bearer token, or a visitor sessionId in the body.
   * Input: { quantity, sessionId? }. Output: { productId, reserved, available } or 409 { available }.
   */
  router.put("/stock/reservations/:productId", (request, response) => {
    const owner = resolveStockOwner(request, sessionRegistry);
    if (owner === REVOKED_OWNER) {
      response.status(401).json(buildSessionRevokedBody());
      return;
    }
    if (!owner) {
      response.status(401).json({ message: "A login or a visitor sessionId is required" });
      return;
    }
    const { productId } = request.params;
    try {
      stockLedger.setReservation(owner, productId, request.body?.quantity);
    } catch (error) {
      if (error.code === INSUFFICIENT_STOCK) {
        response.status(409).json({ message: "Not enough stock", productId, available: error.available });
        return;
      }
      throw error;
    }
    publishStockChanges(eventHub, stockLedger, [productId]);
    response.json({
      productId,
      reserved: stockLedger.reservedBy(owner, productId),
      available: stockLedger.available(productId),
    });
  });

  /** POST /stock/reservations/claim. Auth: Bearer token. Input: { sessionId }. Moves visitor reservations to the user. */
  router.post("/stock/reservations/claim", (request, response) => {
    const authorization = request.headers.authorization;
    const userId = extractUserIdFromToken(authorization);
    const sessionId = request.body?.sessionId;
    if (!userId || !sessionRegistry.isSessionActive(authorization)) {
      response.status(401).json({ message: "Missing or invalid token" });
      return;
    }
    if (typeof sessionId !== "string" || !sessionId) {
      response.status(400).json({ message: "sessionId is required" });
      return;
    }
    const productIds = stockLedger.transferReservations(`visitor:${sessionId}`, userId);
    response.json({ claimed: productIds });
  });

  return router;
}

module.exports = { createStockRouter, publishStockChanges };
