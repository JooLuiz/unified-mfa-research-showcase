/**
 * Connection tickets for a shell's signed-in gateway connection.
 * Role: Keeps the next single-use ticket, hands it to the client when it (re)connects, fetches the
 *   one after it over the live connection, and opens a stored session from a guest connection.
 *   Requests sent while a stored session is opening wait for it, so a signed-in read never goes
 *   out on the guest connection.
 * Not in this file: Which mode the shell is in (@shared/shell-events createAuthSessionLifecycle) or
 *   the gateway side (apps/mock-data-service/src/inbound/serverRequestTable.js auth rows).
 * Key dependencies: The shell transport's request.
 * See also: apps/*-shell/src/events/eventBus.js; apps/*-shell/src/utils/authActions.js.
 *   Transport-only, so main has no file at this path: on main a signed-in tab sends its Bearer
 *   token with each HTTP request and gets SSE tickets from POST /auth/connection-ticket.
 */

const TICKET_REQUEST = Object.freeze({ topic: "auth", event: "connection-ticket" });

/**
 * @param {{ requestTicket: (message: object) => Promise<{ ok: boolean, ticket?: string, code?: string }> }} ticketInput
 *   - Sends auth:connection-ticket without waiting for a stored session to open.
 * @returns {{
 *   remember: (outcome: object) => void,
 *   canOpenTicketedConnection: () => boolean,
 *   takeForConnection: () => Promise<string>,
 *   openStoredSession: (authToken: string, settle: (outcome: object) => void) => Promise<void>,
 *   whenSessionSettled: () => Promise<void>,
 *   markDisconnected: () => void,
 *   onTicketMissing: (listener: () => void) => void,
 * }}
 */
function createConnectionTickets({ requestTicket }) {
  let cachedTicket = null;
  let ticketedConnectionOpen = false;
  let sessionOpening = null;
  let ticketMissingListener = () => {};

  function remember(outcome) {
    if (outcome?.ok && typeof outcome.ticket === "string" && outcome.ticket) {
      cachedTicket = outcome.ticket;
    }
  }

  function prefetchNextTicket() {
    void requestTicket({ ...TICKET_REQUEST, payload: {} }).then(remember);
  }

  /**
   * getConnectionTicket for the client. Each successful call also fetches the ticket the next
   * reconnect will need. With none left, the shell falls back to opening the session again.
   *
   * @returns {Promise<string>}
   * @throws {Error} When no ticket is cached.
   */
  async function takeForConnection() {
    if (!cachedTicket) {
      ticketedConnectionOpen = false;
      queueMicrotask(() => ticketMissingListener());
      throw new Error("missing connection ticket");
    }
    const ticket = cachedTicket;
    cachedTicket = null;
    ticketedConnectionOpen = true;
    queueMicrotask(prefetchNextTicket);
    return ticket;
  }

  /**
   * Exchanges a stored token for a ticket over the guest connection, then lets the shell switch to
   * the ticketed connection before any waiting request is released.
   *
   * @param {string} authToken
   * @param {(outcome: { ok: boolean, code?: string }) => void} settle - Runs before waiting requests resume.
   * @returns {Promise<void>}
   */
  function openStoredSession(authToken, settle) {
    const opening = requestTicket({ ...TICKET_REQUEST, payload: { authToken } })
      .then((outcome) => {
        remember(outcome);
        settle(outcome);
      })
      .finally(() => {
        if (sessionOpening === opening) {
          sessionOpening = null;
        }
      });
    sessionOpening = opening;
    return opening;
  }

  async function whenSessionSettled() {
    if (sessionOpening) {
      await sessionOpening.catch(() => {});
    }
  }

  return {
    remember,
    canOpenTicketedConnection: () => Boolean(cachedTicket) || ticketedConnectionOpen,
    takeForConnection,
    openStoredSession,
    whenSessionSettled,
    markDisconnected() {
      ticketedConnectionOpen = false;
    },
    onTicketMissing(listener) {
      ticketMissingListener = listener;
    },
  };
}

export { createConnectionTickets };
