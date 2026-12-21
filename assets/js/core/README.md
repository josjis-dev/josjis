
# josjis Core

## Overview

josjis Core is the shared Web3 infrastructure layer for josjis applications.

It provides reusable services for:

- Reown AppKit initialization.
- Read-only blockchain RPC connections.
- Network and contract registry.
- Wallet connection and session state.
- Token balances, supply, and allowances.
- Shared blockchain data and caching.
- Wallet providers and signer management.
- Token and native transactions.
- Transaction monitoring.
- Error handling and runtime diagnostics.

Core separates reusable Web3 infrastructure from application-specific pages and presentation logic.

## Architecture

```text
Central Configuration
        |
        v
Configuration Loader
        |
        v
    josjis Core
        |
        +-----------------------------+
        |                             |
        v                             v
   Core Public API              Internal Modules
        |                             |
        +-------------+---------------+
                      |
        +-------------+-------------+
        |             |             |
        v             v             v
      AppKit         RPC         Registry
        |             |             |
        +-------------+-------------+
                      |
        +-------------+-------------+
        |             |             |
        v             v             v
      Wallet         Token         Data
        |             |             |
        +-------------+-------------+
                      |
                      v
                 Transaction
                      |
                      v
                    Error
                      |
                      v
              Application Pages
```

The diagram represents logical responsibilities. It does not mean every module imports every other module.

## Directory Structure

```text
assets/js/core/
├── README.md
├── index.js
│
├── appkit-manager.js
├── rpc-manager.js
├── contract-registry.js
├── wallet-manager.js
├── token-manager.js
├── data-manager.js
├── transaction-manager.js
├── error-manager.js
│
├── public/
│   ├── appkit.js
│   ├── registry.js
│   ├── rpc.js
│   ├── token.js
│   ├── data.js
│   ├── wallet.js
│   ├── transaction.js
│   └── error.js
│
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
```

## Public API

Core provides two public import approaches.

### 1. Aggregate Entry Point

File: `index.js`

The aggregate entry point exports eight namespaces:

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
} from "./assets/js/core/index.js";
```

Alternatively:

```javascript
import * as Core from "./assets/js/core/index.js";

const provider = Core.RPC.getProvider();
```

The aggregate entry point:

- Exposes shared Core namespaces.
- Uses static namespace exports.
- Does not implement lazy loading.
- Must not contain application-specific business logic.
- Must preserve the existing namespace API.

### 2. Selective Public Entry Points

Directory: `public/`

Each file exposes one Core namespace.

| File | Namespace | Source |
|---|---|---|
| `public/appkit.js` | AppKit | `appkit-manager.js` |
| `public/registry.js` | Registry | `contract-registry.js` |
| `public/rpc.js` | RPC | `rpc-manager.js` |
| `public/token.js` | Token | `token-manager.js` |
| `public/data.js` | Data | `data-manager.js` |
| `public/wallet.js` | Wallet | `wallet-manager.js` |
| `public/transaction.js` | Transaction | `transaction-manager.js` |
| `public/error.js` | Error | `error-manager.js` |

Example:

```javascript
import { RPC } from "./assets/js/core/public/rpc.js";

const provider = RPC.getProvider();
```

Selective entry points avoid importing the aggregate entry point when an application only needs selected namespaces.

They do not guarantee that all dependencies of a selected module are excluded. JavaScript still evaluates that module's dependency graph.

## Central Configuration

Core obtains shared public settings through:

```text
config/
├── app-config.json
├── version.json
├── config-loader.js
├── config-schema.js
├── config-validator.js
├── config-utils.js
└── validators/
```

Configuration flow:

```text
app-config.json + version.json
                |
                v
        config-loader.js
                |
                v
       Configuration Validation
                |
                v
             Core
                |
                v
          Applications
