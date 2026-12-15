/**
 * Renders and manages the social media shell's persistent toast queue.
 * Role: Converts page-local notification requests into accessible, auto-dismissing toast elements.
 * Not in this file: Business outcome decisions, backend transport, or route-specific UI.
 *   Toasts that carry a link (server notifications) open it on click (src/notifications/serverInbox.js).
 * Key dependencies: src/notifications/notificationBus.js.
 * See also: src/notifications/notificationBus.js.
 */

import { subscribeToNotifications } from "./notificationBus";

const DEFAULT_DURATION_MS = 5000;

/**
 * Mounts the notification center in a persistent shell-level container.
 *
 * @param {HTMLElement} containerElement - Element that owns the rendered toast queue.
 * @param {{ onOpenLink?: (link: string, notificationId?: string) => void }} [options] - Handler for toasts with a link.
 * @returns {() => void} Function that clears pending timers, subscriptions, and rendered toasts.
 * @sideEffects Subscribes to notification events and mutates the supplied container.
 */
function mountNotificationCenter(containerElement, { onOpenLink } = {}) {
  const dismissalTimers = new Set();

  containerElement.className = "notification-center";
  containerElement.setAttribute("aria-live", "polite");
  containerElement.setAttribute("aria-atomic", "false");

  function dismissNotification(notificationElement, timerId) {
    if (timerId) {
      window.clearTimeout(timerId);
      dismissalTimers.delete(timerId);
    }
    notificationElement.remove();
  }

  const unsubscribe = subscribeToNotifications((notification) => {
    const notificationElement = document.createElement("section");
    notificationElement.className = `notification-toast notification-toast--${notification.type}`;
    notificationElement.setAttribute(
      "role",
      notification.type === "error" ? "alert" : "status",
    );

    const titleElement = document.createElement("strong");
    titleElement.textContent = notification.title;

    const messageElement = document.createElement("p");
    messageElement.textContent = notification.message;

    const dismissButton = document.createElement("button");
    dismissButton.type = "button";
    dismissButton.className = "notification-toast-dismiss";
    dismissButton.setAttribute("aria-label", `Dismiss ${notification.title}`);
    dismissButton.textContent = "Dismiss";

    notificationElement.append(titleElement, messageElement, dismissButton);
    containerElement.appendChild(notificationElement);

    let timerId = null;
    if (notification.link && typeof onOpenLink === "function") {
      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.className = "notification-toast-open";
      openButton.textContent = "Open";
      notificationElement.classList.add("notification-toast--clickable");
      notificationElement.insertBefore(openButton, dismissButton);
      notificationElement.addEventListener("click", (event) => {
        if (event.target === dismissButton) {
          return;
        }
        onOpenLink(notification.link, notification.notificationId);
        dismissNotification(notificationElement, timerId);
      });
    }

    const durationMs = notification.durationMs ?? DEFAULT_DURATION_MS;
    timerId = window.setTimeout(
      () => dismissNotification(notificationElement, timerId),
      durationMs,
    );
    dismissalTimers.add(timerId);
    dismissButton.addEventListener("click", () =>
      dismissNotification(notificationElement, timerId),
    );
  });

  return () => {
    unsubscribe();
    dismissalTimers.forEach((timerId) => window.clearTimeout(timerId));
    dismissalTimers.clear();
    containerElement.replaceChildren();
  };
}

export { mountNotificationCenter };
