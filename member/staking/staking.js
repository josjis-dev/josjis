
/**
 * josjis staking application controller.
 *
 * Wallet access and session synchronization are handled by Core Wallet.
 * Transaction signer management is handled by Core Transaction.
 * Contract reads and staking actions remain in their dedicated modules.
 */

import {
    Wallet,
    Transaction,
    Registry
} from "../../assets/js/core/index.js";

import {
    CONFIG,
    DURATION_OPTIONS,
    DEFAULT_DURATION
} from "./modules/config.js";

import {
    formatJJS,
    formatCountdown,
    parseJJS,
    getErrorMessage,
    shortenAddress
} from "./modules/helpers.js";

import {
    validateStakingContract,
    getDurationConfig,
    getJJSBalance
} from "./modules/contracts.js";

import {
    approveJJS,
    stakeJJS,
    withdrawPrincipal,
    claimReward
} from "./modules/staking-actions.js";

import {
    loadDashboardOverview,
    loadDashboardPositions,
    clearDashboard
} from "./modules/dashboard.js";

// ============================================================
// DOM ELEMENTS
// ============================================================

const $ = (id) => document.getElementById(id);

const elements = {
    walletStatus: $("walletStatus"),
    walletAddress: $("walletAddress"),
    connectBtn: $("connectBtn"),
    copyBtn: $("copyBtn"),
    explorerLink: $("explorerLink"),
    stakingMessage: $("stakingMessage"),
    refreshBtn: $("refreshBtn"),

    totalStaked: $("totalStaked"),
    availableBalance: $("availableBalance"),
    activePositions: $("activePositions"),
    pendingRewards: $("pendingRewards"),

    stakeAmount: $("stakeAmount"),
    maxBtn: $("maxBtn"),
    stakeDuration: $("stakeDuration"),
    selectedRewardRate: $("selectedRewardRate"),
    estimatedReward: $("estimatedReward"),
    stakeBtn: $("stakeBtn"),
    stakeMessage: $("stakeMessage"),

    positionsContainer: $("positionsContainer")
};

// ============================================================
// APPLICATION STATE
// ============================================================

const state = {
    walletAddress: null,
    walletProvider: null,

    connected: false,
    providerReady: false,

    chainId: null,

    contractReady: false,
    stakingPaused: false,

    refreshing: false,
    positionsLoading: false,
    busy: false,

    durationRewardBps: 0n,
    positions: []
};

let refreshInterval = null;
let countdownInterval = null;

let walletSyncSequence = 0;
let walletSyncTask = null;
let walletSyncPending = false;
let walletConnectTask = null;
let walletSessionUnsubscribe = null;

let dashboardRefreshSequence = 0;

let overviewTask = null;
let overviewTaskWallet = null;

let positionsTask = null;
let positionsTaskWallet = null;

let walletSessionListenerInitialized = false;
let durationRequestSequence = 0;

// ============================================================
// UI HELPERS
// ============================================================

function setMessage(element, message, type = "") {
    if (!element) return;

    element.textContent = message;
    element.dataset.type = type;
}

function setButtonLoading(button, loading, originalText) {
    if (!button) return;

    button.disabled = loading;
    button.textContent = loading
        ? "Please wait..."
        : originalText;
}

// ============================================================
// DURATION OPTIONS
// ============================================================

function populateDurationOptions() {
    const select = elements.stakeDuration;

    if (!select) {
        return false;
    }

    const previousValue = select.value;

    const validOptions = DURATION_OPTIONS.filter(option => {
        return (
            option &&
            typeof option.value === "string" &&
            option.value.trim() !== "" &&
            typeof option.label === "string" &&
            option.label.trim() !== "" &&
            Number.isSafeInteger(Number(option.value)) &&
            Number(option.value) > 0
        );
    });

    select.replaceChildren();

    if (validOptions.length === 0) {
        const option = document.createElement("option");

        option.value = "";
        option.textContent = "No staking durations available";

        select.appendChild(option);
        select.disabled = true;

        return false;
    }

    for (const duration of validOptions) {
        const option = document.createElement("option");

        option.value = duration.value;
        option.textContent = duration.label;

        select.appendChild(option);
    }

    const availableValues = validOptions.map(
        option => option.value
    );

    const selectedValue =
        availableValues.includes(previousValue)
            ? previousValue
            : availableValues.includes(DEFAULT_DURATION)
                ? DEFAULT_DURATION
                : availableValues[0];

    select.value = selectedValue;

    return true;
}

