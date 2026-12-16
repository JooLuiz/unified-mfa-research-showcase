const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createEventHub } = require("./eventHub");

function createFakeResponse() {
  const response = new EventEmitter();
  response.frames = [];
  response.ended = false;
  response.writeHead = (status, headers) => {
    response.status = status;
    response.headers = headers;
  };
  response.write = (chunk) => response.frames.push(chunk);
  response.end = () => {
    response.ended = true;
  };
  return response;
}

test("addClient opens a stream and sends ready", () => {
  const hub = createEventHub({ heartbeatIntervalMs: 0 });
  const response = createFakeResponse();
  hub.addClient({ response, channels: ["stock"] });

  assert.equal(response.headers["Content-Type"], "text/event-stream");
  assert.equal(response.frames[0], 'event: ready\ndata: {"channels":["stock"]}\n\n');
  assert.equal(hub.countClients(), 1);
});

test("publish filters by channel, user and role", () => {
  const hub = createEventHub({ heartbeatIntervalMs: 0 });
  const alice = createFakeResponse();
  const bruno = createFakeResponse();
  const visitor = createFakeResponse();
  hub.addClient({ response: alice, userId: "u-01", role: "admin", channels: ["orders", "stock"] });
  hub.addClient({ response: bruno, userId: "u-02", role: "customer", channels: ["orders"] });
  hub.addClient({ response: visitor, channels: ["stock"] });

  assert.equal(hub.publish({ channel: "stock", event: "stock.changed", data: { id: 1 } }), 2);
  assert.equal(hub.publish({ channel: "orders", event: "order.status", userId: "u-02" }), 1);
  assert.equal(hub.publish({ channel: "orders", event: "order.created", role: "admin" }), 1);

  assert.equal(alice.frames.length, 3);
  assert.equal(bruno.frames.at(-1), "event: order.status\ndata: null\n\n");
  assert.equal(visitor.frames.length, 2);
});

test("closeClientsForUser sends a final event and closes only that user's streams", () => {
  const hub = createEventHub({ heartbeatIntervalMs: 0 });
  const first = createFakeResponse();
  const second = createFakeResponse();
  const other = createFakeResponse();
  const visitor = createFakeResponse();
  hub.addClient({ response: first, userId: "u-01", token: "t1", channels: ["session"] });
  hub.addClient({ response: second, userId: "u-01", token: "t2", channels: ["cart"] });
  hub.addClient({ response: other, userId: "u-02", token: "t3", channels: ["session"] });
  hub.addClient({ response: visitor, channels: ["stock"] });

  const closed = hub.closeClientsForUser("u-01", { event: "session.revoked", data: {} });

  assert.equal(closed, 2);
  assert.equal(first.ended, true);
  assert.equal(second.ended, true);
  assert.equal(first.frames.at(-1), "event: session.revoked\ndata: {}\n\n");
  assert.equal(other.ended, false);
  assert.equal(visitor.ended, false);
  assert.equal(hub.countClients(), 2);
});

test("a closed connection is removed", () => {
  const hub = createEventHub({ heartbeatIntervalMs: 0 });
  const response = createFakeResponse();
  hub.addClient({ response, channels: ["stock"] });
  response.emit("close");
  assert.equal(hub.countClients(), 0);
});
