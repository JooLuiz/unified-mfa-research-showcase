const loadRemoteModules = Promise.all([
  import("global_layout_header/MountHeader"),
  import("global_layout_footer/FooterElement"),
  import("login/LoginForm"),
]).then(([headerModule, footerModule, loginModule]) => {
  footerModule.registerFooterElement();

  return {
    mountHeader: headerModule.mountHeader,
    mountLoginForm: loginModule.mountLoginForm,
  };
});

export default loadRemoteModules;