function hasSelectedDuration() {
    const select = elements.stakeDuration;

    if (!select || !select.value) {
        return false;
    }

    return DURATION_OPTIONS.some(
        option => option.value === select.value
    );
}

// ============================================================
// ACTION BUTTONS
// ============================================================

function updateActionButtons() {
    const transactionReady =
        state.connected &&
        state.providerReady &&
        state.chainId === CONFIG.chainId &&
        state.contractReady &&
        !state.stakingPaused;

    const durationReady = hasSelectedDuration();

    const controlsEnabled =
        transactionReady &&
        durationReady &&
        !state.busy &&
        !state.refreshing;

    if (elements.stakeAmount) {
        elements.stakeAmount.disabled = !controlsEnabled;
    }

    if (elements.maxBtn) {
        elements.maxBtn.disabled = !controlsEnabled;
    }

    if (elements.stakeDuration) {
        elements.stakeDuration.disabled =
            !transactionReady ||
            !durationReady ||
            state.busy ||
            state.refreshing;
    }

    if (elements.stakeBtn) {
        elements.stakeBtn.disabled = !controlsEnabled;

        if (!state.busy) {
            if (!state.connected) {
                elements.stakeBtn.textContent =
                    "Connect Wallet to Stake";
            } else if (state.chainId !== CONFIG.chainId) {
                elements.stakeBtn.textContent =
                    "Switch to Polygon to Stake";
            } else if (!state.providerReady) {
                elements.stakeBtn.textContent =
                    "Checking Transaction Signer...";
            } else if (!state.contractReady) {
                elements.stakeBtn.textContent =
                    "Staking Contract Unavailable";
            } else if (state.stakingPaused) {
                elements.stakeBtn.textContent =
                    "Staking Paused";
            } else if (!durationReady) {
                elements.stakeBtn.textContent =
                    "Select a Staking Duration";
            } else {
                elements.stakeBtn.textContent =
                    "Approve & Stake JJS";
            }
        }
    }

    if (elements.refreshBtn) {
        elements.refreshBtn.disabled =
            !state.connected ||
            state.refreshing ||
            state.positionsLoading ||
            state.busy;
    }

    if (elements.positionsContainer) {
        elements.positionsContainer
            .querySelectorAll("button[data-action]")
            .forEach(button => {
                button.disabled =
                    !state.connected ||
                    !state.providerReady ||
                    state.chainId !== CONFIG.chainId ||
                    state.busy ||
                    state.refreshing;
            });
    }
}

// ============================================================
// WALLET UI
// ============================================================

function setWalletUI(connected, address = null) {
    state.connected = connected;
    state.walletAddress = address;

    if (elements.walletStatus) {
        elements.walletStatus.textContent =
            connected ? "Connected" : "Disconnected";
    }

    if (elements.walletAddress) {
        elements.walletAddress.textContent =
            connected
                ? shortenAddress(address)
                : "Not connected";
    }

    if (elements.connectBtn) {
        elements.connectBtn.textContent =
            connected ? "Connected" : "Connect Wallet";
    }

    if (elements.copyBtn) {
        elements.copyBtn.disabled = !connected;
    }

    if (elements.explorerLink) {
        if (connected && address) {
            const explorerAddressUrl =
                Registry.NETWORK.EXPLORER_ADDRESS;

            if (
                typeof explorerAddressUrl !== "string" ||
                !explorerAddressUrl.trim()
            ) {
                throw new Error(
                    "Network explorer address URL is unavailable."
                );
            }

            elements.explorerLink.href =
                `${explorerAddressUrl}${address}`;

            elements.explorerLink.hidden = false;
        } else {
            elements.explorerLink.removeAttribute("href");
            elements.explorerLink.hidden = true;
        }
    }

    updateActionButtons();
}

