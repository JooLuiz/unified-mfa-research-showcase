const { applyE2eCoverage } = require("../../e2e/coverage-dev-server");

const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const { ModuleFederationPlugin } = require("webpack").container;

module.exports = applyE2eCoverage({
  mode: "development",
  entry: path.resolve(__dirname, "src/index.js"),
  output: {
    // Absolute (not "auto") so the emitted <script> tag resolves correctly when the dev
    // server's historyApiFallback serves this same index.html for a deep route like
    // /posts/:id — a relative "main.js" would otherwise resolve against the current path
    // (e.g. /posts/main.js) and 404, leaving the shell blank on refresh.
    publicPath: "/",
    clean: true,
  },
  devServer: {
    port: 4500,
    hot: true,
    historyApiFallback: true,
    static: {
      directory: path.resolve(__dirname, "public"),
    },
  },
  resolve: {
    extensions: [".js"],
  },
  module: {
    rules: [
      {
        test: /\.css$/,
        use: ["style-loader", "css-loader"],
      },
    ],
  },
  plugins: [
    new ModuleFederationPlugin({
      name: "social_media_shell",
      remotes: {
        global_layout_header: "global_layout_header@http://localhost:4301/remoteEntry.js",
        global_layout_footer: "global_layout_footer@http://localhost:4302/remoteEntry.js",
        product_showcase: "product_showcase@http://localhost:4304/remoteEntry.js",
        banners: "banners@http://localhost:4307/remoteEntry.js",
        formulary: "formulary@http://localhost:4308/remoteEntry.js",
        account: "account@http://localhost:4310/remoteEntry.js",
        login: "login@http://localhost:4311/remoteEntry.js",
        social_media_posts: "social_media_posts@http://localhost:4312/remoteEntry.js",
        notifications: "notifications@http://localhost:4314/remoteEntry.js",
        single_post: "single_post@http://localhost:4315/remoteEntry.js",
      },
      shared: {
        "@shared/server-events": { singleton: true },
        "@event-mesh/core/mesh": {
          singleton: true,
          requiredVersion: false,
        },
        "@shared/session-events": { singleton: true },
        "@shared/notification-inbox-events": { singleton: true },
      },
    }),
    new HtmlWebpackPlugin({
      template: path.resolve(__dirname, "public/index.html"),
    }),
  ],
});
