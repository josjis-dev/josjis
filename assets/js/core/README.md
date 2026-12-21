
# josjis Core

## Overview

josjis Core is the shared Web3 infrastructure layer for josjis applications.

It provides reusable modules for:

- Reown AppKit initialization.
- Read-only blockchain RPC connections.
- Network and smart contract registry.
- Wallet connection and account state.
- Token balances and allowances.
- Shared application data.
- Blockchain transaction execution and monitoring.
- Centralized error handling.

Core separates shared blockchain infrastructure from application-specific pages and presentation logic.

## Architecture

```text
Application Modules
        |
        v
Core Public API
        |
        +----------------------+
        |                      |
        v                      v
    index.js                public/
  Aggregate API          Selective APIs
        |                      |
        +----------+-----------+
                   |
                   v
             Core Modules
                   |
        +----------+----------+
        |          |          |
        v          v          v
      AppKit      RPC      Registry
        |          |          |
        +----------+----------+
                   |
        +----------+----------+
        |          |          |
        v          v          v
      Wallet     Token       Data
                   |
                   v
               Transaction
                   |
                   v
                 Error
                   |
                   v
        Central Configuration
```

The diagram represents the logical architecture. It does not mean every module imports every other module.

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

Core provides two ways to access its functionality.

### 1. Aggregate Entry Point

File: `index.js`

The aggregate entry point exports all eight Core namespaces.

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

Use this entry point when an application needs multiple Core namespaces.

Important:

- `index.js` uses static namespace exports.
- Importing it can evaluate all exported Core modules and their dependencies.
- It does not implement lazy loading.
- It must not contain blockchain business logic.
- It must preserve the existing namespace API.

### 2. Selective Public Entry Points

Directory: `public/`

The `public/` directory provides separate entry points for individual Core namespaces.

| File | Namespace | Source module |
|---|---|---|
| `public/appkit.js` | AppKit | `appkit-manager.js` |
| `public/registry.js` | Registry | `contract-registry.js` |
| `public/rpc.js` | RPC | `rpc-manager.js` |
| `public/token.js` | Token | `token-manager.js` |
| `public/data.js` | Data | `data-manager.js` |
| `public/wallet.js` | Wallet | `wallet-manager.js` |
| `public/transaction.js` | Transaction | `transaction-manager.js` |
| `public/error.js` | Error | `error-manager.js` |

Example: import only RPC.

```javascript
import { RPC } from "./assets/js/core/public/rpc.js";

const provider = RPC.getProvider();
```

Example: import only Token.

```javascript
import { Token } from "./assets/js/core/public/token.js";

const balances = await Token.getAllBalances();
```

Example: import multiple selected namespaces.

```javascript
import { RPC } from "./assets/js/core/public/rpc.js";
import { Registry } from "./assets/js/core/public/registry.js";
import { Wallet } from "./assets/js/core/public/wallet.js";
```

Adjust relative paths according to the location of the importing file.

Selective entry points help applications avoid importing the aggregate `index.js` when they only need a specific namespace.

They do not guarantee that every dependency of the selected module is excluded. JavaScript still evaluates the selected module's own dependency graph.

## Central Configuration

Core uses the centralized configuration system.

Configuration flow:

```text
config/version.json
        |
        v
config/app-config.json
        |
        v
config/config-loader.js
        |
        v
Core Modules
        |
        v
Application Modules
```

Core modules must obtain shared configuration through the central configuration loader.

Example:

```javascript
import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();
```

The relative import path must match the location of the importing module.

### Configuration Rules

1. Do not duplicate shared application configuration.
2. Do not fetch configuration JSON directly from individual Core modules.
3. Do not hardcode network settings or contract addresses.
4. Do not silently replace invalid contract addresses with fallback addresses.
5. Keep shared application settings in the central configuration.
6. Keep contract ABIs in JavaScript modules.
7. Validate configuration before using critical network or contract values.

## Core Modules

### 1. AppKit Manager

File: `appkit-manager.js`

Responsible for:

- Creating the shared Reown AppKit instance.
- Initializing the Ethers adapter.
- Loading configured network information.
- Validating AppKit configuration.
- Exposing the shared modal instance.
- Exposing the configured project ID.

Architecture rules:

- Owns the shared AppKit instance.
- Must not import `wallet-manager.js`.
- Must not import `web3-config.js`.
- Must not import `index.js`.

### 2. RPC Manager

File: `rpc-manager.js`

Responsible for:

- Configured read-only RPC providers.
- RPC endpoint validation.
- Provider health monitoring.
- Request timeouts.
- Eligible request retries.
- Provider failover.
- Active RPC information.

RPC is intended for blockchain read operations.

Wallet signing must not be handled by the RPC Manager.

### 3. Contract Registry

File: `contract-registry.js`

Responsible for:

- Network information.
- Contract addresses.
- Contract ABIs.
- Token registry.
- Contract lookup utilities.
- Shared blockchain configuration access.

Contract addresses and network settings must remain centralized.

### 4. Wallet Manager

File: `wallet-manager.js`

Responsible for:

- Wallet connection state.
- Connected account information.
- Active network information.
- Wallet connection interface.
- Wallet disconnection.
- Wallet state subscriptions.

The Wallet Manager uses the shared AppKit instance.

It must not import `web3-config.js` or `index.js`.

