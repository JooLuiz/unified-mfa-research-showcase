/**
 * Mount API of the header remote.
 * Role: Creates the react-header-mfe element inside a container and connects it to the host
 *   through props (header state) and callbacks (navigate, logout, notifications slot).
 * Not in this file: The element and its React view (src/header-element.js).
 * Key dependencies: src/header-element.js registerHeaderElement.
 * See also: apps/*-shell/src/utils/mountActions.js (the hosts).
 * Note: Exists only on minimal/main, where the header talks back through mount callbacks instead of
 *   element CustomEvents.
 */

import { registerHeaderElement } from "./header-element";

/**
 * Mounts the header.
 *
 * @param {HTMLElement} containerElement - Where the header goes.
 * @param {{
 *   state: { appType: string, totalPrice: number, itemCount: number,
 *     isAuthenticated: boolean, currentUserName: string },
 *   onNavigate?: (path: string) => void,
 *   onLogout?: () => void,
 *   onNotificationsSlot?: (slotElement: HTMLElement | null) => void,
 * }} props - Header state and host callbacks.
 * @returns {{ update: (nextState: object) => void, unmount: () => void }} Header handle.
 * @sideEffects Registers the custom element and appends it to containerElement.
 */
export function mountHeader(containerElement, props = {}) {
  registerHeaderElement();
  const headerElement = document.createElement("react-header-mfe");
  headerElement.hostCallbacks = {
    onNavigate: props.onNavigate,
    onLogout: props.onLogout,
    onNotificationsSlot: props.onNotificationsSlot,
  };
  headerElement.state = props.state;
  containerElement.appendChild(headerElement);

  return {
    update(nextState) {
      headerElement.state = { ...headerElement.state, ...nextState };
    },
    unmount() {
      headerElement.remove();
    },
  };
}
