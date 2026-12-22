import React from "react";
import { createRoot } from "react-dom/client";
import { NotificationBellView } from "./NotificationBellView";
import { NotificationsPageView } from "./NotificationsPageView";
import "./styles.css";

/**
 * Mounts the notification bell dropdown into a DOM container element.
 *
 * Opening a link or "See all" publishes navigation:path-requested; the shell navigates.
 *
 * @param {HTMLElement} containerElement
 * @returns {() => void} Cleanup function
 */
export function mountNotificationBell(containerElement) {
  const root = createRoot(containerElement);
  root.render(<NotificationBellView />);

  return () => {
    root.unmount();
  };
}

/**
 * Mounts the notifications full page into a DOM container element.
 *
 * Opening a link publishes navigation:path-requested; the shell navigates.
 *
 * @param {HTMLElement} containerElement
 * @returns {() => void} Cleanup function
 */
export function mountNotificationsPage(containerElement) {
  const root = createRoot(containerElement);
  root.render(<NotificationsPageView />);

  return () => {
    root.unmount();
  };
}
