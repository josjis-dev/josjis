/**
 * ============================================================
 * Project: josjis
 * File: assets/js/crypto-donations.js
 * Description: Manages the voluntary crypto donation interface.
 *
 * Responsibilities:
 * - Read configured network and token information.
 * - Manage wallet connection and donation token selection.
 * - Display balances and donation transaction status.
 *
 * Dependencies:
 * - https://code.josjis.dev/core/public/registry.js
 * - https://code.josjis.dev/core/public/wallet.js
 * - https://code.josjis.dev/core/public/token.js
 * - https://code.josjis.dev/core/public/transaction.js
 *
 * Architecture:
 * - ES Module
 * - Shared Core integration
 * ============================================================
 */


import { Registry } from "https://code.josjis.dev/core/public/registry.js";
import { Wallet } from "https://code.josjis.dev/core/public/wallet.js";
import { Token } from "https://code.josjis.dev/core/public/token.js";
import { Transaction } from "https://code.josjis.dev/core/public/transaction.js";

const elements = {
    donationWalletAddress: document.getElementById("donationWalletAddress"),
    copyButton: document.getElementById("copyDonationAddressButton"),
    copyStatus: document.getElementById("copyAddressStatus"),
    status: document.getElementById("donationStatus"),
    manualNetwork: document.getElementById("manualNetworkName"),
    donationNetwork: document.getElementById("donationNetworkName"),
    networkNames: document.querySelectorAll("[data-network-name]"),
    walletExplorer: document.getElementById("donationWalletExplorerLink"),
    jjsExplorer: document.getElementById("jjsContractLink"),
    usdtExplorer: document.getElementById("usdtContractLink"),
    tokenOptions: document.querySelectorAll(".token-option"),
    tokenTitle: document.getElementById("selectedTokenTitle"),
    tokenDescription: document.getElementById("selectedTokenDescription"),
    walletStatus: document.getElementById("walletStatus"),
    walletAddress: document.getElementById("walletAddress"),
    tokenBalance: document.getElementById("tokenBalance"),
    connectButton: document.getElementById("connectWalletButton"),
    donationForm: document.getElementById("donationForm"),
    amount: document.getElementById("donationAmount"),
    donateButton: document.getElementById("donateButton")
};

const TOKEN_CONFIG = {
    JJS: {
        title: "JJS Donation",
        description: "Support the josjis ecosystem directly using JJS.",
        button: "Donate JJS",
        managerSymbol: "JJS",
        displaySymbol: "JJS"
    },
    POL: {
        title: "POL Donation",
        description: "Support josjis using native POL.",
        button: "Donate POL",
        managerSymbol: Registry.NETWORK.SYMBOL,
        displaySymbol: Registry.NETWORK.SYMBOL
    },
    USDT0: {
        title: "USDT0 Donation",
        description: "Support josjis using USDT0 on Polygon.",
        button: "Donate USDT0",
        managerSymbol: "USDT0",
        displaySymbol: "USDT0"
    }
};

let donationWallet = null;
let connectedAddress = null;
let isSending = false;
let balanceRequestId = 0;
let initializationComplete = false;
let unsubscribeWalletSession = null;

const networkName = Registry.NETWORK.NAME;
const chainId = Number(Registry.NETWORK.CHAIN_ID);
const nativeDecimals = Number(Registry.NETWORK.DECIMALS);
const supportedTokens = Registry.DONATION_CONFIG.SUPPORTED_TOKENS;

function showStatus(message, type = "info") {
    elements.status.replaceChildren();
    elements.status.className = "donation-status " + type;
    elements.status.textContent = message;
}

function clearStatus() {
    elements.status.replaceChildren();
    elements.status.className = "donation-status";
    elements.status.textContent = "";
}

function shortAddress(address) {
    if (!address) {
        return "Not Connected";
    }

    return address.slice(0, 6) + "..." + address.slice(-4);
}

function isValidAddress(address) {
    return (
        typeof address === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(address) &&
        !/^0x0{40}$/i.test(address)
    );
}

function setExplorerLink(element, url) {
    if (
        !element ||
        typeof url !== "string" ||
        !url.startsWith("https://")
    ) {
        if (element) {
            element.hidden = true;
            element.removeAttribute("href");
        }

        return;
    }

    element.href = url;
    element.hidden = false;
}

