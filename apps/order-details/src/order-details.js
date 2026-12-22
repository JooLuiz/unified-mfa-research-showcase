/**
 * Module Federation entry for the order details MFE.
 * Role: Exposes mountOrderDetails to host shells; view logic lives in OrderDetailsView and useOrderDetails.
 * Not in this file: Order loading, rendering, or formatting.
 * Key dependencies: Vue createApp API; src/styles.css.
 * See also: src/OrderDetailsView.js.
 */

import { createApp } from "vue";
import "./styles.css";
import { OrderDetailsComponent } from "./OrderDetailsView";

/**
 * Mounts the order details view into a host container.
 *
 * @param {HTMLElement} containerElement - Host-owned mount element.
 * @param {{ order?: object, apiBaseUrl?: string, actor?: string, transport?: { request: Function, publish: Function } }} props - Optional pre-loaded order, mock API base URL, viewer role, and host shell event interface. A rejected status write raises a toast on that interface.
 * @returns {() => void} Cleanup that unmounts the Vue app.
 */
export function mountOrderDetails(containerElement, props) {
  const orderDetailsApp = createApp(OrderDetailsComponent, {
    order: props.order,
    apiBaseUrl: props.apiBaseUrl,
    actor: props.actor,
    transport: props.transport,
  });
  orderDetailsApp.mount(containerElement);

  return () => {
    orderDetailsApp.unmount();
    containerElement.innerHTML = "";
  };
}
