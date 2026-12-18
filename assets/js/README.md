JosJis JavaScript Assets

This directory contains shared JavaScript modules used by the JosJis website and Web3 applications.

Directory Structure

assets/js/
├── README.md
├── components.js
├── core/
│   ├── contract-registry.js
│   ├── data-manager.js
│   ├── error-manager.js
│   ├── index.js
│   ├── rpc-manager.js
│   ├── token-manager.js
│   ├── transaction-manager.js
│   └── wallet-manager.js
├── diagnostic/
│   └── system-diagnostic.js
├── footer.js
├── header.js
└── my-assets.js

1. Shared Interface Modules

File| Responsibility
"components.js"| Shared page component integration.
"header.js"| Shared website header functionality.
"footer.js"| Shared website footer functionality.
"my-assets.js"| My Assets interface functionality.

2. JosJis Core

The "core/" directory contains reusable Web3 infrastructure.

Module| Responsibility
"rpc-manager.js"| RPC provider management, health checks, and failover.
"contract-registry.js"| Network, token, contract, and ABI registry.
"wallet-manager.js"| Wallet connection state and AppKit integration.
"token-manager.js"| Token metadata, balances, supply, and allowance reads.
"data-manager.js"| Shared application data and cache management.
"transaction-manager.js"| Wallet provider, signer, and transaction operations.
"error-manager.js"| Error classification, normalization, and runtime monitoring.
"index.js"| Central namespace-based Core entry point.

Core Entry Point

Applications can import Core modules through:

import * as Core from "./core/index.js";

Available namespaces:

Core.RPC
Core.Registry
Core.Wallet
Core.Token
Core.Data
Core.Transaction
Core.Error

Use the relevant namespace instead of creating duplicate shared infrastructure.

3. Diagnostic Module

The "diagnostic/" directory contains system diagnostic functionality.

"system-diagnostic.js"

The diagnostic module checks:

- RPC connectivity and network information.
- Active RPC endpoint.
- Contract Registry configuration.
- Wallet connection state.
- Token metadata and balances.
- Shared Data Manager behavior.
- Error Manager functionality.
- Runtime errors and unhandled promise rejections.
- Transaction provider readiness.
- Configured liquidity infrastructure.
- Available staking configuration checks.

Diagnostic operations should remain read-oriented.

They must not automatically:

- Connect a wallet.
- Request a signature.
- Approve tokens.
- Submit blockchain transactions.
- Request private keys or seed phrases.

4. Central Configuration

Shared public settings are maintained outside this directory.

config/
├── README.md
├── app-config.json
├── config-loader.js
└── version.json

Configuration loading should use:

import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

Use the correct relative import path for each module.

Shared configuration should remain centralized, including:

- Network settings.
- RPC endpoints.
- Token metadata.
- Contract addresses.
- Liquidity settings.
- Staking settings.
- External dependency sources and versions.

Contract ABIs remain in JavaScript modules.

5. Architecture Guidelines

1. Use JavaScript ES modules.
2. Keep each module focused on its responsibility.
3. Reuse existing Core functionality.
4. Avoid duplicate wallet and RPC initialization.
5. Keep shared public configuration centralized.
6. Keep contract ABIs in JavaScript modules.
7. Preserve existing exports when updating modules.
8. Do not silently replace missing contract addresses.
9. Validate network and contract information before transactions.
10. Require explicit user interaction for wallet transactions.

6. Security Guidelines

- Never store private keys or seed phrases in frontend code.
- Never expose confidential credentials.
- Do not automatically execute transactions.
- Validate the connected wallet and network.
- Require wallet confirmation for every transaction.
- Treat RPC and external data as untrusted until validated.

7. Dependencies

External library sources and versions are managed through:

"config/app-config.json"

Always check the central configuration before changing or documenting dependency versions.

Do not maintain independent hardcoded dependency versions in individual application modules.

Related Documentation

- "Assets Overview" (../README.md)
- "Central Configuration" (../../config/README.md)
- "Web3 Configuration" (../../web3/README.md)

---

JosJis — One token. One community. Many possibilities.
