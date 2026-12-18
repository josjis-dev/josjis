
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: ERROR MANAGER
 * FILE: assets/js/core/error-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Centralized error detection, classification, normalization,
 * runtime error monitoring, and logging system.
 *
 * RESPONSIBILITIES:
 * - Define standardized application error categories.
 * - Extract information from nested error objects.
 * - Classify blockchain and application errors.
 * - Provide user-friendly error messages.
 * - Normalize errors into a consistent structure.
 * - Capture global JavaScript runtime errors.
 * - Capture unhandled promise rejections.
 * - Track runtime error source locations.
 * - Maintain a bounded runtime error history.
 * - Log diagnostic information.
 * - Create application-specific errors.
 * - Provide error classification helpers.
 *
 * DEPENDENCIES:
 * - Central Configuration
 * - JavaScript ES Modules
 *
 * IMPORTANT:
 * This module does not execute transactions or modify
 * blockchain state.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

const NETWORK_NAME = APP_CONFIG.network?.name;

if (
    typeof NETWORK_NAME !== "string" ||
    !NETWORK_NAME.trim()
) {
    throw new Error(
        "Network name is missing from central configuration."
    );
}

// ============================================================
// 2. ERROR CATEGORY DEFINITIONS
// ============================================================

export const ERROR_TYPES = Object.freeze({

    RPC: "RPC_ERROR",

    WALLET: "WALLET_ERROR",

    NETWORK: "NETWORK_ERROR",

    CONTRACT: "CONTRACT_ERROR",

    TRANSACTION: "TRANSACTION_ERROR",

    USER_REJECTED: "USER_REJECTED",

    INSUFFICIENT_FUNDS: "INSUFFICIENT_FUNDS",

    UNKNOWN: "UNKNOWN_ERROR"

});

// ============================================================
// 3. ERROR MESSAGE DEFINITIONS
// ============================================================

const ERROR_MESSAGES = Object.freeze({

    [ERROR_TYPES.RPC]:
        "Blockchain connection failed. Please try again.",

    [ERROR_TYPES.WALLET]:
        "Wallet is not connected or cannot be accessed.",

    [ERROR_TYPES.NETWORK]:
        `Incorrect network. Please switch to ${NETWORK_NAME}.`,

    [ERROR_TYPES.CONTRACT]:
        "The smart contract rejected the request.",

    [ERROR_TYPES.TRANSACTION]:
        "The transaction could not be processed. Please try again.",

    [ERROR_TYPES.USER_REJECTED]:
        "The transaction was rejected by the user.",

    [ERROR_TYPES.INSUFFICIENT_FUNDS]:
        "Insufficient balance to cover the transaction and gas fees.",

    [ERROR_TYPES.UNKNOWN]:
        "An unknown error occurred."

});

// ============================================================
// 4. RUNTIME MONITOR CONFIGURATION
// ============================================================

const MAX_ERROR_HISTORY = 100;

const MAX_ERROR_MESSAGE_LENGTH = 1000;

const MAX_STACK_LENGTH = 5000;

const runtimeErrorHistory = [];

let globalCaptureActive = false;

let globalCaptureCleanup = null;

let runtimeErrorSequence = 0;

// ============================================================
// 5. SAFE VALUE EXTRACTION
// ============================================================

/**
 * Safely retrieves nested error properties.
 *
 * @param {object} source - Source error object.
 * @param {string[]} paths - Property paths.
 * @returns {*} First available value.
 */
function getNestedValue(source, paths) {

    if (!source || typeof source !== "object") {
        return null;
    }

    for (const path of paths) {

        try {

            const value = path.split(".").reduce(
                (current, key) => current?.[key],
                source
            );

            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {
                return value;
            }

        } catch {
            continue;
        }

    }

    return null;

}

/**
 * Converts a value into a safe, limited string.
 *
 * @param {*} value - Input value.
 * @param {number} maxLength - Maximum length.
 * @returns {string} Safe string.
 */
function safeString(
    value,
    maxLength = MAX_ERROR_MESSAGE_LENGTH
) {

    if (value === null || value === undefined) {
        return "";
    }

    let result;

    try {

        result = String(value);

    } catch {

        result = "Unprintable error value.";

    }

    return result.slice(0, maxLength);

}

// ============================================================
// 6. ERROR MESSAGE EXTRACTION
// ============================================================

/**
 * Extracts available messages from nested error objects.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {string} Combined lowercase error message.
 */
