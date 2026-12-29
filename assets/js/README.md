# josjis JavaScript Assets

This directory contains website-specific JavaScript modules.

## Shared Infrastructure

Shared configuration is published at `https://code.josjis.dev/config/`.
Shared Core modules are published at `https://code.josjis.dev/core/`.

Import shared infrastructure directly from its public entry points. Do not add local Core or configuration implementations, proxy modules, or compatibility facades.

## Page-Specific Modules

Website-specific behavior remains in this repository, including:

- `components.js`
- Shared header and footer: `https://code.josjis.dev/components/header.js` and `https://code.josjis.dev/components/footer.js`
- `crypto-donations.js`

Configuration tests, Core tests, and system diagnostics are maintained in the `josjis-code` repository.

Dashboard and wallet asset functionality are maintained in the separate `josjis-app` repository at `https://app.josjis.dev/`.

## Development Guidelines

1. Use shared configuration and Core entry points from josjis-code.
2. Keep website-specific logic in this repository.
3. Avoid duplicating wallet, RPC, registry, token, and transaction services.
4. Import only the shared public modules required by each page.
5. Keep browser wallet and transaction flows behind explicit user actions.
6. Verify remote module availability and run browser tests before deployment.
