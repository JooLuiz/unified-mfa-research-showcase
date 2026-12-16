declare const __webpack_public_path__: string;

const CHECKOUT_EMPTY_HTML_PATH = "checkout-empty.html";
const CHECKOUT_EMPTY_FRAME_ID = "checkout-empty";

interface CheckoutEmptyProps {
  onGoShopping?: () => void;
}

function buildCheckoutEmptyUrl(): string {
  const baseUrl = new URL(CHECKOUT_EMPTY_HTML_PATH, __webpack_public_path__);
  return baseUrl.toString();
}

/**
 * Mounts the empty-checkout iframe. Only messages from this iframe (same window and the
 * remote's origin) are handled: resize it, and forward "Go Shopping" to the host.
 */
export function mountCheckoutEmpty(
  containerElement: HTMLElement,
  props: CheckoutEmptyProps = {},
): () => void {
  const iframeSource = buildCheckoutEmptyUrl();
  const frameOrigin = new URL(__webpack_public_path__).origin;

  containerElement.innerHTML = `
    <section class="frame-container">
      <iframe
        data-frame-id="${CHECKOUT_EMPTY_FRAME_ID}"
        title="Checkout Empty"
        src="${iframeSource}"
        scrolling="no"
      ></iframe>
    </section>
  `;

  const iframeElement = containerElement.querySelector<HTMLIFrameElement>("iframe");
  if (iframeElement) {
    iframeElement.style.height = "0px";
  }

  function isFromOwnFrame(event: MessageEvent): boolean {
    return (
      iframeElement !== null &&
      event.source === iframeElement.contentWindow &&
      event.origin === frameOrigin
    );
  }

  function handleMessage(event: MessageEvent): void {
    const messageData = event.data;
    if (!isFromOwnFrame(event) || !messageData || typeof messageData !== "object") {
      return;
    }

    if (messageData.type === "iframe:resize") {
      const rawHeight = Number(messageData.payload?.height);
      if (iframeElement && Number.isFinite(rawHeight)) {
        iframeElement.style.height = `${Math.max(rawHeight, 80)}px`;
      }
      return;
    }

    if (messageData.type === "checkout:go-shopping" && props.onGoShopping) {
      props.onGoShopping();
    }
  }

  window.addEventListener("message", handleMessage);

  return () => {
    window.removeEventListener("message", handleMessage);
    containerElement.innerHTML = "";
  };
}