function getErrorMessage(error) {

    if (!error || typeof error !== "object") {

        return typeof error === "string"
            ? error.toLowerCase()
            : "";

    }

    const paths = [

        "message",

        "shortMessage",

        "reason",

        "info.error.message",

        "info.payload.method",

        "error.message",

        "error.reason",

        "data.message",

        "data.reason",

        "cause.message",

        "cause.reason"

    ];

    const messages = paths
        .map(path => getNestedValue(error, [path]))
        .filter(value => typeof value === "string")
        .map(value => value.trim())
        .filter(Boolean);

    return messages.join(" ").toLowerCase();

}

/**
 * Extracts the most relevant error code.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {string|number|null} Error code.
 */
function getErrorCode(error) {

    return getNestedValue(error, [

        "code",

        "info.error.code",

        "error.code",

        "data.code",

        "cause.code"

    ]);

}

/**
 * Extracts the most useful original error message.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {string} Original message.
 */
function getOriginalMessage(error) {

    if (typeof error === "string") {
        return error;
    }

    const message = getNestedValue(error, [

        "shortMessage",

        "message",

        "reason",

        "info.error.message",

        "error.message",

        "data.message",

        "cause.message"

    ]);

    return message !== null
        ? String(message)
        : "Unknown error";

}

// ============================================================
// 7. ERROR CODE MATCHING
// ============================================================

/**
 * Checks whether an error code matches a known value.
 *
 * @param {*} code - Extracted error code.
 * @param {string[]} expectedCodes - Expected codes.
 * @returns {boolean} Match status.
 */
function matchesCode(code, expectedCodes) {

    if (code === null || code === undefined) {
        return false;
    }

    return expectedCodes.includes(
        String(code).toUpperCase()
    );

}

// ============================================================
// 8. CLASSIFY ERROR CATEGORY
// ============================================================

/**
 * Identifies the category of an encountered error.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {string} Standardized error category.
 */
export function classifyError(error) {

    if (!error) {
        return ERROR_TYPES.UNKNOWN;
    }

    if (typeof error !== "object") {

        error = {
            message: String(error)
        };

    }

    const message = getErrorMessage(error);

    const code = getErrorCode(error);

    if (
        error.errorType &&
        Object.values(ERROR_TYPES).includes(error.errorType)
    ) {
        return error.errorType;
    }

    if (

        matchesCode(code, [
            "4001",
            "ACTION_REJECTED",
            "USER_REJECTED"
        ]) ||

        message.includes("user rejected") ||

        message.includes("user denied") ||

        message.includes("user cancelled") ||

        message.includes("user canceled") ||

        message.includes("action rejected")

    ) {

        return ERROR_TYPES.USER_REJECTED;

    }

    if (

        matchesCode(code, [
            "INSUFFICIENT_FUNDS"
        ]) ||

        message.includes("insufficient funds") ||

        message.includes("insufficient balance") ||

        message.includes("not enough funds")

    ) {

        return ERROR_TYPES.INSUFFICIENT_FUNDS;

    }

    if (

        message.includes("wrong network") ||

        message.includes("unsupported network") ||

        message.includes("chain mismatch") ||

        message.includes("chain id mismatch") ||

        message.includes("incorrect chain") ||

        message.includes("network changed") ||

        message.includes("unknown chain")

    ) {

        return ERROR_TYPES.NETWORK;

    }

    if (

        message.includes("rpc error") ||

        message.includes("timeout") ||

        message.includes("timed out") ||

        message.includes("failed to fetch") ||

        message.includes("could not detect network") ||

        message.includes("connection refused") ||

        message.includes("connection reset") ||

        message.includes("server response") ||

        message.includes("missing response")

    ) {

        return ERROR_TYPES.RPC;

    }

    if (

        matchesCode(code, [
            "ACTION_REQUIRED",
            "UNAUTHORIZED",
            "UNSUPPORTED_OPERATION",
            "4900",
            "4901"
        ]) ||

        message.includes("wallet") ||

        message.includes("provider") ||

        message.includes("not connected") ||

        message.includes("account not found") ||

        message.includes("no accounts") ||

        message.includes("disconnected")

    ) {

        return ERROR_TYPES.WALLET;

    }

    if (

        message.includes("execution reverted") ||

        message.includes("call exception") ||

        message.includes("revert") ||

        message.includes("contract call") ||

        message.includes("missing revert data") ||

        message.includes("bad data")

    ) {

        return ERROR_TYPES.CONTRACT;

    }

    if (

        message.includes("transaction") ||

        message.includes("gas") ||

        message.includes("nonce") ||

        message.includes("replacement fee") ||

        message.includes("underpriced") ||

        message.includes("already known") ||

        message.includes("receipt status")

    ) {

        return ERROR_TYPES.TRANSACTION;

    }

    return ERROR_TYPES.UNKNOWN;

}

