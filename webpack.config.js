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
    // WebR runtime from the `webr` package, so it matches the bundled WebR API, and the R
    // package binaries. Used in Electron and the development server, see `shouldUseOfflinePackages` in
    // `src/classes/Compute.ts`.
    new CopyPlugin({
      patterns: [
        {
          from: "node_modules/webr/dist",
          to: "webr/",
          globOptions: {
            // Files the task does not load at runtime
            ignore: [
              "**/*.map",
              "**/*.d.ts",
              "**/webr.{mjs,cjs}",
              "**/webr-serviceworker.*",
              "**/{repl,tests,webR}/**",
              "**/vfs/**/{help,html,doc,tests,translations,tcltk,proj,gdal,udunits}.{data.gz,js.metadata}",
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
      // Parse the trial spreadsheets into an array of row objects, with numbers converted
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
    // Allow imports relative to the repository root, such as `src/configuration`
    modules: [path.resolve(__dirname, "./"), "node_modules"],
  },
  output: {
    filename: "index.js",
    path: path.resolve(__dirname, "dist"),
    clean: true,
  },
};
