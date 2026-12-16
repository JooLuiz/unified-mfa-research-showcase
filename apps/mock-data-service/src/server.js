/**
 * Composition root for the mock data service.
 * Role: Wires Express middleware, the JSON store, and every resource router, then starts listening.
 * Not in this file: Route handlers (src/routes/), persistence (src/infrastructure/jsonStore.js), or domain helpers (src/domain/).
 * Key dependencies: JSON data files under apps/mock-data-service/data.
 * See also: src/routes/catalogRoutes.js for the product/catalog route group.
 */

const express = require("express");
const cors = require("cors");
const path = require("path");

const { createJsonStore } = require("./infrastructure/jsonStore");
const { createCatalogRouter } = require("./routes/catalogRoutes");
const { createAuthRouter } = require("./routes/authRoutes");
const { createUserRouter } = require("./routes/userRoutes");
const { createPostRouter } = require("./routes/postRoutes");
const { createPostLikeRouter } = require("./routes/postLikeRoutes");
const { createFaqRouter } = require("./routes/faqRoutes");
const { createOrderRouter } = require("./routes/orderRoutes");
const { createOrderStatusRouter } = require("./routes/orderStatusRoutes");
const { createExportRouter } = require("./routes/exportRoutes");
const { createAdminRouter } = require("./routes/adminRoutes");
const { createEventRouter } = require("./routes/eventRoutes");
const { createSessionRegistry } = require("./infrastructure/sessionRegistry");
const { createActiveSessionGuard } = require("./infrastructure/requireActiveSession");
const { createEventHub } = require("./infrastructure/eventHub");
const { createStockLedger } = require("./domain/stockLedger");
const { createStockRouter } = require("./routes/stockRoutes");
const { createCartRouter } = require("./routes/cartRoutes");
const { createNotificationPublisher } = require("./infrastructure/notificationPublisher");
const { createNotificationRouter } = require("./routes/notificationRoutes");
const { restoreCartReservations } = require("./infrastructure/restoreCartReservations");

const app = express();
const port = process.env.PORT || 4000;
const dataDirectory = path.resolve(__dirname, "../data");
const jsonStore = createJsonStore(dataDirectory);
const sessionRegistry = createSessionRegistry();
const eventHub = createEventHub();
const notificationPublisher = createNotificationPublisher({ jsonStore, eventHub });
const stockLedger = createStockLedger(require(path.join(dataDirectory, "stock.json")));

app.use(cors());
app.use(express.json());

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api", createActiveSessionGuard(sessionRegistry));
app.use("/api", createCatalogRouter(jsonStore));
app.use("/api", createAuthRouter(jsonStore, sessionRegistry, eventHub));
app.use("/api", createEventRouter({ jsonStore, sessionRegistry, eventHub }));
app.use("/api", createStockRouter({ stockLedger, eventHub, sessionRegistry }));
app.use("/api", createCartRouter({ jsonStore, eventHub }));
app.use("/api", createUserRouter(jsonStore));
app.use("/api", createPostRouter(jsonStore, { eventHub }));
app.use("/api", createPostLikeRouter({ jsonStore, eventHub, notificationPublisher }));
app.use("/api", createFaqRouter(jsonStore));
app.use("/api", createOrderRouter(jsonStore, { stockLedger, eventHub, notificationPublisher }));
app.use("/api", createOrderStatusRouter({ jsonStore, stockLedger, eventHub, notificationPublisher }));
app.use("/api", createNotificationRouter({ jsonStore, notificationPublisher }));
app.use("/api", createExportRouter(jsonStore));
app.use("/api", createAdminRouter(jsonStore));

restoreCartReservations({ jsonStore, stockLedger }).finally(() => {
  app.listen(port, () => {
    const startupMessage = `mock-data-service running on http://localhost:${port}`;
    console.log("startupMessage");
    console.log(startupMessage);
  });
});
