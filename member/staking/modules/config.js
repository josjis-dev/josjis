
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: STAKING CONFIGURATION
 * FILE: member/staking/modules/config.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides staking-specific configuration and ABI definitions.
 *
 * RESPONSIBILITIES:
 * 1. Import centralized network and token configuration.
 * 2. Load staking deployment and application settings.
 * 3. Provide ERC-20 and staking contract ABIs.
 * 4. Define supported staking duration labels.
 * 5. Provide token unit conversion.
 *
 * ARCHITECTURE:
 * - Shared configuration comes from config/app-config.json.
 * - Blockchain read operations use JosJis Core.
 * - Wallet transactions use JosJis Core.
 * - Staking-specific settings are managed centrally.
 * - Contract ABIs remain available to staking modules.
 *
 * IMPORTANT:
 * Deployed contract settings and ABI definitions must
 * remain compatible with the Polygon Mainnet contracts.
 * ============================================================
 */

// ============================================================
// 1. IMPORT CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

/**
 * Wait until the central configuration is available.
 */
await configReady;

/**
 * Retrieve the centralized application configuration.
 */
const APP_CONFIG = getConfig();


// ============================================================
// 2. STAKING CONFIGURATION
// ============================================================

/**
 * Retrieve shared configuration sections.
 */
const NETWORK_CONFIG = APP_CONFIG.network;
const TOKEN_CONFIG = APP_CONFIG.tokens;
const CONTRACT_CONFIG = APP_CONFIG.contracts;
const STAKING_CONFIG = APP_CONFIG.staking;

/**
 * Validate required configuration sections.
 */
if (
    !NETWORK_CONFIG ||
    !TOKEN_CONFIG?.JJS ||
    !CONTRACT_CONFIG?.JJS_STAKING ||
    !STAKING_CONFIG
) {
    throw new Error(
        "Incomplete staking configuration in app-config.json."
    );
}

/**
 * General configuration for the staking application.
 *
 * Shared values are retrieved from the central configuration.
 * No deployed contract settings are duplicated here.
 */
export const CONFIG = Object.freeze({

    // Shared network configuration.
    chainId: NETWORK_CONFIG.chainId,

    // Staking deployment settings.
    deploymentBlock: STAKING_CONFIG.deploymentBlock,

    // Application refresh settings.
    autoRefresh: STAKING_CONFIG.autoRefresh,

    // Blockchain event scanning settings.
    logChunkSize: STAKING_CONFIG.logChunkSize,
    eventScanOverlap: STAKING_CONFIG.eventScanOverlap,
    eventScanConcurrency: STAKING_CONFIG.eventScanConcurrency,
    positionBatchSize: STAKING_CONFIG.positionBatchSize,

    // Local data cache duration.
    cacheDuration: STAKING_CONFIG.cacheDuration,

    // Transaction settings.
    confirmations:
        STAKING_CONFIG.transaction?.confirmations,

    transactionTimeout:
        STAKING_CONFIG.transaction?.timeout,

    // Shared token configuration.
    decimals: TOKEN_CONFIG.JJS.decimals,
    tokenAddress: TOKEN_CONFIG.JJS.address,

    // Shared staking contract address.
    stakingAddress: CONTRACT_CONFIG.JJS_STAKING

});

/**
 * Validate essential staking configuration values.
 */
if (
    !Number.isInteger(CONFIG.chainId) ||
    !Number.isInteger(CONFIG.deploymentBlock) ||
    !Number.isInteger(CONFIG.decimals) ||
    CONFIG.decimals < 0 ||
    CONFIG.decimals > 255 ||
    !Number.isFinite(CONFIG.autoRefresh) ||
    !Number.isFinite(CONFIG.logChunkSize) ||
    !Number.isFinite(CONFIG.eventScanOverlap) ||
    !Number.isFinite(CONFIG.eventScanConcurrency) ||
    !Number.isFinite(CONFIG.positionBatchSize)
) {
    throw new Error(
        "Invalid staking configuration values in app-config.json."
    );
}


// ============================================================
// 3. ERC-20 TOKEN ABI
// ============================================================

/**
 * Minimal ERC-20 ABI required by the staking application.
 *
 * The shared Token Manager should be preferred for common
 * ERC-20 operations whenever its existing functions are suitable.
 */
