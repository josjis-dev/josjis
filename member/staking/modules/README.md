JosJis Staking Modules

This directory contains the modular JavaScript components used by the JosJis Staking application.

Module Structure

File| Responsibility
"config.js"| Loads centralized application settings and provides staking-specific configuration, contract ABIs, and constants.
"wallet.js"| Manages wallet connection, shared Reown AppKit sessions, provider access, and signer integration through JosJis Core.
"contracts.js"| Initializes staking contracts and handles token and staking contract read operations.
"staking-actions.js"| Handles token approval, staking, principal withdrawal, and reward claiming.
"positions.js"| Retrieves staking positions, scans blockchain events, and manages position data and caching.
"dashboard.js"| Retrieves dashboard statistics, token balances, user staking summaries, and updates dashboard elements.
"helpers.js"| Provides shared utilities for formatting, parsing, validation, countdowns, and error handling.

Main Application

The main entry point is:

"../staking.js"

It coordinates the staking modules, initializes the application, and manages the staking interface.

Configuration Architecture

The application uses the centralized JosJis configuration system.

- Central configuration: "../../../config/config-loader.js"
- Staking-specific configuration: "./config.js"
- Shared Web3 configuration: "../../../web3/web3-config.js"
- Shared Core modules: "../../../assets/js/core/"

Network settings, token metadata, contract addresses, and shared application settings should be obtained through the centralized configuration system.

Contract ABIs, staking-specific constants, and module implementation details remain within their respective modules when appropriate.

Dependencies

- Ethers.js 6.15.0
- Reown AppKit
- JosJis ERC-20 Token (JJS) on Polygon
- JosJis Staking Smart Contract on Polygon
- JosJis Central Config Loader
- JosJis Core Web3 modules

Network Configuration

- Network: Polygon Mainnet
- Chain ID: 137
- Token: JosJis (JJS)
- Token Standard: ERC-20

Contract addresses must always be obtained from the centralized configuration and must not be duplicated across modules.

Development Rules

1. Keep module responsibilities separate.
2. Use JavaScript ES Modules ("import" and "export").
3. Avoid duplicate wallet, provider, or AppKit initialization.
4. Use JosJis Core for shared RPC, wallet, token, and transaction operations.
5. Use the centralized configuration system for shared application settings.
6. Keep contract ABIs and implementation-specific constants in their appropriate modules.
7. Preserve existing staking functionality unless a change is explicitly required.
8. Never modify smart contract addresses without verification.
9. Test read-only operations before performing transactions.
10. Never execute staking transactions automatically.
11. Avoid introducing duplicate configuration sources or hardcoded contract addresses.

Security

- All transaction requests must require explicit user interaction and wallet confirmation.
- Never expose private keys, seed phrases, or sensitive wallet information.
- Never store private keys or wallet credentials in application source files.
- Validate wallet and network state before transaction execution.
- Use established Core transaction and wallet management utilities wherever applicable.

Architecture Principle

JosJis Staking is designed as a modular application that shares the main JosJis Web3 infrastructure.

Centralized configuration provides shared application settings, JosJis Core manages common Web3 operations, and staking modules handle staking-specific functionality.

The architecture must preserve existing behavior while minimizing duplicated logic and configuration.