// ============================================================
// 9. NORMALIZE ERROR OBJECT
// ============================================================

/**
 * Converts an original error into a standardized structure.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {Object} Normalized error information.
 */
export function normalizeError(error) {

    const type = classifyError(error);

    return {

        type,

        message: ERROR_MESSAGES[type],

        originalMessage: getOriginalMessage(error),

        code: getErrorCode(error),

        timestamp: Date.now()

    };

}

// ============================================================
// 10. GET USER-FRIENDLY ERROR MESSAGE
// ============================================================

/**
 * Returns a user-friendly error message.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {string} User-friendly message.
 */
export function getFriendlyMessage(error) {

    return normalizeError(error).message;

}

// ============================================================
// 11. LOG ERROR INFORMATION
// ============================================================

/**
 * Logs normalized error information.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @param {string} context - Module or operation identifier.
 * @returns {Object} Normalized error.
 */
export function logError(
    error,
    context = "josjis"
) {

    const normalized = normalizeError(error);

    console.error(`[${context}]`, {

        type: normalized.type,

        message: normalized.message,

        originalMessage: normalized.originalMessage,

        code: normalized.code,

        timestamp: normalized.timestamp

    });

    return normalized;

}

// ============================================================
// 12. HANDLE APPLICATION ERROR
// ============================================================

/**
 * Central application error handler.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @param {string} context - Module or operation identifier.
 * @returns {Object} Normalized error.
 */
export function handleError(
    error,
    context = "josjis"
) {

    return logError(
        error,
        context
    );

}

// ============================================================
// 13. CREATE CUSTOM APPLICATION ERROR
// ============================================================

/**
 * Creates an application-specific error.
 *
 * @param {string} message - Error description.
 * @param {string} type - Standardized error category.
 * @returns {Error} Application error.
 */
export function createAppError(
    message,
    type = ERROR_TYPES.UNKNOWN
) {

    const validType =
        Object.values(ERROR_TYPES).includes(type)
            ? type
            : ERROR_TYPES.UNKNOWN;

    const error = new Error(
        String(message || "Unknown application error.")
    );

    error.name = "JosJisAppError";

    error.errorType = validType;

    return error;

}

// ============================================================
// 14. CHECK USER-REJECTED ERROR
// ============================================================

/**
 * Checks whether an error represents user rejection.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {boolean} Rejection status.
 */
export function isUserRejected(error) {

    return (
        classifyError(error) === ERROR_TYPES.USER_REJECTED
    );

}

// ============================================================
// 15. CHECK RPC ERROR
// ============================================================

/**
 * Checks whether an error belongs to the RPC category.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {boolean} RPC error status.
 */
export function isRPCError(error) {

    return (
        classifyError(error) === ERROR_TYPES.RPC
    );

}

// ============================================================
// 16. CHECK TRANSACTION ERROR
// ============================================================

/**
 * Checks transaction-related error categories.
 *
 * @param {Error|Object|string|null} error - Original error.
 * @returns {boolean} Transaction error status.
 */
export function isTransactionError(error) {

    const type = classifyError(error);

    return (

        type === ERROR_TYPES.TRANSACTION ||

        type === ERROR_TYPES.INSUFFICIENT_FUNDS ||

        type === ERROR_TYPES.USER_REJECTED

    );

}

// ============================================================
// 17. STACK TRACE LOCATION EXTRACTION
// ============================================================

/**
 * Extracts a source location from an error stack.
 *
 * @param {string} stack - Error stack trace.
 * @returns {Object|null} Source location.
 */
function extractStackLocation(stack) {

    if (typeof stack !== "string") {
        return null;
    }

    const lines = stack.split("\n");

    for (const line of lines) {

        const match = line.match(
            /(?:https?|file|blob):\/\/[^\s)]+:(\d+):(\d+)/
        );

        if (match) {

            const sourceMatch = match[0].match(
                /^(.*):(\d+):(\d+)$/
            );

            if (sourceMatch) {

                return {

                    file: sourceMatch[1],

                    line: Number(sourceMatch[2]),

                    column: Number(sourceMatch[3])

                };

            }

        }

    }

    return null;

}

// ============================================================
// 18. RECORD RUNTIME ERROR
// ============================================================

/**
 * Adds a runtime error to the bounded error history.
 *
 * @param {Object} details - Runtime error details.
 * @returns {Object} Recorded error.
 */
