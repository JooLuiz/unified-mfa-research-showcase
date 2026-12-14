/**
 * VNode render helpers for the order status panel.
 * Role: Renders the status badge, the action buttons the viewer may use, and the last error.
 * Not in this file: The action table or the HTTP call (src/orderStatusActions.js).
 * Key dependencies: Vue h() rendering API.
 * See also: src/OrderDetailsView.js.
 */

import { h } from "vue";
import { actionsFor, statusLabel } from "./orderStatusActions";

/**
 * Renders the status panel.
 *
 * @param {{ status?: string }} order - Shown order.
 * @param {{ viewerRole: string, pendingStatus: string, errorMessage: string, onAction: (nextStatus: string) => void }} options
 * @returns {import("vue").VNode} Status panel.
 */
function renderStatusPanel(order, { viewerRole, pendingStatus, errorMessage, onAction }) {
  const status = order.status || "placed";
  const actions = actionsFor(status, viewerRole);

  return h("div", { class: "order-details-status-panel" }, [
    h("span", { class: `order-status-badge is-${status}` }, statusLabel(status)),
    actions.length > 0
      ? h(
          "div",
          { class: "order-status-actions" },
          actions.map((action) =>
            h(
              "button",
              {
                type: "button",
                class: "order-status-action",
                "data-action-id": action.id,
                disabled: Boolean(pendingStatus),
                onClick: () => onAction(action.nextStatus),
              },
              pendingStatus === action.nextStatus ? "Saving..." : action.label,
            ),
          ),
        )
      : null,
    errorMessage ? h("p", { class: "order-status-error", role: "alert" }, errorMessage) : null,
  ]);
}

export { renderStatusPanel };
