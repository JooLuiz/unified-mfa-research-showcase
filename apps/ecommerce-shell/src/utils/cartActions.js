function getCartTotalValue(appState) {
  return appState.cartItems.reduce((totalValue, cartItem) => {
    const product = appState.productsById[cartItem.productId];
    if (!product) {
      return totalValue;
    }
    return totalValue + product.price * cartItem.quantity;
  }, 0);
}

function getCartItemCount(appState) {
  return appState.cartItems.reduce(
    (currentCount, cartItem) => currentCount + cartItem.quantity,
    0,
  );
}

function dispatchAddToCartEvent(addToCartPayload) {
  window.dispatchEvent(
    new CustomEvent("cart:add-item", {
      detail: addToCartPayload,
    }),
  );
}

export {
  getCartTotalValue,
  getCartItemCount,
  dispatchAddToCartEvent,
};
