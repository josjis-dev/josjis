josjis Coding Standards

1. Purpose

This document defines the coding standards, architectural principles, naming conventions, and development practices used throughout the josjis repository.

All new code and modifications to existing code should follow these standards.

The primary objectives are:

- Maintain consistent code quality.
- Keep the application modular and maintainable.
- Prevent duplicated logic and configuration.
- Preserve compatibility between application modules.
- Improve security and reliability.
- Simplify debugging, testing, and future development.

2. General Development Principles

All development must follow these principles:

1. Keep code simple, readable, and maintainable.
2. Follow the existing project architecture.
3. Reuse existing modules before creating new implementations.
4. Avoid duplicated functions, configurations, and dependencies.
5. Preserve existing functionality unless a change is explicitly required.
6. Validate inputs before processing sensitive operations.
7. Handle errors explicitly and consistently.
8. Avoid silent fallbacks that can hide configuration or runtime errors.
9. Keep modules focused on a single responsibility.
10. Document important architectural decisions.

3. Language Standards

All source code must use English.

This applies to:

- Comments and documentation inside source code.
- Function and variable names.
- Class and module names.
- Error messages.
- Console messages.
- User interface strings defined in code.
- Event names and internal identifiers.

Project documentation should also use English for consistency.

4. Naming Conventions

Element| Convention| Example
Repository| lowercase| josjis
Folder| lowercase| assets
JavaScript file| kebab-case| wallet-manager.js
CSS file| kebab-case| shared-layout.css
HTML file| lowercase| dashboard.html
Function| camelCase| getWalletAddress()
Variable| camelCase| walletAddress
Constant| UPPER_SNAKE_CASE| DEFAULT_CHAIN_ID
Class| PascalCase| WalletManager
CSS class| kebab-case| wallet-container
Solidity contract| PascalCase| StakingContract
Solidity function| camelCase| withdrawReward()
Solidity event| PascalCase| RewardClaimed

Official token symbols and external protocol identifiers must retain their exact established spelling.

5. File Documentation

Every significant source file should include a documentation header.

The header should describe:

- Project name.
- File path.
- File purpose.
- Main responsibilities.
- Dependencies.
- Public API when applicable.
- Architectural role.

Example:

/**
 * ============================================================
 * Project: josjis
 * File: assets/js/crypto-donations.js
 * Description: Manages the voluntary crypto donation interface.
 *
 * Responsibilities:
 * - Read configured network and token information.
 * - Manage wallet connection and donation token selection.
 * - Display balances and donation transaction status.
 *
 * Dependencies:
 * - https://code.josjis.dev/core/public/registry.js
 * - https://code.josjis.dev/core/public/wallet.js
 * - https://code.josjis.dev/core/public/token.js
 * - https://code.josjis.dev/core/public/transaction.js
 *
 * Architecture:
 * - ES Module
 * - Shared Core integration
 * ============================================================
 */

The documented file path must match its actual repository location.

Do not add release numbers or temporary version labels to source-code comments.

6. Configuration Management

6.1 Central Configuration

The central public application configuration must be maintained in the `josjis-code` repository and published at:

`https://code.josjis.dev/config/app-config.json`

The shared configuration loader at `https://code.josjis.dev/config/config-loader.js` must be used to access application configuration.

Do not duplicate configuration values across independent JavaScript modules.

6.2 Configuration Rules

The following values should use the central configuration whenever applicable:

- Network settings.
- Chain identifiers.
- RPC endpoints.
- Contract addresses.
- Token metadata.
- Token decimals.
- Explorer URLs.
- Staking parameters.
- Liquidity parameters.
- Application dependencies.
- Public application URLs.

6.3 Configuration Restrictions

- Do not hardcode contract addresses when a central configuration value exists.
- Do not hardcode network endpoints when central configuration provides them.
- Do not silently replace invalid or missing contract addresses.
- Do not create independent configuration sources for existing shared settings.
- Do not store private keys, seed phrases, or secrets in public configuration.
- Do not put ABI definitions inside JSON configuration.

