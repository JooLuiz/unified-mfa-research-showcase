/**
 * Renders the ecommerce home route.
 * Role: Composes banner, showcase, FAQ formulary, and latest-message notice mounts.
 * Not in this file: FAQ persistence (src/commands/faqCommands.js), the FAQ iframe and its messages
 *   (formulary remote), or promotion and product intents
 *   (src/intents/catalogIntentHandlers.js).
 * Key dependencies: formulary remote mountFaqFormulary (it owns the FAQ iframe and its messages and calls
 *   onFormSubmitted); src/commands/faqCommands.js.
 * See also: src/utils/renderActions.js (public barrel).
 */

import { publishRenderRequested, shellTransport } from "../events/eventBus";
import { MOCK_API_BASE_URL } from "../utils/constants";
import { persistFaqAnswerToApi } from "../commands/faqCommands";

/**
 * Renders the home page with banner, showcase, FAQ form, and iframe notice sections.
 *
 * @param {object} appState - Shell state holding banners, showcases, user, and FAQ status.
 * @param {HTMLElement} pageMount - Route container element.
 * @param {object} modules - Loaded remote module mount functions.
 * @param {Array<() => void>} activeCleanupFunctions - Cleanup registry for the current route.
 * @returns {Promise<void>}
 * @sideEffects Mounts the FAQ formulary remote until the route cleanup runs.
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
      transport: shellTransport,
      bannerId: firstBannerId,
      apiBaseUrl: MOCK_API_BASE_URL,
    }),
  );
  activeCleanupFunctions.push(
    modules.mountProductShowcase(showcaseMount, {
      transport: shellTransport,
      showcaseId: firstShowcaseId,
      apiBaseUrl: MOCK_API_BASE_URL,
      fallbackTitle: "New Products Showcase",
      mountProductCard: modules.mountProductCard,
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
          if (!payload || typeof payload !== "object") {
            return;
          }
          appState.isFormularySubmitted = true;
          appState.lastIframeMessage = `FAQ submitted by ${payload.name} (${payload.email})`;
          void persistFaqAnswerToApi(shellTransport, appState, payload);
          publishRenderRequested();
        },
      }),
    );
  }

  if (appState.lastIframeMessage) {
    noticeMount.innerHTML = `<div class="notice-box">Latest iframe message: ${appState.lastIframeMessage}</div>`;
  }
}

export { renderHomePage };
