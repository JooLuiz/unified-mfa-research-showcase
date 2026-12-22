/**
 * Order loading composable for the order details MFE.
 * Role: Owns order-id parsing from the URL, the order read with stale-reply guarding, and the
 *   status action.
 * Not in this file: Rendering (src/OrderDetailsView.js), formatting (src/order-details-utils.js), or
 *   the session token (the host transport sends it).
 * Key dependencies: the host transport prop; @shared/order-status-events for the order read,
 *   status writes, and the live stream; @shared/notifications for the rejected-status toast,
 *   raised on the host transport.
 * See also: src/OrderDetailsView.js.
 */

import { onMounted, onUnmounted, ref, watch } from "vue";
import {
  requestAdminOrderStatusChange,
  requestOrder,
  requestOrderCancellation,
  subscribeToAdminOrderStatusChanged,
  subscribeToOrderStatusChanged,
} from "@shared/order-status-events";
import { createNotificationAdapter } from "@shared/notifications";

const ORDER_DETAILS_ROUTE_PREFIX = "/order-details/";

function readOrderIdFromPathname() {
  const pathName = window.location.pathname || "";
  if (!pathName.startsWith(ORDER_DETAILS_ROUTE_PREFIX)) {
    return "";
  }

  const rawOrderIdSegment = pathName.slice(ORDER_DETAILS_ROUTE_PREFIX.length);
  if (!rawOrderIdSegment || rawOrderIdSegment.includes("/")) {
    return "";
  }

  try {
    return decodeURIComponent(rawOrderIdSegment);
  } catch {
    return "";
  }
}

/**
 * Loads the order from props or the host transport and exposes the request state.
 *
 * @param {{ order: object | null, actor?: string, transport?: { request: Function, subscribe: Function, publish?: Function } }} props - Component props. transport is the host shell event interface and carries the session. A rejected status write, for either actor, raises an error toast on it.
 * @returns {{ orderData: import("vue").Ref<object | null>, isLoading: import("vue").Ref<boolean>, loadError: import("vue").Ref<{ code: string } | null>, isMissingOrderId: import("vue").Ref<boolean>, actor: string, applyStatusAction: (nextStatus: string) => Promise<void> }} Reactive order state and the status action.
 * @sideEffects Sends the order read on mount and prop changes. Subscribes to the shared order-status stream for this actor.
 */
function useOrderDetails(props) {
  const orderData = ref(props.order || null);
  const isLoading = ref(false);
  const loadError = ref(null);
  const isMissingOrderId = ref(false);
  let activeLoadId = 0;
  let unsubscribeFromStatus = null;

  const applyStatusAction = async (nextStatus) => {
    const currentOrder = orderData.value;
    if (!currentOrder?.id || !props.transport) {
      return;
    }
    const statusResult =
      props.actor === "admin"
        ? await requestAdminOrderStatusChange(props.transport, {
            orderId: currentOrder.id,
            status: nextStatus,
          })
        : await requestOrderCancellation(props.transport, {
            orderId: currentOrder.id,
          });
    if (statusResult.ok) {
      orderData.value = statusResult.order;
      return;
    }
    console.warn("applyStatusAction - rejected");
    console.warn(statusResult);
    if (typeof props.transport?.publish === "function") {
      createNotificationAdapter(props.transport).notify({
        type: "error",
        title: "Status change rejected",
        message: "That status change is not allowed.",
      });
    }
  };

  const loadOrder = async () => {
    activeLoadId += 1;
    const loadId = activeLoadId;

    if (props.order) {
      orderData.value = props.order;
      isLoading.value = false;
      loadError.value = null;
      isMissingOrderId.value = false;
      return;
    }

    if (!props.transport) {
      orderData.value = null;
      return;
    }

    const orderId = readOrderIdFromPathname();
    if (!orderId) {
      isMissingOrderId.value = true;
      orderData.value = null;
      isLoading.value = false;
      loadError.value = null;
      return;
    }

    isLoading.value = true;
    loadError.value = null;
    isMissingOrderId.value = false;

    const outcome = await requestOrder(props.transport, orderId);
    if (loadId !== activeLoadId) {
      return;
    }
    if (outcome.ok) {
      orderData.value = outcome.order;
    } else {
      console.warn("loadOrder - error");
      console.warn(outcome);
      loadError.value = outcome;
      orderData.value = null;
    }
    isLoading.value = false;
  };

  onMounted(() => {
    loadOrder();
    const subscribeToStatus =
      props.actor === "admin"
        ? subscribeToAdminOrderStatusChanged
        : subscribeToOrderStatusChanged;
    unsubscribeFromStatus = subscribeToStatus(({ orderId, status }) => {
      if (!orderData.value || orderData.value.id !== orderId) {
        return;
      }
      orderData.value = { ...orderData.value, status };
    });
  });
  onUnmounted(() => {
    if (unsubscribeFromStatus) {
      unsubscribeFromStatus();
      unsubscribeFromStatus = null;
    }
    activeLoadId += 1;
  });

  watch(
    () => [props.order, props.transport],
    () => {
      loadOrder();
    },
  );

  return {
    orderData,
    isLoading,
    loadError,
    isMissingOrderId,
    actor: props.actor === "admin" ? "admin" : "customer",
    applyStatusAction,
  };
}

export { useOrderDetails };
