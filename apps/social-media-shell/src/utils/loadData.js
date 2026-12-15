import fetchJson from "./fetchJson";
import { MOCK_API_BASE_URL } from "./constants";

function buildAuthHeaders(appState) {
  return appState.authToken ? { Authorization: `Bearer ${appState.authToken}` } : {};
}

/**
 * Loads the posts again, with the viewer's like state when signed in.
 *
 * @param {object} appState - Shell state.
 * @returns {Promise<void>}
 */
async function reloadPosts(appState) {
  try {
    const postsResponse = await fetchJson(`${MOCK_API_BASE_URL}/posts`, {
      headers: buildAuthHeaders(appState),
    });
    appState.posts = postsResponse.items;
  } catch (error) {
    console.warn("reloadPosts - error", error);
  }
}

async function loadMockData(appState) {
  const [
    postsResponse,
    bannersResponse,
    productsResponse,
    showcasesResponse,
  ] = await Promise.all([
    fetchJson(`${MOCK_API_BASE_URL}/posts`, { headers: buildAuthHeaders(appState) }),
    fetchJson(`${MOCK_API_BASE_URL}/banners`),
    fetchJson(`${MOCK_API_BASE_URL}/products`),
    fetchJson(`${MOCK_API_BASE_URL}/showcases`),
  ]);

  appState.posts = postsResponse.items;
  appState.banners = bannersResponse;
  appState.products = productsResponse.items;
  appState.productsById = appState.products.reduce((accumulator, product) => {
    accumulator[product.id] = product;
    return accumulator;
  }, {});
  appState.showcases = showcasesResponse;
}

export { reloadPosts };
export default loadMockData;