function clearWalletUI() {
    walletSyncSequence++;
    dashboardRefreshSequence++;
    durationRequestSequence++;

    state.walletAddress = null;
    state.walletProvider = null;

    state.connected = false;
    state.providerReady = false;
    state.chainId = null;

    state.refreshing = false;
    state.positionsLoading = false;

    state.positions = [];

    overviewTask = null;
    overviewTaskWallet = null;

    positionsTask = null;
    positionsTaskWallet = null;

    Transaction.clearWalletSession();

    setWalletUI(false);

    clearDashboard({
        totalStaked: elements.totalStaked,
        balance: elements.availableBalance,
        userTotalStaked: elements.totalStaked,
        availableRewards: elements.pendingRewards,
        totalPositions: elements.activePositions
    });

    renderPositions([]);

    setMessage(
        elements.stakingMessage,
        "Connect your wallet to continue."
    );

    setMessage(elements.stakeMessage, "");

    updateStakeEstimate();
    updateActionButtons();
}

// ============================================================
// CORE WALLET SYNCHRONIZATION
// ============================================================

async function performWalletSync() {
    const sequence = ++walletSyncSequence;

    try {
        const session = Wallet.getSessionSnapshot();

        const address = session.address;
        const normalizedChainId = session.chainId;

        if (!session.connected || !address) {
            clearWalletUI();
            return;
        }

        const previousAddress = state.walletAddress;

        const accountChanged =
            previousAddress &&
            previousAddress.toLowerCase() !==
                address.toLowerCase();

        if (accountChanged) {
            dashboardRefreshSequence++;
            durationRequestSequence++;

            overviewTask = null;
            overviewTaskWallet = null;

            positionsTask = null;
            positionsTaskWallet = null;

            state.positions = [];
            state.positionsLoading = false;

            renderPositions([]);
        }

        const sameWallet =
            previousAddress &&
            previousAddress.toLowerCase() ===
                address.toLowerCase();

        if (
            sameWallet &&
            state.providerReady &&
            state.walletProvider &&
            state.chainId === normalizedChainId
        ) {
            startDashboardRefresh();
            return;
        }

        state.connected = true;
        state.walletAddress = address;
        state.chainId = normalizedChainId;

        state.providerReady = false;
        state.walletProvider = null;

        setWalletUI(true, address);

        if (normalizedChainId !== CONFIG.chainId) {
            Transaction.clearWalletSession();

            setMessage(
                elements.stakingMessage,
                "Please switch your wallet to Polygon Mainnet.",
                "warning"
            );

            updateActionButtons();
            startDashboardRefresh();

            return;
        }

        setMessage(
            elements.stakingMessage,
            "Checking transaction signer..."
        );

        const signer = await Transaction.getWalletSigner();
        const signerAddress = await signer.getAddress();

        const latestSession = Wallet.getSessionSnapshot();

        if (sequence !== walletSyncSequence) {
            return;
        }

        if (
            !latestSession.connected ||
            !latestSession.address ||
            latestSession.address.toLowerCase() !==
                address.toLowerCase() ||
            latestSession.chainId !== normalizedChainId
        ) {
            walletSyncPending = true;
            return;
        }

        if (
            signerAddress.toLowerCase() !==
            address.toLowerCase()
        ) {
            throw new Error(
                "Signer address does not match the connected wallet."
            );
        }

        state.walletProvider = signer.provider || signer;
        state.providerReady = true;

        setMessage(
            elements.stakingMessage,
            "Wallet connected. Transaction signer ready.",
            "success"
        );

        updateActionButtons();
        startDashboardRefresh();

    } catch (error) {
        console.error(
            "Wallet synchronization error:",
            error
        );

        if (sequence !== walletSyncSequence) {
            return;
        }

        state.walletProvider = null;
        state.providerReady = false;

        Transaction.clearWalletSession();

        updateActionButtons();

        setMessage(
            elements.stakingMessage,
            getErrorMessage(error),
            "error"
        );

        startDashboardRefresh();
    }
}

function syncAppKitWallet() {
    walletSyncPending = true;

    if (walletSyncTask) {
        return walletSyncTask;
    }

    walletSyncTask = (async () => {
        while (walletSyncPending) {
            walletSyncPending = false;
            await performWalletSync();
        }
    })().finally(() => {
        walletSyncTask = null;

        if (walletSyncPending) {
            void syncAppKitWallet();
        }
    });

    return walletSyncTask;
}

// ============================================================
// CORE WALLET SESSION LISTENER
// ============================================================

function setupWalletSessionListener() {
    if (walletSessionListenerInitialized) return;

    try {
        walletSessionUnsubscribe = Wallet.subscribeSession(
            () => {
                void syncAppKitWallet();
            },
            {
                emitCurrent: false
            }
        );

        walletSessionListenerInitialized = true;

    } catch (error) {
        walletSessionListenerInitialized = false;

        console.error(
            "Wallet session subscription error:",
            error
        );

        setMessage(
            elements.stakingMessage,
            getErrorMessage(error),
            "error"
        );
    }
}

