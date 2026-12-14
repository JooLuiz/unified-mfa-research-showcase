import "@angular/compiler";
import {
  ApplicationRef,
  Component,
  ComponentRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { createApplication } from "@angular/platform-browser";
import "./styles.css";
import { watchProductStock } from "./stock-watcher";

type Product = {
  id: string;
  name: string;
  price: number;
  image: string;
};

type CartItem = {
  productId: string;
  quantity: number;
};

type ProductsById = Record<string, Product>;

type CheckoutItemsProps = {
  productsById: ProductsById;
  apiBaseUrl?: string;
  onQuantityChange?: (productId: string, quantity: number) => void;
  onRemoveItem?: (productId: string) => void;
};

declare global {
  interface Window {
    __APP_SHELL_CART__?: unknown;
  }
}

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

const normalizeQuantity = (nextQuantity: number): number => {
  const parsedQuantity = Number(nextQuantity);
  if (!Number.isFinite(parsedQuantity) || parsedQuantity < 1) {
    return 1;
  }
  return Math.floor(parsedQuantity);
};

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as { productId?: unknown; quantity?: unknown };
  if (typeof candidate.productId !== "string" || candidate.productId.trim() === "") {
    return false;
  }

  const parsedQuantity = Number(candidate.quantity);
  return Number.isFinite(parsedQuantity) && parsedQuantity >= 1;
}

function readCartItemsFromGlobalState(): CartItem[] {
  const globalCart = window.__APP_SHELL_CART__;
  if (!Array.isArray(globalCart)) {
    return [];
  }

  return globalCart
    .filter(isCartItem)
    .map((cartItem) => ({
      productId: cartItem.productId,
      quantity: normalizeQuantity(cartItem.quantity),
    }));
}

@Component({
  standalone: true,
  selector: "angular-checkout-items",
  imports: [CommonModule],
  template: `
    <section class="checkout-items-shell">
      <h2>Checkout</h2>
      <p *ngIf="cartItems.length === 0">Your cart is empty.</p>
      <article
        *ngFor="let cartItem of cartItems; trackBy: trackByProductId"
        class="checkout-item"
      >
        <ng-container *ngIf="productsById[cartItem.productId] as product">
          <img [src]="product.image" [alt]="product.name" class="checkout-item-image" />
          <div class="checkout-item-details">
            <strong>{{ product.name }}</strong>
            <span>\${{ (product.price * cartItem.quantity).toFixed(2) }}</span>
            <button
              type="button"
              class="checkout-item-remove-button"
              (click)="handleRemoveItem(cartItem.productId)"
            >
              Remove
            </button>
          </div>
          <div class="checkout-quantity-shell">
            <button
              class="checkout-quantity-button"
              type="button"
              (click)="handleDecreaseQuantity(cartItem)"
            >
              -
            </button>
            <input
              class="checkout-quantity-input"
              type="number"
              min="1"
              [attr.max]="maxQuantity(cartItem)"
              [value]="cartItem.quantity"
              (change)="handleQuantityChange($event, cartItem.productId)"
            />
            <button
              class="checkout-quantity-button"
              type="button"
              (click)="handleIncreaseQuantity(cartItem)"
            >
              +
            </button>
          </div>
        </ng-container>
      </article>
    </section>
  `,
})
class CheckoutItemsComponent implements OnChanges {
  @Input() cartItems: CartItem[] = [];

  @Input() productsById: ProductsById = {};

  /** Free units per product (not counting what this cart already holds). */
  @Input() availableById: Record<string, number> = {};

  @Output() quantityChange = new EventEmitter<{
    productId: string;
    quantity: number;
  }>();

  @Output() removeItem = new EventEmitter<string>();

  ngOnChanges(_changes: SimpleChanges): void {
    // Inputs are reflected automatically; no extra work needed.
  }

  trackByProductId(_index: number, cartItem: CartItem): string {
    return cartItem.productId;
  }

  handleDecreaseQuantity(cartItem: CartItem): void {
    const nextQuantity = Math.max(cartItem.quantity - 1, 1);
    this.quantityChange.emit({
      productId: cartItem.productId,
      quantity: nextQuantity,
    });
  }