```

Example:

```javascript
import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();
```

Use the relative path appropriate to the importing file.

### Configuration Rules

1. Do not duplicate shared application settings.
2. Do not fetch configuration JSON directly from individual Core modules.
3. Do not hardcode shared network settings or contract addresses.
4. Do not silently replace invalid addresses with fallback values.
5. Keep shared public settings in central configuration.
6. Keep contract ABIs in JavaScript modules.
7. Validate critical configuration before using it.

## Core Modules

### 1. AppKit Manager

File: `appkit-manager.js`

Responsibilities:

- Initialize the shared Reown AppKit instance.
- Initialize the configured Ethers adapter.
- Load configured network information.
- Validate AppKit configuration.
- Expose the shared modal instance.
- Expose the configured project ID.

Architecture rules:

- Owns the shared AppKit instance.
- Must not import `wallet-manager.js`.
- Must not import application page scripts.
- Must not import `index.js`.

### 2. RPC Manager

File: `rpc-manager.js`

Responsibilities:

- Create configured read-only RPC providers.
- Validate RPC endpoint configuration.
- Check provider health.
- Handle request timeouts.
- Retry eligible failed requests.
- Perform endpoint failover.
- Expose active RPC information.

RPC Manager is intended for blockchain read operations.

Use `rpcRequest()` or other appropriate health-aware methods when a read operation requires provider failover.

A provider returned by `getProvider()` should not automatically be assumed to perform health checks or failover for every subsequent operation.

Wallet signing must use the connected wallet provider and signer infrastructure, not a read-only RPC provider.

### 3. Contract Registry

File: `contract-registry.js`

Responsibilities:

- Expose network information.
- Expose registered contract addresses.
- Maintain contract ABIs.
- Provide token registry information.
- Provide contract lookup utilities.
- Expose shared blockchain configuration.
- Provide explorer URL utilities.

Shared contract addresses and network settings must remain centralized.

### 4. Wallet Manager

File: `wallet-manager.js`

Responsibilities:

- Read wallet connection state.
- Expose connected account information.
- Expose active network information.
- Open wallet connection and network interfaces.
- Disconnect the wallet.
- Subscribe to wallet and session changes.

Wallet Manager uses the shared AppKit instance.

It must not create an independent wallet connection system or import application page scripts.

### 5. Token Manager

File: `token-manager.js`

Responsibilities:

- Read native token balances.
- Read ERC-20 balances.
- Read token supply.
- Read token allowances.
- Expose registered token information.
- Provide token-related read operations.

Token operations should use the centralized registry and configured RPC infrastructure.

### 6. Data Manager

File: `data-manager.js`

Responsibilities:

- Retrieve shared application data.
- Manage reusable data operations.
- Cache blockchain data.
- Prevent unnecessary duplicate requests.
- Manage cache invalidation.

Application-specific data presentation remains outside Core.

### 7. Transaction Manager

File: `transaction-manager.js`

Transaction Manager exposes the public transaction namespace and coordinates dedicated modules in `transaction/`.

| Module | Responsibility |
|---|---|
| `provider-manager.js` | Wallet transaction provider and session management. |
| `signer-manager.js` | BrowserProvider and wallet signer management. |
| `validator.js` | Transaction and wallet validation. |
| `token-transactions.js` | ERC-20 transactions. |
| `native-transactions.js` | Native token transactions. |
| `approval-manager.js` | Token approvals and allowance checks. |
| `transaction-monitor.js` | Transaction confirmation monitoring. |
| `explorer-helper.js` | Explorer URL utilities. |
| `diagnostics.js` | Wallet and signer diagnostics. |

Signing operations must use the connected wallet provider and signer.

Never use a read-only RPC provider as a substitute for a wallet signer.

### 8. Error Manager

File: `error-manager.js`

Responsibilities:

- Classify errors.
- Normalize error objects.
- Provide readable error information.
- Record error history.
- Monitor global JavaScript errors.
- Monitor unhandled promise rejections.

Use the actual exported function signatures when calling Error Manager utilities.

## Dependency Principles

Core follows these rules:

1. Shared configuration is loaded through `config-loader.js`.
2. AppKit Manager owns the shared AppKit instance.
3. RPC Manager handles read-only blockchain access.
4. Wallet Manager handles wallet connection state.
5. Transaction Manager handles wallet signing and transaction execution.
6. Contract Registry provides shared network and contract information.
7. Internal modules import only the dependencies they require.
8. Internal Core modules must not import `index.js`.
9. Core modules must not depend on application page scripts.
10. Circular dependencies must be avoided.

## Application Integration

Application modules should consume the Core public API.

Example:

```javascript
import * as Core from "../assets/js/core/index.js";

const wallet = Core.Wallet;
const token = Core.Token;
const rpc = Core.RPC;
const transaction = Core.Transaction;
```

Use the appropriate relative path for each application directory.

Applications should not create duplicate:

- AppKit instances.
- RPC managers.
- Wallet session managers.
- Token registries.
- Transaction providers.

Shared infrastructure belongs in Core. Application-specific behavior belongs in the relevant application directory.

## Public API Compatibility

The aggregate `index.js` must preserve these namespace exports:

```javascript
export * as AppKit from "./appkit-manager.js";
export * as RPC from "./rpc-manager.js";
export * as Registry from "./contract-registry.js";
export * as Wallet from "./wallet-manager.js";
export * as Token from "./token-manager.js";
export * as Data from "./data-manager.js";
export * as Transaction from "./transaction-manager.js";
export * as Error from "./error-manager.js";
```

Each selective public entry point must preserve its corresponding namespace export.

Do not rename or remove public exports without checking application imports across the repository.

## Maintenance Guidelines

Before modifying Core:

1. Check existing imports and exports.
2. Check aggregate and selective public entry points.
3. Check application dependencies.
4. Check for circular imports.
5. Preserve public API compatibility.
6. Verify central configuration integration.
7. Verify wallet connection and restoration.
8. Verify read-only RPC operations.
9. Verify provider and signer operations.
10. Verify token balance and allowance operations.
11. Verify transaction validation and monitoring.
12. Verify error handling and diagnostics.

Avoid changing unrelated application behavior during Core maintenance.

## Important

josjis Core is the shared Web3 infrastructure layer.

- `index.js` provides the aggregate public API.
- `public/` provides selective namespace APIs.
- `appkit-manager.js` owns the shared Reown AppKit instance.
- `rpc-manager.js` manages read-only RPC connections.
- `contract-registry.js` centralizes network and contract information.
- `wallet-manager.js` manages wallet connection state.
- `transaction-manager.js` coordinates transaction operations.
- `error-manager.js` handles shared error management.

Keep Core centralized, reusable, modular, and free from circular dependencies.
