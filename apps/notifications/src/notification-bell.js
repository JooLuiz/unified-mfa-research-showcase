/**
 * Notification bell for the shell headers.
 * Role: Shows the unread counter and a dropdown with the latest items; closes on outside click.
 * Not in this file: Inbox state (src/inboxStore.js) or the full list page (src/notifications-page.js).
 * Key dependencies: React; src/useInbox.js; src/NotificationList.js.
 * See also: src/notifications-page.js.
 */

import React from "react";
import { createRoot } from "react-dom/client";
import { markAllNotificationsRead } from "./inboxStore";
import { NotificationList } from "./NotificationList";
import { useInbox } from "./useInbox";
import "./styles.css";

const DROPDOWN_ITEM_LIMIT = 5;

function NotificationBell({ onOpenLink }) {
  const { items, unreadCount } = useInbox();
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef(null);

  React.useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  const openLink = (link) => {
    setIsOpen(false);
    onOpenLink?.(link);
  };

  return (
    <div className="notifications-bell" ref={containerRef}>
      <button
        type="button"
        className="notifications-bell-button"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && <span className="notifications-badge">{unreadCount}</span>}
      </button>
      {isOpen && (
        <div className="notifications-dropdown" role="dialog" aria-label="Notifications">
          <div className="notifications-dropdown-header">
            <strong>Notifications</strong>
            <button
              type="button"
              className="notifications-link-button"
              disabled={unreadCount === 0}
              onClick={() => void markAllNotificationsRead()}
            >
              Mark all read
            </button>
          </div>
          <NotificationList items={items.slice(0, DROPDOWN_ITEM_LIMIT)} onOpenLink={openLink} />
          <button
            type="button"
            className="notifications-see-all"
            onClick={() => openLink("/notifications")}
          >
            See all
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Mounts the bell.
 *
 * @param {HTMLElement} containerElement - Mount point.
 * @param {{ onOpenLink: (link: string) => void }} props - Shell navigation callback.
 * @returns {() => void} Unmount function.
 */
function mountNotificationBell(containerElement, props) {
  const root = createRoot(containerElement);
  root.render(<NotificationBell onOpenLink={props.onOpenLink} />);
  return () => root.unmount();
}

export { mountNotificationBell };