// ============================================================
// WALLET CONNECTION
// ============================================================

function connectWallet() {
    if (walletConnectTask) {
        return walletConnectTask;
    }

    walletConnectTask = (async () => {
        try {
            setMessage(
                elements.stakingMessage,
                "Opening wallet connection..."
            );

            await Wallet.openConnectModal();
            await syncAppKitWallet();

        } catch (error) {
            console.error(
                "Wallet connection error:",
                error
            );

            setMessage(
                elements.stakingMessage,
                getErrorMessage(error),
                "error"
            );

        } finally {
            walletConnectTask = null;
        }
    })();

    return walletConnectTask;
}

// ============================================================
// CONTRACT INITIALIZATION
// ============================================================

async function initializeContracts() {
    if (state.contractReady) {
        return true;
    }

    try {
        const result = await validateStakingContract();

        if (!result.valid) {
            throw new Error(result.error);
        }

        state.contractReady = true;
        state.stakingPaused = result.paused;

        if (result.paused) {
            setMessage(
                elements.stakingMessage,
                "Staking is currently paused.",
                "warning"
            );
        } else {
            setMessage(
                elements.stakingMessage,
                "Staking contract connected.",
                "success"
            );
        }

        updateActionButtons();

        return true;

    } catch (error) {
        console.error(
            "Contract initialization error:",
            error
        );

        state.contractReady = false;

        updateActionButtons();

        setMessage(
            elements.stakingMessage,
            getErrorMessage(error),
            "error"
        );

        return false;
    }
}

// ============================================================
// DURATION CONFIGURATION
// ============================================================

async function updateDurationInfo() {
    if (!elements.stakeDuration) return;

    const duration = elements.stakeDuration.value;
    const requestSequence = ++durationRequestSequence;

    if (!duration || !state.contractReady) {
        state.durationRewardBps = 0n;

        if (elements.selectedRewardRate) {
            elements.selectedRewardRate.textContent = "--";
        }

        updateStakeEstimate();
        updateActionButtons();

        return;
    }

    if (!hasSelectedDuration()) {
        state.durationRewardBps = 0n;

        if (elements.selectedRewardRate) {
            elements.selectedRewardRate.textContent = "--";
        }

        setMessage(
            elements.stakeMessage,
            "Invalid staking duration.",
            "error"
        );

        updateStakeEstimate();
        updateActionButtons();

        return;
    }

    try {
        const config = await getDurationConfig(duration);

        if (
            requestSequence !== durationRequestSequence ||
            duration !== elements.stakeDuration.value
        ) {
            return;
        }

        if (!config.enabled) {
            state.durationRewardBps = 0n;

            if (elements.selectedRewardRate) {
                elements.selectedRewardRate.textContent = "0%";
            }

            setMessage(
                elements.stakeMessage,
                "This staking duration is unavailable.",
                "warning"
            );

            updateStakeEstimate();
            updateActionButtons();

            return;
        }

        state.durationRewardBps =
            BigInt(config.rewardBps);

        if (elements.selectedRewardRate) {
            const rate =
                Number(config.rewardBps) / 100;

            elements.selectedRewardRate.textContent =
                `${rate.toFixed(2)}%`;
        }

        setMessage(elements.stakeMessage, "");

        updateStakeEstimate();
        updateActionButtons();

    } catch (error) {
        if (requestSequence !== durationRequestSequence) {
            return;
        }

        console.error(
            "Duration configuration error:",
            error
        );

        state.durationRewardBps = 0n;

        if (elements.selectedRewardRate) {
            elements.selectedRewardRate.textContent = "--";
        }

        setMessage(
            elements.stakeMessage,
            getErrorMessage(error),
            "error"
        );

        updateStakeEstimate();
        updateActionButtons();
    }
}

// ============================================================
// STAKE REWARD ESTIMATE
// ============================================================

function updateStakeEstimate() {
    if (!elements.estimatedReward) return;

    try {
        const amount =
            elements.stakeAmount?.value || "0";

        const parsedAmount = parseJJS(amount);

        const reward =
            parsedAmount *
            state.durationRewardBps /
            10000n;

        elements.estimatedReward.textContent =
            formatJJS(reward);

    } catch {
        elements.estimatedReward.textContent = "0";
    }
}

