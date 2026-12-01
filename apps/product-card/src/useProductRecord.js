/**
 * Product loading for one product card.
 * Role: Uses the provided product, or reads it by id, and ignores a reply that arrives after a
 *   newer load or after unmount.
 * Not in this file: Rendering and quantity state (src/product-card-component.js), live stock
 *   (src/useProductAvailability.js), or which channel carries the read (@shared/server-events).
 * Key dependencies: @shared/catalog-events requestProduct; @shared/server-events createServerEvents.
 * See also: src/product-card-component.js.
 */

import { onMounted, onUnmounted, ref } from "vue";
import { createServerEvents } from "@shared/server-events";
import { requestProduct } from "@shared/catalog-events";

/**
 * @param {{ request: Function } | null} transport - Host transport, if the host passed one.
 * @param {string} apiBaseUrl - Mock API base URL for the card's own transport.
 * @returns {{ request: Function }} Transport for the product read.
 */
function resolveReadTransport(transport, apiBaseUrl) {
  return transport || createServerEvents({ getApiBaseUrl: () => apiBaseUrl });
}

/**
 * @param {{ product: object | null, productId: string, apiBaseUrl: string, transport: { request: Function } | null }} props - Card props.
 * @returns {{ productData: import("vue").Ref<object | null>, isLoading: import("vue").Ref<boolean>, loadError: import("vue").Ref<{ code: string } | null>, loadProduct: () => Promise<void> }} Product state and a reload.
 * @sideEffects Sends the product read on mount and on each loadProduct call.
 */
export function useProductRecord(props) {
  const productData = ref(props.product || null);
  const isLoading = ref(false);
  const loadError = ref(null);
  let activeLoadId = 0;

  const loadProduct = async () => {
    activeLoadId += 1;
    const loadId = activeLoadId;

    if (props.product) {
      productData.value = props.product;
      isLoading.value = false;
      loadError.value = null;
      return;
    }

    if (!props.productId || (!props.apiBaseUrl && !props.transport)) {
      productData.value = null;
      return;
    }

    isLoading.value = true;
    loadError.value = null;

    const outcome = await requestProduct(
      resolveReadTransport(props.transport, props.apiBaseUrl),
      props.productId,
    );
    if (loadId !== activeLoadId) {
      return;
    }
    if (outcome.ok) {
      productData.value = outcome.product;
    } else {
      console.warn("loadProduct - error");
      console.warn(outcome);
      loadError.value = outcome;
      productData.value = null;
    }
    isLoading.value = false;
  };

  onMounted(loadProduct);
  onUnmounted(() => {
    activeLoadId += 1;
  });

  return { productData, isLoading, loadError, loadProduct };
}
