/**
 * Sign-in and current-user descriptors.
 * Role: Maps login, the connection ticket, and the current-user read onto server requests. The
 *   login reply carries the first connection ticket; auth:connection-ticket issues the next one,
 *   from a stored token on a guest connection or from the ticketed connection itself.
 * Not in this file: Profile writes (account:update in src/eventEndpoints.js) or session streams.
 * Key dependencies: src/createResourceRead.js.
 * See also: src/eventEndpoints.js; @shared/session-events accountReads.
 */

import { createResourceRead, createServerRequest } from "./createResourceRead.js";

const accountEndpoints = {
  "auth:login": createServerRequest("auth:login", {
    fields: ["username", "password"],
    toOutcome(payload) {
      return { ok: true, session: payload.session, ticket: payload.ticket };
    },
  }),
  "auth:connection-ticket": createServerRequest("auth:connection-ticket", {
    fields: ["authToken"],
    toOutcome(payload) {
      return { ok: true, ticket: payload.ticket };
    },
  }),
  "account:me": createResourceRead({ request: "account:me", key: "user" }),
};

export { accountEndpoints };
