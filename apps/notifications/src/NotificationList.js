/**
 * List of notification items used by the bell and the page.
 * Role: Renders items; a click opens the link (marking the item read), and unread items get a "Mark read" button.
 * Not in this file: Data loading (src/inboxStore.js) or layout around the list.
 * Key dependencies: React; src/inboxStore.js.
 * See also: src/notification-bell.js, src/notifications-page.js.
 */

import React from "react";
import { markNotificationRead } from "./inboxStore";

function formatTime(isoDate) {
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

/**
 * @param {{ items: object[], onOpenLink?: (link: string) => void, emptyText?: string }} props
 */
function NotificationList({ items, onOpenLink, emptyText = "No notifications yet." }) {
  if (items.length === 0) {
    return <p className="notifications-empty">{emptyText}</p>;
  }

  const openItem = (item) => {
    void markNotificationRead(item.id);
    if (item.link && typeof onOpenLink === "function") {
      onOpenLink(item.link);
    }
  };

  return (
    <ul className="notifications-list">
      {items.map((item) => (
        <li
          key={item.id}
          className={`notifications-item${item.read ? "" : " notifications-item--unread"}`}
        >
          <button type="button" className="notifications-item-open" onClick={() => openItem(item)}>
            <strong>{item.title}</strong>
            <span>{item.message}</span>
            <small>{formatTime(item.createdAt)}</small>
          </button>
          {!item.read && (
            <button
              type="button"
              className="notifications-mark-read"
              aria-label={`Mark ${item.title} as read`}
              onClick={() => void markNotificationRead(item.id)}
            >
              Mark read
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export { NotificationList };
