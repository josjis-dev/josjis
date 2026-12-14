
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: ERROR MANAGER
 * FILE: assets/js/core/error-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Centralized error detection, classification, normalization,
 * and logging system for the JosJis ecosystem.
 *
 * RESPONSIBILITIES:
 * - Define standardized application error categories.
 * - Extract information from nested error objects.
 * - Classify blockchain and application errors.
 * - Provide user-friendly error messages.
 * - Normalize errors into a consistent structure.
 * - Log diagnostic information.
 * - Create application-specific errors.
 * - Provide error classification helpers.
 *
 * DEPENDENCIES:
 * - JavaScript ES Modules
 *
 * IMPORTANT:
 * This module does not execute transactions or modify
 * blockchain state.
 */

// ============================================================
// 1. ERROR CATEGORY DEFINITIONS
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
// 2. ERROR MESSAGE DEFINITIONS
// ============================================================

const ERROR_MESSAGES = Object.freeze({

    [ERROR_TYPES.RPC]:
        "Blockchain connection failed. Please try again.",

    [ERROR_TYPES.WALLET]:
        "Wallet is not connected or cannot be accessed.",

    [ERROR_TYPES.NETWORK]:
        "Incorrect network. Please switch to Polygon Mainnet.",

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
// 3. NESTED ERROR EXTRACTION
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

    }

    return null;

}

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
 * @param {Error|Object|null} error - Original error.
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
// 4. ERROR CODE MATCHING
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
// 5. CLASSIFY ERROR CATEGORY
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

    // --------------------------------------------------------
    // APPLICATION ERROR TYPE
    // --------------------------------------------------------

    if (
        error.errorType &&
        Object.values(ERROR_TYPES).includes(error.errorType)
    ) {
        return error.errorType;
    }

    // --------------------------------------------------------
    // USER REJECTION
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // INSUFFICIENT FUNDS
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // NETWORK ERRORS
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // RPC ERRORS
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // WALLET ERRORS
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // CONTRACT ERRORS
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // TRANSACTION ERRORS
    // --------------------------------------------------------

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
// 6. NORMALIZE ERROR OBJECT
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
// 7. GET USER-FRIENDLY ERROR MESSAGE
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
// 8. LOG ERROR INFORMATION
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
    context = "JosJis"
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
// 9. HANDLE APPLICATION ERROR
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
    context = "JosJis"
) {

    return logError(
        error,
        context
    );

}

// ============================================================
// 10. CREATE CUSTOM APPLICATION ERROR
// ============================================================

/**
 * Creates an application-specific error.
 *
 * @param {string} message - Error description.
 * @param {string} type - Standardized error category.
 * @returns {Error} JosJis application error.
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
// 11. CHECK USER-REJECTED ERROR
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
// 12. CHECK RPC ERROR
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
// 13. CHECK TRANSACTION ERROR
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
