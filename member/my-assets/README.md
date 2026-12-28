# josjis My Assets

My Assets is a wallet-based asset overview page in the josjis Member Area.

It allows users to view supported asset balances associated with their connected Polygon Mainnet wallet.

## Supported Assets

| Asset | Type | Network | Decimals |
|---|---|---|---:|
| JJS | ERC-20 Token | Polygon Mainnet | 18 |
| USDT0 | ERC-20 Token | Polygon Mainnet | 6 |
| POL | Native Token | Polygon Mainnet | 18 |

The application displays supported assets configured by the josjis ecosystem. It is not a general-purpose token scanner.

## Application Features

- Wallet connection status.
- Connected wallet address.
- Network information.
- JJS, USDT0, and POL balances.
- Supported token information.
- Balance refresh functionality.

## Architecture

My Assets imports configuration and reusable Web3 modules directly from `josjis-code`, published at `https://code.josjis.dev`.

| Component | Responsibility |
|---|---|
| Central Configuration | Provides network, token, and contract settings. |
| RPC Manager | Provides blockchain read access. |
| Contract Registry | Provides registered contract information and ABIs. |
| Wallet Manager | Provides wallet connection and account information. |
| Token Manager | Retrieves token information and balances. |
| Data Manager | Provides shared blockchain data operations. |
| Transaction Manager | Provides transaction infrastructure when required. |

The page should reuse existing Core services rather than implement duplicate Web3 infrastructure.

## Data Flow

1. Load the central application configuration.
2. Initialize the required shared modules.
3. Restore or connect the wallet session.
4. Retrieve the connected public wallet address.
5. Read supported asset balances.
6. Format token amounts using configured decimals.
7. Display the balance information.
8. Refresh data when requested.

## Wallet and Privacy

- The application does not take custody of user assets.
- The application does not require private keys or seed phrases.
- Displaying balances does not transfer assets.
- Wallet connection exposes the public account address to the application.
- Any transaction functionality must require explicit user action and wallet confirmation.

## Network Requirements

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Chain ID (Hex) | `0x89` |
| Native Asset | POL |

The application must validate the connected network before performing network-dependent operations.

## Related Documentation

- [Member Area](../README.md)
- [Staking](../staking/README.md)

## Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis

---

josjis — One token. One community. Many possibilities.
