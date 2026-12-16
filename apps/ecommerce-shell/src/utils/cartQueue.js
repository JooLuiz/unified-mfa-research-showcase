/**
 * Cart queue and cart publishing for the ecommerce shell.
 * Role: Runs cart changes (local and from other tabs) one at a time and tells the page the
 *   cart changed.
 * Not in this file: The cart changes themselves (src/utils/cartChanges.js, src/utils/cartSync.js).
 * Key dependencies: window events.
 * See also: checkout CheckoutItems remote (listens to cart:updateGlobalCart).
 */

let cartQueue = Promise.resolve();

/**
 * Runs cart changes one at a time, so each one reads the cart the previous one left.
 * A failed task does not block the next ones.
 *
 * @param {() => Promise<boolean>} task - Cart change to run.
 * @returns {Promise<boolean>} The task's result.
 */
function runInCartQueue(task) {
  const run = cartQueue.then(task, task);
  cartQueue = run.catch(() => false);
  return run;
}

/**
 * Announces the shell cart change, with the items in the event payload.
 *
 * @param {{ cartItems: object[] }} appState - Shell state.
 */
function publishCart(appState) {
  window.dispatchEvent(
    new CustomEvent("cart:updateGlobalCart", { detail: { cartItems: appState.cartItems } }),
  );
}

export { runInCartQueue, publishCart };
