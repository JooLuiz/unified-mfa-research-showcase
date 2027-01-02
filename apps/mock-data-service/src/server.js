/**
 * Composition root for the mock data service.
 * Role: Wires Express middleware, the JSON store, and every resource router, then starts listening.
 * Not in this file: Route handlers (src/routes/), persistence (src/infrastructure/jsonStore.js), or domain helpers (src/domain/).
 * Key dependencies: JSON data files under apps/mock-data-service/data; @event-mesh/core/gateway on port 3004.
 * See also: src/routes/catalogRoutes.js for the product/catalog route group.
 */

const express = require("express");
const cors = require("cors");
const path = require("path");

const { createJsonStore } = require("./infrastructure/jsonStore");
const { createAdminEventStream } = require("./infrastructure/adminEvents");
const { createCartEventStream } = require("./infrastructure/cartEvents");
const { createStockEventStream } = require("./infrastructure/stockEvents");
const { createOrderEventStream } = require("./infrastructure/orderEvents");
const { createPostLikeEventStream } = require("./infrastructure/postLikeEvents");
const { createCommunityPostEventStream } = require("./infrastructure/communityPostEvents");
const { createSessionEventStream } = require("./infrastructure/sessionEvents");
const { createNotificationInboxEventStream } = require("./infrastructure/notificationInboxEvents");
const { createCatalogRouter } = require("./routes/catalogRoutes");
const { createAuthRouter } = require("./routes/authRoutes");
const { createUserRouter } = require("./routes/userRoutes");
const { createPostRouter } = require("./routes/postRoutes");
const { createFaqRouter } = require("./routes/faqRoutes");
const { createOrderRouter } = require("./routes/orderRoutes");
const { createCartRouter } = require("./routes/cartRoutes");
const { createExportRouter } = require("./routes/exportRoutes");
const { createAdminRouter } = require("./routes/adminRoutes");
const { createSessionRouter } = require("./routes/sessionRoutes");
const { consumeConnectionTicket } = require("./domain/connectionTickets");
const { releaseGuestSession } = require("./domain/stock");
const {
  createAuthenticateConnection,
  createAuthorizeMessage,
} = require("./inbound/gatewayAuth");
const { registerExportRequestHandler } = require("./inbound/exportRequestHandler");
const { registerOrderRequestHandler } = require("./inbound/orderRequestHandler");
const { registerOrderStatusHandler } = require("./inbound/orderStatusHandler");
const { registerCartUpsertHandler } = require("./inbound/cartUpsertHandler");
const { registerPostLikeHandler } = require("./inbound/postLikeHandler");
const { registerStockHandler } = require("./inbound/stockHandler");
const { registerIframeBridgeHandler } = require("./inbound/iframeBridgeHandler");
const { registerNotificationInboxHandler } = require("./inbound/notificationInboxHandler");
const { registerServerRequestHandler } = require("./inbound/serverRequestHandler");
const { createNotificationInboxRouter } = require("./routes/notificationInboxRoutes");

const app = express();
const port = process.env.PORT || 4000;
const dataDirectory = path.resolve(__dirname, "../data");
const jsonStore = createJsonStore(dataDirectory);
const adminEventStream = createAdminEventStream();
const cartEventStream = createCartEventStream();
const stockEventStream = createStockEventStream();
const orderEventStream = createOrderEventStream();
const postLikeEventStream = createPostLikeEventStream();
const communityPostEventStream = createCommunityPostEventStream();
const sessionEventStream = createSessionEventStream();
const notificationInboxEventStream = createNotificationInboxEventStream();

app.use(cors());
app.use(express.json());

/**
 * Starts the event-mesh gateway before the HTTP mock API.
 *
 * @returns {Promise<unknown>} The started gateway instance.
 * @sideEffects Opens the gateway websocket listener on port 3004.
 */
