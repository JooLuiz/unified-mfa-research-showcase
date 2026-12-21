/**
 * Module Federation entry for the product card MFE.
 * Role: Exposes mountProductCard; forwards the shell transport so the card publishes catalog intents on it.
 * Not in this file: Card rendering (src/product-card-component.js) or the shell transport itself.
 * Key dependencies: Vue createApp API; src/styles.css.
 * See also: src/product-card-component.js.
 */

import { createApp } from "vue";
import { ProductCardComponent } from "./product-card-component";
import "./styles.css";

/**
 * Mounts a product card into a host container.
 *
 * @param {HTMLElement} containerElement - Host-owned mount element.
 * @param {{ product?: object, productId?: string, apiBaseUrl?: string, defaultQuantity?: number, actionLabel?: string, actionIntent?: "add-to-cart" | "open-product", hideQuantity?: boolean, variant?: string, transport?: object, onProductClick?: (productId: string) => void, onAddToCart?: (item: object) => void }} props - Card data, optional callbacks, and the shell transport the card publishes intents on.
 * @returns {() => void} Cleanup that unmounts the Vue app.
 */
export function mountProductCard(containerElement, props) {
  const productCardApp = createApp(ProductCardComponent, {
    product: props.product,
    productId: props.productId,
    apiBaseUrl: props.apiBaseUrl,
    defaultQuantity: props.defaultQuantity,
    actionLabel: props.actionLabel,
    actionIntent: props.actionIntent,
    hideQuantity: props.hideQuantity,
    variant: props.variant,
    transport: props.transport,
    onProductClick: props.onProductClick,
    onAddToCart: props.onAddToCart,
  });
  productCardApp.mount(containerElement);

  return () => {
    productCardApp.unmount();
    containerElement.innerHTML = "";
  };
}
