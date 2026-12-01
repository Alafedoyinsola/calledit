import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys CalledIt. On QoreChain the deployer needs a registered ML-DSA-87 key
 * and a live EVM authorisation window first (pnpm window register, pnpm window open).
 */
export default buildModule("CalledItModule", (m) => {
  const calledIt = m.contract("CalledIt");
  return { calledIt };
});
