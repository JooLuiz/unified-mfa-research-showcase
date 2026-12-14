/**
 * Live order status for the order details MFE.
 * Role: Follows order.status-changed on the private `orders` SSE channel and applies it to the
 *   shown order; after a reconnect it reloads the order, since events sent while offline are lost.
 * Not in this file: The first load (src/useOrderDetails.js) or the status buttons.
 * Key dependencies: Mock data service GET /api/events?channels=orders&token=...
 * See also: src/useOrderDetails.js.
 */

import { onUnmounted, watch } from "vue";

/**
 * Keeps orderData.status in sync with the server.
 *
 * @param {{ apiBaseUrl: string, authToken: string }} props - Component props.
 * @param {import("vue").Ref<object | null>} orderData - Shown order.
 * @param {() => Promise<void>} reloadOrder - Reloads the order from the API.
 * @sideEffects Opens an EventSource while an order is shown; closes it on unmount.
 */
function useOrderStatusLive(props, orderData, reloadOrder) {
  let eventSource = null;
  let hasOpenedOnce = false;

  const close = () => {
    eventSource?.close();
    eventSource = null;
    hasOpenedOnce = false;
  };

  const open = () => {
    close();
    if (!props.apiBaseUrl || !props.authToken) {
      return;
    }
    const token = encodeURIComponent(props.authToken);
    eventSource = new EventSource(`${props.apiBaseUrl}/events?channels=orders&token=${token}`);
    eventSource.addEventListener("open", () => {
      if (hasOpenedOnce) {
        void reloadOrder();
      }
      hasOpenedOnce = true;
    });
    eventSource.addEventListener("order.status-changed", (event) => {
      const { orderId, status, statusUpdatedAt } = JSON.parse(event.data);
      if (orderData.value && orderData.value.id === orderId) {
        orderData.value = { ...orderData.value, status, statusUpdatedAt };
      }
    });
  };

  watch(
    () => [props.apiBaseUrl, props.authToken],
    open,
    { immediate: true },
  );
  onUnmounted(close);
}

export { useOrderStatusLive };