// ============================================================
// DASHBOARD UPDATES
// ============================================================

function updateDashboardOverview(data) {
    if (data.balanceLoaded && elements.availableBalance) {
        elements.availableBalance.textContent =
            data.balanceFormatted;
    }

    if (data.stakingStatusLoaded) {
        state.stakingPaused = data.stakingPaused;
    }

    if (
        elements.totalStaked &&
        data.userTotalStakedFormatted !== undefined
    ) {
        elements.totalStaked.textContent =
            data.userTotalStakedFormatted;
    }

    updateActionButtons();
}

function updateDashboardPositions(summary) {
    state.positions = summary.positions || [];

    if (elements.totalStaked) {
        elements.totalStaked.textContent =
            summary.totalStakedFormatted;
    }

    if (elements.activePositions) {
        elements.activePositions.textContent =
            String(summary.totalPositions);
    }

    if (elements.pendingRewards) {
        elements.pendingRewards.textContent =
            summary.totalRewardsFormatted;
    }

    renderPositions(state.positions);
}

// ============================================================
// DASHBOARD OVERVIEW REFRESH
// ============================================================

async function refreshDashboardOverview(
    walletAddress,
    requestSequence
) {
    if (
        overviewTask &&
        overviewTaskWallet === walletAddress
    ) {
        return overviewTask;
    }

    overviewTaskWallet = walletAddress;

    const task = (async () => {
        state.refreshing = true;
        updateActionButtons();

        try {
            const overview = await loadDashboardOverview(
                walletAddress
            );

            if (
                requestSequence !== dashboardRefreshSequence ||
                walletAddress !== state.walletAddress
            ) {
                return;
            }

            updateDashboardOverview(overview);

            if (overview.balanceError) {
                console.error(
                    "[Staking] Balance unavailable:",
                    overview.balanceError
                );
            }

            if (overview.stakingStatusError) {
                console.error(
                    "[Staking] Global staking status unavailable:",
                    overview.stakingStatusError
                );
            }

        } catch (error) {
            console.error(
                "Dashboard overview error:",
                error
            );

            if (
                requestSequence === dashboardRefreshSequence &&
                walletAddress === state.walletAddress
            ) {
                setMessage(
                    elements.stakingMessage,
                    getErrorMessage(error),
                    "error"
                );
            }

        } finally {
            if (
                requestSequence === dashboardRefreshSequence &&
                walletAddress === state.walletAddress
            ) {
                state.refreshing = false;
                updateActionButtons();
            }

            if (overviewTask === task) {
                overviewTask = null;
                overviewTaskWallet = null;
            }
        }
    })();

    overviewTask = task;

    return task;
}

// ============================================================
// DASHBOARD POSITION REFRESH
// ============================================================

async function refreshDashboardPositions(
    walletAddress,
    requestSequence
) {
    if (
        positionsTask &&
        positionsTaskWallet === walletAddress
    ) {
        return positionsTask;
    }

    positionsTaskWallet = walletAddress;

    const task = (async () => {
        state.positionsLoading = true;

        renderPositions(state.positions);
        updateActionButtons();

        try {
            const summary = await loadDashboardPositions(
                walletAddress
            );

            if (
                requestSequence !== dashboardRefreshSequence ||
                walletAddress !== state.walletAddress
            ) {
                return;
            }

            updateDashboardPositions(summary);

        } catch (error) {
            console.error(
                "Dashboard positions error:",
                error
            );

            if (
                requestSequence === dashboardRefreshSequence &&
                walletAddress === state.walletAddress
            ) {
                setMessage(
                    elements.stakingMessage,
                    getErrorMessage(error),
                    "error"
                );
            }

        } finally {
            if (
                requestSequence === dashboardRefreshSequence &&
                walletAddress === state.walletAddress
            ) {
                state.positionsLoading = false;
                updateActionButtons();

                if (state.positions.length === 0) {
                    renderPositions([]);
                }
            }

            if (positionsTask === task) {
                positionsTask = null;
                positionsTaskWallet = null;
            }
        }
    })();

    positionsTask = task;

    return task;
}

// ============================================================
// DASHBOARD REFRESH
// ============================================================

