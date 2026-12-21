
# josjis Web3 Integration

## Overview

The `web3/` directory contains the application-level Web3 integration facade.

The current file is:

```text
web3/
└── web3-config.js
```

The facade connects application-level consumers with the shared JosJis Core infrastructure.

It is not the primary Web3 infrastructure layer.

## 1. Architecture

The current architecture is:

```text
config/
    |
    v
config-loader.js
    |
    v
assets/js/core/
    |
    v
web3/web3-config.js
    |
    v
Application Consumers
```

Responsibilities are separated as follows:

| Component | Responsibility |
|---|---|
| Central Configuration | Stores shared public application settings. |
| Configuration Loader | Loads and validates configuration. |
| JosJis Core | Manages shared Web3 infrastructure. |
| Web3 Integration Facade | Exposes selected Core functionality to application consumers. |
| Application Pages | Implement page-specific functionality. |

## 2. Current File

### `web3-config.js`

This module imports the centralized configuration and shared Core services.

Its integration responsibilities include exposing selected functionality such as:

- Shared AppKit modal.
- Reown project ID.
- Read-only RPC provider.
- Configured network information.
- Token contract interface.
- Token-related utilities.

The exact public exports are determined by the current implementation of `web3-config.js`.

Do not assume that every Core function is exposed through this facade.

## 3. Core Integration

The shared Web3 infrastructure is maintained in:

```text
assets/js/core/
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
└── transaction/
```

New application modules should prefer importing the required functionality directly from JosJis Core.

Example:

```javascript
import * as Core from "../assets/js/core/index.js";

const provider = Core.RPC.getProvider();
const wallet = Core.Wallet.getConnectionStatus();
```

Adjust relative paths according to the importing file.

## 4. Dependency Rules

1. Core modules must not import `web3-config.js`.
2. The facade must reuse the existing Core infrastructure.
3. Do not initialize a second independent Reown AppKit instance.
4. Do not create a duplicate RPC manager.
5. Do not duplicate contract addresses or network settings.
6. Load shared settings through the central configuration system.
7. Preserve existing facade exports while application consumers still depend on them.
8. Keep new application integrations aligned with the Core public API.

## 5. Migration Policy

The long-term architecture uses JosJis Core as the primary Web3 integration layer.

`web3-config.js` may be retired after all application consumers have migrated to Core.

Before removing the facade:

1. Search the entire repository for imports of `web3-config.js`.
2. Identify every remaining consumer.
3. Migrate each consumer to the appropriate Core namespace.
4. Verify AppKit initialization remains centralized.
5. Verify RPC reads still use Core RPC Manager.
6. Verify token operations use Core Token Manager.
7. Verify wallet signing uses Core Transaction Manager.
8. Run the relevant application diagnostics.
9. Confirm that no active page depends on the old facade.
10. Remove the facade only after the migration is verified.

Do not remove the file solely because Core already exists.

## 6. Security

- Never expose private keys or seed phrases.
- Do not store confidential credentials in frontend code.
- Validate network and contract information.
- Use read-only RPC for blockchain reads.
- Use the connected wallet provider for signing.
- Require explicit user confirmation for transactions.
- Never silently replace invalid contract addresses.

## 7. Related Documentation

- [JosJis Core](../assets/js/core/README.md)
- [JavaScript Assets](../assets/js/README.md)
- [Central Configuration](../config/README.md)
- [Member Area](../member/README.md)
- [Staking](../member/staking/README.md)

---

josjis — One token. One community. Many possibilities.
