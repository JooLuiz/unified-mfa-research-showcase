/**
 * Full notifications page (/notifications in each shell).
 * Role: Lists every item of the inbox with "Mark all read".
 * Not in this file: Inbox state (src/inboxStore.js) or the bell (src/notification-bell.js).
 * Key dependencies: React; src/useInbox.js; src/NotificationList.js.
 * See also: src/notification-bell.js.
 */

import React from "react";
import { createRoot } from "react-dom/client";
import { markAllNotificationsRead } from "./inboxStore";
import { NotificationList } from "./NotificationList";
import { useInbox } from "./useInbox";
import "./styles.css";

function NotificationsPage({ onOpenLink }) {
  const { items, unreadCount, isActive } = useInbox();

  if (!isActive) {
    return <p className="notifications-empty">Log in to see your notifications.</p>;
  }

  return (
    <section className="notifications-page">
      <header className="notifications-page-header">
        <h2>Notifications</h2>
        <span>{unreadCount} unread</span>
        <button
          type="button"
          className="notifications-link-button"
          disabled={unreadCount === 0}
          onClick={() => void markAllNotificationsRead()}
        >
          Mark all read
        </button>
      </header>
      <NotificationList items={items} onOpenLink={onOpenLink} />
    </section>
  );
}

/**
 * Mounts the page.
 *
 * @param {HTMLElement} containerElement - Mount point.
 * @param {{ onOpenLink: (link: string) => void }} props - Shell navigation callback.
 * @returns {() => void} Unmount function.
 */
function mountNotificationsPage(containerElement, props) {
  const root = createRoot(containerElement);
  root.render(<NotificationsPage onOpenLink={props.onOpenLink} />);
  return () => root.unmount();
}

export { mountNotificationsPage };