function refreshAll() {
    if (!state.connected || !state.walletAddress) {
        return Promise.resolve();
    }

    const walletAddress = state.walletAddress;

    if (
        overviewTask &&
        overviewTaskWallet === walletAddress
    ) {
        return overviewTask;
    }

    const requestSequence =
        ++dashboardRefreshSequence;

    const task = (async () => {
        try {
            if (!state.contractReady) {
                const valid = await initializeContracts();

                if (
                    requestSequence !== dashboardRefreshSequence ||
                    walletAddress !== state.walletAddress
                ) {
                    return;
                }

                if (!valid) {
                    return;
                }
            }

            if (
                requestSequence !== dashboardRefreshSequence ||
                walletAddress !== state.walletAddress
            ) {
                return;
            }

            await updateDurationInfo();

            if (
                requestSequence !== dashboardRefreshSequence ||
                walletAddress !== state.walletAddress
            ) {
                return;
            }

            await refreshDashboardOverview(
                walletAddress,
                requestSequence
            );

            if (
                requestSequence !== dashboardRefreshSequence ||
                walletAddress !== state.walletAddress
            ) {
                return;
            }

            void refreshDashboardPositions(
                walletAddress,
                requestSequence
            );

        } catch (error) {
            console.error(
                "Dashboard refresh error:",
                error
            );

            if (
                requestSequence === dashboardRefreshSequence &&
                walletAddress === state.walletAddress
            ) {
                setMessage(
                    elements.stakingMessage,
                    getErrorMessage(error),
                    "error"
                );
            }
        }
    })();

    return task;
}

function startDashboardRefresh() {
    void refreshAll();
}

// ============================================================
// RENDER POSITIONS
// ============================================================

function createPositionElement(position) {
    const card = document.createElement("div");
    card.className = "position-card";

    const title = document.createElement("h3");
    title.textContent = `Position #${position.id}`;

    const amount = document.createElement("p");
    amount.textContent =
        `Staked: ${position.amountFormatted} JJS`;

    const reward = document.createElement("p");
    reward.textContent =
        `Reward: ${position.rewardFormatted} JJS`;

    const unlock = document.createElement("p");
    unlock.textContent =
        `Unlock: ${position.unlockDate}`;

    const countdown = document.createElement("p");
    countdown.className = "position-countdown";
    countdown.dataset.unlockTime =
        position.unlockTime.toString();

    countdown.textContent = position.countdown;

    const status = document.createElement("p");

    status.textContent =
        position.principalWithdrawn
            ? "Principal withdrawn"
            : position.unlocked
                ? "Ready to withdraw"
                : "Locked";

    const rewardStatus = document.createElement("p");

    rewardStatus.textContent =
        position.rewardClaimed
            ? "Reward claimed"
            : position.reward > 0n
                ? "Reward available"
                : "No reward";

    const actions = document.createElement("div");
    actions.className = "position-actions";

    if (position.canWithdraw) {
        const withdrawButton =
            document.createElement("button");

        withdrawButton.type = "button";
        withdrawButton.textContent = "Withdraw Principal";
        withdrawButton.dataset.action = "withdraw";
        withdrawButton.dataset.positionId = position.id;

        withdrawButton.disabled =
            !state.providerReady ||
            state.chainId !== CONFIG.chainId ||
            state.refreshing ||
            state.busy;

        actions.appendChild(withdrawButton);
    }

    if (position.canClaim) {
        const claimButton =
            document.createElement("button");

        claimButton.type = "button";
        claimButton.textContent = "Claim Reward";
        claimButton.dataset.action = "claim";
        claimButton.dataset.positionId = position.id;

        claimButton.disabled =
            !state.providerReady ||
            state.chainId !== CONFIG.chainId ||
            state.refreshing ||
            state.busy;

        actions.appendChild(claimButton);
    }

    card.append(
        title,
        amount,
        reward,
        unlock,
        countdown,
        status,
        rewardStatus,
        actions
    );

    return card;
}

function renderPositions(positions) {
    if (!elements.positionsContainer) return;

    elements.positionsContainer.replaceChildren();

    if (!positions || positions.length === 0) {
        const empty = document.createElement("p");

        empty.textContent = state.connected
            ? state.positionsLoading
                ? "Loading staking positions..."
                : "No staking positions found."
            : "Connect your wallet to view positions.";

        elements.positionsContainer.appendChild(empty);
        return;
    }

    for (const position of positions) {
        elements.positionsContainer.appendChild(
            createPositionElement(position)
        );
    }

    updateActionButtons();
}

