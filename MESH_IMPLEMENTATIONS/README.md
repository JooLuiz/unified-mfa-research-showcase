# Event-Mesh Implementations

This folder documents each research showcase feature that uses the `@event-mesh/core` npm package. Add one markdown file per feature so the HTTP vs mesh split, event contract, and file map stay easy to compare.

The mock data service starts the gateway (`@event-mesh/core/gateway`) on port `3004`. Ecommerce, social, and admin shells call `configureMesh` before any mesh consumer runs. Federated frontends share `@event-mesh/core/mesh` as a singleton.

## Features

| Feature | File |
| --- | --- |
| Connection-level mesh authentication (tickets, gateway callbacks, shell lifecycle) | [mesh-authentication.md](./mesh-authentication.md) |
| Toast notifications (local mesh + backend order replies) | [notifications.md](./notifications.md) |
| Authenticated CSV exports for My Orders / My Posts | [csv-exports.md](./csv-exports.md) |
| Web storage coordination (redirect, PLP filters, Order Details auth injection) | [storage-coordination.md](./storage-coordination.md) |
| Remote catalog/checkout/account/community/login intents (without host callbacks) | [remote-intents.md](./remote-intents.md) |
| Iframe bridge (cross-origin formulary / empty checkout) | [iframe-bridge.md](./iframe-bridge.md) |