function parseAmountToRaw(value, decimals) {
    if (
        typeof value !== "string" ||
        !/^\d+(\.\d+)?$/.test(value)
    ) {
        throw new Error("Please enter a valid donation amount.");
    }

    const parts = value.split(".");
    const whole = parts[0];
    const fraction = parts[1] || "";

    if (fraction.length > decimals) {
        throw new Error(
            "The selected token supports a maximum of " +
            decimals +
            " decimal places."
        );
    }

    const normalizedFraction = fraction.padEnd(decimals, "0");

    const raw =
        BigInt(whole) * (10n ** BigInt(decimals)) +
        BigInt(normalizedFraction || "0");

    if (raw <= 0n) {
        throw new Error("Donation amount must be greater than zero.");
    }

    return raw;
}

function formatBalance(value) {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
        return String(value);
    }

    return numericValue.toLocaleString("en-US", {
        maximumFractionDigits: 6
    });
}

function getSelectedToken() {
    const activeOption = document.querySelector(".token-option.active");

    return activeOption ? activeOption.dataset.token : "JJS";
}

function getTokenDecimals(selectedToken) {
    if (selectedToken === "POL") {
        return nativeDecimals;
    }

    const token = Registry.CONTRACTS[
        TOKEN_CONFIG[selectedToken].managerSymbol
    ];

    if (
        !token ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error("Token decimals are unavailable in Core Registry.");
    }

    return token.decimals;
}

function validateCoreConfiguration() {
    if (
        !Array.isArray(supportedTokens) ||
        !["JJS", "POL", "USDT0"].every(token =>
            supportedTokens.includes(token)
        )
    ) {
        throw new Error("Donation token configuration is incomplete.");
    }

    if (
        !Number.isSafeInteger(chainId) ||
        chainId <= 0 ||
        !Number.isInteger(nativeDecimals) ||
        nativeDecimals < 0 ||
        nativeDecimals > 255
    ) {
        throw new Error("Core network configuration is invalid.");
    }

    if (
        !Registry.CONTRACTS.JJS?.address ||
        !Registry.CONTRACTS.USDT0?.address
    ) {
        throw new Error("Donation token contracts are unavailable in Core Registry.");
    }

    if (!isValidAddress(donationWallet)) {
        throw new Error("Donation wallet address is invalid in Core configuration.");
    }

    if (
        typeof Wallet.getSessionSnapshot !== "function" ||
        typeof Wallet.openConnectModal !== "function" ||
        typeof Wallet.openNetworkModal !== "function" ||
        typeof Wallet.subscribeSession !== "function" ||
        typeof Token.getNativeBalance !== "function" ||
        typeof Token.getTokenBalance !== "function" ||
        typeof Transaction.transferNative !== "function" ||
        typeof Transaction.transferToken !== "function" ||
        typeof Transaction.waitForTransaction !== "function"
    ) {
        throw new Error("Required josjis Core services are unavailable.");
    }
}

function initializeDonationAddress() {
    elements.donationWalletAddress.textContent = donationWallet;
    elements.copyButton.disabled = false;
    elements.copyButton.addEventListener("click", copyDonationAddress);
}

function initializeNetworkDisplay() {
    elements.manualNetwork.textContent = networkName;
    elements.donationNetwork.textContent = networkName;

    elements.networkNames.forEach(element => {
        element.textContent = networkName;
    });
}

function initializeContractLinks() {
    setExplorerLink(
        elements.walletExplorer,
        Transaction.getAddressUrl(donationWallet)
    );

    setExplorerLink(
        elements.jjsExplorer,
        Registry.getExplorerToken("JJS")
    );

    setExplorerLink(
        elements.usdtExplorer,
        Registry.getExplorerToken("USDT0")
    );
}

async function copyDonationAddress() {
    if (!donationWallet) {
        return;
    }

    elements.copyButton.disabled = true;
    elements.copyStatus.textContent = "";

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(donationWallet);
        } else {
            const temporaryInput = document.createElement("textarea");

            temporaryInput.value = donationWallet;
            temporaryInput.setAttribute("readonly", "");
            temporaryInput.style.position = "fixed";
            temporaryInput.style.top = "0";
            temporaryInput.style.left = "-9999px";

            document.body.appendChild(temporaryInput);
            temporaryInput.focus();
            temporaryInput.select();

            const copied = document.execCommand("copy");
            temporaryInput.remove();

            if (!copied) {
                throw new Error("Copy command was unsuccessful.");
            }
        }

        elements.copyStatus.textContent =
            "Donation wallet address copied successfully.";
    } catch (error) {
        console.error("Copy address error:", error);

        elements.copyStatus.textContent =
            "Copy unavailable. Please copy the wallet address manually.";
    } finally {
        elements.copyButton.disabled = false;
    }
}

