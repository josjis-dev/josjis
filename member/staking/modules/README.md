
# josjis Staking Modules

This directory contains the staking-specific JavaScript modules used by the josjis Staking application.

The modules use the central configuration system and shared JosJis Core infrastructure.

## 1. Module Structure

```text
member/staking/modules/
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
| `config.js` | Loads shared settings and exports staking configuration, token ABI, staking ABI, duration labels, and token units. |
| `contracts.js` | Provides read-only token and staking contract operations. |
| `dashboard.js` | Retrieves token balance, global staking status, and user staking summaries. |
| `helpers.js` | Provides formatting, parsing, countdown, address validation, and error utilities. |
| `positions.js` | Discovers, retrieves, caches, and summarizes staking positions. |
| `staking-actions.js` | Handles wallet status, token approval, staking, principal withdrawal, and reward claims. |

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

## 4. Core Integration

Staking modules reuse the shared infrastructure in:

```text
assets/js/core/
├── appkit-manager.js
├── contract-registry.js
├── rpc-manager.js
├── wallet-manager.js
├── token-manager.js
├── data-manager.js
├── transaction-manager.js
├── error-manager.js
├── index.js
├── public/
└── transaction/
```

The staking modules use Core for:

- Read-only RPC requests.
- Token information and balance reads.
- Wallet session information.
- Wallet provider and signer access.
- Transaction execution.
- Transaction confirmation monitoring.
- Shared error handling.

Staking-specific business logic remains in the staking modules.

## 5. Central Configuration

Shared public settings are maintained in:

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

## 6. Runtime Configuration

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

## 7. Contract ABIs

Contract ABIs are maintained in JavaScript modules.

### ERC-20 Token

The staking token ABI includes:

- `balanceOf`
- `allowance`
- `approve`

### Staking Contract

Read operations:

- `BPS`
- `MAX_DURATION`
- `MAX_REWARD_BPS`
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

The deployed contract implementation and verified on-chain ABI remain authoritative.

## 8. Transaction Responsibilities

`staking-actions.js` coordinates staking-specific user operations.

These operations include:

- Reading wallet and contract status.
- Checking token allowance.
- Approving JJS spending.
- Creating staking positions.
- Withdrawing eligible principal.
- Claiming eligible rewards.

Transaction execution must use the shared Core wallet provider and signer infrastructure.

Read-only modules must not request wallet signatures or submit transactions.

Every user transaction requires explicit user action and wallet confirmation.

## 9. Dependencies

| Dependency | Source |
|---|---|
| Ethers.js | `config/app-config.json` |
| Reown AppKit | `config/app-config.json` |
| Reown Ethers Adapter | `config/app-config.json` |
| JosJis Core | `assets/js/core/` |
| Configuration Loader | `config/config-loader.js` |

Do not hardcode dependency versions in individual modules.

Always use the central configuration as the source of truth.

## 10. Development Guidelines

1. Keep each module focused on its responsibility.
2. Use JavaScript ES modules.
3. Reuse JosJis Core services.
4. Avoid duplicate wallet initialization.
5. Avoid duplicate RPC provider management.
6. Load shared settings through the central configuration.
7. Keep contract ABIs in JavaScript modules.
8. Preserve existing exports unless a migration is required.
9. Validate wallet and network state before transactions.
10. Validate contract readiness before transaction execution.
11. Never silently replace an invalid contract address.
12. Require explicit user confirmation for every transaction.
13. Keep documentation aligned with actual module functionality.

## 11. Security Guidelines

- Never store private keys or seed phrases in source files.
- Never expose wallet credentials.
- Validate the connected account before signing.
- Validate Polygon Mainnet before transactions.
- Use shared transaction infrastructure for signer access.
- Review approval amounts and transaction parameters.
- Never execute staking transactions automatically.
- Treat blockchain responses as untrusted until validated.

## 12. Architecture Principle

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
Staking Application Controller
        |
        v
Polygon Mainnet
```

Central configuration manages shared public settings.

JosJis Core provides reusable Web3 infrastructure.

Staking modules implement staking-specific functionality.

The main application controller coordinates the user interface and application workflow.

---

josjis — One token. One community. Many possibilities.
