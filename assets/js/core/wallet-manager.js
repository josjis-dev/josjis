
/**
 * Centralized wallet access and session synchronization
 * through the shared Reown AppKit instance.
 */

import {
    modal
} from "./appkit-manager.js";

import {
    NETWORK
} from "./contract-registry.js";

// ============================================================
// NETWORK VALIDATION
// ============================================================

function getConfiguredChainId() {
    const chainId = Number(NETWORK?.CHAIN_ID);

    if (
        !Number.isSafeInteger(chainId) ||
        chainId <= 0
    ) {
        throw new Error(
            "Centralized network chain ID is invalid."
        );
    }

    return chainId;
}

function normalizeChainId(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    let chainId;

    if (typeof value === "string") {
        const normalized = value.trim();

        if (!normalized) {
            return null;
        }

        if (/^0x[0-9a-f]+$/i.test(normalized)) {
            chainId = Number.parseInt(normalized, 16);
        } else {
            chainId = Number(normalized);
        }
    } else if (typeof value === "number") {
        chainId = value;
    } else {
        return null;
    }

    if (
        !Number.isSafeInteger(chainId) ||
        chainId <= 0
    ) {
        return null;
    }

    return chainId;
}

// ============================================================
// ADDRESS VALIDATION
// ============================================================

function normalizeAddress(address) {
    if (typeof address !== "string") {
        return null;
    }

    const normalized = address.trim();

    if (!/^0x[a-fA-F0-9]{40}$/.test(normalized)) {
        return null;
    }

    if (/^0x0{40}$/i.test(normalized)) {
        return null;
    }

    return normalized;
}

function isValidAddress(address) {
    return normalizeAddress(address) !== null;
}

// ============================================================
// APPKIT VALIDATION
// ============================================================

function getAppKit() {
    if (
        !modal ||
        typeof modal.getState !== "function" ||
        typeof modal.getAddress !== "function" ||
        typeof modal.getChainId !== "function" ||
        typeof modal.open !== "function"
    ) {
        throw new Error(
            "Reown AppKit is not available or improperly initialized."
        );
    }

    return modal;
}

// ============================================================
// CONNECTION STATUS
// ============================================================

function buildConnectionStatus(
    address,
    rawChainId
) {
    const normalizedAddress =
        normalizeAddress(address);

    const chainId =
        normalizeChainId(rawChainId);

    const connected =
        normalizedAddress !== null;

    const correctNetwork =
        chainId !== null &&
        chainId === getConfiguredChainId();

    return {
        connected,
        address: normalizedAddress,
        chainId,
        isPolygon: correctNetwork,
        correctNetwork,
        ready: connected && correctNetwork
    };
}

// ============================================================
// CALLBACK VALIDATION
// ============================================================

function validateCallback(callback) {
    if (typeof callback !== "function") {
        throw new TypeError(
            "Wallet subscription callback must be a function."
        );
    }
}

function validateOptions(options) {
    if (
        !options ||
        typeof options !== "object" ||
        Array.isArray(options)
    ) {
        throw new TypeError(
            "Wallet subscription options must be an object."
        );
    }
}

// ============================================================
// SUBSCRIPTION CLEANUP
// ============================================================

function createUnsubscribe(subscription) {
    if (typeof subscription === "function") {
        return subscription;
    }

    if (
        subscription &&
        typeof subscription.unsubscribe === "function"
    ) {
        return () => subscription.unsubscribe();
    }

    return () => {};
}

function cleanupSubscriptions(cleanups) {
    const subscriptions = [...cleanups];

    cleanups.length = 0;

    for (const unsubscribe of subscriptions.reverse()) {
        try {
            unsubscribe();
        } catch (error) {
            console.warn(
                "[josjis] Subscription cleanup failed:",
                error?.message || String(error)
            );
        }
    }
}

// ============================================================
// SESSION SIGNATURE
// ============================================================

function createSessionSignature(snapshot) {
    return JSON.stringify({
        connected: snapshot.connected,

        address: snapshot.address
            ? snapshot.address.toLowerCase()
            : null,

        chainId: snapshot.chainId,
        correctNetwork: snapshot.correctNetwork,
        ready: snapshot.ready
    });
}

// ============================================================
// GET WALLET STATE
// ============================================================

export function getWalletState() {
    return getAppKit().getState();
}

// ============================================================
// GET CONNECTED ADDRESS
// ============================================================

export function getAddress() {
    return normalizeAddress(
        getAppKit().getAddress()
    );
}

// ============================================================
// GET ACTIVE CHAIN ID
// ============================================================

export function getChainId() {
    return normalizeChainId(
        getAppKit().getChainId()
    );
}

// ============================================================
// CHECK WALLET CONNECTION
// ============================================================

export function isConnected() {
    return getAddress() !== null;
}

// ============================================================
// CHECK CONFIGURED NETWORK
// ============================================================

export function isCorrectNetwork() {
    const chainId = getChainId();

    return (
        chainId !== null &&
        chainId === getConfiguredChainId()
    );
}

// ============================================================
// BACKWARD COMPATIBILITY
// ============================================================

export function isPolygon() {
    return isCorrectNetwork();
}

// ============================================================
// CHECK WALLET READINESS
// ============================================================

export function isWalletReady() {
    return (
        isConnected() &&
        isCorrectNetwork()
    );
}

