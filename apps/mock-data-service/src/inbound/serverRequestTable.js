/**
 * Request commands the gateway answers in place of the HTTP routes.
 * Role: One row per browser request: who may send it, which domain use case answers it, and how
 *   the result and failure codes appear in the reply.
 * Not in this file: Audience checks, revocation, and the reply itself
 *   (src/inbound/serverRequestHandler.js).
 * Key dependencies: src/domain/ use cases shared with src/routes/.
 * See also: packages/server-events/src/eventEndpoints.js (the client side of each row).
 *   Mesh-only. On main the same use cases answer the HTTP routes in src/routes/.
 *   failure: "resource" maps lookup and access codes the way the HTTP resource reader does
 *   (not-found, forbidden, unauthorized); "write" maps everything except unauthorized to
 *   request-failed, the way the HTTP JSON reader does.
 */

const { listAllOrdersForAdmin, listAllPostsForAdmin } = require("../domain/adminReads");
const { getCartForUser } = require("../domain/cartProcessing");
const {
  getBanner,
  getProduct,
  getShowcase,
  listBanners,
  listCategories,
  listProducts,
  listShowcases,
} = require("../domain/catalog");
const {
  buildConnectionRolesFromUserRole,
  issueConnectionTicket,
  issueTicketForUser,
} = require("../domain/connectionTickets");
const { createPost } = require("../domain/createPost");
const { listNotificationsForShell } = require("../domain/listNotifications");
const { getPost, listPosts } = require("../domain/posts");
const { getOrderForUser, listOrdersForUser } = require("../domain/readOrders");
const { signOutEverywhere } = require("../domain/signOutEverywhere");
const { submitFaqAnswer } = require("../domain/submitFaqAnswer");
const { authenticateUser, getCurrentUser, updateCurrentUser } = require("../domain/users");
const { GUEST_AUDIENCE, USER_AUDIENCE } = require("./gatewayPermissions");

/** Gateway topic every request command is published on; the event is the request key. */
const SERVER_REQUEST_TOPIC = "server-request";

/** Ticket lifetime for gateway-issued tickets, long enough to reconnect after a dropped socket. */
const GATEWAY_TICKET_TTL_MS = 10 * 60 * 1000;

/**
 * @param {string | undefined} queryText - URL query string without the leading "?".
 * @returns {Record<string, string>} Query object in the shape the HTTP route passes to listProducts.
 */
function parseQueryText(queryText) {
  return Object.fromEntries(new URLSearchParams(typeof queryText === "string" ? queryText : ""));
}

/**
 * @param {string} authToken
 * @returns {string} Authorization value the ticket use case reads.
 */
function toAuthorization(authToken) {
  return typeof authToken === "string" && authToken ? `Bearer ${authToken}` : "";
}

/**
 * Issues a ticket for the caller: from the token in the payload (a guest bootstrapping a stored
 * session), or from the ticketed connection's own credential (the next ticket for a reconnect).
 */
async function issueGatewayTicket({ jsonStore, credential, payload }) {
  if (payload.authToken) {
    const outcome = await issueTicketForUser({
      jsonStore,
      authorization: toAuthorization(payload.authToken),
      ttlMs: GATEWAY_TICKET_TTL_MS,
    });
    return outcome.ok ? { ok: true, result: { ticket: outcome.result.ticket } } : outcome;
  }
  if (!credential?.userId) {
    return { ok: false, code: "unauthorized" };
  }
  const ticket = issueConnectionTicket({
    userId: credential.userId,
    roles: credential.roles || buildConnectionRolesFromUserRole("customer"),
    tokenIssuedAt: credential.tokenIssuedAt,
    ttlMs: GATEWAY_TICKET_TTL_MS,
  });
  return { ok: true, result: { ticket } };
}

/**
 * Signs the user in and issues the ticket for their first ticketed connection.
 */
async function loginWithTicket({ jsonStore, payload }) {
  const loginOutcome = await authenticateUser({
    jsonStore,
    username: payload.username,
    password: payload.password,
  });
  if (!loginOutcome.ok) {
    return loginOutcome;
  }
  const ticketOutcome = await issueTicketForUser({
    jsonStore,
    authorization: toAuthorization(loginOutcome.result.token),
    ttlMs: GATEWAY_TICKET_TTL_MS,
  });
  if (!ticketOutcome.ok) {
    return ticketOutcome;
  }
  return { ok: true, result: { session: loginOutcome.result, ticket: ticketOutcome.result.ticket } };
}

/**
 * @param {string} audience
 * @param {"resource" | "write" | "login"} failure
 * @param {(context: object) => Promise<object>} run
 * @param {(result: object) => object} toReply
 */
function row(audience, failure, run, toReply) {
  return { audience, failure, run, toReply };
}

