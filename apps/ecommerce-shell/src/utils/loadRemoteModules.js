const loadRemoteModules = Promise.all([
  import("global_layout_header/MountHeader"),
  import("global_layout_footer/FooterElement"),
  import("product_card/ProductCard"),
  import("product_showcase/ProductShowcaseElement"),
  import("product_list_page/ProductList"),
  import("product_details_page/ProductDetails"),
  import("banners/PromotionalBanner"),
  import("formulary/FormularySentElement"),
  import("formulary/FaqFormulary"),
  import("checkout/CheckoutItems"),
  import("checkout/CheckoutSummary"),
  import("checkout/ApplyCoupon"),
  import("checkout/CheckoutEmpty"),
  import("login/LoginForm"),
  import("order_details/OrderDetails"),
  import("notifications/Notifications"),
]).then(
  ([
    headerModule,
    footerModule,
    productCardModule,
    productShowcaseModule,
    productListModule,
    productDetailsModule,
    bannersModule,
    formularySentModule,
    faqFormularyModule,
    checkoutItemsModule,
    checkoutSummaryModule,
    applyCouponModule,
    checkoutEmptyModule,
    loginModule,
    orderDetailsModule,
    notificationsModule,
  ]) => {
    footerModule.registerFooterElement();
    productShowcaseModule.registerProductShowcaseElement();
    formularySentModule.registerFormularySentElement();

    return {
      mountHeader: headerModule.mountHeader,
      mountProductCard: productCardModule.mountProductCard,
      mountProductShowcase: productShowcaseModule.mountProductShowcase,
      mountProductList: productListModule.mountProductList,
      mountProductDetails: productDetailsModule.mountProductDetails,
      mountPromotionalBanner: bannersModule.mountPromotionalBanner,
      mountFormularySent: formularySentModule.mountFormularySent,
      mountFaqFormulary: faqFormularyModule.mountFaqFormulary,
      mountCheckoutItems: checkoutItemsModule.mountCheckoutItems,
      mountCheckoutSummary: checkoutSummaryModule.mountCheckoutSummary,
      mountApplyCoupon: applyCouponModule.mountApplyCoupon,
      mountCheckoutEmpty: checkoutEmptyModule.mountCheckoutEmpty,
      mountLoginForm: loginModule.mountLoginForm,
      mountOrderDetails: orderDetailsModule.mountOrderDetails,
      mountNotificationBell: notificationsModule.mountNotificationBell,
      mountNotificationsPage: notificationsModule.mountNotificationsPage,
    };
  },
);

export default loadRemoteModules;
