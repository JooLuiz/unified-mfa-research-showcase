/**
 * Checkout order summary remote.
 * Role: Displays totals and publishes checkout.place-order-requested for the host shell.
 * Not in this file: Order persistence, cart ownership, or how the intent reaches the shell.
 * Key dependencies: @shared/checkout-events; the shell transport passed as the `transport` mount prop.
 * See also: apps/ecommerce-shell/src/intents/checkoutIntentHandlers.js.
 */

import "@angular/compiler";
import {
  ApplicationRef,
  Component,
  ComponentRef,
  Input,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { createApplication } from "@angular/platform-browser";
import { createCheckoutEvents, type CheckoutTransport } from "@shared/checkout-events";
import "./styles.css";

type CheckoutSummaryProps = {
  subtotal: number;
  discountAmount: number;
  transport?: CheckoutTransport;
};

type CheckoutSummaryHandle = {
  update: (totals: { subtotal: number; discountAmount: number }) => void;
  unmount: () => void;
};

@Component({
  standalone: true,
  selector: "angular-checkout-summary",
  imports: [CommonModule],
  template: `
    <section class="checkout-summary-shell">
      <h3>Checkout Order Summary Component</h3>
      <div class="summary-row">
        <span>Subtotal</span>
        <span>\${{ subtotal.toFixed(2) }}</span>
      </div>
      <div *ngIf="hasDiscount" class="summary-row">
        <span>Discount</span>
        <span>-\${{ discountAmount.toFixed(2) }}</span>
      </div>
      <div class="summary-row">
        <strong>Total</strong>
        <strong>\${{ totalValue.toFixed(2) }}</strong>
      </div>
      <button
        class="place-order-button"
        type="button"
        (click)="handlePlaceOrder()"
      >
        Place Order
      </button>
    </section>
  `,
})
class CheckoutSummaryComponent {
  @Input() subtotal = 0;

  @Input() discountAmount = 0;

  @Input() transport: CheckoutTransport | null = null;

  get hasDiscount(): boolean {
    return this.discountAmount > 0;
  }

  get totalValue(): number {
    return Math.max(this.subtotal - this.discountAmount, 0);
  }

  handlePlaceOrder(): void {
    if (this.transport) {
      createCheckoutEvents(this.transport).publishPlaceOrderRequested();
    }
  }
}

export function mountCheckoutSummary(
  containerElement: HTMLElement,
  props: CheckoutSummaryProps,
): CheckoutSummaryHandle {
  let applicationRef: ApplicationRef | null = null;
  let componentRef: ComponentRef<CheckoutSummaryComponent> | null = null;
  let isUnmounted = false;

  const bootstrapPromise = createApplication().then((nextApplicationRef) => {
    if (isUnmounted) {
      nextApplicationRef.destroy();
      return;
    }

    applicationRef = nextApplicationRef;
    componentRef = applicationRef.bootstrap(CheckoutSummaryComponent, containerElement);
    componentRef.setInput("subtotal", props.subtotal ?? 0);
    componentRef.setInput("discountAmount", props.discountAmount ?? 0);
    componentRef.setInput("transport", props.transport ?? null);
  });

  return {
    update: ({ subtotal, discountAmount }) => {
      void bootstrapPromise.then(() => {
        if (!componentRef || isUnmounted) {
          return;
        }
        componentRef.setInput("subtotal", subtotal);
        componentRef.setInput("discountAmount", discountAmount);
      });
    },
    unmount: () => {
      isUnmounted = true;
      void bootstrapPromise.then(() => {
        componentRef?.destroy();
        applicationRef?.destroy();
        containerElement.innerHTML = "";
      });
    },
  };
}
