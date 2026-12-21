
# josjis Member Area

The josjis Member Area provides access to wallet-based services within the josjis Web3 ecosystem.

It uses Polygon Mainnet and shared josjis Web3 infrastructure to retrieve blockchain information and perform supported user-authorized transactions.

## 1. Available Services

| Service | Directory | Description |
|---|---|---|
| My Assets | `my-assets/` | Displays supported asset balances for the connected wallet. |
| Staking | `staking/` | Provides the JJS staking interface and position management functionality. |

Additional services should only be listed as available after their implementations are published.

## 2. Network Configuration

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Native Token | POL |
| Main Token | JJS |
| Wallet Integration | Reown AppKit |
| Web3 Library | Ethers.js |

Dependency sources and versions are managed through the central configuration.

## 3. Project Structure

```text
member/
├── README.md
├── my-assets/
│   ├── README.md
│   └── index.html
└── staking/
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

## 4. Architecture

The Member Area uses the following shared infrastructure:

| Component | Responsibility |
|---|---|
| Central Configuration | Shared public network, token, and contract settings. |
| Configuration Loader | Loads and validates application configuration. |
| josjis Core | Reusable Web3 services. |
| Reown AppKit | Shared wallet connection interface. |
| Ethers.js | Blockchain provider and contract interaction. |

Service-specific functionality remains inside its respective directory.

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
        +------------------+
        |                  |
        v                  v
    My Assets           Staking
        |                  |
        +--------+---------+
                 |
                 v
           Polygon Mainnet
```

## 5. Wallet Connection

Users connect their own supported wallet through the shared wallet interface.

The application uses the connected public wallet address to retrieve relevant blockchain information.

Wallet connection does not automatically authorize token approvals or blockchain transactions.

Every transaction requires explicit user action and wallet confirmation.

## 6. Security

- josjis does not request private keys or seed phrases.
- Users remain responsible for their wallet security.
- Every transaction requires explicit user action.
- Wallet confirmation is required before transaction execution.
- Verify the active network before signing.
- Verify contract addresses before interacting.
- Review token approval requests carefully.
- Never send tokens to arbitrary contract addresses.

## 7. Development Guidelines

1. Use the central configuration system.
2. Reuse josjis Core modules.
3. Avoid duplicate wallet initialization.
4. Keep service-specific code in its relevant directory.
5. Preserve existing application functionality.
6. Keep documentation synchronized with actual implementations.
7. Do not describe planned features as available.
8. Do not hardcode shared contract addresses or dependency versions.
9. Validate wallet and network state before transactions.
10. Keep code comments, identifiers, and UI strings in English.

## 8. Related Documentation

- [My Assets](my-assets/README.md)
- [Staking](staking/README.md)
- [JosJis Core](../assets/js/core/README.md)
- [Central Configuration](../config/README.md)
- [JavaScript Assets](../assets/js/README.md)

## 9. Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

---

josjis — One token. One community. Many possibilities.
