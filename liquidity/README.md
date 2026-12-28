# josjis Liquidity Center

The josjis Liquidity Center provides an interface for inspecting the configured JJS/USDT0 liquidity pool on Polygon Mainnet.

The application uses centralized configuration and shared josjis Web3 infrastructure to retrieve relevant pool information.

## Configuration and Core

Configuration, validation, and reusable Core modules are maintained in the `josjis-code` repository and published at `https://code.josjis.dev`.

The Liquidity Center imports only the shared public Core entry points it needs. Do not duplicate configuration files, Core modules, RPC endpoints, contract addresses, or pool settings in this repository.

## Application Files

| File | Responsibility |
|---|---|
| `index.html` | Main Liquidity Center interface. |
| `liquidity.css` | Page-specific styles. |
| `liquidity.js` | Core integration and liquidity data handling. |

## Data Handling

The general application flow is:

1. Load the central configuration.
2. Validate the configured network.
3. Initialize the required Core modules.
4. Read the configured pool information.
5. Retrieve relevant on-chain data.
6. Validate returned information.
7. Update the interface.
8. Display errors when data cannot be retrieved.

Use shared Core RPC infrastructure for blockchain read operations. Any future transaction functionality must use the approved Core transaction flow and require explicit wallet confirmation.

## Security Guidelines

- Verify Polygon Mainnet before interacting with contracts.
- Verify token and pool configuration.
- Never share private keys or seed phrases.
- Review wallet transactions before signing.
- Do not silently replace invalid contract addresses.

## Related Documentation

- [Member Area](../member/README.md)
- [JavaScript Assets](../assets/js/README.md)

## Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

---

josjis — One token. One community. Many possibilities.
