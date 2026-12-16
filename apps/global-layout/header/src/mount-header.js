/**
 * Mount API of the header remote.
 * Role: Creates the react-header-mfe element inside a container and connects it to the host
 *   through props (header state) and callbacks (navigate, logout, notifications slot).
 * Not in this file: The element and its React view (src/header-element.js).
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
 *   onNotificationsSlot?: (slotElement: HTMLElement) => void,
 * }} props - Header state and host callbacks.
 * @returns {{ update: (nextState: object) => void, unmount: () => void }} Header handle.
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
