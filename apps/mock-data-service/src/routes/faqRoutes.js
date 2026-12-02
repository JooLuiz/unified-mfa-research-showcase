/**
 * Serves FAQ submission routes for the mock data service.
 * Role: Handles POST /faq, mounted at /api.
 * Not in this file: Token helpers (src/domain/auth.js) or the submission use case (src/domain/submitFaqAnswer.js).
 * Key dependencies: faq-answers.json via the JSON store (created on first submission).
 * See also: src/server.js.
 */

const express = require("express");
const { resolveAuthenticatedUserId } = require("../domain/auth");
const { submitFaqAnswer } = require("../domain/submitFaqAnswer");

/**
 * Creates the FAQ router.
 *
 * @param {{ readJsonFileWithDefault: (fileName: string, defaultValue: any) => Promise<any>, writeJsonFile: (fileName: string, data: any) => Promise<void> }} jsonStore - JSON file store bound to the data directory.
 * @returns {import("express").Router} Router with the /faq route.
 */
function createFaqRouter(jsonStore) {
  const router = express.Router();

  router.post("/faq", async (request, response) => {
    try {
      const sessionRevocations = await jsonStore.readJsonFileWithDefault("sessionRevocations.json", []);
      const userIdFromToken = resolveAuthenticatedUserId(request.headers.authorization, sessionRevocations);
      const submitResult = await submitFaqAnswer({
        jsonStore,
        userId: userIdFromToken,
        payload: request.body,
      });
      if (!submitResult.ok) {
        response.status(400).json({
          message: "Name, email, and question are required",
        });
        return;
      }

      response.status(201).json(submitResult.result);
    } catch (error) {
      response.status(500).json({
        message: "Unable to save FAQ answer",
        details: error.message,
      });
    }
  });

  return router;
}

module.exports = { createFaqRouter };