// ============================================================
// COUNTDOWN REFRESH
// ============================================================

function updateCountdowns() {
    if (!elements.positionsContainer) return;

    const countdownElements =
        elements.positionsContainer.querySelectorAll(
            "[data-unlock-time]"
        );

    for (const element of countdownElements) {
        element.textContent = formatCountdown(
            element.dataset.unlockTime
        );
    }
}

// ============================================================
// TRANSACTION READINESS
// ============================================================

async function requireTransactionReady() {
    if (!state.connected || !state.walletAddress) {
        throw new Error(
            "Connect your wallet first."
        );
    }

    if (
        !state.providerReady ||
        !state.walletProvider
    ) {
        throw new Error(
            "Transaction signer is unavailable. Reconnect your wallet."
        );
    }

    if (state.chainId !== CONFIG.chainId) {
        throw new Error(
            "Please switch your wallet to Polygon Mainnet."
        );
    }

    if (!state.contractReady) {
        throw new Error(
            "Staking contract is not ready."
        );
    }

    if (state.stakingPaused) {
        throw new Error(
            "Staking is currently paused."
        );
    }

    const signer = await Transaction.getWalletSigner();
    const signerAddress = await signer.getAddress();

    if (
        signerAddress.toLowerCase() !==
        state.walletAddress.toLowerCase()
    ) {
        throw new Error(
            "Wallet signer does not match the connected account."
        );
    }
}

// ============================================================
// APPROVE AND STAKE
// ============================================================

async function handleStake() {
    if (state.busy) return;

    state.busy = true;

    const originalText =
        elements.stakeBtn?.textContent ||
        "Approve & Stake JJS";

    setButtonLoading(
        elements.stakeBtn,
        true,
        originalText
    );

    updateActionButtons();

    try {
        await requireTransactionReady();

        const amount =
            elements.stakeAmount?.value?.trim();

        const duration =
            elements.stakeDuration?.value;

        if (!amount || !duration) {
            throw new Error(
                "Enter an amount and select a duration."
            );
        }

        if (!hasSelectedDuration()) {
            throw new Error(
                "The selected staking duration is invalid."
            );
        }

        const parsedAmount = parseJJS(amount);

        if (parsedAmount <= 0n) {
            throw new Error(
                "Amount must be greater than zero."
            );
        }

        setMessage(
            elements.stakeMessage,
            "Checking staking duration..."
        );

        const durationConfig = await getDurationConfig(duration);

        if (!durationConfig.enabled) {
            throw new Error(
                "The selected staking duration is not enabled."
            );
        }

        setMessage(
            elements.stakeMessage,
            "Checking JJS allowance..."
        );

        const approval = await approveJJS(amount);

        if (!approval.approved) {
            throw new Error(
                "JJS approval was not completed."
            );
        }

        if (!approval.alreadyApproved) {
            setMessage(
                elements.stakeMessage,
                "Approval confirmed. Preparing staking transaction...",
                "success"
            );
        }

        setMessage(
            elements.stakeMessage,
            "Please confirm the staking transaction in your wallet."
        );

        const result = await stakeJJS(
            amount,
            duration
        );

        setMessage(
            elements.stakeMessage,
            result.positionId !== null
                ? `Staking successful. Position #${result.positionId.toString()}`
                : "Staking successful.",
            "success"
        );

        if (elements.stakeAmount) {
            elements.stakeAmount.value = "";
        }

        updateStakeEstimate();

        await refreshAll();

    } catch (error) {
        console.error(
            "Approve and stake error:",
            error
        );

        setMessage(
            elements.stakeMessage,
            getErrorMessage(error),
            "error"
        );

    } finally {
        state.busy = false;

        if (elements.stakeBtn) {
            elements.stakeBtn.textContent =
                "Approve & Stake JJS";
        }

        updateActionButtons();
    }
}

// ============================================================
// POSITION ACTIONS
// ============================================================

