/**
 * Shared types for the product details MFE.
 * Role: Single source for the product, cart payload, similar-products mount, and host-facing props contracts.
 * Not in this file: Runtime logic.
 * Key dependencies: @shared/catalog-events (transport type only).
 * See also: src/product-details.component.ts, src/product-details-adapter.ts.
 */

import type { CatalogMeshClient } from "@shared/catalog-events";

export type Product = {
  id: string;
  name: string;
  price: number;
  image: string;
  similarProducts?: string[];
  available?: number;
};

export type AddToCartPayload = {
  productId: string;
  quantity: number;
};

export type MountSimilarProductsProps = {
  title: string;
  productIds: string[];
  apiBaseUrl: string;
};

export type MountSimilarProducts = (
  containerElement: HTMLElement,
  props: MountSimilarProductsProps,
) => (() => void) | void;

export type ProductDetailsProps = {
  apiBaseUrl?: string;
  mountSimilarProducts: MountSimilarProducts;
  transport?: CatalogMeshClient;
};