function under(key) {
  return (result) => ({ [key]: result });
}

function spread(result) {
  return { ...result };
}

/** @type {Record<string, { audience: string, failure: string, run: Function, toReply: Function }>} */
const SERVER_REQUESTS = Object.freeze({
  "catalog:products-list": row(GUEST_AUDIENCE, "resource", ({ jsonStore, payload }) =>
    listProducts({ jsonStore, query: parseQueryText(payload.query) }), under("products")),
  "catalog:product-get": row(GUEST_AUDIENCE, "resource", ({ jsonStore, payload }) =>
    getProduct({ jsonStore, productId: payload.productId }), under("product")),
  "catalog:categories-list": row(GUEST_AUDIENCE, "resource", ({ jsonStore }) =>
    listCategories({ jsonStore }), under("categories")),
  "catalog:showcases-list": row(GUEST_AUDIENCE, "resource", ({ jsonStore }) =>
    listShowcases({ jsonStore }), under("showcases")),
  "catalog:showcase-get": row(GUEST_AUDIENCE, "resource", ({ jsonStore, payload }) =>
    getShowcase({ jsonStore, showcaseId: payload.showcaseId }), under("showcase")),
  "catalog:banners-list": row(GUEST_AUDIENCE, "resource", ({ jsonStore }) =>
    listBanners({ jsonStore }), under("banners")),
  "catalog:banner-get": row(GUEST_AUDIENCE, "resource", ({ jsonStore, payload }) =>
    getBanner({ jsonStore, bannerId: payload.bannerId }), under("banner")),
  "community-posts:list": row(GUEST_AUDIENCE, "resource", ({ jsonStore, userId }) =>
    listPosts({ jsonStore, viewerUserId: userId }), under("posts")),
  "community-posts:get": row(GUEST_AUDIENCE, "resource", ({ jsonStore, payload, userId }) =>
    getPost({ jsonStore, postId: payload.postId, viewerUserId: userId }), under("post")),
  "auth:login": row(GUEST_AUDIENCE, "login", loginWithTicket, spread),
  "auth:connection-ticket": row(GUEST_AUDIENCE, "resource", issueGatewayTicket, spread),
  "faq:submit": row(GUEST_AUDIENCE, "write", ({ jsonStore, payload, userId }) =>
    submitFaqAnswer({ jsonStore, userId, payload: payload.answer }), under("answer")),
  "account:me": row(USER_AUDIENCE, "resource", ({ jsonStore, userId }) =>
    getCurrentUser({ jsonStore, userId }), under("user")),
  "account:update": row(USER_AUDIENCE, "write", ({ jsonStore, userId, payload }) =>
    updateCurrentUser({ jsonStore, userId, update: payload.update }), under("user")),
  "orders:list": row(USER_AUDIENCE, "resource", ({ jsonStore, userId }) =>
    listOrdersForUser({ jsonStore, userId }), under("orders")),
  "orders:get": row(USER_AUDIENCE, "resource", ({ jsonStore, userId, payload }) =>
    getOrderForUser({ jsonStore, userId, orderId: payload.orderId }), under("order")),
  "cart:fetch": row(USER_AUDIENCE, "write", async ({ jsonStore, userId }) => {
    const cartResult = await getCartForUser({ jsonStore, userId });
    return cartResult.ok ? { ok: true, result: cartResult.cart } : { ok: false, code: "request-failed" };
  }, under("cart")),
  "community-posts:create": row(USER_AUDIENCE, "write", ({ jsonStore, userId, payload, streams }) =>
    createPost({
      jsonStore,
      userId,
      payload: payload.post,
      streams: {
        admin: streams.admin,
        communityPosts: streams.communityPosts,
        notificationInbox: streams.notificationInbox,
      },
    }), under("post")),
  "notification-inbox:fetch": row(USER_AUDIENCE, "write", ({ jsonStore, userId, payload }) =>
    listNotificationsForShell({ jsonStore, userId, shell: payload.shell }), spread),
  "session:sign-out-everywhere": row(USER_AUDIENCE, "write", ({ jsonStore, userId, streams }) =>
    signOutEverywhere({ jsonStore, userId, streams: { session: streams.session } }), () => ({})),
  "admin-orders:list": row(USER_AUDIENCE, "resource", ({ jsonStore, userId }) =>
    listAllOrdersForAdmin({ jsonStore, userId }), under("orders")),
  "admin-posts:list": row(USER_AUDIENCE, "resource", ({ jsonStore, userId }) =>
    listAllPostsForAdmin({ jsonStore, userId }), under("posts")),
});

module.exports = { GATEWAY_TICKET_TTL_MS, SERVER_REQUESTS, SERVER_REQUEST_TOPIC };