// ============================================================
// GET CONNECTION STATUS
// ============================================================

export function getConnectionStatus() {
    const appKit = getAppKit();

    return buildConnectionStatus(
        appKit.getAddress(),
        appKit.getChainId()
    );
}

// ============================================================
// GET WALLET SESSION SNAPSHOT
// ============================================================

export function getSessionSnapshot() {
    const appKit = getAppKit();

    const state = appKit.getState();
    const address = appKit.getAddress();
    const chainId = appKit.getChainId();

    return {
        ...buildConnectionStatus(
            address,
            chainId
        ),
        state
    };
}

// ============================================================
// OPEN CONNECT MODAL
// ============================================================

export function openConnectModal() {
    return getAppKit().open({
        view: "Connect"
    });
}

// ============================================================
// DISCONNECT WALLET
// ============================================================

export async function disconnectWallet() {
    const appKit = getAppKit();

    if (typeof appKit.disconnect !== "function") {
        throw new Error(
            "Wallet disconnection is unavailable."
        );
    }

    return appKit.disconnect();
}

// ============================================================
// OPEN NETWORK MODAL
// ============================================================

export function openNetworkModal() {
    return getAppKit().open({
        view: "Networks"
    });
}

// ============================================================
// SUBSCRIBE TO APPKIT STATE
// ============================================================

export function subscribeState(callback) {
    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeState !== "function") {
        throw new Error(
            "AppKit state subscription is unavailable."
        );
    }

    return appKit.subscribeState(callback);
}

// ============================================================
// SUBSCRIBE TO ACCOUNT CHANGES
// ============================================================

export function subscribeAccount(callback) {
    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeAccount !== "function") {
        throw new Error(
            "AppKit account subscription is unavailable."
        );
    }

    return appKit.subscribeAccount(callback);
}

// ============================================================
// SUBSCRIBE TO NETWORK CHANGES
// ============================================================

export function subscribeNetwork(callback) {
    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeNetwork !== "function") {
        throw new Error(
            "AppKit network subscription is unavailable."
        );
    }

    return appKit.subscribeNetwork(callback);
}

// ============================================================
// SUBSCRIBE TO PROVIDER CHANGES
// ============================================================

export function subscribeProviders(callback) {
    validateCallback(callback);

    const appKit = getAppKit();

    if (typeof appKit.subscribeProviders !== "function") {
        throw new Error(
            "AppKit provider subscription is unavailable."
        );
    }

    return appKit.subscribeProviders(callback);
}

// ============================================================
// SUBSCRIBE TO UNIFIED WALLET SESSION
// ============================================================

export function subscribeSession(
    callback,
    options = {}
) {
    validateCallback(callback);
    validateOptions(options);

    const appKit = getAppKit();

    const emitCurrent =
        options.emitCurrent !== false;

    const cleanups = [];

    let active = true;
    let lastSignature = null;
    let registeredCount = 0;

    function deliver(snapshot, eventType) {
        if (!active) {
            return;
        }

        try {
            callback(snapshot, {
                type: eventType,
                timestamp: Date.now()
            });
        } catch (error) {
            console.error(
                "[josjis] Session callback failed:",
                error?.message || String(error)
            );
        }
    }

    function notify(eventType) {
        if (!active) {
            return;
        }

        try {
            const snapshot = getSessionSnapshot();

            const signature =
                createSessionSignature(snapshot);

            if (signature === lastSignature) {
                return;
            }

            lastSignature = signature;

            deliver(snapshot, eventType);
        } catch (error) {
            console.error(
                "[josjis] Session notification failed:",
                error?.message || String(error)
            );
        }
    }

    function registerSubscription(
        methodName,
        eventType
    ) {
        const subscribe = appKit[methodName];

        if (typeof subscribe !== "function") {
            return;
        }

        const subscription = subscribe.call(
            appKit,
            () => notify(eventType)
        );

        cleanups.push(
            createUnsubscribe(subscription)
        );

        registeredCount += 1;
    }

    try {
        const initialSnapshot =
            getSessionSnapshot();

        lastSignature =
            createSessionSignature(initialSnapshot);

        registerSubscription(
            "subscribeState",
            "state"
        );

        registerSubscription(
            "subscribeAccount",
            "account"
        );

        registerSubscription(
            "subscribeNetwork",
            "network"
        );

        registerSubscription(
            "subscribeProviders",
            "provider"
        );

        if (registeredCount === 0) {
            throw new Error(
                "No AppKit session subscription methods are available."
            );
        }

        if (emitCurrent) {
            deliver(
                initialSnapshot,
                "initial"
            );
        }
    } catch (error) {
        active = false;

        cleanupSubscriptions(cleanups);

        throw error;
    }

    return function unsubscribeSession() {
        if (!active) {
            return;
        }

        active = false;

        cleanupSubscriptions(cleanups);
    };
}

// ============================================================
// GET WALLET INFORMATION
// ============================================================

export function getWalletInfo() {
    const status = getConnectionStatus();

    return {
        ...status,

        shortAddress: status.address
            ? `${status.address.slice(0, 6)}...${status.address.slice(-4)}`
            : null
    };
}

// ============================================================
// EXPORT SHARED APPKIT INSTANCE
// ============================================================

export {
    modal
};
