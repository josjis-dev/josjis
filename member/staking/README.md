
# JosJis Staking

JosJis Staking is the JJS staking application in the JosJis Web3 ecosystem on Polygon Mainnet.

The application allows users to create staking positions, monitor their positions, withdraw eligible principal, and claim available rewards through the deployed staking smart contract.

## 1. Deployment Information

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Token | JosJis (JJS) |
| Token Decimals | 18 |
| JJS Contract | `0x52C8Ff13ada1431376b3E77E8219b644805122dF` |
| Staking Contract | `0x9b196084F6650bf5A1f38d2Abc0f93358Dc31382` |

The application loads shared deployment settings from the central configuration.

Always verify the network and contract addresses before signing transactions.

## 2. Application Features

The staking application includes:

- Wallet connection and session synchronization.
- JJS wallet balance display.
- Staking contract initialization.
- Staking contract status information.
- JJS allowance verification.
- JJS token approval.
- Staking position creation.
- Staked position information.
- Lock-period countdown.
- Principal withdrawal when eligible.
- Reward information.
- Reward claiming when eligible.
- Dashboard refresh.
- Transaction status messages.

The smart contract is authoritative for transaction permissions and staking rules.

## 3. Supported Staking Durations

The application defines the following duration options:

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

A duration appearing in the interface does not necessarily mean that it is currently enabled.

The staking contract determines:

- Whether a duration is enabled.
- The configured reward rate.
- The applicable staking rules.

Always use the current on-chain duration configuration.

## 4. Reward System

The staking contract includes reward-related functionality.

Relevant contract functions include:

- `availableRewards()`
- `totalReservedRewards()`
- `fundRewards(uint256)`
- `claimReward(uint256)`
- `durationConfigs(uint256)`

Reward availability depends on contract configuration and available reward funding.

Important considerations:

- Rewards are not guaranteed.
- Reward rates depend on contract configuration.
- Available rewards can change.
- The contract determines reward eligibility.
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

## 6. Module Responsibilities

| File | Responsibility |
|---|---|
| `index.html` | Main staking interface. |
| `staking.css` | Staking page styles. |
| `staking.js` | Main application controller and event handling. |
| `index.js` | Directory-level JavaScript entry file. |
| `staking-test.html` | Separate staking diagnostic interface. |
| `modules/config.js` | Staking configuration, ABIs, duration labels, and token units. |
| `modules/contracts.js` | Token and staking contract operations. |
| `modules/dashboard.js` | Dashboard information and statistics. |
| `modules/helpers.js` | Formatting, parsing, and helper functions. |
| `modules/positions.js` | Position loading and management. |
| `modules/staking-actions.js` | Approval, staking, withdrawal, and claim operations. |

## 7. Architecture

The application uses the following components:

| Component | Responsibility |
|---|---|
| Central Configuration Loader | Loads shared public settings. |
| JosJis Core | Shared Web3 services. |
| Reown AppKit | Wallet connection interface. |
| Ethers.js | Blockchain contract interaction. |
| Staking Modules | Staking-specific application logic. |

Relevant source directories:

```text
config/
web3/
assets/js/core/
member/staking/modules/
```

Shared network settings, token addresses, and dependency versions must remain centralized.

Staking-specific ABIs and implementation logic belong in the staking JavaScript modules.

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

All actions remain subject to smart contract validation.

## 9. Security and Risk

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

## 10. Official Contract Links

**JJS Token**

https://polygonscan.com/token/0x52C8Ff13ada1431376b3E77E8219b644805122dF

**Staking Contract**

https://polygonscan.com/address/0x9b196084F6650bf5A1f38d2Abc0f93358Dc31382

## 11. Related Documentation

- [Member Area](../README.md)
- [Staking Modules](modules/README.md)
- [Central Configuration](../../config/README.md)
- [Web3 Configuration](../../web3/README.md)

## 12. Disclaimer

This documentation describes the staking application and its configured contract integration.

It does not guarantee rewards, returns, or future token value.

On-chain contract state takes precedence over interface information and documentation.

---

JosJis — One token. One community. Many possibilities.