  maxQuantity(cartItem: CartItem): number | null {
    const available = this.availableById[cartItem.productId];
    return available === undefined ? null : cartItem.quantity + available;
  }

  private clampToStock(cartItem: CartItem, nextQuantity: number): number {
    const max = this.maxQuantity(cartItem);
    return max === null ? nextQuantity : Math.min(nextQuantity, max);
  }

  handleIncreaseQuantity(cartItem: CartItem): void {
    const nextQuantity = this.clampToStock(cartItem, cartItem.quantity + 1);
    if (nextQuantity === cartItem.quantity) {
      return;
    }
    this.quantityChange.emit({ productId: cartItem.productId, quantity: nextQuantity });
  }

  handleQuantityChange(event: Event, productId: string): void {
    const targetInput = event.target as HTMLInputElement | null;
    const cartItem = this.cartItems.find((item) => item.productId === productId);
    const typedQuantity = normalizeQuantity(Number(targetInput?.value));
    const nextQuantity = cartItem ? this.clampToStock(cartItem, typedQuantity) : typedQuantity;
    if (targetInput) {
      targetInput.value = String(nextQuantity);
    }
    this.quantityChange.emit({ productId, quantity: nextQuantity });
  }

  handleRemoveItem(productId: string): void {
    this.removeItem.emit(productId);
  }
}

export function mountCheckoutItems(
  containerElement: HTMLElement,
  props: CheckoutItemsProps,
): () => void {
  let applicationRef: ApplicationRef | null = null;
  let componentRef: ComponentRef<CheckoutItemsComponent> | null = null;
  let isUnmounted = false;

  const availableById: Record<string, number> = {};
  const stopStockWatches = new Map<string, () => void>();

  const syncStockWatches = (cartItems: CartItem[]): void => {
    const cartProductIds = new Set(cartItems.map((item) => item.productId));
    stopStockWatches.forEach((stop, productId) => {
      if (!cartProductIds.has(productId)) {
        stop();
        stopStockWatches.delete(productId);
        delete availableById[productId];
      }
    });
    cartProductIds.forEach((productId) => {
      if (stopStockWatches.has(productId)) {
        return;
      }
      const stop = watchProductStock(
        productId,
        (available) => {
          availableById[productId] = available;
          componentRef?.setInput("availableById", { ...availableById });
        },
        props.apiBaseUrl ?? DEFAULT_API_BASE_URL,
      );
      stopStockWatches.set(productId, stop);
    });
  };

  const syncCartItemsFromGlobalState = (): void => {
    if (!componentRef) {
      return;
    }
    const cartItems = readCartItemsFromGlobalState();
    componentRef.setInput("cartItems", cartItems);
    syncStockWatches(cartItems);
  };

  const handleGlobalCartUpdated = (): void => {
    syncCartItemsFromGlobalState();
  };

  window.addEventListener("cart:updateGlobalCart", handleGlobalCartUpdated);

  const bootstrapPromise = createApplication().then((nextApplicationRef) => {
    if (isUnmounted) {
      nextApplicationRef.destroy();
      return;
    }

    applicationRef = nextApplicationRef;
    componentRef = applicationRef.bootstrap(CheckoutItemsComponent, containerElement);
    syncCartItemsFromGlobalState();
    componentRef.setInput("productsById", props.productsById ?? {});

    componentRef.instance.quantityChange.subscribe((payload) => {
      props.onQuantityChange?.(payload.productId, payload.quantity);
    });
    componentRef.instance.removeItem.subscribe((productId) => {
      props.onRemoveItem?.(productId);
    });
  });

  return () => {
    isUnmounted = true;
    window.removeEventListener("cart:updateGlobalCart", handleGlobalCartUpdated);
    stopStockWatches.forEach((stop) => stop());
    stopStockWatches.clear();
    void bootstrapPromise.then(() => {
      componentRef?.destroy();
      applicationRef?.destroy();
      containerElement.innerHTML = "";
    });
  };
}
