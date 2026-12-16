const FAQ_FORMULARY_HTML_PATH = "faq-formulary.html";
const FAQ_FRAME_ID = "faq-formulary";

function buildFaqFormularyUrl(props) {
  const baseUrl = new URL(FAQ_FORMULARY_HTML_PATH, __webpack_public_path__);
  const queryParameters = new URLSearchParams({ type: "faq" });

  if (props.userName) {
    queryParameters.set("name", props.userName);
  }
  if (props.userEmail) {
    queryParameters.set("email", props.userEmail);
  }

  baseUrl.search = queryParameters.toString();
  return baseUrl.toString();
}

/**
 * Mounts the FAQ formulary iframe. Only messages from this iframe (same window and the
 * remote's origin) are handled: resize it, and forward a submitted form to the host.
 *
 * @param {HTMLElement} containerElement - Where the iframe goes.
 * @param {{ userName?: string, userEmail?: string, onFormSubmitted?: (payload: object) => void }} props
 * @returns {() => void} Unmounts the iframe and stops listening.
 */
export function mountFaqFormulary(containerElement, props = {}) {
  const iframeSource = buildFaqFormularyUrl(props);
  const frameOrigin = new URL(__webpack_public_path__).origin;

  containerElement.innerHTML = `
    <section class="frame-container">
      <iframe
        data-frame-id="${FAQ_FRAME_ID}"
        title="FAQ Formulary"
        src="${iframeSource}"
        scrolling="no"
      ></iframe>
    </section>
  `;

  const iframeElement = containerElement.querySelector("iframe");
  if (iframeElement) {
    iframeElement.style.height = "0px";
  }

  function isFromOwnFrame(event) {
    return (
      Boolean(iframeElement) &&
      event.source === iframeElement.contentWindow &&
      event.origin === frameOrigin
    );
  }

  function handleMessage(event) {
    const messageData = event.data;
    if (!isFromOwnFrame(event) || !messageData || typeof messageData !== "object") {
      return;
    }

    if (messageData.type === "iframe:resize") {
      const rawHeight = Number(messageData.payload?.height);
      if (Number.isFinite(rawHeight)) {
        iframeElement.style.height = `${Math.max(rawHeight, 80)}px`;
      }
      return;
    }

    if (messageData.type === "faq:form-submitted" && props.onFormSubmitted) {
      props.onFormSubmitted(messageData.payload);
    }
  }

  window.addEventListener("message", handleMessage);

  return () => {
    window.removeEventListener("message", handleMessage);
    containerElement.innerHTML = "";
  };
}
