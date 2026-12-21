/**
 * Carries in-page messages between a shell and the remotes it mounts.
 * Role: The local half of the shell transport. On minimal/main each call returns an in-memory bus;
 *   remotes reach the shell's bus through the `transport` mount prop, so no window event is used.
 *   The mesh branch replaces this body with the shared Event Mesh client at the same path.
 * Not in this file: Server requests (src/createServerEvents.js) or iframe messages
 *   (src/createFrameMessageEvents.js).
 * Key dependencies: None.
 * See also: src/composeShellEvents.js; apps/ecommerce-shell/src/events/eventBus.js.
 */

const PAGE_TOPICS = new Set(["catalog", "community", "checkout"]);
const PAGE_CART_EVENTS = new Set([
  "item-add-requested",
  "item-update-requested",
  "item-remove-requested",
]);
// Only the account save intents travel in the page. account.update is a server request.
const PAGE_ACCOUNT_EVENTS = new Set(["profile-save-requested", "address-save-requested"]);

/**
 * Tells whether a contract is a remote-to-shell intent carried inside the page.
 *
 * @param {string} topic - Contract topic.
 * @param {string} event - Contract event.
 * @returns {boolean} True for catalog, community, and checkout contracts, cart line requests, and
 *   account save requests.
 */
function isPageContract(topic, event) {
  return (
    PAGE_TOPICS.has(topic) ||
    (topic === "cart" && PAGE_CART_EVENTS.has(event)) ||
    (topic === "account" && PAGE_ACCOUNT_EVENTS.has(event))
  );
}

/**
 * Creates one in-memory page bus.
 *
 * @returns {{
 *   publish: (message: { topic: string, event: string, payload?: object, scope?: string }) => void,
 *   subscribe: (topic: string, event: string, callback: (message: { payload?: unknown }) => void) => () => void,
 *   whenConnected: () => Promise<void>,
 * }} Page transport. A distributed-scope message has no page listener here and is dropped.
 * @sideEffects Calls subscribers synchronously. A subscriber that throws is logged and does not stop the others.
 */
function createPageEvents() {
  const subscribersByKey = new Map();

  return {
    publish({ topic, event, payload, scope }) {
      if (scope === "distributed") {
        return;
      }
      const subscribers = subscribersByKey.get(`${topic}.${event}`);
      if (!subscribers) {
        return;
      }
      for (const callback of [...subscribers]) {
        try {
          callback({ payload });
        } catch (error) {
          console.warn(`[page-events] ${topic}.${event} subscriber failed`, error);
        }
      }
    },
    subscribe(topic, event, callback) {
      const key = `${topic}.${event}`;
      let subscribers = subscribersByKey.get(key);
      if (!subscribers) {
        subscribers = new Set();
        subscribersByKey.set(key, subscribers);
      }
      subscribers.add(callback);
      return function unsubscribeFromPageEvent() {
        subscribers.delete(callback);
      };
    },
    whenConnected() {
      return Promise.resolve();
    },
  };
}

export { createPageEvents, isPageContract };
