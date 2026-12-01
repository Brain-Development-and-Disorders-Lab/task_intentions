// CSV files are parsed into rows by `csv-loader`, see `webpack.config.js`
declare module "*.csv" {
  import type { Row } from "types";
  const rows: Row[];
  export default rows;
}
