
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CORE ENTRY POINT
 * FILE: assets/js/core/index.js
 * ============================================================
 *
 * PURPOSE:
 * Provides a centralized entry point for accessing JosJis Core.
 *
 * RESPONSIBILITIES:
 * - Re-export the RPC Manager.
 * - Re-export the Contract Registry.
 * - Re-export the Wallet Manager.
 * - Re-export the Token Manager.
 * - Re-export the Data Manager.
 * - Re-export the Transaction Manager.
 * - Re-export the Error Manager.
 *
 * USAGE:
 * Other application modules can import the required Core
 * functionality through this single entry point.
 *
 * ARCHITECTURE:
 * Each module is exposed as a namespace to keep its exported
 * functions and constants grouped under a dedicated module name.
 *
 * CONFIGURATION FLOW:
 * config/version.json
 *       |
 * config/app-config.json
 *       |
 * config/config-loader.js
 *       |
 * JosJis Core
 *       |
 * Application Modules
 *
 * IMPORTANT:
 * This file only organizes module exports.
 * It does not contain business logic or execute blockchain
 * operations directly.
 *
 * NOTE:
 * Existing namespace names and module exports are preserved.
 */

// ============================================================
// 1. RPC MANAGER
// ============================================================

/**
 * Provides RPC provider management, health checks,
 * and automatic provider failover.
 */
export * as RPC from "./rpc-manager.js";

// ============================================================
// 2. CONTRACT REGISTRY
// ============================================================

/**
 * Provides centralized network information,
 * registered contract addresses, token metadata,
 * and shared smart contract ABIs.
 *
 * Contract configuration is obtained through
 * the Central Configuration Loader.
 */
export * as Registry from "./contract-registry.js";

// ============================================================
// 3. WALLET MANAGER
// ============================================================

/**
 * Provides wallet connection state and AppKit
 * interaction methods.
 */
export * as Wallet from "./wallet-manager.js";

// ============================================================
// 4. TOKEN MANAGER
// ============================================================

/**
 * Provides token metadata, balances, total supply,
 * and ERC20 allowance read operations.
 */
export * as Token from "./token-manager.js";

// ============================================================
// 5. DATA MANAGER
// ============================================================

/**
 * Provides dashboard data loading and
 * cached application data.
 */
export * as Data from "./data-manager.js";

// ============================================================
// 6. TRANSACTION MANAGER
// ============================================================

/**
 * Provides wallet signer management and
 * blockchain transaction methods.
 */
export * as Transaction from "./transaction-manager.js";

// ============================================================
// 7. ERROR MANAGER
// ============================================================

/**
 * Provides error classification, normalization,
 * and logging utilities.
 */
export * as Error from "./error-manager.js";
