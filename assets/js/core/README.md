
# josjis Core

## Overview

The josjis Core is the centralized Web3 application infrastructure used by josjis websites and applications.

It provides reusable modules for:

- RPC connections
- Network and contract registry
- Wallet management
- Token operations
- Application data management
- Blockchain transactions
- Error handling

Application modules should use the Core public entry point instead of importing internal Core modules individually.

## Architecture

```text
Application Modules
        |
        v
assets/js/core/index.js
        |
        +--> rpc-manager.js
        |
        +--> contract-registry.js
        |
        +--> wallet-manager.js
        |
        +--> token-manager.js
        |
        +--> data-manager.js
        |
        +--> transaction-manager.js
        |
        +--> error-manager.js
        |
        v
Centralized Web3 Infrastructure
```

## Directory Structure

```text
assets/js/core/
├── README.md
├── index.js
├── rpc-manager.js
├── contract-registry.js
├── wallet-manager.js
├── token-manager.js
├── data-manager.js
├── transaction-manager.js
└── error-manager.js
```

## Central Configuration Integration

The Core uses the centralized configuration system.

Configuration flow:

```text
config/app-config.json
        |
        v
config/version.json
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

Core modules must obtain shared configuration through:

```javascript
import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();
```

The relative import path must match the location of the importing module.

Do not fetch configuration JSON directly from Core modules.

## Public Entry Point

`index.js` is the only public entry point for application-level Core imports.

It exports the following namespaces:

| Namespace | Module | Responsibility |
|---|---|---|
| RPC | rpc-manager.js | Read-only RPC connections and provider health |
| Registry | contract-registry.js | Network, contracts, ABIs, and registry utilities |
| Wallet | wallet-manager.js | Wallet connection and account state |
| Token | token-manager.js | Token balances, supply, and allowances |
| Data | data-manager.js | Shared application data |
| Transaction | transaction-manager.js | Transaction execution and monitoring |
| Error | error-manager.js | Error classification and reporting |

## Application Imports

Import Core modules through `index.js`.

```javascript
import {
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

### RPC

Use the RPC namespace for read-only blockchain connections.

```javascript
const provider = RPC.getProvider();

const activeRPC = RPC.getActiveRPC();
```

### Registry

Use the Registry namespace for network and contract information.

```javascript
const network = Registry.NETWORK;

const contracts = Registry.CONTRACTS;
```

### Wallet

Use the Wallet namespace for wallet connection state and operations.

```javascript
const account = Wallet.getAccount();
```

### Token

Use the Token namespace for token-related operations.

```javascript
const balances = await Token.getAllBalances();
```

### Data

Use the Data namespace for shared application data operations.

```javascript
const data = await Data.getData();
```

Check the exported function signatures before using module-specific methods.

### Transaction

Use the Transaction namespace for blockchain transactions.

```javascript
Transaction.setWalletProvider(provider);
```

Signing operations must use the connected wallet provider and signer.

### Error

Use the Error namespace for centralized error handling.

```javascript
try {
    // Application operation
} catch (error) {
    Error.handleError(error, "application");
}
```

The examples above are usage illustrations. Always verify the actual exported function signatures in the corresponding module.

## Module Responsibilities

### rpc-manager.js

Responsible for:

- Configured read-only RPC providers.
- RPC endpoint validation.
- Provider health monitoring.
- Request timeouts.
- Eligible request retries.
- Provider failover.
- Active RPC information.

Wallet signing must not be handled by the RPC manager.

### contract-registry.js

Responsible for:

- Network information.
- Contract addresses.
- Contract ABIs.
- Token registry.
- Contract lookup utilities.
- Shared blockchain configuration access.

### wallet-manager.js

Responsible for:

- Wallet connection state.
- Connected account information.
- Active network information.
- Wallet connection interface.
- Wallet disconnection.
- Wallet state subscriptions.

### token-manager.js

Responsible for:

- Native token balances.
- ERC-20 balances.
- Token supply.
- Token allowances.
- Registered token information.

### data-manager.js

Responsible for:

- Shared application data.
- Data retrieval.
- Data caching.
- Reusable data utilities.

### transaction-manager.js

Responsible for:

- Wallet transaction providers.
- Signer management.
- Transaction request validation.
- Native token transfers.
- ERC-20 transactions.
- Token approvals.
- Transaction confirmation monitoring.
- Transaction explorer links.
- Transaction diagnostics.

### error-manager.js

Responsible for:

- Error classification.
- Error normalization.
- User-friendly error messages.
- Centralized error logging.
- Runtime error history.
- Global JavaScript error monitoring.

## Architecture Rules

1. Application modules must import Core through `index.js`.
2. Do not duplicate Core functionality in application pages.
3. Do not create separate RPC managers in application modules.
4. Do not duplicate contract addresses or shared network settings.
5. Read shared configuration through `config-loader.js`.
6. Keep wallet signing separate from read-only RPC connections.
7. Use `transaction-manager.js` for transaction operations.
8. Use `error-manager.js` for centralized error handling.
9. Keep ABIs in JavaScript modules.
10. Avoid circular dependencies.
11. Preserve existing public namespace names.
12. Do not introduce silent contract-address fallbacks.
13. Keep source code, comments, identifiers, and error messages in English.

## Public API Compatibility

The following namespace exports must remain available:

```javascript
export * as RPC from "./rpc-manager.js";
export * as Registry from "./contract-registry.js";
export * as Wallet from "./wallet-manager.js";
export * as Token from "./token-manager.js";
export * as Data from "./data-manager.js";
export * as Transaction from "./transaction-manager.js";
export * as Error from "./error-manager.js";
```

Changes to these public namespace names require a coordinated application migration.

## Important

`index.js` is the public Core entry point.

Internal Core modules may import other internal Core modules when necessary.

Application modules should not bypass the public entry point by importing internal Core modules directly.

The Core must remain reusable, centralized, and independent from individual application page layouts.