async function refreshBalance() {
    if (!connectedAddress || !initializationComplete) {
        return;
    }

    const requestId = ++balanceRequestId;
    const address = connectedAddress;
    const selectedToken = getSelectedToken();

    elements.tokenBalance.textContent = "Loading...";

    try {
        const result = selectedToken === "POL"
            ? await Token.getNativeBalance(address)
            : await Token.getTokenBalance(
                TOKEN_CONFIG[selectedToken].managerSymbol,
                address
            );

        if (!result || result.formatted === undefined) {
            throw new Error("Unable to read token balance.");
        }

        if (
            requestId !== balanceRequestId ||
            address !== connectedAddress ||
            selectedToken !== getSelectedToken()
        ) {
            return;
        }

        elements.tokenBalance.textContent =
            formatBalance(result.formatted) +
            " " +
            TOKEN_CONFIG[selectedToken].displaySymbol;
    } catch (error) {
        console.error("Balance error:", error);

        if (requestId === balanceRequestId) {
            elements.tokenBalance.textContent = "Unable to load";
        }
    }
}

async function updateWallet(snapshot) {
    const address = snapshot?.connected ? snapshot.address : null;
    connectedAddress = address || null;

    if (!connectedAddress) {
        balanceRequestId++;

        elements.walletStatus.textContent = "Not Connected";
        elements.walletAddress.textContent = "Not Connected";
        elements.tokenBalance.textContent = "--";
        elements.donationForm.style.display = "none";
        elements.connectButton.textContent = "Connect Wallet";
        return;
    }

    const correctNetwork = Boolean(snapshot.correctNetwork);

    elements.walletStatus.textContent = correctNetwork
        ? "Connected"
        : "Wrong Network";

    elements.walletAddress.textContent = shortAddress(connectedAddress);
    elements.donationForm.style.display = "block";

    elements.connectButton.textContent = correctNetwork
        ? "Wallet Connected"
        : "Switch Network";

    await refreshBalance();
}

