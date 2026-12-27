# josjis JavaScript Assets

This directory contains page-specific JavaScript and compatibility entry points for the josjis website.

Shared infrastructure is served by [josjis-code](https://code.josjis.dev/). The local entry points below preserve existing application import paths while forwarding requests to the shared source.

## Shared Infrastructure

- Central configuration: `https://code.josjis.dev/config/config-loader.js`
- Core aggregate: `https://code.josjis.dev/core/index.js`
- Selective Core modules: `https://code.josjis.dev/core/public/`
- Shared components: `https://code.josjis.dev/components/`
- Shared styles: `https://code.josjis.dev/css/`

## Local Compatibility Entry Points

- `../config/config-loader.js` re-exports the shared configuration loader.
- `core/index.js` re-exports the shared Core namespaces.
- `core/public/*.js` re-export the matching shared Core namespace.

These local paths are retained to avoid changing every page import in one deployment. Do not add new infrastructure implementations here.

## Page-Specific Modules

Page-specific behavior remains in this repository, including:

- `components.js`
- `header.js` and `footer.js`
- `my-assets.js`
- `crypto-donations.js`
- `liquidity/liquidity.js`
- Page diagnostics and application scripts

The shared header/footer and stylesheet migration is a separate compatibility task. Keep page content and application-specific behavior in this repository.

## Development Guidelines

1. Use shared configuration and Core entry points from josjis-code.
2. Keep page-specific logic in this repository.
3. Avoid duplicating wallet, RPC, registry, token, and transaction services.
4. Preserve existing public exports while migrating consumers.
5. Keep browser wallet and transaction flows behind explicit user actions.
6. Verify remote module availability and run browser tests before deployment.
