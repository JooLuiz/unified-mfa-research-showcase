/**
 * Root view component for the order details MFE.
 * Role: Selects the loading/missing/error/loaded state, composes the order fragments, and runs status actions.
 * Not in this file: Order loading (src/useOrderDetails.js), fragment markup (src/order-details-renderers.js),
 *   or mounting (src/order-details.js).
 * Key dependencies: Vue h() rendering API.
 * See also: src/order-details.js.
 */

import { h, ref, watch } from "vue";
import { useOrderDetails } from "./useOrderDetails";
import { useOrderStatusLive } from "./useOrderStatusLive";
import { changeOrderStatus } from "./orderStatusActions";
import { renderStatusPanel } from "./order-status-renderers";
import {
  renderItemsTable,
  renderOrderHeader,
  renderOrderMeta,
  renderShippingAddress,
  renderTotalsSection,
} from "./order-details-renderers";

/**
 * Order details component.
 * Props: order (optional pre-loaded order), apiBaseUrl, orderId (falls back to the URL),
 *   authToken (the host shell's token), and viewerRole ("customer" | "admin").
 * Renders: loading, missing-id, error, not-found, or the full order details section.
 */
const OrderDetailsComponent = {
  props: {
    order: {
      type: Object,
      default: null,
    },
    apiBaseUrl: {
      type: String,
      default: "",
    },
    orderId: {
      type: String,
      default: "",
    },
    authToken: {
      type: String,
      default: "",
    },
    viewerRole: {
      type: String,
      default: "customer",
    },
  },
  setup(props) {
    const { orderData, isLoading, loadError, isMissingOrderId, reloadOrder } =
      useOrderDetails(props);
    useOrderStatusLive(props, orderData, reloadOrder);

    const pendingStatus = ref("");
    const statusError = ref("");
    watch(
      () => orderData.value?.status,
      () => {
        statusError.value = "";
      },
    );

    const onAction = async (nextStatus) => {
      const orderId = orderData.value?.id;
      if (!orderId || pendingStatus.value) {
        return;
      }
      pendingStatus.value = nextStatus;
      statusError.value = "";
      try {
        const updatedOrder = await changeOrderStatus(
          props.apiBaseUrl,
          props.authToken,
          orderId,
          nextStatus,
        );
        if (orderData.value?.id === updatedOrder.id) {
          orderData.value = { ...orderData.value, ...updatedOrder };
        }
      } catch (error) {
        statusError.value = error.message;
      } finally {
        pendingStatus.value = "";
      }
    };

    return () => {
      if (isLoading.value && !orderData.value) {
        return h(
          "section",
          { class: "order-details-empty" },
          "Loading order...",
        );
      }

      if (isMissingOrderId.value) {
        return h(
          "section",
          { class: "order-details-empty" },
          "No order id was provided.",
        );
      }

      if (loadError.value) {
        return h(
          "section",
          { class: "order-details-empty" },
          "Unable to load order details.",
        );
      }

      const order = orderData.value;
      if (!order) {
        return h(
          "section",
          { class: "order-details-empty" },
          "Order not found.",
        );
      }

      const orderItems = Array.isArray(order.items) ? order.items : [];

      return h("section", { class: "order-details-shell" }, [
        renderOrderHeader(order),
        renderStatusPanel(order, {
          viewerRole: props.viewerRole,
          pendingStatus: pendingStatus.value,
          errorMessage: statusError.value,
          onAction,
        }),
        renderOrderMeta(order, orderItems.length),
        orderItems.length > 0 ? renderItemsTable(orderItems) : null,
        renderTotalsSection(order),
        renderShippingAddress(order.shippingAddress),
      ]);
    };
  },
};

export { OrderDetailsComponent };