Configuration changes must remain compatible with the configuration loader and its validation rules.

7. Core Architecture

The Core architecture is the central integration layer for shared Web3 functionality.

Application modules should reuse Core APIs instead of implementing their own wallet, RPC, token, or transaction infrastructure.

7.1 Core Responsibilities

The Core architecture is responsible for:

- AppKit lifecycle and wallet connection.
- RPC provider management.
- Network validation.
- Contract registration.
- Token management.
- Blockchain data access.
- Transaction execution.
- Error normalization and handling.

7.2 Core Usage Rules

1. Reuse existing Core modules whenever possible.
2. Do not create duplicate AppKit instances.
3. Do not create independent wallet session listeners when Core already provides them.
4. Do not create duplicate RPC provider managers.
5. Do not implement transaction logic independently when an existing Core API supports the operation.
6. Do not bypass network validation for blockchain transactions.
7. Keep shared blockchain logic inside Core modules.
8. Keep page-specific business logic inside the relevant application modules.

7.3 Module Boundaries

Application modules must communicate through documented public APIs.

Avoid importing private internal implementation details from unrelated modules.

Changes to Core public APIs must include an impact assessment of existing consumers.

8. JavaScript Standards

8.1 Module Structure

Use JavaScript ES Modules.

Prefer explicit imports and exports.

Keep imports organized and avoid unnecessary dependencies.

8.2 Function Design

- Each function should have a clear responsibility.
- Prefer descriptive function names.
- Avoid unnecessarily large functions.
- Validate external input.
- Return predictable data structures.
- Use async/await for asynchronous operations.
- Avoid unnecessary global state.

8.3 Error Handling

Use consistent error handling.

- Do not silently ignore unexpected errors.
- Preserve useful error context.
- Use the existing Core error architecture when applicable.
- Avoid exposing sensitive information in logs.
- Do not report a transaction as successful before confirmation requirements are satisfied.

8.4 State Management

Shared application state should have a clear owner.

Avoid maintaining multiple independent sources of truth for the same wallet, network, or contract state.

8.5 Caching and Asynchronous Operations

- Prevent duplicate requests where appropriate.
- Handle stale asynchronous responses.
- Invalidate cached data when underlying state changes.
- Avoid uncontrolled concurrent blockchain requests.
- Use appropriate retry and timeout policies.

9. HTML Standards

- Use semantic HTML elements.
- Include appropriate document metadata.
- Use unique and descriptive element IDs.
- Keep HTML structure separate from application business logic.
- Load JavaScript through ES Module scripts where appropriate.
- Reuse shared header, footer, and layout components.
- Avoid duplicating shared page components.
- Preserve accessibility and responsive behavior.

Page-specific JavaScript should be kept in its corresponding application module.

10. CSS Standards

- Use kebab-case for CSS class names.
- Keep styles organized by component or responsibility.
- Reuse shared styles when appropriate.
- Avoid unnecessary global selectors.
- Avoid excessive use of "!important".
- Support responsive layouts.
- Prevent unrelated pages from being affected by component-specific styles.
- Keep shared layout styles centralized.

11. Solidity and Smart Contract Standards

Smart contracts must prioritize security, predictable behavior, and compatibility.

11.1 General Rules

- Use an explicitly defined Solidity compiler version.
- Prefer established OpenZeppelin implementations.
- Follow checks-effects-interactions where applicable.
- Validate external inputs.
- Apply access control to privileged operations.
- Protect against reentrancy where necessary.
- Use SafeERC20 for ERC-20 token operations where appropriate.
- Emit events for important state changes.

11.2 Security Requirements

Before deployment:

- Review access control.
- Review ownership and administrative permissions.
- Review external calls.
- Review token transfer behavior.
- Review arithmetic and precision.
- Review transaction failure scenarios.
- Test edge cases.
- Verify compiler settings and deployed bytecode.

11.3 Deployment Rules

