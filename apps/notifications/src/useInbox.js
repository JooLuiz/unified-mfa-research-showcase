/**
 * React binding for the inbox store.
 * Role: Re-renders a component whenever the inbox changes.
 * Not in this file: Inbox state or network (src/inboxStore.js).
 * Key dependencies: React useSyncExternalStore.
 * See also: src/inboxStore.js.
 */

import { useSyncExternalStore } from "react";
import { getInboxSnapshot, subscribeToInbox } from "./inboxStore";

/**
 * Current inbox snapshot.
 *
 * @returns {{ items: object[], unreadCount: number, isActive: boolean }} Snapshot.
 */
function useInbox() {
  return useSyncExternalStore(subscribeToInbox, getInboxSnapshot);
}

export { useInbox };
