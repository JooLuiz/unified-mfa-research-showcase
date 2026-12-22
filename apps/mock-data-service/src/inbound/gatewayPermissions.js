/**
 * Which client publishes the gateway accepts, by connection audience.
 * Role: One row per topic and event a browser may publish, with the least privileged audience
 *   that may send it: "guest" (any connection), "user" (a ticketed connection), or "admin".
 * Not in this file: Ticket validation or the authorizeMessage callback (src/inbound/gatewayAuth.js).
 * Key dependencies: None.
 * See also: src/inbound/serverRequestTable.js (request commands are open to every connection;
 *   their handler checks the audience and replies with a code instead of dropping the message).
 *   Mesh-only. On main there is no gateway.
 */

const GUEST_AUDIENCE = "guest";
const USER_AUDIENCE = "user";
const ADMIN_AUDIENCE = "admin";

/**
 * @type {ReadonlyArray<{ topic: string, events: string[], audience: "guest" | "user" | "admin" }>}
 */
const CLIENT_PUBLISH_PERMISSIONS = Object.freeze([
  { topic: "iframe-bridge", events: ["registered", "unregistered", "message"], audience: GUEST_AUDIENCE },
  { topic: "stock", events: ["watching", "reserve", "release"], audience: GUEST_AUDIENCE },
  { topic: "community-likes", events: ["watching"], audience: GUEST_AUDIENCE },
  { topic: "community-posts", events: ["watching"], audience: GUEST_AUDIENCE },
  { topic: "community-likes", events: ["toggle"], audience: USER_AUDIENCE },
  { topic: "cart-sync", events: ["watching", "upsert"], audience: USER_AUDIENCE },
  { topic: "orders", events: ["watching", "status-change-requested", "requested"], audience: USER_AUDIENCE },
  {
    topic: "notification-inbox",
    events: ["watching", "mark-read", "mark-all-read"],
    audience: USER_AUDIENCE,
  },
  { topic: "session", events: ["watching", "logged-out"], audience: USER_AUDIENCE },
  { topic: "exports", events: ["requested"], audience: USER_AUDIENCE },
  { topic: "admin", events: ["watching"], audience: ADMIN_AUDIENCE },
]);

/**
 * @param {{ kind?: string, userId?: string, roles?: string[] } | null | undefined} credential
 * @param {"guest" | "user" | "admin"} audience
 * @returns {boolean} Whether this connection's credential reaches the audience.
 */
function credentialReachesAudience(credential, audience) {
  if (audience === GUEST_AUDIENCE) {
    return true;
  }
  if (credential?.kind === "guest" || !credential?.userId) {
    return false;
  }
  if (audience === USER_AUDIENCE) {
    return true;
  }
  return Array.isArray(credential.roles) && credential.roles.includes("admin");
}

/**
 * @param {string} topic
 * @param {string} event
 * @returns {"guest" | "user" | "admin" | null} Audience for a client publish, or null when no row allows it.
 */
function findPublishAudience(topic, event) {
  const row = CLIENT_PUBLISH_PERMISSIONS.find(
    (permission) => permission.topic === topic && permission.events.includes(event),
  );
  return row ? row.audience : null;
}

module.exports = {
  ADMIN_AUDIENCE,
  GUEST_AUDIENCE,
  USER_AUDIENCE,
  credentialReachesAudience,
  findPublishAudience,
};
