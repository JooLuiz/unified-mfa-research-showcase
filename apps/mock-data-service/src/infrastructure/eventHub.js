/**
 * Server-sent events hub for the mock data service.
 * Role: Keeps open SSE connections and delivers named events to the clients subscribed to a channel.
 * Not in this file: HTTP route parsing and auth checks (src/routes/eventRoutes.js) or session state.
 * Key dependencies: None (works with any Node/Express response object).
 * See also: src/infrastructure/sessionRegistry.js.
 */

const HEARTBEAT_INTERVAL_MS = 25000;

/**
 * Formats one SSE frame.
 *
 * @param {string} event - Event name.
 * @param {unknown} data - JSON-serializable payload.
 * @returns {string} SSE frame text.
 */
function formatFrame(event, data) {
  return `event: ${event}\ndata: ${JSON.stringify(data ?? null)}\n\n`;
}

/**
 * Creates an event hub.
 *
 * @param {{ heartbeatIntervalMs?: number }} [options] - Heartbeat override for tests (0 disables it).
 * @returns {object} Hub API.
 */
function createEventHub({ heartbeatIntervalMs = HEARTBEAT_INTERVAL_MS } = {}) {
  const clients = new Set();

  /**
   * Opens an SSE connection on the response and registers it.
   *
   * @param {{ response: object, userId?: string|null, role?: string|null, token?: string|null, channels: string[] }} options
   * @returns {object} The registered client.
   */
  function addClient({ response, userId = null, role = null, token = null, channels }) {
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    const client = { response, userId, role, token, channels: new Set(channels) };
    clients.add(client);
    response.write(formatFrame("ready", { channels }));

    if (heartbeatIntervalMs > 0) {
      client.heartbeat = setInterval(() => response.write(": ping\n\n"), heartbeatIntervalMs);
    }
    response.on("close", () => removeClient(client));
    return client;
  }

  /**
   * Unregisters a client and stops its heartbeat.
   *
   * @param {object} client - Client returned by addClient.
   */
  function removeClient(client) {
    clearInterval(client.heartbeat);
    clients.delete(client);
  }

  /**
   * Sends an event to every client on the channel, optionally narrowed to a user or a role.
   *
   * @param {{ channel: string, event: string, data?: unknown, userId?: string, role?: string }} message
   * @returns {number} How many clients received the event.
   */
  function publish({ channel, event, data, userId, role }) {
    let deliveredCount = 0;
    for (const client of clients) {
      const onChannel = client.channels.has(channel);
      const matchesUser = !userId || client.userId === userId;
      const matchesRole = !role || client.role === role;
      if (onChannel && matchesUser && matchesRole) {
        client.response.write(formatFrame(event, data));
        deliveredCount += 1;
      }
    }
    return deliveredCount;
  }

  /**
   * Sends a final event to every token-bearing connection of a user and closes them.
   * Matches by user, so connections whose token predates a server restart are closed too.
   *
   * @param {string} userId - User whose connections end.
   * @param {{ event: string, data?: unknown }} finalMessage - Event sent before closing.
   * @returns {number} How many connections were closed.
   */
  function closeClientsForUser(userId, { event, data }) {
    let closedCount = 0;
    for (const client of [...clients]) {
      if (client.token && client.userId === userId) {
        client.response.write(formatFrame(event, data));
        client.response.end();
        removeClient(client);
        closedCount += 1;
      }
    }
    return closedCount;
  }

  /**
   * Counts the open connections.
   *
   * @returns {number} Open client count.
   */
  function countClients() {
    return clients.size;
  }

  return { addClient, publish, closeClientsForUser, countClients };
}

module.exports = { createEventHub, formatFrame };
