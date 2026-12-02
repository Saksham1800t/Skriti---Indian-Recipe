// Metro config: bundle the pre-built SQLite database (.db) as a static asset.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('db');

// Web preview only (`npm run web`): expo-sqlite's web build runs wa-sqlite in a worker and needs the
// .wasm asset plus cross-origin isolation headers. Native builds are unaffected.
config.resolver.assetExts.push('wasm');
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return middleware(req, res, next);
  },
};

module.exports = config;
