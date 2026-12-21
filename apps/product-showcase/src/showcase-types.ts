export type Product = {
  id: string;
  name: string;
  price: number;
  image: string;
};

/** Shell transport handed down from the host; each card publishes its catalog intents on it. */
export type ShellTransport = {
  publish: (message: object) => void;
  request?: (message: object) => Promise<unknown>;
};

export type Showcase = {
  id: string;
  showcaseTitle: string;
  productIds: string[];
};

export type MountProductCardProps = {
  product?: Product;
  productId?: string;
  apiBaseUrl?: string;
  actionLabel?: string;
  actionIntent?: "add-to-cart" | "open-product";
  hideQuantity?: boolean;
  variant?: "default" | "compact";
  transport?: ShellTransport;
};

export type MountProductCard = (
  containerElement: HTMLElement,
  props: MountProductCardProps,
) => (() => void) | void;

export type ProductShowcaseDisplayMode = "inline" | "modal";

export type ProductShowcaseConfiguration = {
  showcase?: Showcase;
  showcaseId?: string;
  products?: Product[];
  productIds?: string[];
  title?: string;
  apiBaseUrl?: string;
  fallbackTitle?: string;
  actionLabel?: string;
  actionIntent?: "add-to-cart" | "open-product";
  hideQuantity?: boolean;
  displayMode?: ProductShowcaseDisplayMode;
  defaultCollapsed?: boolean;
  mountProductCard?: MountProductCard;
  transport?: ShellTransport;
};

export type ProductShowcaseElementInstance = HTMLElement & {
  config?: ProductShowcaseConfiguration;
};
