
# josjis My Assets

My Assets is a wallet-based asset overview page in the josjis Member Area.

It allows users to view supported asset balances associated with their connected Polygon Mainnet wallet.

## 1. Supported Assets

| Asset | Type | Network | Decimals |
|---|---|---|---:|
| JJS | ERC-20 Token | Polygon Mainnet | 18 |
| USDT0 | ERC-20 Token | Polygon Mainnet | 6 |
| POL | Native Token | Polygon Mainnet | 18 |

The application displays supported assets configured by the josjis ecosystem.

It is not a general-purpose token scanner.

## 2. Application Features

My Assets is designed to provide:

- Wallet connection status.
- Connected wallet address.
- Network information.
- JJS balance.
- USDT0 balance.
- POL balance.
- Supported token information.
- Balance refresh functionality.

Displayed balances are retrieved from blockchain data.

## 3. Project Structure

```text
member/my-assets/
├── README.md
└── index.html
```

The page uses shared stylesheets, JavaScript modules, and Web3 infrastructure from the main josjis repository.

## 4. Architecture

My Assets uses the shared josjis Web3 infrastructure.

| Component | Responsibility |
|---|---|
| Central Configuration | Provides network, token, and dependency settings. |
| Configuration Loader | Loads shared application configuration. |
| RPC Manager | Provides blockchain read access. |
| Contract Registry | Provides registered contract information and ABIs. |
| Wallet Manager | Provides wallet connection and account information. |
| Token Manager | Retrieves token information and balances. |
| Data Manager | Provides shared blockchain data operations. |
| Transaction Manager | Provides transaction infrastructure when required. |

The page should reuse existing Core services rather than implement duplicate Web3 infrastructure.

## 5. Configuration Sources

Central configuration files:

```text
config/
├── app-config.json
├── config-loader.js
└── version.json
```

Core compatibility entry points:

```text
assets/js/core/
├── README.md
├── index.js
└── public/
    ├── appkit.js
    ├── data.js
    ├── error.js
    ├── registry.js
    ├── rpc.js
    ├── token.js
    ├── transaction.js
    └── wallet.js
```

These local modules forward to the shared Core implementation published by `josjis-code` at `https://code.josjis.dev`. Core managers and internal dependencies are maintained centrally and are not duplicated in this repository.

Shared settings must be loaded through the central configuration system.

Do not duplicate token addresses, decimals, network settings, or dependency versions inside the My Assets page.

## 6. Data Flow

The general application flow is:

1. Load the central application configuration.
2. Initialize the required Web3 infrastructure.
3. Restore or connect the wallet session.
4. Retrieve the connected public wallet address.
5. Read supported asset balances.
6. Format token amounts using configured decimals.
7. Display the balance information.
8. Refresh data when requested.

Balance information represents blockchain state at the time of retrieval.

## 7. Wallet and Privacy

My Assets is a non-custodial, read-oriented asset interface.

- The application does not take custody of user assets.
- The application does not require private keys or seed phrases.
- Displaying balances does not transfer assets.
- Wallet connection exposes the public account address to the application.
- Displaying token balances does not authorize token spending.

Any transaction functionality must require explicit user action and wallet confirmation.

## 8. Network Requirements

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Chain ID (Hex) | `0x89` |
| Native Asset | POL |

The application must validate the connected network before performing network-dependent operations.

## 9. Troubleshooting

| Problem | Suggested Action |
|---|---|
| Wallet not connected | Connect a supported wallet. |
| Wrong network | Switch to Polygon Mainnet. |
| Balance unavailable | Refresh the page and check RPC connectivity. |
| Incorrect token information | Verify the central token configuration. |
| Wallet session unavailable | Reconnect the wallet. |
| RPC request failed | Retry after checking the configured RPC endpoints. |

## 10. Security Guidelines

- Verify the connected wallet address.
- Verify Polygon Mainnet before network-dependent operations.
- Use trusted RPC infrastructure.
- Never enter private keys or seed phrases into the application.
- Never approve unexpected transactions.
- Do not silently replace invalid contract addresses.
- Treat blockchain responses as untrusted until validated.

## 11. Related Documentation

- [Member Area](../README.md)
- [Staking](../staking/README.md)
- [Central Configuration](../../config/README.md)
- [josjis Core](../../assets/js/core/README.md)

## 12. Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis

---

josjis — One token. One community. Many possibilities.
