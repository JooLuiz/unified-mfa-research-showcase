/**
 * Sign-in and current-user descriptors.
 * Role: Maps login and the current-user read onto server requests.
 * Not in this file: Profile writes (account:update in src/eventEndpoints.js) or session streams.
 * Key dependencies: src/createResourceRead.js; src/readResponse.js.
 * See also: src/eventEndpoints.js; @shared/session-events accountReads.
 */

import { createResourceRead } from "./createResourceRead.js";
import { readJsonOutcome } from "./readResponse.js";

const accountEndpoints = {
  "auth:login": {
    method: "POST",
    path() {
      return "/auth/login";
    },
    headers() {
      return { "Content-Type": "application/json" };
    },
    body(payload) {
      return { username: payload.username, password: payload.password };
    },
    async parse(response) {
      if (response.status === 401) {
        return { ok: false, code: "invalid-credentials" };
      }
      return readJsonOutcome(response, "session");
    },
  },
  "account:me": createResourceRead({
    key: "user",
    path() {
      return "/users/me";
    },
  }),
};

export { accountEndpoints };
