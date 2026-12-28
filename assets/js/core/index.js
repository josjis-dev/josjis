/**
 * ============================================================
 * Project: josjis
 * File: assets/js/core/index.js
 * Description: Provides the Core aggregate compatibility entry point.
 *
 * Responsibilities:
 * - Re-export shared Core public services.
 * - Preserve the local import path for existing consumers.
 *
 * Dependencies:
 * - Shared Core public entry points on code.josjis.dev.
 *
 * Architecture:
 * - ES Module
 * - Shared Core facade
 * ============================================================
 */

export { AppKit } from "https://code.josjis.dev/core/public/appkit.js";
export { RPC } from "https://code.josjis.dev/core/public/rpc.js";
export { Registry } from "https://code.josjis.dev/core/public/registry.js";
export { Wallet } from "https://code.josjis.dev/core/public/wallet.js";
export { Token } from "https://code.josjis.dev/core/public/token.js";
export { Data } from "https://code.josjis.dev/core/public/data.js";
export { Transaction } from "https://code.josjis.dev/core/public/transaction.js";
export { Error } from "https://code.josjis.dev/core/public/error.js";