### 5. Token Manager

File: `token-manager.js`

Responsible for:

- Native token balances.
- ERC-20 balances.
- Token supply.
- Token allowances.
- Registered token information.
- Token-related read operations.

Token operations should use the centralized registry and configured RPC infrastructure.

### 6. Data Manager

File: `data-manager.js`

Responsible for:

- Shared application data.
- Data retrieval.
- Data caching.
- Reusable data utilities.

Application-specific data presentation must remain outside Core.

### 7. Transaction Manager

File: `transaction-manager.js`

The Transaction Manager provides the public transaction namespace and delegates functionality to dedicated modules in the `transaction/` directory.

| Module | Responsibility |
|---|---|
| `provider-manager.js` | Wallet transaction provider management |
| `signer-manager.js` | Browser provider and signer management |
| `validator.js` | Transaction validation |
| `token-transactions.js` | ERC-20 token transactions |
| `native-transactions.js` | Native token transactions |
| `approval-manager.js` | Token approvals and allowance checks |
| `transaction-monitor.js` | Transaction confirmation monitoring |
| `explorer-helper.js` | Explorer URL utilities |
| `diagnostics.js` | Wallet and signer diagnostics |

Responsibilities include:

- Wallet transaction providers.
- Signer management.
- Transaction request validation.
- Native token transfers.
- ERC-20 transactions.
- Token approvals.
- Transaction confirmation monitoring.
- Explorer links.
- Transaction diagnostics.

Signing operations must use the connected wallet provider and signer.

Never use a read-only RPC provider as a substitute for a wallet signer.

### 8. Error Manager

File: `error-manager.js`

Responsible for:

- Error classification.
- Error normalization.
- User-friendly error messages.
- Centralized error logging.
- Runtime error history.
- Global JavaScript error monitoring.

Use the actual exported function signatures when calling error-handling utilities.

## Dependency Principles

Core follows these dependency principles:

1. Shared configuration is loaded through `config-loader.js`.
2. AppKit owns the shared wallet connection interface.
3. RPC handles read-only blockchain access.
4. Wallet handles wallet connection state.
5. Transaction modules handle signing and transaction execution.
6. Registry provides shared network and contract information.
7. Internal modules import only the dependencies they need.
8. Internal Core modules must not import `index.js`.
9. Core modules must not depend on application page scripts.
10. Circular dependencies must be avoided.

Important restrictions:

```text
appkit-manager.js
    must not import wallet-manager.js

wallet-manager.js
    must not import web3-config.js

Core internal modules
    must not import core/index.js

Core modules
    must not depend on application page scripts
```

## Web3 Integration Facade

File: `web3/web3-config.js`

The Web3 integration facade belongs to the application integration layer, not the Core module directory.

It may connect application-level Web3 configuration with Core functionality.

Its responsibilities may include exposing:

- Shared AppKit modal.
- Reown project ID.
- Contract information.
- Read-only RPC provider.
- Token contract interfaces.
- Unit formatting utilities.

The facade must not initialize a second independent AppKit instance.

Core modules must never import `web3-config.js`.

This keeps the dependency direction clear:

```text
Core
  |
  v
Web3 Integration Facade
  |
  v
Application Pages
```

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

Changes to namespace names or public entry points require checking application imports before migration.

Do not remove or rename existing public exports without checking their usage across the repository.

## Architecture Rules

1. Keep Core functionality centralized.
2. Use `index.js` when multiple namespaces are needed.
3. Use `public/` entry points when only selected namespaces are needed.
4. Keep one shared Reown AppKit instance.
5. Do not initialize another AppKit instance in application pages.
6. Do not duplicate Core functionality.
7. Do not create separate RPC managers in application modules.
8. Do not duplicate contract addresses or network settings.
9. Load shared configuration through `config-loader.js`.
10. Keep wallet signing separate from read-only RPC connections.
11. Use Transaction Manager for transaction operations.
12. Use Error Manager for centralized error handling.
13. Keep ABIs in JavaScript modules.
14. Avoid circular dependencies.
15. Keep application page layout and presentation logic outside Core.
16. Preserve existing public namespace names.
17. Do not introduce silent contract-address fallbacks.
18. Keep source code, comments, identifiers, and error messages in English.

## Maintenance Guidelines

Before modifying Core modules:

1. Check existing imports and exports.
2. Check all public entry points.
3. Check application dependencies.
4. Check for circular imports.
5. Preserve public API compatibility.
6. Verify central configuration integration.
7. Verify wallet connection and restoration.
8. Verify read-only RPC operations.
9. Verify transaction provider and signer operations.
10. Verify token balance and allowance operations.
11. Verify error handling.
12. Run relevant application diagnostics.

Avoid changing unrelated application behavior during Core maintenance.

## Important

josjis Core is the shared Web3 infrastructure layer.

- `index.js` provides the aggregate public API.
- `public/` provides selective public APIs.
- `appkit-manager.js` owns the shared Reown AppKit instance.
- `rpc-manager.js` handles read-only RPC connections.
- `contract-registry.js` centralizes network and contract information.
- `wallet-manager.js` manages wallet connection state.
- `transaction-manager.js` coordinates transaction operations.
- `web3-config.js` belongs to the application integration layer.

Keep Core centralized, reusable, modular, and free from circular dependencies.