export const TOKEN_ABI = [
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)"
];


// ============================================================
// 4. STAKING CONTRACT ABI
// Based on PolygonScan verified ABI
// ============================================================

/**
 * ABI definitions for the deployed JosJis staking contract.
 *
 * The ABI describes the external contract interface.
 * It does not implement or modify the smart contract.
 */
export const STAKING_ABI = [

    // --------------------------------------------------------
    // READ-ONLY FUNCTIONS
    // --------------------------------------------------------

    "function BPS() view returns (uint256)",
    "function MAX_DURATION() view returns (uint256)",
    "function MAX_REWARD_BPS() view returns (uint256)",
    "function availableRewards() view returns (uint256)",
    "function durationConfigs(uint256) view returns (uint16 rewardBps, bool enabled)",
    "function nextPositionId() view returns (uint256)",
    "function owner() view returns (address)",
    "function pendingOwner() view returns (address)",
    "function positions(uint256) view returns (address user, uint256 amount, uint256 reward, uint64 unlockTime, bool principalWithdrawn, bool rewardClaimed)",
    "function stakingPaused() view returns (bool)",
    "function stakingToken() view returns (address)",
    "function totalReservedRewards() view returns (uint256)",
    "function totalStaked() view returns (uint256)",

    // --------------------------------------------------------
    // USER STAKING FUNCTIONS
    // --------------------------------------------------------

    "function stake(uint256 amount, uint256 duration) returns (uint256 id)",
    "function withdrawPrincipal(uint256 id)",
    "function claimReward(uint256 id)",

    // --------------------------------------------------------
    // REWARD FUNDING FUNCTIONS
    // --------------------------------------------------------

    "function fundRewards(uint256 amount)",
    "function withdrawUnusedRewards(address recipient, uint256 amount)",

    // --------------------------------------------------------
    // OWNER MANAGEMENT FUNCTIONS
    // --------------------------------------------------------

    "function setDuration(uint256 duration, uint16 rewardBps, bool enabled)",
    "function setPaused(bool paused)",

    // --------------------------------------------------------
    // OWNERSHIP MANAGEMENT FUNCTIONS
    // --------------------------------------------------------

    "function acceptOwnership()",
    "function transferOwnership(address newOwner)",
    "function renounceOwnership()",

    // --------------------------------------------------------
    // CONTRACT EVENTS
    // --------------------------------------------------------

    "event DurationUpdated(uint256 duration, uint16 rewardBps, bool enabled)",
    "event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner)",
    "event OwnershipTransferred(address indexed previousOwner, address indexed newOwner)",
    "event PauseUpdated(bool paused)",
    "event PrincipalWithdrawn(uint256 indexed id, address indexed user, uint256 amount)",
    "event RewardClaimed(uint256 indexed id, address indexed user, uint256 amount)",
    "event RewardsFunded(address indexed funder, uint256 amount)",
    "event Staked(uint256 indexed id, address indexed user, uint256 amount, uint256 reward)",
    "event UnusedRewardsWithdrawn(address indexed recipient, uint256 amount)",

    // --------------------------------------------------------
    // CUSTOM ERRORS
    // --------------------------------------------------------

    "error OwnableInvalidOwner(address owner)",
    "error OwnableUnauthorizedAccount(address account)",
    "error ReentrancyGuardReentrantCall()",
    "error SafeERC20FailedOperation(address token)"
];


// ============================================================
// 5. STAKING DURATION LABELS
// ============================================================

/**
 * Human-readable labels for supported staking durations.
 *
 * Defining a duration label does not automatically enable
 * that duration in the staking smart contract.
 */
export const DURATION_LABELS = Object.freeze({

    "60": "1 Minute",
    "300": "5 Minutes",
    "86400": "1 Day",
    "604800": "7 Days",
    "2592000": "30 Days",
    "7776000": "90 Days",
    "15552000": "180 Days",
    "31536000": "365 Days"

});


// ============================================================
// 6. TOKEN UNIT MULTIPLIER
// ============================================================

/**
 * Token unit multiplier derived from centralized token decimals.
 *
 * BigInt preserves integer precision for token calculations.
 */
export const UNIT =
    10n ** BigInt(CONFIG.decimals);
