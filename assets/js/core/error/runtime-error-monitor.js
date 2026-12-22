
import {
    ERROR_MONITOR_CONFIG
} from "./error-constants.js";

import {
    getNestedValue,
    getOriginalMessage,
    safeString
} from "./error-classifier.js";

import {
    normalizeError
} from "./error-normalizer.js";

const runtimeErrorHistory = [];

let globalCaptureActive = false;
let globalCaptureCleanup = null;
let runtimeErrorSequence = 0;

function extractStackLocation(stack) {
    if (typeof stack !== "string") {
        return null;
    }

    const lines = stack.split("\n");

    for (const line of lines) {
        const match = line.match(
            /(?:https?|file|blob):\/\/[^\s)]+:(\d+):(\d+)/
        );

        if (!match) {
            continue;
        }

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

    return null;
}

export function recordRuntimeError(details = {}) {
    const error = details.error ?? details.reason ?? null;

    const message = safeString(
        details.message || getOriginalMessage(error),
        ERROR_MONITOR_CONFIG.MAX_MESSAGE_LENGTH
    );

    const stack = safeString(
        details.stack ||
        getNestedValue(error, ["stack"]) ||
        "",
        ERROR_MONITOR_CONFIG.MAX_STACK_LENGTH
    );

    const stackLocation = extractStackLocation(stack);

    const file = safeString(
        details.file || stackLocation?.file || "",
        ERROR_MONITOR_CONFIG.MAX_SOURCE_LENGTH
    );

    const line = Number(
        details.line || stackLocation?.line || 0
    );

    const column = Number(
        details.column || stackLocation?.column || 0
    );

    const normalized = normalizeError(error || message);

    const record = Object.freeze({
        id: ++runtimeErrorSequence,

        type: normalized.type,

        name: safeString(
            details.name ||
            getNestedValue(error, ["name"]) ||
            "Error",
            ERROR_MONITOR_CONFIG.MAX_NAME_LENGTH
        ),

        message,

        originalMessage: normalized.originalMessage,

        code: normalized.code,

        timestamp: Date.now(),

        origin: safeString(
            details.origin || "manual",
            ERROR_MONITOR_CONFIG.MAX_NAME_LENGTH
        ),

        source: Object.freeze({
            file,
            line: Number.isFinite(line) ? line : 0,
            column: Number.isFinite(column) ? column : 0
        }),

        stack
    });

    runtimeErrorHistory.push(record);

    if (
        runtimeErrorHistory.length >
        ERROR_MONITOR_CONFIG.MAX_HISTORY
    ) {
        runtimeErrorHistory.splice(
            0,
            runtimeErrorHistory.length -
            ERROR_MONITOR_CONFIG.MAX_HISTORY
        );
    }

    return record;
}

export function getErrorHistory() {
    return runtimeErrorHistory.map(record => ({
        ...record,
        source: {
            ...record.source
        }
    }));
}

export function clearErrorHistory() {
    const removedCount = runtimeErrorHistory.length;

    runtimeErrorHistory.length = 0;

    return removedCount;
}

export function isGlobalErrorCaptureActive() {
    return globalCaptureActive;
}

export function captureGlobalErrors(options = {}) {
    if (typeof window === "undefined") {
        return () => {};
    }

    if (globalCaptureActive && globalCaptureCleanup) {
        return globalCaptureCleanup;
    }

    const preventDefault = options.preventDefault === true;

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

    let cleanedUp = false;

    const cleanup = () => {
        if (cleanedUp) {
            return;
        }

        cleanedUp = true;

        window.removeEventListener(
            "error",
            handleWindowError,
            true
        );

        window.removeEventListener(
            "unhandledrejection",
            handleUnhandledRejection
        );

        if (globalCaptureCleanup === cleanup) {
            globalCaptureActive = false;
            globalCaptureCleanup = null;
        }
    };

    globalCaptureCleanup = cleanup;

    return cleanup;
}
