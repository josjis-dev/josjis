
import { deepFreeze } from "./validators.js";

export const ABIS = deepFreeze({
    ERC20: [
        "function name() view returns (string)",
        "function symbol() view returns (string)",
        "function decimals() view returns (uint8)",
        "function totalSupply() view returns (uint256)",
        "function balanceOf(address account) view returns (uint256)",
        "function transfer(address to, uint256 amount) returns (bool)",
        "function allowance(address owner, address spender) view returns (uint256)",
        "function approve(address spender, uint256 amount) returns (bool)",
        "function transferFrom(address from, address to, uint256 amount) returns (bool)"
    ],

    UNISWAP_V4_RESERVES_LENS: [
        "function getPoolTVL(address poolManager, (address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) key) view returns ((uint256 coreAmount0,uint256 coreAmount1,uint256 hookReserves0,uint256 hookReserves1,uint256 hookEffective0,uint256 hookEffective1,uint160 sqrtPriceX96,int24 tick,uint128 activeLiquidity,uint256 blockNumber,address statsProvider,uint16 hookPermissions,bool hasCustomAccounting,uint8 statsStatus))"
    ]
});

export function getABI(name) {
    if (
        typeof name !== "string" ||
        !Object.prototype.hasOwnProperty.call(ABIS, name)
    ) {
        throw new Error(
            `ABI ${name} is not registered.`
        );
    }

    return ABIS[name];
}

export default deepFreeze({
    ABIS,
    getABI
});
