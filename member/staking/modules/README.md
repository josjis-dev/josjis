
# JosJis Staking Modules

This directory contains the staking-specific JavaScript modules used by the JosJis Staking application.

Each module has a defined responsibility and works with the shared JosJis configuration and Core infrastructure.

## 1. Module Structure

```text
modules/
├── README.md
├── config.js
├── contracts.js
├── dashboard.js
├── helpers.js
├── positions.js
└── staking-actions.js
```

## 2. Module Responsibilities

| Module | Responsibility |
|---|---|
| `config.js` | Loads shared settings and exports staking configuration, token and staking ABIs, duration labels, and token units. |
| `contracts.js` | Initializes token and staking contract access and provides contract operations. |
| `dashboard.js` | Retrieves dashboard statistics, token balances, and staking summaries. |
| `helpers.js` | Provides formatting, parsing, validation, countdown, and error-handling utilities. |
| `positions.js` | Retrieves staking position data and processes position-related events. |
| `staking-actions.js` | Handles token approval, staking, principal withdrawal, and reward claims. |

## 3. Main Application Controller

The main application controller is:

```text
../staking.js
```

It coordinates the staking modules and manages:

- Application initialization.
- Wallet session synchronization.
- Contract initialization.
- Dashboard refresh.
- Staking actions.
- Position actions.
- Transaction status messages.
- User interface updates.

Individual modules should not duplicate responsibilities already handled by the main controller or JosJis Core.

## 4. Configuration Architecture

The staking application uses the central configuration system.

```text
config/
├── app-config.json
├── config-loader.js
└── version.json
```

Relevant shared modules:

```text
assets/js/core/
├── contract-registry.js
├── rpc-manager.js
├── wallet-manager.js
├── token-manager.js
├── data-manager.js
├── transaction-manager.js
├── error-manager.js
└── index.js
```

The staking configuration module loads shared settings through:

```javascript
import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();
```

Use the correct relative path when importing the configuration loader from another directory.

## 5. Runtime Configuration

The staking configuration derives values from the central application configuration.

These include:

- Polygon chain ID.
- Staking deployment block.
- Automatic refresh interval.
- Event scan chunk size.
- Event scan overlap.
- Event scan concurrency.
- Position batch size.
- Cache duration.
- Transaction confirmations.
- Transaction timeout.
- JJS token decimals.
- JJS token contract address.
- Staking contract address.

The central configuration is the source of truth for shared public settings.

Do not introduce duplicate deployment settings in individual modules.

## 6. Contract ABIs

Contract ABIs are maintained in JavaScript modules.

The staking modules require ABI definitions for the following operations.

### ERC-20 Token

- `balanceOf`
- `allowance`
- `approve`

### Staking Contract

Read operations:

- `availableRewards`
- `durationConfigs`
- `nextPositionId`
- `owner`
- `pendingOwner`
- `positions`
- `stakingPaused`
- `stakingToken`
- `totalReservedRewards`
- `totalStaked`

User operations:

- `stake`
- `withdrawPrincipal`
- `claimReward`

Reward management:

- `fundRewards`
- `withdrawUnusedRewards`

Owner management:

- `setDuration`
- `setPaused`

Ownership management:

- `acceptOwnership`
- `transferOwnership`
- `renounceOwnership`

Events:

- `DurationUpdated`
- `OwnershipTransferStarted`
- `OwnershipTransferred`
- `PauseUpdated`
- `PrincipalWithdrawn`
- `RewardClaimed`
- `RewardsFunded`
- `Staked`
- `UnusedRewardsWithdrawn`

The actual deployed contract ABI and implementation remain authoritative.

## 7. Dependencies

The application uses shared dependencies:

| Dependency | Configuration Source |
|---|---|
| Ethers.js | `config/app-config.json` |
| Reown AppKit | `config/app-config.json` |
| Reown Ethers Adapter | `config/app-config.json` |
| JosJis Core | `assets/js/core/` |
| Central Configuration Loader | `config/config-loader.js` |

Do not hardcode dependency versions in individual modules or documentation.

Always use the central configuration as the source of truth.

## 8. Development Guidelines

1. Keep each module focused on one responsibility.
2. Use JavaScript ES modules.
3. Reuse JosJis Core services.
4. Avoid duplicate wallet initialization.
5. Avoid duplicate RPC provider management.
6. Load shared settings through the central configuration.
7. Keep contract ABIs in JavaScript modules.
8. Preserve existing exports unless changes are required.
9. Validate wallet and network state before transactions.
10. Validate contract readiness before transaction execution.
11. Never silently replace an invalid contract address.
12. Require explicit user confirmation for every transaction.
13. Keep documentation aligned with actual module functionality.

## 9. Security Guidelines

- Never store private keys or seed phrases in source files.
- Never expose wallet credentials.
- Validate the connected account before signing.
- Validate Polygon Mainnet before transactions.
- Use shared transaction infrastructure for signer access.
- Review approval amounts and transaction parameters.
- Never execute staking transactions automatically.
- Treat blockchain responses as untrusted until validated.

## 10. Architecture Principle

JosJis Staking follows a layered architecture:

```text
Central Configuration
        |
        v
Configuration Loader
        |
        v
JosJis Core
        |
        v
Staking Modules
        |
        v
Staking Application
        |
        v
Polygon Mainnet
```

Central configuration manages shared public settings.

JosJis Core provides reusable Web3 infrastructure.

Staking modules implement staking-specific functionality.

The main application controller coordinates the user interface and application workflow.

---

JosJis — One token. One community. Many possibilities.
