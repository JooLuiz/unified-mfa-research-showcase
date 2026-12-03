/**
 * Social shell commands that are not shared with other shells.
 * Role: Maps post creation and the posts CSV export. Likes and session stay in the shared endpoint map.
 * Not in this file: Post-like commands (packages/server-events/src/eventEndpoints.js).
 * Key dependencies: @shared/server-events.
 * See also: src/events/eventBus.js; apps/mock-data-service/src/inbound/exportRequestHandler.js.
 *   On main these are HTTP routes; this branch publishes gateway commands, and the export's
 *   completed reply carries the CSV text.
 */

import { createServerRequest, downloadCsvFile } from "@shared/server-events";

const POSTS_EXPORT_FILE_NAME = "my-posts.csv";

/**
 * @returns {{ requests: object }} Shell endpoint map.
 */
function createSocialEndpoints() {
  return {
    requests: {
      "community-posts:create": createServerRequest("community-posts:create", {
        fields: ["post"],
        rejectWithoutAuth: true,
        missingAuthResult: { ok: false },
        networkResult() {
          return { ok: false };
        },
        toOutcome(payload) {
          return { ok: true, post: payload.post };
        },
      }),
      "exports:csv": {
        publishTopic: "exports",
        publishEvent: "requested",
        acceptEvent: "completed",
        rejectEvent: "failed",
        toGatewayPayload(payload, requestId) {
          return { requestId, kind: payload.kind };
        },
        toOutcome(payload) {
          return payload.code
            ? { ok: false, code: payload.code }
            : { ok: true, jobId: payload.jobId, csvText: payload.csvText ?? null };
        },
        async afterAccept(outcome) {
          if (!outcome.jobId || typeof document === "undefined") {
            return;
          }
          await downloadCsvFile(outcome.csvText, POSTS_EXPORT_FILE_NAME);
        },
      },
    },
  };
}

export { createSocialEndpoints };
