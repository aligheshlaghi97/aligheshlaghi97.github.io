'use strict';

const Module = require('module');
const path = require('path');

function devServerMajor() {
  try {
    const pkg = require(path.join('webpack-dev-server', 'package.json'));
    return Number(String(pkg.version).split('.')[0]);
  } catch (err) {
    return 0;
  }
}

// react-scripts 5 still passes webpack-dev-server 4 options. Version 5
// rejects `https` and the before/after setup hooks, so translate them
// before the dev server validates its config.
function adaptConfig(config) {
  if (!config || typeof config !== 'object') {
    return config;
  }

  const before = config.onBeforeSetupMiddleware;
  const after = config.onAfterSetupMiddleware;
  delete config.onBeforeSetupMiddleware;
  delete config.onAfterSetupMiddleware;

  if (Object.prototype.hasOwnProperty.call(config, 'https')) {
    const https = config.https;
    delete config.https;
    if (https && !config.server) {
      config.server =
        typeof https === 'object'
          ? { type: 'https', options: https }
          : { type: 'https' };
    }
  }

  if (typeof before === 'function' || typeof after === 'function') {
    const previous = config.setupMiddlewares;
    config.setupMiddlewares = (middlewares, devServer) => {
      if (typeof before === 'function') {
        before(devServer);
      }
      const next =
        typeof previous === 'function'
          ? previous(middlewares, devServer)
          : middlewares;
      if (typeof after === 'function') {
        after(devServer);
      }
      return next;
    };
  }

  return config;
}

if (devServerMajor() >= 5) {
  const originalRequire = Module.prototype.require;
  Module.prototype.require = function (id) {
    const loaded = originalRequire.apply(this, arguments);
    if (
      id === '../config/webpackDevServer.config' &&
      typeof loaded === 'function' &&
      !loaded.__wds5Adapted
    ) {
      const wrapped = function adaptWebpackDevServerConfig() {
        return adaptConfig(loaded.apply(this, arguments));
      };
      wrapped.__wds5Adapted = true;
      return wrapped;
    }
    return loaded;
  };
}
