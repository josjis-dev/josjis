josjis Member Area

The josjis Member Area provides access to wallet-based services within the josjis Web3 ecosystem.

It uses Polygon Mainnet and shared josjis Web3 infrastructure to retrieve blockchain information and perform supported user-authorized transactions.

1. Available Services

Service| Location| Description
My Assets| "my-assets/"| Displays supported asset balances for the connected wallet.

Additional services should only be listed as available after their implementations are published.

External josjis Services

Some ecosystem applications are maintained separately from the main website.

Service| URL| Description
JJS Staking| https://staking.josjis.dev/| Provides JJS staking, position management, principal withdrawals, and reward claims.

The Staking application has its own repository and deployment. It is not part of the main website's "member/" directory.

2. Network Configuration

Property| Value
Network| Polygon Mainnet
Chain ID| 137
Native Token| POL
Main Token| JJS
Wallet Integration| Reown AppKit
Web3 Library| Ethers.js

Dependency sources and versions are managed through the central configuration.

3. Project Structure

member/
├── README.md
└── my-assets/
    ├── README.md
    └── index.html

Staking is maintained separately:

josjis-staking/
├── README.md
├── index.html
├── assets/
├── modules/
└── test/

Refer to the "josjis-staking repository" (https://github.com/josjis-dev/josjis-staking) for its actual source structure and documentation.

4. Architecture

The Member Area uses the following shared infrastructure:

Component| Responsibility
Central Configuration| Shared public network, token, and contract settings.
Configuration Loader| Loads and validates application configuration.
josjis Core| Reusable Web3 services.
Reown AppKit| Shared wallet connection interface.
Ethers.js| Blockchain provider and contract interaction.

Service-specific functionality remains inside its respective application.

Architecture flow:

Central Configuration
        |
        v
Configuration Loader
        |
        v
    josjis Core
        |
        v
    Member Area
        |
        v
     My Assets
        |
        v
  Polygon Mainnet

Other ecosystem applications, including Staking, are maintained and deployed independently.

5. Wallet Connection

Users connect their own supported wallet through the shared wallet interface.

The application uses the connected public wallet address to retrieve relevant blockchain information.

Wallet connection does not automatically authorize token approvals or blockchain transactions.

Every transaction requires explicit user action and wallet confirmation.

6. Security

- josjis does not request private keys or seed phrases.
- Users remain responsible for their wallet security.
- Every transaction requires explicit user action.
- Wallet confirmation is required before transaction execution.
- Verify the active network before signing.
- Verify contract addresses before interacting.
- Review token approval requests carefully.
- Never send tokens to arbitrary contract addresses.

7. Development Guidelines

1. Use the central configuration system.
2. Reuse josjis Core modules.
3. Avoid duplicate wallet initialization.
4. Keep service-specific code in its relevant application.
5. Preserve existing application functionality.
6. Keep documentation synchronized with actual implementations.
7. Do not describe planned features as available.
8. Do not hardcode shared contract addresses or dependency versions.
9. Validate wallet and network state before transactions.
10. Keep code comments, identifiers, and UI strings in English.
11. Keep independently deployed applications in their respective repositories.

8. Related Documentation

- "My Assets" (my-assets/README.md)
- "JosJis Core" (../assets/js/core/README.md)
- "Central Configuration" (../config/README.md)
- "JavaScript Assets" (../assets/js/README.md)
- "Staking Application" (https://staking.josjis.dev/)
- "Staking Repository" (https://github.com/josjis-dev/josjis-staking)

9. Official Links

- Website: https://josjis.dev/
- Member Area: https://josjis.dev/member.html
- Staking: https://staking.josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

---

josjis — One token. One community. Many possibilities.
