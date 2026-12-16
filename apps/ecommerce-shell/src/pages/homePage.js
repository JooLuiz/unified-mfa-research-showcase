/**
 * Renders the ecommerce home route.
 * Role: Composes banner, showcase, FAQ formulary (iframe owned by the formulary remote), and
 *   latest-message notice mounts.
 * Not in this file: FAQ persistence (src/commands/faqCommands.js) or promotion filter storage (src/pages/promotionsPage.js).
 * Key dependencies: Formulary remote mountFaqFormulary (onFormSubmitted callback).
 * See also: src/utils/renderActions.js (public barrel).
 */

import { navigate } from "../utils/navigate";
import { dispatchAddToCartEvent } from "../utils/cartActions";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { applyPromotionFilters } from "./promotionsPage";
import { persistFaqAnswerToApi } from "../commands/faqCommands";

/**
 * Renders the home page with banner, showcase, FAQ form, and iframe notice sections.
 *
 * @param {object} appState - Shell state holding banners, showcases, user, and FAQ status.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {object} modules - Loaded remote module mount functions.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 */
async function renderHomePage(appState, pageMount, modules, activeCleanupFunctions) {
  pageMount.innerHTML = `
    <div id="bannerMount"></div>
    <div id="showcaseMount"></div>
    <div id="faqMount"></div>
    <div id="noticeMount"></div>
  `;

  const bannerMount = pageMount.querySelector("#bannerMount");
  const showcaseMount = pageMount.querySelector("#showcaseMount");
  const faqMount = pageMount.querySelector("#faqMount");
  const noticeMount = pageMount.querySelector("#noticeMount");

  const firstBannerId = appState.banners[0]?.id;
  const firstShowcaseId = appState.showcases[0]?.id;

  activeCleanupFunctions.push(
    modules.mountPromotionalBanner(bannerMount, {
      bannerId: firstBannerId,
      apiBaseUrl: MOCK_API_BASE_URL,
      onApplyPromotion: (promotionFilters) =>
        applyPromotionFilters(appState, promotionFilters),
    }),
  );
  activeCleanupFunctions.push(
    modules.mountProductShowcase(showcaseMount, {
      showcaseId: firstShowcaseId,
      apiBaseUrl: MOCK_API_BASE_URL,
      fallbackTitle: "New Products Showcase",
      mountProductCard: modules.mountProductCard,
      onProductClick: (productId) => navigate(`/product?productId=${productId}`),
      onAddToCart: dispatchAddToCartEvent,
    }),
  );
  if (appState.isFormularySubmitted) {
    activeCleanupFunctions.push(modules.mountFormularySent(faqMount));
  } else {
    const currentUser = appState.currentUser;
    activeCleanupFunctions.push(
      modules.mountFaqFormulary(faqMount, {
        userName: currentUser?.fullName || currentUser?.username || "",
        userEmail: currentUser?.email || "",
        onFormSubmitted: (payload) => {
          appState.isFormularySubmitted = true;
          appState.lastIframeMessage = `FAQ submitted by ${payload.name} (${payload.email})`;
          void persistFaqAnswerToApi(appState, payload);
          window.dispatchEvent(new CustomEvent("global:renderApp"));
        },
      }),
    );
  }

  if (appState.lastIframeMessage) {
    noticeMount.innerHTML = `<div class="notice-box">Latest iframe message: ${appState.lastIframeMessage}</div>`;
  }
}

export { renderHomePage };
