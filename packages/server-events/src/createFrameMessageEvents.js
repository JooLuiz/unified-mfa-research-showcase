/**
 * Creates the transport used by iframe-bridge inside a framed document.
 * Role: Iframe-bridge transport over the shared Event Mesh client. The gateway routes each channel
 *   message to the tab that registered it (apps/mock-data-service/src/inbound/iframeBridgeHandler.js).
 *   main has a window postMessage body at this same path; mesh branches use no postMessage
 *   (see .claude/rules/communication-methods-restrictions-on-mesh-branches.md).
 * Not in this file: Bridge operations (packages/iframe-bridge/src/createIframeBridge.js), iframe DOM
 *   mounting, or mesh configuration (the framed app owns configureMesh).
 * Key dependencies: @event-mesh/core/mesh singleton.
 * See also: src/createPageEvents.js; packages/iframe-bridge/src/createIframeBridge.js.
 */

import mesh from "@event-mesh/core/mesh";

/**
 * Creates the iframe-bridge transport for one framed document.
 *
 * @returns {{
 *   publish: (message: { topic: string, event: string, payload?: object, scope?: string }) => void,
 *   subscribe: (topic: string, event: string, callback: (message: { payload?: unknown }) => void) => () => void,
 * }} Iframe transport over the shared mesh client.
 * @sideEffects Publishes and subscribes on the shared Event Mesh client.
 */
function createFrameMessageEvents() {
  return {
    publish(message) {
      mesh.publish(message);
    },
    subscribe(topic, event, callback) {
      return mesh.subscribe(topic, event, callback);
    },
  };
}

export { createFrameMessageEvents };
