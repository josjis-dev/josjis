
# Web3 Integration

This directory contains the application-level Web3 integration facade.

The shared Web3 infrastructure is maintained in:

`assets/js/core/`

The application configuration is maintained in:

`config/app-config.json`

## Directory Structure

```text
web3/
├── README.md
└── web3-config.js
```

## Architecture

The Web3 integration follows this dependency direction:

```text
config/app-config.json
        |
        v
config/config-loader.js
        |
        v
assets/js/core/
        |
        v
web3/web3-config.js
        |
        v
Application consumers
```

The Core directory owns the shared infrastructure:

- AppKit initialization.
- RPC provider management.
- Contract registry.
- Wallet session management.
- Token operations.
- Blockchain data access.
- Transaction management.
- Error handling.

`web3-config.js` is an application-level compatibility facade. It must not become a second implementation of Core functionality.

## web3-config.js

### Purpose

The module provides selected Web3 objects and helpers for application components that still use the legacy integration interface.

### Current Exports

The current module exports:

| Export | Purpose |
|---|---|
| `JJS_CONTRACT` | JJS contract reference |
| `modal` | Reown AppKit modal reference |
| `PROJECT_ID` | AppKit project identifier |
| `rpcProvider` | RPC provider reference |
| `token` | Token contract reference |
| `formatUnits` | Token unit formatting helper |

These exports describe the current facade API. They do not represent the complete Core API.

Do not document additional exports unless they exist in the source file.

## Core Integration

New application code should import shared functionality directly from Core.

Example:

```javascript
import {
    AppKit,
    RPC,
    Registry,
    Wallet,
    Token,
    Data,
    Transaction,
    Error
} from "../assets/js/core/index.js";
```

Use the correct relative path for each application directory.

Prefer the relevant Core namespace instead of creating another provider, wallet manager, contract registry, or transaction implementation.

## Configuration

Application configuration must be loaded through the central configuration system.

Primary configuration:

`config/app-config.json`

Configuration loader:

`config/config-loader.js`

Avoid duplicating the following values in application modules:

- Network settings.
- Chain ID.
- RPC endpoints.
- Contract addresses.
- Token metadata.
- Explorer URLs.
- Application URLs.
- Shared dependency configuration.

Contract ABIs remain in JavaScript modules rather than the central JSON configuration.

## Dependency Rules

Maintain the following rules:

1. Core is the primary shared Web3 infrastructure.
2. The configuration loader provides validated application configuration.
3. Application modules consume Core APIs.
4. The facade must not create duplicate Core implementations.
5. Core modules must not import `web3-config.js`.
6. Do not introduce circular dependencies.
7. Do not silently replace missing contract addresses with fallback addresses.

## Migration Policy

`web3-config.js` may be retired only after all application consumers have migrated to Core.

Before removing it:

1. Search the entire repository for `web3-config.js` imports.
2. Identify every remaining consumer.
3. Migrate consumers to the appropriate Core namespace.
4. Verify all import paths.
5. Test wallet connection and session restoration.
6. Test read-only RPC operations.
7. Test token balance and contract reads.
8. Test transaction preparation and execution.
9. Run the application diagnostics.
10. Remove the facade only after no runtime consumer depends on it.

Do not remove the facade merely because Core already exists.

## Security

- Never expose private keys or secret credentials.
- Do not request signatures without explicit user interaction.
- Do not execute transactions during read-only operations.
- Validate contract addresses before contract interaction.
- Use the configured Polygon Mainnet network.
- Keep transaction signing separate from read-only RPC operations.

## Maintenance

When updating this directory:

- Keep documentation synchronized with actual exports.
- Preserve compatibility until consumers are migrated.
- Keep shared configuration centralized.
- Avoid duplicating Core functionality.
- Verify application imports after every API change.
