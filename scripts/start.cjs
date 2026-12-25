// Keep the existing CRA compiler and refresh plugins. Its bundled start script
// passes retired middleware hooks to the patched webpack-dev-server.
'use strict';
process.env.BABEL_ENV = 'development';
process.env.NODE_ENV = 'development';
require('react-scripts/config/env');
const paths = require('react-scripts/config/paths');
const createConfig = require('react-scripts/config/webpack.config');
const getHttpsConfig = require('react-scripts/config/getHttpsConfig');
const openBrowser = require('react-dev-utils/openBrowser');
const webpack = require('webpack');
const DevServer = require('webpack-dev-server');

async function start() {
  const host = process.env.HOST || 'localhost';
  const port = Number(process.env.PORT || 3000);
  const https = getHttpsConfig();
  const url = (https ? 'https' : 'http') + '://' + host + ':' + port;
  const config = createConfig('development');
  // CRA's final asset rule would emit the dev middleware's CommonJS logger as a URL.
  config.module.rules
    .find((rule) => rule.oneOf)
    .oneOf.unshift({
      test: /webpack-dev-middleware[\\/]client[\\/].*\.cjs$/,
      type: 'javascript/auto',
    });
  const compiler = webpack(config);
  compiler.hooks.done.tap('IQLocker', (stats) => {
    console.log(stats.toString({ preset: 'errors-warnings', colors: process.stdout.isTTY }));
  });
  const server = new DevServer(
    {
      host,
      port,
      allowedHosts: 'auto',
      server: https ? { type: 'https', options: typeof https === 'object' ? https : {} } : 'http',
      static: { directory: paths.appPublic, publicPath: paths.publicUrlOrPath },
      devMiddleware: { publicPath: paths.publicUrlOrPath, stats: 'none' },
      historyApiFallback: { disableDotRule: true, index: paths.publicUrlOrPath },
      client: { overlay: { errors: true, warnings: false } },
      hot: true,
    },
    compiler,
  );
  await server.start();
  openBrowser(url);
}
start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
