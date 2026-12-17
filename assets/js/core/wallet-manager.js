
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: WALLET MANAGER
 * FILE: assets/js/core/wallet-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Provides centralized wallet access and session synchronization
 * through the shared Reown AppKit instance.
 *
 * RESPONSIBILITIES:
 * - Retrieve wallet state, address, and active chain ID.
 * - Validate wallet connection and network status.
 * - Provide wallet session information.
 * - Open wallet connection and network selection modals.
 * - Subscribe to AppKit state, account, network, and provider changes.
 * - Prevent duplicate wallet session notifications.
 * - Manage subscription cleanup.
 *
 * ARCHITECTURE:
 * - Reuses the shared AppKit instance.
 * - Does not create additional AppKit instances.
 * - Does not create wallet providers or signers.
 * - Does not execute blockchain transactions.
 */

// ============================================================
// 1. IMPORT DEPENDENCIES
// ============================================================

import {
    modal
} from "../../../web3/web3-config.js";

import {
    NETWORK
} from "./contract-registry.js";


// ============================================================
// 2. NETWORK VALIDATION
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

    if (
        typeof value === "string" &&
        /^0x[0-9a-f]+$/i.test(value)
    ) {
        chainId = Number.parseInt(value, 16);
    } else {
        chainId = Number(value);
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
// 3. ADDRESS VALIDATION
// ============================================================

function normalizeAddress(address) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address.trim())
    ) {
        return null;
    }

    return address.trim();
}

function isValidAddress(address) {
    return normalizeAddress(address) !== null;
}


// ============================================================
// 4. APPKIT VALIDATION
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
// 5. CONNECTION STATUS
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
// 6. CALLBACK VALIDATION
// ============================================================

function validateCallback(callback) {
    if (typeof callback !== "function") {
        throw new TypeError(
            "Wallet subscription callback must be a function."
        );
    }
}


// ============================================================
// 7. SUBSCRIPTION CLEANUP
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
    for (const unsubscribe of cleanups) {
        try {
            unsubscribe();
        } catch (error) {
            console.warn(
                "[josjis] Subscription cleanup failed:",
                error?.message || String(error)
            );
        }
    }

    cleanups.length = 0;
}


// ============================================================
// 8. SESSION SIGNATURE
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
// 9. GET WALLET STATE
// ============================================================

export function getWalletState() {
    return getAppKit().getState();
}


// ============================================================
// 10. GET CONNECTED ADDRESS
// ============================================================

export function getAddress() {
    const address = getAppKit().getAddress();

    return normalizeAddress(address);
}


// ============================================================
// 11. GET ACTIVE CHAIN ID
// ============================================================

export function getChainId() {
    return normalizeChainId(
        getAppKit().getChainId()
    );
}


// ============================================================
// 12. CHECK WALLET CONNECTION
// ============================================================

export function isConnected() {
    return getAddress() !== null;
}


// ============================================================
// 13. CHECK CONFIGURED NETWORK
// ============================================================

export function isPolygon() {
    const chainId = getChainId();

    return (
        chainId !== null &&
        chainId === getConfiguredChainId()
    );
}


// ============================================================
// 14. CHECK WALLET READINESS
// ============================================================

export function isWalletReady() {
    return (
        isConnected() &&
        isPolygon()
    );
}


// ============================================================
// 15. GET CONNECTION STATUS
// ============================================================

export function getConnectionStatus() {
    const appKit = getAppKit();

    return buildConnectionStatus(
        appKit.getAddress(),
        appKit.getChainId()
    );
}


// ============================================================
// 16. GET WALLET SESSION SNAPSHOT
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
// 17. OPEN CONNECT MODAL
// ============================================================

export function openConnectModal() {
    return getAppKit().open({
        view: "Connect"
    });
}


// ============================================================
// 18. OPEN NETWORK MODAL
// ============================================================

export function openNetworkModal() {
    return getAppKit().open({
        view: "Networks"
    });
}


// ============================================================
// 19. SUBSCRIBE TO APPKIT STATE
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
// 20. SUBSCRIBE TO ACCOUNT CHANGES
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
// 21. SUBSCRIBE TO NETWORK CHANGES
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
// 22. SUBSCRIBE TO PROVIDER CHANGES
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
// 23. SUBSCRIBE TO UNIFIED WALLET SESSION
// ============================================================

export function subscribeSession(
    callback,
    options = {}
) {
    validateCallback(callback);

    if (
        !options ||
        typeof options !== "object" ||
        Array.isArray(options)
    ) {
        throw new TypeError(
            "Wallet subscription options must be an object."
        );
    }

    const appKit = getAppKit();

    const emitCurrent =
        options.emitCurrent !== false;

    const cleanups = [];

    let active = true;

    let lastSignature = null;

    function deliver(snapshot, eventType) {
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
    }

    try {
        const initialSnapshot = getSessionSnapshot();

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
// 24. GET WALLET INFORMATION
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
// 25. EXPORT SHARED APPKIT INSTANCE
// ============================================================

export {
    modal
};
