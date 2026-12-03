/**
 * Subscribes to gateway frames and runs request/reply commands over the injected client.
 * Role: Resolves contract aliases to gateway topics, publishes a command, and routes its accept or
 *   reject reply back to the caller through one reply dispatcher per client.
 * Not in this file: Which command maps to which topic (src/eventEndpoints.js).
 * Key dependencies: The client passed to createServerEvents (publish, subscribe, whenConnected, close).
 * See also: src/createServerEvents.js.
 *   On main this file owns the EventSource connection registry; this branch's client keeps one
 *   connection, so only alias resolution and reply routing live here.
 *   The dispatcher holds one subscription per reply event, not one per request, so many requests
 *   in flight at once (a page of product cards) do not churn subscriptions.
 */

const COMMAND_TIMEOUT_MS = 15000;
const CONNECT_TIMEOUT_MS = 5000;
const NETWORK_ERROR_OUTCOME = Object.freeze({ ok: false, code: "network-error" });

/** @type {WeakMap<object, { pending: Map<string, object>, subscribedReplies: Set<string> }>} */
const dispatchersByClient = new WeakMap();

/**
 * Subscribes to one contract, through its gateway alias when one is declared.
 *
 * @param {{ client: { subscribe: Function }, frame?: { gatewayTopic: string, gatewayEvent: string }, topic: string, event: string, callback: (message: { payload?: object }) => void }} subscriptionInput
 * @returns {() => void} Removes the subscription.
 * @sideEffects Registers a client subscription.
 */
function subscribeToEventConnection({ client, frame, topic, event, callback }) {
  if (frame) {
    return client.subscribe(frame.gatewayTopic, frame.gatewayEvent, callback);
  }
  return client.subscribe(topic, event, callback);
}

/**
 * @param {object} client
 * @returns {{ pending: Map<string, object>, subscribedReplies: Set<string> }}
 */
function getDispatcher(client) {
  let dispatcher = dispatchersByClient.get(client);
  if (!dispatcher) {
    dispatcher = { pending: new Map(), subscribedReplies: new Set() };
    dispatchersByClient.set(client, dispatcher);
  }
  return dispatcher;
}

/**
 * @param {{ pending: Map<string, object> }} dispatcher
 * @param {string} requestId
 * @param {object} outcome
 * @returns {void}
 */
function settle(dispatcher, requestId, outcome) {
  const entry = dispatcher.pending.get(requestId);
  if (!entry) {
    return;
  }
  dispatcher.pending.delete(requestId);
  clearTimeout(entry.timeoutId);
  entry.resolve(outcome);
}

/**
 * Finds the request a reply answers: by requestId, or, for commands whose reply carries none,
 * the oldest pending request waiting on that same reply event.
 *
 * @returns {string | null} The pending requestId, or null when the reply is not for this tab.
 */
function findPendingRequestId(dispatcher, replyPayload, topic, event) {
  if (typeof replyPayload.requestId === "string" && dispatcher.pending.has(replyPayload.requestId)) {
    return replyPayload.requestId;
  }
  for (const [requestId, entry] of dispatcher.pending) {
    const waitsOnEvent = entry.command.acceptEvent === event || entry.command.rejectEvent === event;
    if (entry.command.matchRequestId === false && entry.command.publishTopic === topic && waitsOnEvent) {
      return requestId;
    }
  }
  return null;
}

/**
 * @param {{ toRejection?: (payload: object) => object }} command
 * @param {{ code?: string }} replyPayload
 * @returns {object} The command's reject outcome.
 */
function readRejection(command, replyPayload) {
  if (command.toRejection) {
    return command.toRejection(replyPayload);
  }
  return { ok: false, code: replyPayload.code || "request-failed" };
}

/**
 * Subscribes once per client to a reply event and routes each reply to its pending request.
 *
 * @sideEffects Registers a client subscription the first time this reply event is needed.
 */
function ensureReplySubscription(client, dispatcher, topic, event, accepted) {
  const replyKey = `${topic}:${event}`;
  if (dispatcher.subscribedReplies.has(replyKey)) {
    return;
  }
  dispatcher.subscribedReplies.add(replyKey);
  client.subscribe(topic, event, (message) => {
    const replyPayload = message.payload || {};
    const requestId = findPendingRequestId(dispatcher, replyPayload, topic, event);
    if (!requestId) {
      return;
    }
    const { command } = dispatcher.pending.get(requestId);
    const isAccept = accepted && command.acceptEvent === event;
    settle(
      dispatcher,
      requestId,
      isAccept ? command.toOutcome(replyPayload) : readRejection(command, replyPayload),
    );
  });
}

/**
 * Publishes one command and resolves with its reply outcome.
 *
 * @param {{ client: { publish: Function, subscribe: Function, whenConnected: Function }, command: object, payload: object }} requestInput
 * @returns {Promise<object>} Parsed outcome, the reject outcome, or the timeout outcome.
 * @throws {Error} When the client does not connect in time.
 * @sideEffects Publishes the optional beforePublish message and the command.
 */
async function requestReply({ client, command, payload }) {
  await client.whenConnected({ timeoutMs: CONNECT_TIMEOUT_MS });
  const dispatcher = getDispatcher(client);
  ensureReplySubscription(client, dispatcher, command.publishTopic, command.acceptEvent, true);
  if (command.rejectEvent) {
    ensureReplySubscription(client, dispatcher, command.publishTopic, command.rejectEvent, false);
  }
  const requestId = `cmd-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const outcomePromise = new Promise((resolve) => {
    const timeoutId = setTimeout(() => {
      settle(dispatcher, requestId, command.timeoutResult || { ok: false, code: "timeout" });
    }, COMMAND_TIMEOUT_MS);
    dispatcher.pending.set(requestId, { command, resolve, timeoutId });
  });
  if (command.beforePublish) {
    client.publish(command.beforePublish);
  }
  client.publish({
    topic: command.publishTopic,
    event: command.publishEvent,
    payload: command.toGatewayPayload(payload, requestId),
    scope: "distributed",
  });
  return outcomePromise;
}

/**
 * Closes the client and settles every request still waiting on it.
 * Closing drops the client's subscriptions and its gateway identity, so replies to those requests
 * can never arrive; they resolve with their network outcome instead of waiting for the timeout.
 *
 * @param {{ close: Function }} client
 * @returns {void}
 * @sideEffects Closes the client and clears its reply dispatcher.
 */
function closeServerConnection(client) {
  const dispatcher = dispatchersByClient.get(client);
  dispatchersByClient.delete(client);
  client.close();
  if (!dispatcher) {
    return;
  }
  [...dispatcher.pending.keys()].forEach((requestId) => {
    const { command } = dispatcher.pending.get(requestId);
    settle(dispatcher, requestId, command.networkResult ? command.networkResult() : NETWORK_ERROR_OUTCOME);
  });
}

export { closeServerConnection, requestReply, subscribeToEventConnection };
