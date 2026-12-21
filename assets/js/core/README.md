
# josjis Core

## Overview

josjis Core is the centralized Web3 infrastructure used by josjis websites and applications.

It provides a shared foundation for:

- Reown AppKit initialization.
- Read-only blockchain RPC connections.
- Network and smart contract registry.
- Wallet connection and account state.
- Token balances and allowances.
- Application data management.
- Blockchain transaction execution.
- Transaction monitoring.
- Centralized error handling.

The Core is designed to keep blockchain infrastructure reusable, consistent, and independent from individual application page layouts.

## Architecture

```text
Application Modules
        |
        v
assets/js/core/index.js
        |
        +--> AppKit
        |
        +--> RPC
        |
        +--> Registry
        |
        +--> Wallet
        |
        +--> Token
        |
        +--> Data
        |
        +--> Transaction
        |
        +--> Error
        |
        v
Centralized Web3 Infrastructure
```

### Dependency Principles

The architecture follows these principles:

1. Application modules use the Core public entry point.
2. Internal Core modules may import other internal Core modules directly.
3. The AppKit manager must remain independent from Wallet Manager.
4. Wallet Manager must not import the Web3 integration facade.
5. Read-only RPC connections must remain separate from wallet signing.
6. Shared configuration must come from the central configuration loader.
7. Circular dependencies must be avoided.

## Directory Structure

```text
assets/js/core/
├── README.md
├── index.js
├── appkit-manager.js
├── rpc-manager.js
├── contract-registry.js
├── wallet-manager.js
├── token-manager.js
├── data-manager.js
├── transaction-manager.js
├── error-manager.js
└── transaction/
    ├── provider-manager.js
    ├── signer-manager.js
    ├── token-transactions.js
    ├── native-transactions.js
    ├── approval-manager.js
    ├── transaction-monitor.js
    ├── explorer-helper.js
    └── diagnostics.js
```

## Central Configuration

The Core uses the centralized configuration system.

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

Core modules must obtain shared configuration through `config-loader.js`.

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

- Do not duplicate shared configuration.
- Do not fetch configuration JSON directly from individual Core modules.
- Do not hardcode contract addresses or network settings.
- Do not silently replace invalid contract addresses with fallback addresses.
- Keep shared application settings in the central configuration.
- Keep contract ABIs in JavaScript modules.

## Public Entry Point

`index.js` is the public entry point for application-level Core imports.

It exports eight namespaces:

| Namespace | Module | Responsibility |
|---|---|---|
| AppKit | appkit-manager.js | Shared Reown AppKit instance |
| RPC | rpc-manager.js | Read-only RPC connections |
| Registry | contract-registry.js | Network and contract registry |
| Wallet | wallet-manager.js | Wallet connection and account state |
| Token | token-manager.js | Token balances and allowances |
| Data | data-manager.js | Shared application data |
| Transaction | transaction-manager.js | Blockchain transaction operations |
| Error | error-manager.js | Centralized error handling |

## Application Imports

Application modules should import Core through `index.js`.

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
} from "./assets/js/core/index.js";
```

Adjust the relative path according to the importing file.

Do not import individual internal Core modules directly from application pages unless a specific integration requirement makes it necessary.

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

Example:

```javascript
const modal = AppKit.modal;

modal.open();
```

Architecture rules:

- This module owns the single shared AppKit instance.
- It may depend on the central configuration loader and external AppKit dependencies.
- It must not import `wallet-manager.js`.
- It must not import `web3-config.js`.
- It must not import `index.js`.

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

Example:

```javascript
const provider = RPC.getProvider();

const activeRPC = RPC.getActiveRPC();
```

Wallet signing must not be handled by the RPC manager.

### 3. Contract Registry

File: `contract-registry.js`

Responsible for:

- Network information.
- Contract addresses.
- Contract ABIs.
- Token registry.
- Contract lookup utilities.
- Shared blockchain configuration access.

Example:

```javascript
const network = Registry.NETWORK;

