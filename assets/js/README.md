josjis JavaScript Assets

This directory contains shared JavaScript modules used by the josjis website and Web3 applications.

It includes shared interface components, Core infrastructure, diagnostics, and page-specific scripts.

Directory Structure

assets/js/
├── README.md
├── components.js
├── header.js
├── footer.js
├── my-assets.js
├── diagnostic/
│   └── system-diagnostic.js
└── core/
    ├── README.md
    ├── appkit-manager.js
    ├── rpc-manager.js
    ├── contract-registry.js
    ├── wallet-manager.js
    ├── token-manager.js
    ├── data-manager.js
    ├── transaction-manager.js
    ├── error-manager.js
    ├── index.js
    ├── public/
    │   ├── appkit.js
    │   ├── registry.js
    │   ├── rpc.js
    │   ├── token.js
    │   ├── data.js
    │   ├── wallet.js
    │   ├── transaction.js
    │   └── error.js
    └── transaction/
        ├── approval-manager.js
        ├── diagnostics.js
        ├── explorer-helper.js
        ├── native-transactions.js
        ├── provider-manager.js
        ├── signer-manager.js
        ├── token-transactions.js
        ├── transaction-monitor.js
        └── validator.js

Shared Interface Modules

File| Responsibility
"components.js"| Shared interface component integration.
"header.js"| Shared website header.
"footer.js"| Shared website footer.
"my-assets.js"| My Assets page functionality.

These files should reuse shared infrastructure instead of implementing duplicate Web3 services.

josjis Core

The "core/" directory provides the shared Web3 infrastructure.

Module| Responsibility
"appkit-manager.js"| Shared Reown AppKit initialization.
"rpc-manager.js"| Read-only RPC providers, health checks, and failover.
"contract-registry.js"| Network, token, contract, and ABI registry.
"wallet-manager.js"| Wallet connection state and session management.
"token-manager.js"| Token information, balances, supply, and allowance reads.
"data-manager.js"| Shared data retrieval and cache management.
"transaction-manager.js"| Public transaction API and transaction module coordination.
"error-manager.js"| Error classification, normalization, and runtime monitoring.
"index.js"| Aggregate Core namespace entry point.
"public/"| Selective namespace entry points.
"transaction/"| Dedicated transaction and signer modules.

Core Import

import * as Core from "./core/index.js";

Available namespaces:

Core.AppKit
Core.RPC
Core.Registry
Core.Wallet
Core.Token
Core.Data
Core.Transaction
Core.Error

Adjust the relative import path according to the importing file.

For selective imports, use the corresponding files in "core/public/".

See "Core README" (core/README.md) for details.

Diagnostic Module

The diagnostic module is:

diagnostic/system-diagnostic.js

It checks the configured application infrastructure, including:

- RPC connectivity and network information.
- Contract Registry configuration.
- Wallet session state.
- Token information and balances.
- Data Manager operations.
- Error Manager functionality.
- Runtime error monitoring.
- Transaction provider readiness.
- Liquidity configuration and pool information.
- Staking contract configuration.

Diagnostic operations should not automatically submit blockchain transactions or request wallet signatures.

Diagnostic results indicate the status of checks at the time they are executed. They do not guarantee that future transactions will succeed.

Central Configuration

Shared public settings are maintained outside this directory:

config/
├── app-config.json
├── version.json
├── config-loader.js
├── config-schema.js
├── config-validator.js
├── config-utils.js
└── validators/

Application modules should load configuration through "config-loader.js".

Example:

import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

The relative path must match the location of the importing module.

Shared configuration includes:

- Network settings.
- RPC endpoints.
- Token metadata.
- Contract addresses.
- Staking settings.
- Liquidity settings.
- External dependency sources and versions.

Contract ABIs remain in JavaScript modules.

Architecture

Central Configuration
        |
        v
Configuration Loader
        |
        v
    josjis Core
        |
        +-----------------------+
        |                       |
        v                       v
Shared Interface          Application Modules
Components                and Pages
        |                       |
        +-----------+-----------+
                    |
                    v
              Polygon Mainnet

Core provides shared infrastructure. Interface components and application modules consume that infrastructure.

Independent applications, such as josjis Staking, maintain their own application code and deployment while using their respective configuration and infrastructure.

Development Guidelines

1. Use JavaScript ES modules.
2. Reuse existing Core functionality.
3. Avoid duplicate wallet initialization.
4. Avoid duplicate RPC provider management.
5. Load shared settings through the central configuration.
6. Keep contract ABIs in JavaScript modules.
7. Preserve existing exports and public namespaces.
8. Validate wallet and network state before transactions.
9. Do not silently replace missing contract addresses.
10. Keep page-specific functionality outside Core.
11. Avoid circular dependencies.
12. Avoid unnecessary external dependencies.
13. Keep independently deployed applications in their respective repositories.

Security Guidelines

- Never store private keys or seed phrases in source files.
- Never expose confidential credentials.
- Do not automatically execute transactions.
- Validate the connected wallet and network.
- Require explicit user confirmation for transactions.
- Validate contract addresses before interaction.
- Treat RPC and external data as untrusted until validated.

Related Documentation

- "Repository Overview" (../../README.md)
- "JosJis Core" (core/README.md)
- "Central Configuration" (../../config/README.md)
- "Member Area" (../../member/README.md)
- "Liquidity Center" (../../liquidity/README.md)
- "Staking Application" (https://staking.josjis.dev/)
- "Staking Repository" (https://github.com/josjis-dev/josjis-staking)

---

josjis — One token. One community. Many possibilities.