async function configureAndStartEventGateway() {
  const gatewayModule = await import("@event-mesh/core/gateway");
  const gateway = gatewayModule.default;
  const { configureGateway } = gatewayModule;
  configureGateway({
    gatewayPort: 3004,
    peerRebroadcastPolicy: "perMessage",
    authenticateConnection: createAuthenticateConnection(consumeConnectionTicket),
    authorizeMessage: createAuthorizeMessage(),
    onClientDisconnect: (clientId) => {
      adminEventStream.forgetClient(clientId);
      cartEventStream.forgetClient(clientId);
      orderEventStream.forgetClient(clientId);
      postLikeEventStream.forgetClient(clientId);
      communityPostEventStream.forgetClient(clientId);
      notificationInboxEventStream.forgetClient(clientId);
      sessionEventStream.forgetClient(clientId);
      const guestSessionId = stockEventStream.takeGuestSessionForClient(clientId);
      stockEventStream.forgetClient(clientId);
      if (guestSessionId) {
        void releaseGuestSession({ jsonStore, sessionId: guestSessionId }).then((releaseResult) => {
          if (!releaseResult.ok) {
            return;
          }
          releaseResult.affectedProducts.forEach(({ productId, available }) => {
            stockEventStream.broadcastStockChanged(productId, available);
          });
        });
      }
    },
  });
  await gateway.start();
  await adminEventStream.registerWithGateway();
  await cartEventStream.registerWithGateway();
  await stockEventStream.registerWithGateway(jsonStore);
  await orderEventStream.registerWithGateway();
  await postLikeEventStream.registerWithGateway();
  await communityPostEventStream.registerWithGateway();
  await sessionEventStream.registerWithGateway(jsonStore);
  await notificationInboxEventStream.registerWithGateway();
  await registerExportRequestHandler(jsonStore);
  await registerOrderRequestHandler(
    jsonStore,
    adminEventStream,
    cartEventStream,
    stockEventStream,
    notificationInboxEventStream,
  );
  await registerOrderStatusHandler(
    jsonStore,
    orderEventStream,
    adminEventStream,
    stockEventStream,
    notificationInboxEventStream,
  );
  await registerCartUpsertHandler(jsonStore, cartEventStream, stockEventStream);
  await registerPostLikeHandler(
    jsonStore,
    postLikeEventStream,
    adminEventStream,
    notificationInboxEventStream,
  );
  await registerStockHandler(jsonStore, stockEventStream);
  await registerIframeBridgeHandler();
  await registerNotificationInboxHandler(jsonStore, notificationInboxEventStream);
  await registerServerRequestHandler(jsonStore, {
    admin: adminEventStream,
    communityPosts: communityPostEventStream,
    notificationInbox: notificationInboxEventStream,
    session: sessionEventStream,
  });
  return gateway;
}

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api", createCatalogRouter(jsonStore));
app.use("/api", createAuthRouter(jsonStore));
app.use("/api", createUserRouter(jsonStore));
app.use(
  "/api",
  createPostRouter(jsonStore, adminEventStream, communityPostEventStream, notificationInboxEventStream),
);
app.use("/api", createFaqRouter(jsonStore));
app.use(
  "/api",
  createOrderRouter(
    jsonStore,
    adminEventStream,
    cartEventStream,
    stockEventStream,
    notificationInboxEventStream,
  ),
);
app.use("/api", createCartRouter(jsonStore, cartEventStream, stockEventStream));
app.use("/api", createExportRouter(jsonStore));
app.use("/api", createAdminRouter(jsonStore));
app.use("/api", createSessionRouter(jsonStore, sessionEventStream));
app.use("/api", createNotificationInboxRouter(jsonStore, notificationInboxEventStream));

async function startServer() {
  await configureAndStartEventGateway();
  app.listen(port, () => {
    const startupMessage = `mock-data-service running on http://localhost:${port}`;
    console.log("startupMessage");
    console.log(startupMessage);
  });
}

startServer().catch((error) => {
  console.error("startServer - error");
  console.error(error);
  process.exitCode = 1;
});
