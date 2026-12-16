const NEW_POST_FORMULARY_HTML_PATH = "faq-formulary.html";
const NEW_POST_FRAME_ID = "new-post-formulary";

function buildNewPostFormularyUrl(props) {
  const baseUrl = new URL(NEW_POST_FORMULARY_HTML_PATH, __webpack_public_path__);
  const queryParameters = new URLSearchParams({ type: "post" });

  if (props.userName) {
    queryParameters.set("name", props.userName);
  }
  if (props.userEmail) {
    queryParameters.set("email", props.userEmail);
  }
  if (props.authorId) {
    queryParameters.set("authorId", props.authorId);
  }

  baseUrl.search = queryParameters.toString();
  return baseUrl.toString();
}

/**
 * Mounts the new-post formulary iframe. Only messages from this iframe (same window and the
 * remote's origin) are handled: resize it, and forward a submitted post to the host.
 *
 * @param {HTMLElement} containerElement - Where the iframe goes.
 * @param {{ userName?: string, userEmail?: string, authorId?: string,
 *   onFormSubmitted?: (payload: object) => void }} props
 * @returns {() => void} Unmounts the iframe and stops listening.
 */
export function mountNewPostFormulary(containerElement, props = {}) {
  const iframeSource = buildNewPostFormularyUrl(props);
  const frameOrigin = new URL(__webpack_public_path__).origin;

  containerElement.innerHTML = `
    <section class="frame-container">
      <iframe
        data-frame-id="${NEW_POST_FRAME_ID}"
        title="Create new post"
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

    if (messageData.type === "post:form-submitted" && props.onFormSubmitted) {
      props.onFormSubmitted(messageData.payload);
    }
  }

  window.addEventListener("message", handleMessage);

  return () => {
    window.removeEventListener("message", handleMessage);
    containerElement.innerHTML = "";
  };
}
