/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: ERROR MANAGER
 * FILE: assets/js/core/error-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Public entry point for the centralized error management system.
 *
 * RESPONSIBILITIES:
 * - Export standardized error categories.
 * - Export error classification utilities.
 * - Export error normalization utilities.
 * - Export error logging and handling utilities.
 * - Export runtime error monitoring utilities.
 *
 * IMPLEMENTATION:
 * Error processing is delegated to dedicated modules
 * inside the error directory.
 */

// ============================================================
// 1. ERROR CONSTANTS
// ============================================================

export {
    ERROR_TYPES,
    ERROR_MESSAGES
} from "./error/error-constants.js";

// ============================================================
// 2. ERROR CLASSIFICATION
// ============================================================

export {
    classifyError
} from "./error/error-classifier.js";

// ============================================================
// 3. ERROR NORMALIZATION
// ============================================================

export {
    normalizeError,
    getFriendlyMessage
} from "./error/error-normalizer.js";

// ============================================================
// 4. ERROR LOGGING AND HANDLING
// ============================================================

export {
    logError,
    handleError,
    createAppError,
    isUserRejected,
    isRPCError,
    isTransactionError
} from "./error/error-logger.js";

// ============================================================
// 5. RUNTIME ERROR MONITORING
// ============================================================

export {
    recordRuntimeError,
    getErrorHistory,
    clearErrorHistory,
    isGlobalErrorCaptureActive,
    captureGlobalErrors
} from "./error/runtime-error-monitor.js";