async function handlePositionAction(
    action,
    positionId,
    button
) {
    if (state.busy) return;

    state.busy = true;

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Please wait...";

    updateActionButtons();

    try {
        await requireTransactionReady();

        if (action === "withdraw") {
            setMessage(
                elements.stakingMessage,
                `Withdrawing principal from position #${positionId}...`
            );

            await withdrawPrincipal(positionId);

            setMessage(
                elements.stakingMessage,
                "Principal withdrawal successful.",
                "success"
            );

        } else if (action === "claim") {
            setMessage(
                elements.stakingMessage,
                `Claiming reward from position #${positionId}...`
            );

            await claimReward(positionId);

            setMessage(
                elements.stakingMessage,
                "Reward claim successful.",
                "success"
            );

        } else {
            throw new Error(
                "Unknown position action."
            );
        }

        await refreshAll();

    } catch (error) {
        console.error(
            "Position action error:",
            error
        );

        setMessage(
            elements.stakingMessage,
            getErrorMessage(error),
            "error"
        );

    } finally {
        state.busy = false;

        button.textContent = originalText;

        updateActionButtons();
    }
}

// ============================================================
// MAX BALANCE
// ============================================================

async function handleMaxAmount() {
    if (!state.connected || !state.walletAddress) {
        setMessage(
            elements.stakeMessage,
            "Connect your wallet first.",
            "error"
        );
        return;
    }

    if (
        !state.providerReady ||
        !state.contractReady
    ) {
        setMessage(
            elements.stakeMessage,
            "Wallet or staking contract is not ready.",
            "error"
        );
        return;
    }

    try {
        const balance = await getJJSBalance(
            state.walletAddress
        );

        if (elements.stakeAmount) {
            elements.stakeAmount.value =
                formatJJS(balance, CONFIG.decimals);
        }

        updateStakeEstimate();

    } catch (error) {
        console.error(
            "Max balance error:",
            error
        );

        setMessage(
            elements.stakeMessage,
            getErrorMessage(error),
            "error"
        );
    }
}

// ============================================================
// COPY WALLET ADDRESS
// ============================================================

async function handleCopyAddress() {
    if (!state.walletAddress) return;

    try {
        await navigator.clipboard.writeText(
            state.walletAddress
        );

        setMessage(
            elements.stakingMessage,
            "Wallet address copied.",
            "success"
        );

    } catch (error) {
        console.error(
            "Copy address error:",
            error
        );

        setMessage(
            elements.stakingMessage,
            "Unable to copy wallet address.",
            "error"
        );
    }
}

// ============================================================
// EVENT LISTENERS
// ============================================================

function setupEventListeners() {
    elements.connectBtn?.addEventListener(
        "click",
        connectWallet
    );

    elements.refreshBtn?.addEventListener(
        "click",
        refreshAll
    );

    elements.stakeBtn?.addEventListener(
        "click",
        handleStake
    );

    elements.maxBtn?.addEventListener(
        "click",
        handleMaxAmount
    );

    elements.copyBtn?.addEventListener(
        "click",
        handleCopyAddress
    );

    elements.stakeAmount?.addEventListener(
        "input",
        updateStakeEstimate
    );

    elements.stakeDuration?.addEventListener(
        "change",
        updateDurationInfo
    );

    elements.positionsContainer?.addEventListener(
        "click",
        async event => {
            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }

            const button = target.closest(
                "button[data-action][data-position-id]"
            );

            if (!button || button.disabled) return;

            await handlePositionAction(
                button.dataset.action,
                button.dataset.positionId,
                button
            );
        }
    );
}

// ============================================================
// INITIALIZE APPLICATION
// ============================================================

async function initialize() {
    console.log(
        "josjis staking initializing..."
    );

    const durationsReady = populateDurationOptions();

    if (!durationsReady) {
        setMessage(
            elements.stakeMessage,
            "Staking durations could not be loaded.",
            "error"
        );
    }

    updateActionButtons();

    setupEventListeners();

    setupWalletSessionListener();

    if (!refreshInterval) {
        refreshInterval = setInterval(
            () => {
                if (
                    state.connected &&
                    !state.refreshing &&
                    !state.positionsLoading &&
                    !state.busy
                ) {
                    void refreshAll();
                }
            },
            CONFIG.autoRefresh
        );
    }

    if (!countdownInterval) {
        countdownInterval = setInterval(
            updateCountdowns,
            1000
        );
    }

    await initializeContracts();

    if (state.contractReady && durationsReady) {
        await updateDurationInfo();
    }

    await syncAppKitWallet();

    console.log(
        "josjis staking initialized."
    );
}

// ============================================================
// START APPLICATION
// ============================================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        { once: true }
    );
} else {
    initialize();
}
