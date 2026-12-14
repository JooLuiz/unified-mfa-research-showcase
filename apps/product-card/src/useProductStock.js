/**
 * Vue composable that keeps a card's free stock and clamps its quantity to it.
 * Role: Exposes `available` and `isOutOfStock` for the product the card shows.
 * Not in this file: The shared stock connection (src/stockWatcher.js).
 * See also: src/product-card-component.js.
 */

import { computed, onUnmounted, ref, watch } from "vue";
import { watchProductStock } from "./stockWatcher";

/**
 * @param {() => string | null} getProductId - Reads the current product id.
 * @param {() => string} getApiBaseUrl - Reads the API base URL.
 * @param {import("vue").Ref<number>} quantityValue - Card quantity, lowered when stock drops.
 * @returns {{ available: import("vue").Ref<number | null>, isOutOfStock: import("vue").ComputedRef<boolean> }}
 */
function useProductStock(getProductId, getApiBaseUrl, quantityValue) {
  const available = ref(null);
  let stopWatching = null;

  const startWatching = (productId) => {
    stopWatching?.();
    stopWatching = null;
    available.value = null;
    if (!productId) {
      return;
    }
    stopWatching = watchProductStock(
      productId,
      (units) => {
        available.value = units;
        if (units > 0 && quantityValue.value > units) {
          quantityValue.value = units;
        }
      },
      getApiBaseUrl(),
    );
  };

  watch(getProductId, startWatching, { immediate: true });
  onUnmounted(() => stopWatching?.());

  const isOutOfStock = computed(() => available.value === 0);
  return { available, isOutOfStock };
}

export { useProductStock };
