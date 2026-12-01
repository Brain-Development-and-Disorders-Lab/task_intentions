/**
 * @file Webpack configuration, used by `pnpm start` (`--mode development`) and the `pnpm build:*`
 * commands (`--mode production`). The mode also sets `process.env.NODE_ENV`.
 */
const path = require("path");
const CopyPlugin = require("copy-webpack-plugin");
const HtmlWebpackPlugin = require("html-webpack-plugin");

module.exports = {
  entry: "./src/index.tsx",
  target: ["web", "es5"],
  devtool: "source-map",
  plugins: [
    new HtmlWebpackPlugin({ title: "Intentions Game" }),
    // WebR runtime and R package binaries
    new CopyPlugin({
      patterns: [
        {
          from: "data/webr-0.4.2",
          to: "webr-0.4.2/",
          globOptions: {
            ignore: [
              "**/*.map",
              "**/webr.mjs",
              "**/webr-serviceworker.js",
              "**/vfs/**/{help,html,doc,tests,translations,tcltk,proj,gdal,udunits}.{data.gz,js.metadata}",
              "**/vfs/usr/share/fonts/**",
            ],
          },
        },
        { from: "data/packages/bin", to: "packages/bin/" },
      ],
    }),
  ],
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: {
          loader: "babel-loader",
          options: {
            presets: ["@babel/preset-typescript", "@babel/preset-react", "@babel/preset-env"],
          },
        },
      },
      {
        test: /\.s[ac]ss$/i,
        use: ["style-loader", "css-loader", "sass-loader"],
      },
      {
        test: /\.css$/i,
        use: ["style-loader", "css-loader"],
      },
      {
        test: /\.csv$/,
        loader: "csv-loader",
        options: {
          dynamicTyping: true,
          header: true,
          skipEmptyLines: true,
        },
      },
    ],
  },
  resolve: {
    extensions: [".tsx", ".ts", ".js"],
    modules: [path.resolve(__dirname, "./"), "node_modules"],
  },
  output: {
    filename: "index.js",
    path: path.resolve(__dirname, "dist"),
    clean: true,
  },
};
