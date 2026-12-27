
# josjis Liquidity Center

The josjis Liquidity Center provides an interface for inspecting the configured JJS/USDT0 liquidity pool on Polygon Mainnet.

The application uses centralized configuration and shared josjis Web3 infrastructure to retrieve relevant pool information.

## 1. Network Information

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Protocol | Uniswap V4 |
| Token Pair | JJS / USDT0 |
| Fee | 0.25% |
| Tick Spacing | 25 |

Pool settings must be loaded from the central application configuration.

The values displayed by the application should reflect the configured pool and verified on-chain information.

## 2. Supported Tokens

### JJS

| Property | Value |
|---|---|
| Name | josjis |
| Symbol | JJS |
| Network | Polygon Mainnet |
| Decimals | 18 |
| Contract | `0x52C8Ff13ada1431376b3E77E8219b644805122dF` |
| Supply | Fixed supply |
| Additional Mint Function | None |

Official token information:

https://polygonscan.com/token/0x52C8Ff13ada1431376b3E77E8219b644805122dF

### USDT0

| Property | Value |
|---|---|
| Symbol | USDT0 |
| Network | Polygon Mainnet |
| Decimals | 6 |
| Contract | `0xc2132D05D31c914a87C6611C10748AEb04B58e8F` |

Pool token addresses and ordering must be verified against the actual configured Uniswap V4 pool.

## 3. Application Features

The Liquidity Center is designed to provide:

- Configured liquidity pool information.
- JJS/USDT0 pool identification.
- On-chain liquidity data.
- Pool status information.
- Data refresh functionality.
- Explanatory information about liquidity provision.

The actual available functionality is determined by the published application implementation.

Do not assume that adding liquidity, removing liquidity, or managing liquidity positions is supported unless the corresponding transaction functionality is implemented.

## 4. Project Structure

```text
liquidity/
├── README.md
├── index.html
├── liquidity.css
└── liquidity.js
```

| File | Responsibility |
|---|---|
| `index.html` | Main Liquidity Center interface. |
| `liquidity.css` | Page-specific styles. |
| `liquidity.js` | Configuration loading, Core integration, and liquidity data handling. |

## 5. Configuration Architecture

The application uses centralized configuration.

```text
config/
├── app-config.json
├── version.json
├── config-loader.js
├── config-schema.js
├── config-validator.js
└── validators/
```

Shared Core infrastructure is published by `josjis-code` at `https://code.josjis.dev`.

The main josjis repository retains these compatibility entry points:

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

Each public entry point forwards to its matching shared module. The Core manager implementations and internal dependencies belong to `josjis-code`, not this application repository.

Relevant components include:

- Central Configuration Loader.
- RPC Manager.
- Contract Registry.
- Uniswap V4 pool configuration.
- Reserves Lens configuration.

Do not duplicate shared contract addresses, RPC endpoints, or pool settings.

Never silently substitute a missing or invalid contract address.

## 6. Data Handling

The general application flow is:

1. Load the central configuration.
2. Validate the configured network.
3. Initialize the required Core modules.
4. Read the configured pool information.
5. Retrieve relevant on-chain data.
6. Validate returned information.
7. Update the interface.
8. Display errors when data cannot be retrieved.

Blockchain information may change between refreshes.

Use shared Core RPC infrastructure for blockchain read operations.

If future liquidity transactions are implemented, use Core Transaction and the connected wallet signer for signing and submission.

## 7. Uniswap V4 Considerations

Uniswap V4 uses a PoolManager architecture.

Pool identification and state retrieval must use the correct pool configuration and applicable protocol contracts.

Important considerations:

- Verify the Pool ID.
- Verify token addresses and token ordering.
- Verify the fee configuration.
- Verify tick spacing.
- Verify the configured hooks address, if applicable.
- Use the appropriate protocol contracts for pool data.
- Do not interpret pool data as guaranteed withdrawable balances.

The central configuration and verified on-chain state are the sources of truth.

## 8. Liquidity Risks

Providing liquidity to an automated market maker involves risks, including:

- Impermanent loss.
- Token price volatility.
- Smart contract vulnerabilities.
- Protocol and infrastructure risks.
- Pool liquidity changes.
- Concentrated liquidity management risks, where applicable.
- Variable and non-guaranteed trading fees.

Liquidity provision does not guarantee profits or returns.

Users should understand the protocol and independently evaluate the risks before interacting with it.

## 9. Security Guidelines

- Verify Polygon Mainnet before interacting with contracts.
- Verify token contract addresses.
- Review pool configuration.
- Never share private keys or seed phrases.
- Review wallet transactions before signing.
- Never send assets directly to arbitrary contract addresses.
- Do not assume displayed pool information guarantees transaction safety.
- Do not silently replace invalid contract addresses.

## 10. Related Documentation

- [Member Area](../member/README.md)
- [JosJis Core](../assets/js/core/README.md)
- [JavaScript Assets](../assets/js/README.md)
- [Central Configuration](../config/README.md)

## 11. Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

## 12. Disclaimer

The Liquidity Center provides information about the configured liquidity pool.

Pool data is obtained from blockchain infrastructure and relevant protocol contracts.

Liquidity provision takes place through the applicable decentralized protocol. It is not a deposit into a josjis-controlled wallet.

josjis does not guarantee trading fees, profits, returns, or future token value.

---

josjis — One token. One community. Many possibilities.
