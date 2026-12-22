/**
 * Boots the checkout line list on this branch and publishes cart intents.
 * Role: Owns Angular bootstrap, the cart:changed subscription (the shell publishes each committed
 *   cart as payload.items), and teardown.
 * Not in this file: Line rendering and the available-count rule (src/checkout-items.ts).
 * Key dependencies: @shared/server-events createPageEvents; @shared/catalog-events; @angular/platform-browser.
 * See also: src/checkout-items.ts.
 */

import { ApplicationRef, ComponentRef } from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import { createPageEvents } from "@shared/server-events";
import { CART_CHANGED_EVENT, CART_TOPIC, createCatalogEvents } from "@shared/catalog-events";
import {
  CheckoutItemsComponent,
  normalizeCartItems,
  type CartItem,
  type CheckoutItemsProps,
} from "./checkout-items";

const pageEvents = createPageEvents();
const { publishCartItemUpdateRequested, publishCartItemRemoveRequested } =
  createCatalogEvents(pageEvents);

/**
 * Mounts the checkout line list and publishes update or remove intents.
 *
 * @param containerElement - Element that becomes the component host.
 * @param props - Current cart snapshot and product lookup.
 * @returns Unmount function.
 * @sideEffects Subscribes to cart changes until unmount. Publishes cart intents on quantity or remove.
 */
export function mountCheckoutItems(
  containerElement: HTMLElement,
  props: CheckoutItemsProps,
): () => void {
  let applicationRef: ApplicationRef | null = null;
  let componentRef: ComponentRef<CheckoutItemsComponent> | null = null;
  let isUnmounted = false;

  const syncCartItems = (cartItems: CartItem[]): void => {
    if (!componentRef) {
      return;
    }
    componentRef.setInput("cartItems", normalizeCartItems(cartItems));
  };

  const unsubscribeFromCartChanges = pageEvents.subscribe(CART_TOPIC, CART_CHANGED_EVENT, (message) => {
    const items = (message.payload as { items?: unknown } | undefined)?.items;
    if (Array.isArray(items)) {
      syncCartItems(items as CartItem[]);
    }
  });

  const bootstrapPromise = createApplication().then((nextApplicationRef) => {
    if (isUnmounted) {
      nextApplicationRef.destroy();
      return;
    }

    applicationRef = nextApplicationRef;
    componentRef = applicationRef.bootstrap(CheckoutItemsComponent, containerElement);
    syncCartItems(props.cartItems);
    componentRef.setInput("productsById", props.productsById ?? {});
    componentRef.setInput("apiBaseUrl", props.apiBaseUrl ?? null);

    componentRef.instance.quantityChange.subscribe((payload) => {
      publishCartItemUpdateRequested({
        productId: payload.productId,
        quantity: payload.quantity,
      });
    });
    componentRef.instance.removeItem.subscribe((productId) => {
      publishCartItemRemoveRequested(productId);
    });
  });

  return () => {
    isUnmounted = true;
    unsubscribeFromCartChanges();
    void bootstrapPromise.then(() => {
      componentRef?.destroy();
      applicationRef?.destroy();
      containerElement.innerHTML = "";
    });
  };
}
