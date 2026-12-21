/**
 * Product card Vue component for catalog browsing and explicit action intents.
 * Role: Renders a product card and publishes catalog.product-open-requested or cart.item-add-requested to the host shell.
 * Not in this file: The shell transport (@shared/server-events) or cart state ownership.
 * Key dependencies: @shared/catalog-events, published on the shell transport passed as the `transport` prop;
 *   src/useProductRecord.js (the product read, through the same transport when given); @shared/stock-events (via useProductAvailability).
 * See also: src/product-card.js; src/useProductAvailability.js; src/useProductRecord.js.
 */

import { computed, h, ref, watch } from "vue";
import { createCatalogEvents } from "@shared/catalog-events";
import { useProductAvailability } from "./useProductAvailability";
import { useProductRecord } from "./useProductRecord";

const normalizeQuantity = (nextQuantity) => {
  const parsedQuantity = Number(nextQuantity);
  if (!Number.isFinite(parsedQuantity) || parsedQuantity < 1) {
    return 1;
  }
  return Math.floor(parsedQuantity);
};

export const ProductCardComponent = {
  props: {
    product: {
      type: Object,
      default: null,
    },
    productId: {
      type: String,
      default: "",
    },
    apiBaseUrl: {
      type: String,
      default: "",
    },
    transport: {
      type: Object,
      default: null,
    },
    defaultQuantity: {
      type: Number,
      default: 1,
    },
    actionLabel: {
      type: String,
      default: "Add to Cart",
    },
    actionIntent: {
      type: String,
      default: "add-to-cart",
    },
    hideQuantity: {
      type: Boolean,
      default: false,
    },
    variant: {
      type: String,
      default: "default",
    },
    onProductClick: Function,
    onAddToCart: Function,
  },
  setup(props) {
    const quantityValue = ref(normalizeQuantity(props.defaultQuantity));
    const { productData, isLoading, loadError, loadProduct } = useProductRecord(props);

    const { availableCount } = useProductAvailability({
      productRef: productData,
      getApiBaseUrl: () => props.apiBaseUrl,
      quantityRef: quantityValue,
    });
    const isOutOfStock = computed(() => availableCount.value === 0);
    const isAtMaxQuantity = computed(
      () => typeof availableCount.value === "number" && quantityValue.value >= availableCount.value,
    );
    const availableLabel = computed(() =>
      availableCount.value === null ? "" : `${availableCount.value} available`,
    );

    watch(
      () => [props.product, props.productId, props.apiBaseUrl, props.transport],
      () => {
        quantityValue.value = normalizeQuantity(props.defaultQuantity);
        loadProduct();
      },
    );

    const decreaseQuantity = () => {
      quantityValue.value = Math.max(quantityValue.value - 1, 1);
    };

    const increaseQuantity = () => {
      const maxAllowed = availableCount.value;
      quantityValue.value =
        typeof maxAllowed === "number"
          ? Math.min(quantityValue.value + 1, maxAllowed)
          : quantityValue.value + 1;
    };

    const handleQuantityChange = (changeEvent) => {
      const targetInput = changeEvent.target;
      const maxAllowed = availableCount.value;
      let nextQuantity = normalizeQuantity(Number(targetInput?.value));
      if (typeof maxAllowed === "number") {
        nextQuantity = Math.min(nextQuantity, maxAllowed);
      }
      quantityValue.value = nextQuantity;
      if (targetInput) {
        targetInput.value = String(nextQuantity);
      }
    };

    const publishCatalogIntent = (publishIntent) => {
      if (props.transport) {
        publishIntent(createCatalogEvents(props.transport));
      }
    };

    const handleProductClick = () => {
      const currentProduct = productData.value;
      if (!currentProduct) {
        return;
      }
      if (typeof props.onProductClick === "function") {
        props.onProductClick(currentProduct.id);
        return;
      }
      publishCatalogIntent((events) => events.publishProductOpenRequested(currentProduct.id));
    };

    const handleActionClick = () => {
      const currentProduct = productData.value;
      if (!currentProduct || isOutOfStock.value) {
        return;
      }
      if (props.actionIntent === "open-product") {
        if (typeof props.onProductClick === "function") {
          props.onProductClick(currentProduct.id);
          return;
        }
        publishCatalogIntent((events) => events.publishProductOpenRequested(currentProduct.id));
        return;
      }
      const cartItem = {
        productId: currentProduct.id,
        quantity: props.hideQuantity ? 1 : quantityValue.value,
      };
      if (typeof props.onAddToCart === "function") {
        props.onAddToCart(cartItem);
        return;
      }
      publishCatalogIntent((events) => events.publishCartItemAddRequested(cartItem));
    };

    const renderAvailability = () => {
      if (availableCount.value === null) {
        return null;
      }
      return h(
        "span",
        { class: isOutOfStock.value ? "product-availability out-of-stock" : "product-availability" },
        isOutOfStock.value ? "Out of stock" : availableLabel.value,
      );
    };

    const renderQuantityControls = () =>
      h("div", { class: "quantity-shell" }, [
        h(
          "button",
          {
            class: "quantity-control-button",
            type: "button",
            onClick: decreaseQuantity,
          },
          "-",
        ),
        h("input", {
          class: "quantity-value-input",
          type: "number",
          min: "1",
          max: availableCount.value ?? undefined,
          value: quantityValue.value,
          onChange: handleQuantityChange,
        }),
        h(
          "button",
          {
            class: "quantity-control-button",
            type: "button",
            disabled: isAtMaxQuantity.value,
            onClick: increaseQuantity,
          },
          "+",
        ),
      ]);

    return () => {
      if (isLoading.value && !productData.value) {
        return h(
          "article",
          { class: "card-shell card-shell-loading" },
          "Loading product...",
        );
      }

      if (loadError.value || !productData.value) {
        return h(
          "article",
          { class: "card-shell card-shell-error" },
          "Product unavailable.",
        );
      }

      const currentProduct = productData.value;

      if (props.variant === "compact") {
        return h("article", { class: "card-shell card-shell-compact" }, [
          h("img", {
            class: "product-image-clickable card-compact-image",
            src: currentProduct.image,
            alt: currentProduct.name,
            onClick: handleProductClick,
          }),
          h("div", { class: "card-compact-info" }, [
            h(
              "strong",
              { class: "product-name card-compact-name" },
              currentProduct.name,
            ),
            renderAvailability(),
            isOutOfStock.value
              ? null
              : h(
                  "button",
                  {
                    class: "button-like add-cart-button",
                    type: "button",
                    onClick: handleActionClick,
                  },
                  props.actionLabel,
                ),
          ]),
        ]);
      }

      return h("article", { class: "card-shell" }, [
        h("img", {
          class: "product-image-clickable",
          src: currentProduct.image,
          alt: currentProduct.name,
          onClick: handleProductClick,
        }),
        h("strong", { class: "product-name" }, currentProduct.name),
        h("span", `$${Number(currentProduct.price).toFixed(2)}`),
        renderAvailability(),
        props.hideQuantity || isOutOfStock.value ? null : renderQuantityControls(),
        isOutOfStock.value
          ? null
          : h(
              "button",
              {
                class: "button-like add-cart-button",
                type: "button",
                onClick: handleActionClick,
              },
              props.actionLabel,
            ),
      ]);
    };
  },
};