function updateSelectedToken(selectedToken) {
    if (isSending || !TOKEN_CONFIG[selectedToken]) {
        return;
    }

    elements.tokenOptions.forEach(option => {
        const isActive = option.dataset.token === selectedToken;

        option.classList.toggle("active", isActive);
        option.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    const config = TOKEN_CONFIG[selectedToken];

    elements.tokenTitle.textContent = config.title;
    elements.tokenDescription.textContent = config.description;
    elements.donateButton.textContent = config.button;
    elements.amount.value = "";

    clearStatus();

    if (connectedAddress) {
        refreshBalance();
    } else {
        elements.tokenBalance.textContent = "--";
    }
}

function getTransactionError(error) {
    if (
        error?.code === 4001 ||
        error?.code === "ACTION_REJECTED"
    ) {
        return "Transaction was rejected in your wallet.";
    }

    if (error?.code === "INSUFFICIENT_FUNDS") {
        return "Insufficient POL for network gas fees.";
    }

    return (
        error?.shortMessage ||
        error?.reason ||
        error?.message ||
        "Donation failed."
    );
}

function showSuccess(hash, token) {
    showStatus(
        "Thank you! Your " +
        token +
        " donation was confirmed. Transaction: " +
        hash,
        "success"
    );

    const link = document.createElement("a");

    link.href = Transaction.getTransactionUrl(hash);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "donation-link";
    link.textContent = "View Transaction on Blockchain Explorer";

    elements.status.appendChild(document.createElement("br"));
    elements.status.appendChild(link);
}

async function handleDonation() {
    if (isSending || !initializationComplete) {
        return;
    }

    const selectedToken = getSelectedToken();
    const config = TOKEN_CONFIG[selectedToken];

    if (!config) {
        return;
    }

    isSending = true;
    elements.donateButton.disabled = true;
    elements.donateButton.textContent = "Checking Donation...";

    try {
        clearStatus();

        const session = Wallet.getSessionSnapshot();

        if (!session.connected) {
            showStatus("Please connect your wallet first.", "error");
            await Wallet.openConnectModal();
            return;
        }

        if (!session.correctNetwork) {
            showStatus(
                "Please switch your wallet to " + networkName + " network.",
                "error"
            );

            await Wallet.openNetworkModal();
            return;
        }

        if (
            !session.address ||
            session.address.toLowerCase() !== connectedAddress?.toLowerCase()
        ) {
            throw new Error("Wallet account changed. Please reconnect your wallet.");
        }

        if (!isValidAddress(donationWallet)) {
            throw new Error("Donation wallet address is invalid.");
        }

        const amountText = elements.amount.value.trim();
        const decimals = getTokenDecimals(selectedToken);
        const amountRaw = parseAmountToRaw(amountText, decimals);

        const balanceResult = selectedToken === "POL"
            ? await Token.getNativeBalance(session.address)
            : await Token.getTokenBalance(
                config.managerSymbol,
                session.address
            );

        if (
            !balanceResult ||
            balanceResult.raw === undefined
        ) {
            throw new Error("Unable to verify your wallet balance.");
        }

        if (BigInt(balanceResult.raw) < amountRaw) {
            throw new Error(
                "Insufficient " +
                config.displaySymbol +
                " balance."
            );
        }

        const currentSession = Wallet.getSessionSnapshot();

        if (
            !currentSession.connected ||
            !currentSession.correctNetwork ||
            currentSession.address?.toLowerCase() !==
                session.address.toLowerCase()
        ) {
            throw new Error(
                "Wallet session changed. Please check your wallet and try again."
            );
        }

        elements.donateButton.textContent = "Waiting for Confirmation...";

        showStatus(
            "Please confirm the " +
            config.displaySymbol +
            " donation in your wallet.",
            "info"
        );

        const transaction = selectedToken === "POL"
            ? await Transaction.transferNative(donationWallet, amountText)
            : await Transaction.transferToken(
                config.managerSymbol,
                donationWallet,
                amountText
            );

        if (!transaction?.hash) {
            throw new Error("Core Transaction Manager returned an invalid transaction.");
        }

        elements.donateButton.textContent = "Processing Transaction...";

        showStatus(
            config.displaySymbol +
            " transaction submitted. Waiting for blockchain confirmation...",
            "info"
        );

        const receipt = await Transaction.waitForTransaction(transaction.hash);

        if (!receipt || receipt.status !== "success") {
            throw new Error("Donation transaction failed on the blockchain.");
        }

        showSuccess(transaction.hash, config.displaySymbol);
        elements.amount.value = "";

        await refreshBalance();

        if (typeof window.showJJSAlert === "function") {
            window.showJJSAlert(
                config.displaySymbol + " donation completed successfully!",
                "success"
            );
        }
    } catch (error) {
        console.error(selectedToken + " donation error:", error);
        showStatus(getTransactionError(error), "error");
    } finally {
        isSending = false;
        elements.donateButton.disabled = false;
        elements.donateButton.textContent =
            TOKEN_CONFIG[getSelectedToken()]?.button || "Donate";
    }
}

async function initializeWalletFeatures() {
    elements.tokenOptions.forEach(option => {
        option.addEventListener("click", () => {
            updateSelectedToken(option.dataset.token);
        });
    });

    elements.connectButton.addEventListener("click", async () => {
        try {
            clearStatus();

            if (Wallet.isConnected() && !Wallet.isCorrectNetwork()) {
                await Wallet.openNetworkModal();
            } else {
                await Wallet.openConnectModal();
            }
        } catch (error) {
            console.error("Wallet connection error:", error);

            showStatus(
                "Unable to open wallet connection. Please try again.",
                "error"
            );
        }
    });

    elements.donateButton.addEventListener("click", handleDonation);

    unsubscribeWalletSession = Wallet.subscribeSession(
        snapshot => {
            updateWallet(snapshot).catch(error => {
                console.error("Wallet session update error:", error);
            });
        },
        { emitCurrent: true }
    );

    initializationComplete = true;
    updateSelectedToken("JJS");

    await updateWallet(Wallet.getSessionSnapshot());
}

async function initializeApplication() {
    try {
        donationWallet = Registry.DONATION_CONFIG.WALLET_ADDRESS;

        validateCoreConfiguration();
        initializeDonationAddress();
        initializeNetworkDisplay();
        initializeContractLinks();

        await initializeWalletFeatures();
    } catch (error) {
        console.error("Donation initialization error:", error);

        showStatus(
            "Wallet donation features are temporarily unavailable. " +
            (error?.message || "Initialization failed."),
            "error"
        );

        elements.copyButton.disabled = !donationWallet;
        elements.connectButton.disabled = true;
        elements.donateButton.disabled = true;
    }
}

window.addEventListener("beforeunload", () => {
    if (typeof unsubscribeWalletSession === "function") {
        unsubscribeWalletSession();
    }
});

initializeApplication();
