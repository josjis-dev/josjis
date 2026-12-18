JosJis My Assets

My Assets is a wallet-based asset overview page in the JosJis Member Area.

It provides users with an overview of supported asset balances associated with their connected Polygon wallet.

1. Supported Assets

Asset| Type| Network
JJS| ERC-20 Token| Polygon Mainnet
USDT0| ERC-20 Token| Polygon Mainnet
POL| Native Token| Polygon Mainnet

The application displays supported assets rather than acting as a general-purpose token scanner.

2. Application Information

The interface is designed to display:

- Connected wallet address.
- Wallet connection status.
- Network information.
- JJS balance.
- USDT0 balance.
- POL balance.
- Supported token information.

Balance information is retrieved from blockchain data associated with the connected wallet address.

3. Project Structure

member/my-assets/
├── README.md
└── index.html

The page uses shared stylesheets and JavaScript functionality from the main JosJis assets directory.

4. Architecture

My Assets uses the shared JosJis Web3 infrastructure.

Component| Responsibility
Central Configuration| Provides network and token settings.
Configuration Loader| Loads shared application configuration.
RPC Manager| Provides blockchain read access.
Contract Registry| Provides registered token information.
Wallet Manager| Provides wallet connection state.
Token Manager| Retrieves token metadata and balances.
Transaction Manager| Provides shared wallet transaction infrastructure where required.

5. Configuration Sources

Relevant configuration files:

config/
├── app-config.json
├── config-loader.js
└── version.json

Core modules:

assets/js/core/
├── contract-registry.js
├── rpc-manager.js
├── wallet-manager.js
├── token-manager.js
├── data-manager.js
├── transaction-manager.js
├── error-manager.js
└── index.js

Token addresses, decimals, and network settings must be loaded from the central configuration.

Avoid duplicating shared values inside the page.

6. Data Flow

The general data flow is:

1. Load central application configuration.
2. Initialize the required Web3 infrastructure.
3. Restore or connect the wallet session.
4. Retrieve the connected public wallet address.
5. Read supported token balances.
6. Format token values using configured decimals.
7. Display the information.
8. Refresh data when required.

Balance information reflects blockchain state at the time of retrieval.

7. Wallet and Privacy

My Assets is a non-custodial, read-oriented asset interface.

- It does not take custody of user assets.
- It does not require private keys or seed phrases.
- It does not transfer assets merely by displaying balances.
- Wallet connection exposes the public account address to the application.
- Displaying balances does not authorize token spending.

Any future transaction functionality must require explicit user action and wallet confirmation.

8. Troubleshooting

Problem| Suggested Action
Wallet not connected| Connect a supported wallet.
Wrong network| Switch to Polygon Mainnet, Chain ID 137.
Balance unavailable| Refresh the page and check RPC connectivity.
Token information incorrect| Verify token address and decimals.
Wallet session unavailable| Reconnect the wallet.

9. Security Guidelines

- Verify the connected wallet address.
- Verify Polygon Mainnet.
- Use trusted RPC infrastructure.
- Do not enter private keys or seed phrases into the application.
- Never approve unexpected transactions.

10. Related Documentation

- "Member Area" (../README.md)
- "Staking" (../staking/README.md)
- "Central Configuration" (../../config/README.md)
- "JosJis Web3 Configuration" (../../web3/README.md)

11. Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis

---

JosJis — One token. One community. Many possibilities.
