
# josjis Staking

josjis Staking is the JJS staking application in the josjis Web3 ecosystem on Polygon Mainnet.

The application interacts with the deployed staking smart contract to create staking positions, display position information, withdraw eligible principal, and claim eligible rewards.

The smart contract is authoritative for staking permissions, duration settings, and reward calculations.

## 1. Deployment Information

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Token | josjis (JJS) |
| Token Decimals | 18 |
| JJS Contract | `0x52C8Ff13ada1431376b3E77E8219b644805122dF` |
| Staking Contract | `0x9b196084F6650bf5A1f38d2Abc0f93358Dc31382` |

The application loads shared deployment settings through the central configuration system.

Always verify the network and contract addresses before signing transactions.

## 2. Application Features

The staking application provides:

- Wallet connection and session synchronization.
- JJS wallet balance display.
- Staking contract initialization and validation.
- JJS allowance verification.
- JJS token approval.
- Staking position creation.
- Staking position information.
- Lock-period countdown.
- Principal withdrawal when eligible.
- Reward information.
- Reward claiming when eligible.
- Dashboard refresh.
- Transaction status messages.

The actual transaction permissions and eligibility rules are enforced by the deployed smart contract.

## 3. Supported Duration Labels

The application defines these duration labels:

| Duration | Seconds |
|---|---:|
| 1 Minute | 60 |
| 5 Minutes | 300 |
| 1 Day | 86,400 |
| 7 Days | 604,800 |
| 30 Days | 2,592,000 |
| 90 Days | 7,776,000 |
| 180 Days | 15,552,000 |
| 365 Days | 31,536,000 |

These labels do not guarantee that every duration is enabled.

The staking contract determines whether a duration is enabled and which reward rate applies.

Always use the current on-chain duration configuration.

## 4. Reward System

The staking contract exposes reward-related functions, including:

- `availableRewards()`
- `totalReservedRewards()`
- `fundRewards(uint256)`
- `claimReward(uint256)`
- `durationConfigs(uint256)`

Reward availability depends on the contract configuration and available reward funding.

Important considerations:

- Rewards are not guaranteed.
- Reward rates depend on contract configuration.
- Available rewards can change.
- Reward eligibility is determined by the contract.
- Reward claims are subject to contract rules.
- The staking application does not mint additional JJS tokens.

## 5. Project Structure

```text
member/staking/
├── README.md
├── index.html
├── index.js
├── staking.css
├── staking.js
├── staking-test.html
└── modules/
    ├── README.md
    ├── config.js
    ├── contracts.js
    ├── dashboard.js
    ├── helpers.js
    ├── positions.js
    └── staking-actions.js
```

## 6. File Responsibilities

| File | Responsibility |
|---|---|
| `index.html` | Main staking interface. |
| `index.js` | Staking entry point and shared Core namespace exports. |
| `staking.css` | Staking page styles. |
| `staking.js` | Main application controller and event handling. |
| `staking-test.html` | Separate staking diagnostic interface. |
| `modules/config.js` | Centralized staking settings, token ABI, staking ABI, duration labels, and token units. |
| `modules/contracts.js` | Read-only token and staking contract operations. |
| `modules/dashboard.js` | Dashboard information and staking summaries. |
| `modules/helpers.js` | Formatting, parsing, validation, and helper functions. |
| `modules/positions.js` | Position discovery, retrieval, caching, and summaries. |
| `modules/staking-actions.js` | Wallet status, approvals, staking, withdrawal, and reward claim operations. |

## 7. Architecture

The staking application uses the following layers:

| Component | Responsibility |
|---|---|
| Central Configuration Loader | Loads shared public application settings. |
| josjis Core | Shared RPC, wallet, token, data, transaction, and error services. |
| Staking Modules | Staking-specific configuration and application operations. |
| Main Controller | Coordinates application state, modules, and interface updates. |
| Reown AppKit | Shared wallet connection interface. |
| Ethers.js | Blockchain provider and contract interaction library. |

Architecture flow:

```text
Central Configuration
        |
        v
Configuration Loader
        |
        v
    josjis Core
        |
        v
  Staking Modules
        |
        v
    staking.js
        |
        v
    index.html
        |
        v
  Polygon Mainnet
```

The staking modules use shared Core infrastructure. They should not create duplicate RPC managers or independent AppKit instances.

### Read Operations

Blockchain read operations should use Core RPC and Token services.

Use health-aware RPC operations when failover is required.

### Transaction Operations

Wallet-signed operations must use Core Transaction and the connected wallet signer.

A public read-only RPC provider must never be used as a substitute for the wallet signer.

## 8. Transaction Flow

### Create a Staking Position

1. Connect a supported wallet.
2. Switch to Polygon Mainnet.
3. Enter the JJS amount.
4. Select an available staking duration.
5. Review the token allowance.
6. Approve JJS spending if necessary.
7. Confirm the staking transaction.
8. Wait for blockchain confirmation.
9. Refresh the staking dashboard.

### Withdraw Principal

1. Connect the wallet that owns the position.
2. Locate the staking position.
3. Verify its unlock status.
4. Submit the withdrawal request.
5. Confirm the transaction in the wallet.

### Claim Rewards

1. Connect the wallet that owns the position.
2. Locate the relevant position.
3. Check reward eligibility.
4. Submit the claim request.
5. Confirm the transaction in the wallet.

All operations remain subject to smart contract validation.

## 9. Diagnostic Page

File:

```text
staking-test.html
```

This page is separate from the main staking interface.

It is intended for checking:

- Central configuration loading.
- Core namespace availability.
- Wallet session state.
- RPC connectivity.
- Wallet provider readiness.
- BrowserProvider and signer readiness.
- JJS balance and allowance reads.
- Approval gas estimation.

Diagnostic checks must not be treated as proof that a transaction will succeed.

Gas estimation does not submit a transaction.

## 10. Security and Risk

- Never share private keys or seed phrases.
- Verify the JJS token address.
- Verify the staking contract address.
- Confirm Polygon Mainnet before signing.
- Review token approval requests carefully.
- Understand the position lock period.
- Staked tokens may not be withdrawable before maturity.
- Smart contract vulnerabilities and operational risks remain possible.
- Reward availability is not guaranteed.
- Token prices may fluctuate.

## 11. Official Contract Links

**JJS Token**

https://polygonscan.com/token/0x52C8Ff13ada1431376b3E77E8219b644805122dF

**Staking Contract**

https://polygonscan.com/address/0x9b196084F6650bf5A1f38d2Abc0f93358Dc31382

## 12. Related Documentation

- [Member Area](../README.md)
- [Staking Modules](modules/README.md)
- [JosJis Core](../../assets/js/core/README.md)
- [JavaScript Assets](../../assets/js/README.md)
- [Central Configuration](../../config/README.md)

## Disclaimer

This documentation describes the staking application and its configured contract integration.

It does not guarantee rewards, returns, or future token value.

On-chain contract state takes precedence over interface information and documentation.

---

josjis — One token. One community. Many possibilities.
