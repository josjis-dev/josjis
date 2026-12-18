
# JosJis JavaScript Assets

This directory contains shared JavaScript modules used by the JosJis website and Web3 applications.

The modules provide reusable interface components, Web3 infrastructure, wallet integration, blockchain data access, and system diagnostics.

## 1. Directory Structure

```text
assets/js/
├── README.md
├── components.js
├── core/
│   ├── README.md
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
```

## 2. Shared Interface Modules

| File | Responsibility |
|---|---|
| `components.js` | Shared page component integration. |
| `header.js` | Shared website header functionality. |
| `footer.js` | Shared website footer functionality. |
| `my-assets.js` | My Assets interface functionality. |

Shared interface modules should avoid duplicating functionality provided by individual application pages.

## 3. JosJis Core

The `core/` directory contains reusable Web3 infrastructure.

| Module | Responsibility |
|---|---|
| `rpc-manager.js` | RPC provider management, health checks, and failover. |
| `contract-registry.js` | Network, token, contract, and ABI registry. |
| `wallet-manager.js` | Wallet connection state and AppKit integration. |
| `token-manager.js` | Token metadata, balances, supply, and allowance reads. |
| `data-manager.js` | Shared application data and cache management. |
| `transaction-manager.js` | Wallet provider, signer, and transaction operations. |
| `error-manager.js` | Error classification, normalization, and runtime monitoring. |
| `index.js` | Central namespace-based Core entry point. |

### Core Entry Point

Applications can import Core modules through:

```javascript
import * as Core from "./core/index.js";
```

Available namespaces:

```javascript
Core.RPC
Core.Registry
Core.Wallet
Core.Token
Core.Data
Core.Transaction
Core.Error
```

Use the relevant namespace instead of creating duplicate shared infrastructure.

The import path must be adjusted according to the location of the importing file.

## 4. Diagnostic Module

The `diagnostic/` directory contains system diagnostic functionality.

Main file:

```text
diagnostic/system-diagnostic.js
```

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

## 5. Central Configuration

Shared public settings are maintained outside this directory.

```text
config/
├── README.md
├── app-config.json
├── config-loader.js
└── version.json
```

Configuration loading should use:

```javascript
import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();
```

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

## 6. Architecture

JosJis JavaScript assets follow a shared infrastructure architecture:

```text
Central Configuration
        |
        v
Configuration Loader
        |
        v
JosJis Core
        |
        +------------------+
        |                  |
        v                  v
Shared Components     Application Modules
        |                  |
        +--------+---------+
                 |
                 v
          Polygon Mainnet
```

Responsibilities should remain separated:

- Configuration Loader manages shared application settings.
- Core manages reusable Web3 infrastructure.
- Shared components manage common interface functionality.
- Application modules manage page-specific behavior.

## 7. Architecture Guidelines

1. Use JavaScript ES modules.
2. Keep each module focused on its responsibility.
3. Reuse existing Core functionality.
4. Avoid duplicate wallet initialization.
5. Avoid duplicate RPC initialization.
6. Keep shared public configuration centralized.
7. Keep contract ABIs in JavaScript modules.
8. Preserve existing exports when updating modules.
9. Do not silently replace missing contract addresses.
10. Validate network and contract information before transactions.
11. Require explicit user interaction for wallet transactions.
12. Keep imports consistent with the actual repository structure.
13. Avoid unnecessary external dependencies.

## 8. Security Guidelines

- Never store private keys or seed phrases in frontend code.
- Never expose confidential credentials.
- Do not automatically execute transactions.
- Validate the connected wallet and network.
- Require wallet confirmation for every transaction.
- Treat RPC and external data as untrusted until validated.
- Validate contract addresses before interacting with contracts.
- Review token approval amounts and transaction parameters.

## 9. Dependencies

External library sources and versions are managed through:

```text
config/app-config.json
```

Always check the central configuration before changing or documenting dependency versions.

Do not maintain independent hardcoded dependency versions in individual application modules.

## 10. Related Documentation

- [Assets Overview](../README.md)
- [JosJis Core](core/README.md)
- [Central Configuration](../../config/README.md)
- [Web3 Configuration](../../web3/README.md)

---

JosJis — One token. One community. Many possibilities.
