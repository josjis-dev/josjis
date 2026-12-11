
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
 * - Extract information from different error objects.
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
// 2. ERROR MESSAGE EXTRACTION
// ============================================================

/**
 * Extracts available messages from nested error objects.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {string} Combined lowercase error message.
 */
function getErrorMessage(error) {

    if (!error) {
        return "";
    }

    const messages = [

        error.message,

        error.shortMessage,

        error.reason,

        error.info?.error?.message,

        error.info?.payload?.method,

        error.error?.message,

        error.data?.message,

        error.data?.reason,

        error.cause?.message

    ];

    return messages
        .filter(value =>
            typeof value === "string" &&
            value.trim().length > 0
        )
        .join(" ")
        .toLowerCase();

}


// ============================================================
// 3. ERROR CODE EXTRACTION
// ============================================================

/**
 * Extracts the most relevant error code.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {string|number|null} Error code.
 */
function getErrorCode(error) {

    if (!error) {
        return null;
    }

    return (
        error.code ??
        error.info?.error?.code ??
        error.error?.code ??
        error.cause?.code ??
        null
    );

}


// ============================================================
// 4. CLASSIFY ERROR CATEGORY
// ============================================================

/**
 * Identifies the category of an encountered error.
 *
 * Classification order:
 * 1. Existing application error type.
 * 2. User rejection.
 * 3. Insufficient funds.
 * 4. Network errors.
 * 5. RPC errors.
 * 6. Wallet errors.
 * 7. Contract errors.
 * 8. Transaction errors.
 * 9. Unknown errors.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {string} Standardized error category.
 */
export function classifyError(error) {

    if (!error) {
        return ERROR_TYPES.UNKNOWN;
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

        code === 4001 ||

        code === "4001" ||

        code === "ACTION_REJECTED" ||

        code === "USER_REJECTED" ||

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

        code === "INSUFFICIENT_FUNDS" ||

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

        message.includes("network error") ||

        message.includes("connection refused") ||

        message.includes("connection reset") ||

        message.includes("server response")

    ) {

        return ERROR_TYPES.RPC;

    }

    // --------------------------------------------------------
    // WALLET ERRORS
    // --------------------------------------------------------

    if (

        code === "ACTION_REQUIRED" ||

        code === "UNAUTHORIZED" ||

        code === "UNSUPPORTED_OPERATION" ||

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

        message.includes("transaction failed") ||

        message.includes("receipt status")

    ) {

        return ERROR_TYPES.TRANSACTION;

    }

    return ERROR_TYPES.UNKNOWN;

}


// ============================================================
// 5. USER-FRIENDLY ERROR MESSAGES
// ============================================================

const ERROR_MESSAGES = Object.freeze({

    [ERROR_TYPES.RPC]:
        "Koneksi blockchain bermasalah. Silakan coba lagi.",

    [ERROR_TYPES.WALLET]:
        "Wallet belum terhubung atau tidak dapat diakses.",

    [ERROR_TYPES.NETWORK]:
        "Jaringan tidak sesuai. Silakan gunakan Polygon.",

    [ERROR_TYPES.CONTRACT]:
        "Smart contract menolak permintaan tersebut.",

    [ERROR_TYPES.TRANSACTION]:
        "Transaksi gagal diproses. Silakan periksa kembali.",

    [ERROR_TYPES.USER_REJECTED]:
        "Transaksi dibatalkan oleh pengguna.",

    [ERROR_TYPES.INSUFFICIENT_FUNDS]:
        "Saldo tidak mencukupi untuk transaksi dan biaya gas.",

    [ERROR_TYPES.UNKNOWN]:
        "Terjadi kesalahan yang tidak diketahui."

});


// ============================================================
// 6. NORMALIZE ERROR OBJECT
// ============================================================

/**
 * Converts an original error into a standardized structure.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {Object} Normalized error information.
 */
export function normalizeError(error) {

    const type = classifyError(error);

    const originalMessage =
        error?.shortMessage ||
        error?.message ||
        error?.reason ||
        "Unknown error";

    return {

        type,

        message: ERROR_MESSAGES[type],

        originalMessage: String(originalMessage),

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
 * @param {Error|Object|null} error - Original error.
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
 * @param {Error|Object|null} error - Original error.
 * @param {string} context - Module or operation identifier.
 * @returns {Object} Normalized error.
 */
export function logError(error, context = "JosJis") {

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
 * @param {Error|Object|null} error - Original error.
 * @param {string} context - Module or operation identifier.
 * @returns {Object} Normalized error.
 */
export function handleError(error, context = "JosJis") {

    return logError(error, context);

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

    const validType = Object.values(ERROR_TYPES).includes(type)
        ? type
        : ERROR_TYPES.UNKNOWN;

    const error = new Error(message);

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
 * @param {Error|Object|null} error - Original error.
 * @returns {boolean} Rejection status.
 */
export function isUserRejected(error) {

    return classifyError(error) === ERROR_TYPES.USER_REJECTED;

}


// ============================================================
// 12. CHECK RPC ERROR
// ============================================================

/**
 * Checks whether an error belongs to the RPC category.
 *
 * @param {Error|Object|null} error - Original error.
 * @returns {boolean} RPC error status.
 */
export function isRPCError(error) {

    return classifyError(error) === ERROR_TYPES.RPC;

}


// ============================================================
// 13. CHECK TRANSACTION ERROR
// ============================================================

/**
 * Checks transaction-related error categories.
 *
 * Includes:
 * - TRANSACTION_ERROR
 * - INSUFFICIENT_FUNDS
 * - USER_REJECTED
 *
 * @param {Error|Object|null} error - Original error.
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