- Never replace a deployed contract address silently.
- Document contract address changes.
- Verify contracts on the relevant blockchain explorer.
- Keep deployment information consistent with central configuration.
- Never expose private keys or deployment secrets.

12. Web3 and Transaction Standards

All blockchain operations must follow the established Core architecture.

Read Operations

- Prefer Core RPC management.
- Validate network and contract information.
- Handle unavailable RPC endpoints.
- Avoid unnecessary repeated requests.
- Use caching when appropriate.

Write Operations

- Validate wallet connection.
- Validate the selected network.
- Validate contract addresses and transaction parameters.
- Obtain a signer through the approved Core transaction flow.
- Handle user rejection and transaction errors.
- Track transaction confirmation where required.

Never assume that a submitted transaction has succeeded.

13. Security and Privacy

All code must follow basic security principles.

- Never commit private keys, seed phrases, passwords, or API secrets.
- Never expose sensitive wallet information.
- Validate data received from external sources.
- Avoid unsafe HTML injection.
- Do not trust client-side validation as a replacement for contract-level validation.
- Use HTTPS for external application resources.
- Keep dependencies and external integrations controlled.

14. Documentation Standards

Documentation should be maintained in the "docs/" directory.

Development documentation belongs in:

"docs/development/"

Documentation should be updated when:

- A public API changes.
- A module is added or removed.
- A configuration structure changes.
- An architectural responsibility changes.
- A deployment procedure changes.
- An important security requirement changes.

Keep documentation consistent with the actual implementation.

15. Testing and Validation

Changes should be validated before merging or releasing.

Recommended checks:

1. Verify import and export paths.
2. Check for missing dependencies.
3. Check for duplicated implementations.
4. Validate configuration compatibility.
5. Test wallet connection and disconnection.
6. Test network switching.
7. Test blockchain read operations.
8. Test transaction success and failure scenarios.
9. Test responsive layouts.
10. Run relevant automated tests and diagnostics.

Do not claim that code has passed testing unless the tests have actually been executed.

16. Change Management

Before modifying an existing file:

1. Inspect the current implementation.
2. Identify its dependencies and consumers.
3. Understand its responsibilities.
4. Preserve existing public APIs where possible.
5. Identify possible integration impacts.
6. Implement only the requested changes.
7. Validate the affected functionality.
8. Update documentation when necessary.

Avoid replacing working implementations with incomplete or unverified alternatives.

17. Git and Release Standards

Use clear and descriptive commit messages.

Recommended commit prefixes:

Prefix| Purpose
feat| New functionality
fix| Bug fixes
refactor| Internal code restructuring
docs| Documentation changes
style| Formatting and styling
test| Testing changes
chore| Maintenance tasks
security| Security improvements

Example:

feat: improve staking position management
fix: handle wallet session synchronization
refactor: modularize contract registry
docs: update development standards
test: add staking validation tests

Releases must distinguish stable releases from prereleases.

Release notes should accurately describe implemented changes, compatibility, and known limitations.

18. Compatibility Requirements

Changes must consider their impact on:

- Existing application pages.
- Shared components.
- Core modules.
- Central configuration.
- Wallet connection flows.
- Existing contract integrations.
- External subdomains.
- Existing public APIs.

Do not introduce breaking changes without identifying affected consumers and documenting the migration requirements.

19. Final Development Checklist

Before considering a change complete:

- [ ] File path and naming follow project standards.
- [ ] File documentation is accurate.
- [ ] Code uses English.
- [ ] Existing Core APIs are reused where applicable.
- [ ] No unnecessary duplicate configuration exists.
- [ ] No duplicate infrastructure has been introduced.
- [ ] Input validation is implemented where necessary.
- [ ] Error handling is appropriate.
- [ ] Existing functionality is preserved.
- [ ] Relevant tests have been executed.
- [ ] Documentation is updated when necessary.
- [ ] No secrets or sensitive credentials are exposed.

---

josjis — One token. One community. Many possibilities.
