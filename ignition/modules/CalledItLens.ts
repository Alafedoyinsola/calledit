import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys CalledItLens next to the live CalledIt contract. The lens asks QoreChain's
 * pqcKeyStatus precompile (0x...0a02) whether each author has a proven ML-DSA-87 key.
 */
export default buildModule("CalledItLensModule", (m) => {
  const calledIt = m.getParameter("calledIt", "0xf80d18540d251432C2e3850Fb475B11AaF79B38e");
  const lens = m.contract("CalledItLens", [calledIt]);
  return { lens };
});