const contracts = Registry.CONTRACTS;
```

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

Example:

```javascript
const account = Wallet.getAccount();
```

The Wallet Manager uses the shared AppKit instance from `appkit-manager.js`.

It must not import the Web3 integration facade.

### 5. Token Manager

File: `token-manager.js`

Responsible for:

- Native token balances.
- ERC-20 balances.
- Token supply.
- Token allowances.
- Registered token information.
- Token-related read operations.

Example:

```javascript
const balances = await Token.getAllBalances();
```

Token operations should use the centralized registry and configured RPC infrastructure.

### 6. Data Manager

File: `data-manager.js`

Responsible for:

- Shared application data.
- Data retrieval.
- Data caching.
- Reusable data utilities.

Application-specific data presentation should remain outside the Core.

### 7. Transaction Manager

File: `transaction-manager.js`

The Transaction Manager is a public facade for dedicated transaction modules.

It delegates transaction operations to:

| Module | Responsibility |
|---|---|
| provider-manager.js | Wallet transaction provider management |
| signer-manager.js | Browser provider and signer management |
| token-transactions.js | ERC-20 token transfers |
| native-transactions.js | Native token transfers |
| approval-manager.js | Token approvals and allowance checks |
| transaction-monitor.js | Transaction confirmation monitoring |
| explorer-helper.js | Transaction and address explorer URLs |
| diagnostics.js | Wallet and signer diagnostics |

Responsibilities include:

- Wallet transaction providers.
- Signer management.
- Transaction request validation.
- Native token transfers.
- ERC-20 transactions.
- Token approvals.
- Transaction confirmation monitoring.
- Transaction explorer links.
- Transaction diagnostics.

Example:

```javascript
Transaction.setWalletProvider(provider);
```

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

Example:

```javascript
try {
    // Application operation
} catch (error) {
    Error.handleError(error, "application");
}
```

Check the actual exported function signatures before using module-specific methods.

## Web3 Integration Facade

File: `web3/web3-config.js`

The Web3 integration facade connects application-level Web3 configuration with the Core.

It imports the Core public entry point:

```javascript
import {
    AppKit,
    Registry,
    RPC
} from "../assets/js/core/index.js";
```

Its responsibilities include exposing application-level integration values such as:

- Shared AppKit modal.
- Reown project ID.
- JJS contract information.
- Read-only RPC provider.
- Token contract interface.
- Unit formatting utilities.

The facade must not become a second AppKit initializer.

It must not create another independent wallet connection instance.

Core modules must never import `web3-config.js`.

This prevents circular dependency problems between Core and application integration modules.

## Dependency Direction

The intended dependency direction is:

```text
Central Configuration
        |
        v
AppKit Manager / RPC / Registry
        |
        v
Wallet / Token / Data
        |
        v
Transaction Modules
        |
        v
Application Integration
        |
        v
Application Pages
```

This diagram describes architectural responsibilities, not a requirement that every module import every module above it.

Important dependency restrictions:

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

Internal modules may import the specific internal dependencies they need.

## Architecture Rules

1. Application modules should use `core/index.js`.
2. Keep one shared Reown AppKit instance.
3. Do not initialize another AppKit instance in application pages.
4. Do not duplicate Core functionality.
5. Do not create separate RPC managers in application modules.
6. Do not duplicate contract addresses or shared network settings.
7. Read shared configuration through `config-loader.js`.
8. Keep wallet signing separate from read-only RPC connections.
9. Use `transaction-manager.js` for transaction operations.
10. Use `error-manager.js` for centralized error handling.
11. Keep ABIs in JavaScript modules.
12. Avoid circular dependencies.
13. Preserve existing public namespace names.
14. Do not introduce silent contract-address fallbacks.
15. Do not put application page layout or presentation logic in Core.
16. Keep source code, comments, identifiers, and error messages in English.

## Public API Compatibility

The following namespace exports must remain available in `index.js`:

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

Changes to these public namespace names require a coordinated application migration.

Do not remove or rename existing public exports without checking their usage across the repository.

## Maintenance Guidelines

Before changing Core modules:

1. Check existing imports and exports.
2. Check application dependencies.
3. Check for circular imports.
4. Preserve existing public API compatibility.
5. Verify central configuration integration.
6. Verify wallet connection and restoration.
7. Verify read-only RPC operations.
8. Verify transaction provider and signer operations.
9. Verify token balance and allowance operations.
10. Run the relevant application diagnostics.

Avoid changing unrelated application behavior during Core maintenance.

## Important

The Core is the shared Web3 infrastructure for josjis applications.

`index.js` is the public application entry point.

`appkit-manager.js` owns the shared Reown AppKit instance.

`web3-config.js` is an application integration facade, not a Core dependency.

Internal Core modules may communicate directly when necessary, but application modules should use the public Core API.

The architecture must remain centralized, reusable, secure, and free from circular dependencies.
