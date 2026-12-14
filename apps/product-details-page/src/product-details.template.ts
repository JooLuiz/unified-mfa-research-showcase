/**
 * Angular template for the product details page.
 * Role: Markup only; state and handlers live in src/product-details.component.ts.
 * Out of stock hides the quantity controls and the Add to Cart button.
 */
export const PRODUCT_DETAILS_TEMPLATE = `
    <ng-container *ngIf="isLoading; else loadedTemplate">
      <section class="pdp-shell">
        <p>Loading product details...</p>
      </section>
    </ng-container>
    <ng-template #loadedTemplate>
      <ng-container *ngIf="product; else productNotFoundTemplate">
        <section class="pdp-shell">
          <div>
            <img [src]="product.image" [alt]="product.name" />
          </div>
          <div class="pdp-details-column">
            <h2>{{ product.name }}</h2>
            <div>
              <p>Price: \${{ product.price.toFixed(2) }}</p>
            </div>
            <p *ngIf="isOutOfStock" class="pdp-out-of-stock">Out of stock</p>
            <ng-container *ngIf="!isOutOfStock">
            <div class="pdp-quantity-shell">
              <button class="pdp-quantity-control-button" type="button" (click)="decreaseQuantity()">-</button>
              <input
                class="pdp-quantity-value-input"
                type="number"
                min="1"
                [attr.max]="availableStock"
                [value]="quantityValue"
                (change)="handleQuantityChange($event)"
              />
              <button class="pdp-quantity-control-button" type="button" (click)="increaseQuantity()">+</button>
            </div>
            <button class="pdp-add-to-cart-button" type="button" (click)="handleAddToCart()">
              Add to Cart
            </button>
            </ng-container>
          </div>
        </section>
        <section #similarProductsMount></section>
      </ng-container>
    </ng-template>

    <ng-template #productNotFoundTemplate>
      <section class="pdp-shell">
        <p *ngIf="isMissingProductId; else missingProductTemplate">
          No product id was provided.
        </p>
        <ng-template #missingProductTemplate>
          <p>Product not found.</p>
        </ng-template>
      </section>
    </ng-template>
`;
