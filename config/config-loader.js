/**
 * ============================================================
 * Project: josjis
 * File: config/config-loader.js
 * Description: Exposes the shared configuration loader.
 *
 * Responsibilities:
 * - Preserve the local configuration import path.
 * - Re-export the shared configuration loader API.
 *
 * Dependencies:
 * - https://code.josjis.dev/config/config-loader.js
 *
 * Architecture:
 * - ES Module
 * - Shared configuration facade
 * ============================================================
 */

export {
    configReady,
    loadConfig,
    getConfig,
    getConfigVersion,
    getLoaderVersion,
    getConfigValue,
    clearConfigMemory,
    clearConfigCache
} from "https://code.josjis.dev/config/config-loader.js";

export { default } from "https://code.josjis.dev/config/config-loader.js";
