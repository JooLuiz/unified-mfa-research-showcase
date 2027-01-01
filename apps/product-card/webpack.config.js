const { applyE2eCoverage } = require("../../e2e/coverage-dev-server");

const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const { ModuleFederationPlugin } = require("webpack").container;

module.exports = applyE2eCoverage({
  mode: "development",
  entry: path.resolve(__dirname, "src/index.js"),
  output: {
    publicPath: "auto",
    clean: true,
  },
  devServer: {
    port: 4303,
    hot: true,
    historyApiFallback: true,
    static: {
      directory: path.resolve(__dirname, "public"),
    },
    headers: {
      "Access-Control-Allow-Origin": "*",
    },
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
      name: "product_card",
      filename: "remoteEntry.js",
      exposes: {
        "./ProductCard": "./src/product-card.js",
        "./ProductCardElement": "./src/product-card-element.js",
      },
      shared: {
        vue: {
          singleton: true,
          requiredVersion: "^3.5.13",
        },
        "@event-mesh/core/mesh": {
          singleton: true,
          requiredVersion: false,
        },
        "@shared/stock-events": { singleton: true },
        "@shared/server-events": { singleton: true },
      },
    }),
    new HtmlWebpackPlugin({
      template: path.resolve(__dirname, "public/index.html"),
    }),
  ],
});