export function recordRuntimeError(details = {}) {

    const error = details.error ?? details.reason ?? null;

    const message = safeString(
        details.message ||
        getOriginalMessage(error),
        MAX_ERROR_MESSAGE_LENGTH
    );

    const stack = safeString(
        details.stack ||
        getNestedValue(error, ["stack"]) ||
        "",
        MAX_STACK_LENGTH
    );

    const stackLocation = extractStackLocation(stack);

    const file = safeString(
        details.file ||
        stackLocation?.file ||
        "",
        2000
    );

    const line = Number(
        details.line ||
        stackLocation?.line ||
        0
    );

    const column = Number(
        details.column ||
        stackLocation?.column ||
        0
    );

    const normalized = normalizeError(
        error || message
    );

    const record = Object.freeze({

        id: ++runtimeErrorSequence,

        type: normalized.type,

        name: safeString(
            details.name ||
            getNestedValue(error, ["name"]) ||
            "Error",
            100
        ),

        message,

        originalMessage: normalized.originalMessage,

        code: normalized.code,

        timestamp: Date.now(),

        origin: safeString(
            details.origin || "manual",
            100
        ),

        source: Object.freeze({

            file,

            line: Number.isFinite(line) ? line : 0,

            column: Number.isFinite(column) ? column : 0

        }),

        stack

    });

    runtimeErrorHistory.push(record);

    if (runtimeErrorHistory.length > MAX_ERROR_HISTORY) {

        runtimeErrorHistory.splice(
            0,
            runtimeErrorHistory.length - MAX_ERROR_HISTORY
        );

    }

    return record;

}

// ============================================================
// 19. GET RUNTIME ERROR HISTORY
// ============================================================

/**
 * Returns a snapshot of recorded runtime errors.
 *
 * @returns {Object[]} Runtime error history.
 */
export function getErrorHistory() {

    return runtimeErrorHistory.map(record => ({

        ...record,

        source: {
            ...record.source
        }

    }));

}

// ============================================================
// 20. CLEAR RUNTIME ERROR HISTORY
// ============================================================

/**
 * Clears all recorded runtime errors.
 *
 * @returns {number} Number of removed records.
 */
export function clearErrorHistory() {

    const removedCount = runtimeErrorHistory.length;

    runtimeErrorHistory.length = 0;

    return removedCount;

}

// ============================================================
// 21. CHECK GLOBAL CAPTURE STATUS
// ============================================================

/**
 * Returns whether global error monitoring is active.
 *
 * @returns {boolean} Capture status.
 */
export function isGlobalErrorCaptureActive() {

    return globalCaptureActive;

}

// ============================================================
// 22. CAPTURE GLOBAL JAVASCRIPT ERRORS
// ============================================================

/**
 * Installs global runtime error listeners.
 *
 * Captures:
 * - JavaScript runtime errors.
 * - Unhandled promise rejections.
 *
 * @param {Object} options - Capture options.
 * @returns {Function} Cleanup function.
 */
export function captureGlobalErrors(options = {}) {

    if (typeof window === "undefined") {

        return () => {};

    }

    if (globalCaptureActive && globalCaptureCleanup) {

        return globalCaptureCleanup;

    }

    const preventDefault =
        options.preventDefault === true;

    /**
     * Handles uncaught JavaScript errors.
     *
     * @param {ErrorEvent} event - Browser error event.
     */
    function handleWindowError(event) {

        if (!event) {
            return;
        }

        recordRuntimeError({

            error: event.error || event.message,

            message: event.message || "JavaScript runtime error.",

            name: event.error?.name || "RuntimeError",

            file: event.filename || "",

            line: event.lineno || 0,

            column: event.colno || 0,

            stack: event.error?.stack || "",

            origin: "window.error"

        });

        if (preventDefault) {
            event.preventDefault();
        }

    }

    /**
     * Handles unhandled promise rejections.
     *
     * @param {PromiseRejectionEvent} event - Rejection event.
     */
    function handleUnhandledRejection(event) {

        if (!event) {
            return;
        }

        const reason = event.reason;

        const message = typeof reason === "string"
            ? reason
            : getOriginalMessage(reason);

        recordRuntimeError({

            error: reason,

            message: message || "Unhandled promise rejection.",

            name: reason?.name || "UnhandledRejection",

            stack: reason?.stack || "",

            origin: "unhandledrejection"

        });

        if (preventDefault) {
            event.preventDefault();
        }

    }

    window.addEventListener(
        "error",
        handleWindowError,
        true
    );

    window.addEventListener(
        "unhandledrejection",
        handleUnhandledRejection
    );

    globalCaptureActive = true;

    globalCaptureCleanup = () => {

        window.removeEventListener(
            "error",
            handleWindowError,
            true
        );

        window.removeEventListener(
            "unhandledrejection",
            handleUnhandledRejection
        );

        globalCaptureActive = false;

        globalCaptureCleanup = null;

    };

    return globalCaptureCleanup;

}
