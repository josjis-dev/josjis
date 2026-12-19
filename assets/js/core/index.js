
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: Core Public Entry Point
 * FILE: assets/js/core/index.js
 * ============================================================
 *
 * PURPOSE:
 * Provides the single public entry point for josjis Core.
 *
 * RESPONSIBILITIES:
 * - Expose RPC management.
 * - Expose contract and network registry.
 * - Expose wallet management.
 * - Expose token management.
 * - Expose application data management.
 * - Expose blockchain transaction management.
 * - Expose error management.
 *
 * PUBLIC API:
 * RPC
 * Registry
 * Wallet
 * Token
 * Data
 * Transaction
 * Error
 *
 * APPLICATION IMPORT:
 * import { Wallet, Token } from "./assets/js/core/index.js";
 *
 * ARCHITECTURE:
 *
 * Application Modules
 *         |
 *         v
 * assets/js/core/index.js
 *         |
 *         +---- rpc-manager.js
 *         |
 *         +---- contract-registry.js
 *         |
 *         +---- wallet-manager.js
 *         |
 *         +---- token-manager.js
 *         |
 *         +---- data-manager.js
 *         |
 *         +---- transaction-manager.js
 *         |
 *         +---- error-manager.js
 *
 * CONFIGURATION FLOW:
 *
 * config/version.json
 *         |
 *         v
 * config/app-config.json
 *         |
 *         v
 * config/config-loader.js
 *         |
 *         v
 * Core Modules
 *         |
 *         v
 * Application Modules
 *
 * IMPORTANT:
 * - Application modules should import Core through this file.
 * - Internal Core modules may import other Core modules directly.
 * - This file must not contain blockchain business logic.
 * - This file must not initialize wallet or RPC instances.
 * - Namespace exports preserve the existing public API.
 *
 * MODULE LOADING:
 * Static namespace exports are evaluated as part of the
 * ES module dependency graph. Importing this entry point
 * can therefore evaluate all exported Core modules and
 * their dependencies.
 *
 * This entry point does not implement lazy loading.
 * Changing to lazy loading requires a separate API migration.
 *
 * COMPATIBILITY:
 * Existing namespace names are preserved.
 * Existing application imports remain compatible.
 *
 * ============================================================
 */

// ============================================================
// 1. RPC MANAGER
// ============================================================

/**
 * RPC namespace.
 *
 * Responsibilities:
 * - Manage configured RPC endpoints.
 * - Monitor provider health.
 * - Handle request timeouts.
 * - Retry eligible failed requests.
 * - Switch between available RPC endpoints.
 *
 * Public namespace:
 * RPC
 */
export * as RPC from "./rpc-manager.js";

// ============================================================
// 2. CONTRACT REGISTRY
// ============================================================

/**
 * Registry namespace.
 *
 * Responsibilities:
 * - Expose network configuration.
 * - Register token contracts.
 * - Register smart contracts.
 * - Expose contract ABIs.
 * - Provide contract lookup utilities.
 *
 * Public namespace:
 * Registry
 */
export * as Registry from "./contract-registry.js";

// ============================================================
// 3. WALLET MANAGER
// ============================================================

/**
 * Wallet namespace.
 *
 * Responsibilities:
 * - Read wallet connection state.
 * - Read connected account information.
 * - Read active network information.
 * - Open wallet connection interface.
 * - Disconnect wallet sessions.
 * - Subscribe to wallet state changes.
 *
 * Public namespace:
 * Wallet
 */
export * as Wallet from "./wallet-manager.js";

// ============================================================
// 4. TOKEN MANAGER
// ============================================================

/**
 * Token namespace.
 *
 * Responsibilities:
 * - Read native token balances.
 * - Read ERC20 token balances.
 * - Read total token supply.
 * - Read token allowances.
 * - Validate registered token information.
 *
 * Public namespace:
 * Token
 */
export * as Token from "./token-manager.js";

// ============================================================
// 5. DATA MANAGER
// ============================================================

/**
 * Data namespace.
 *
 * Responsibilities:
 * - Manage application data.
 * - Load shared dashboard data.
 * - Handle cached data.
 * - Provide data retrieval utilities.
 *
 * Public namespace:
 * Data
 */
export * as Data from "./data-manager.js";

// ============================================================
// 6. TRANSACTION MANAGER
// ============================================================

/**
 * Transaction namespace.
 *
 * Responsibilities:
 * - Manage transaction providers.
 * - Manage wallet signer sessions.
 * - Validate transaction requests.
 * - Execute native token transfers.
 * - Execute ERC20 transactions.
 * - Manage token approvals.
 * - Monitor transaction confirmations.
 * - Generate explorer links.
 * - Provide transaction diagnostics.
 *
 * Public namespace:
 * Transaction
 */
export * as Transaction from "./transaction-manager.js";

// ============================================================
// 7. ERROR MANAGER
// ============================================================

/**
 * Error namespace.
 *
 * Responsibilities:
 * - Normalize application errors.
 * - Classify blockchain errors.
 * - Provide error handling utilities.
 * - Manage error reporting and logging.
 *
 * Public namespace:
 * Error
 */
export * as Error from "./error-manager.js";
