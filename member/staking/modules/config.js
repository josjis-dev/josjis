
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: STAKING CONFIGURATION
 * FILE: member/staking/modules/config.js
 * VERSION: V3
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides staking-specific configuration and ABI definitions.
 *
 * RESPONSIBILITIES:
 * 1. Import shared network and token configuration.
 * 2. Define staking deployment and application settings.
 * 3. Provide ERC-20 and staking contract ABIs.
 * 4. Define supported staking duration labels.
 * 5. Provide token unit conversion.
 *
 * ARCHITECTURE:
 * - Shared configuration comes from app-config.js.
 * - Blockchain read operations use JosJis Core.
 * - Wallet transactions use JosJis Core.
 * - Staking-specific settings remain in this module.
 * - Contract ABIs remain available to staking modules.
 *
 * IMPORTANT:
 * Deployed contract settings and ABI definitions must
 * remain compatible with the Polygon Mainnet contracts.
 * ============================================================
 */

// ============================================================
// 1. IMPORT CENTRALIZED APPLICATION CONFIGURATION
// ============================================================

import {
    NETWORK_CONFIG,
    CONTRACT_ADDRESSES,
    TOKEN_CONFIG
} from "../../../assets/js/config/app-config.js";

// ============================================================
// 2. STAKING CONFIGURATION
// ============================================================

/**
 * General configuration for the staking application.
 *
 * Shared values are imported from the central application
 * configuration to prevent duplicate network and address data.
 *
 * Staking-specific values remain locally defined.
 */
export const CONFIG = {

    // Shared network configuration.
    chainId: NETWORK_CONFIG.CHAIN_ID,

    // Staking-specific deployment settings.
    deploymentBlock: 98053621,
    autoRefresh: 15000,
    logChunkSize: 10000,

    // Shared token precision and contract addresses.
    decimals: TOKEN_CONFIG.JJS.DECIMALS,
    tokenAddress: TOKEN_CONFIG.JJS.ADDRESS,
    stakingAddress: CONTRACT_ADDRESSES.JJS_STAKING
};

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
export const DURATION_LABELS = {
    "60": "1 Minute",
    "300": "5 Minutes",
    "86400": "1 Day",
    "604800": "7 Days",
    "2592000": "30 Days",
    "7776000": "90 Days",
    "15552000": "180 Days",
    "31536000": "365 Days"
};

// ============================================================
// 6. TOKEN UNIT MULTIPLIER
// ============================================================

/**
 * Token unit multiplier derived from centralized token decimals.
 *
 * BigInt preserves integer precision for token calculations.
 */
export const UNIT = 10n ** BigInt(CONFIG.decimals);
