// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @dev QoreChain's built-in PQC precompiles (see the Workshop 2 docs).
interface IQorePQC {
    function pqcKeyStatus(address account)
        external
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}

interface ICalledIt {
    struct Prediction {
        address author;
        uint64 sealedAt;
        uint64 unlockAt;
        uint64 revealedAt;
        uint32 witnesses;
        bytes32 commitment;
        string topic;
        string text;
        bytes32 salt;
    }

    function count() external view returns (uint256);
    function get(uint256 id) external view returns (Prediction memory);
}

/// @title CalledItLens - on-chain proof that each author is post-quantum protected
/// @notice Reads a CalledIt prediction and asks QoreChain's pqcKeyStatus precompile
///         whether its author has a registered ML-DSA-87 key with proof of possession.
///         Front ends show the answer as a badge, so nobody has to trust the page:
///         the chain itself vouches that the author's account can't be driven by a
///         classical key alone.
contract CalledItLens {
    /// @notice pqcKeyStatus precompile on QoreChain.
    IQorePQC public constant PQC_KEYS = IQorePQC(0x0000000000000000000000000000000000000a02);
    /// @notice Algorithm id the chain reports for ML-DSA-87 (Dilithium-5).
    uint8 public constant ML_DSA_87 = 1;

    ICalledIt public immutable calledIt;

    struct AuthorStatus {
        uint256 id;
        address author;
        bool registered;
        uint8 algorithmId;
        bool possessionProven;
        uint256 pubkeyLength;
    }

    constructor(ICalledIt calledIt_) {
        calledIt = calledIt_;
    }

    /// @notice PQC key status of any account, straight from the precompile.
    function keyStatus(address account) public view returns (bool registered, uint8 algorithmId, bool possessionProven, uint256 pubkeyLength) {
        (bool reg, uint8 alg, bytes memory pk, bool proven) = PQC_KEYS.pqcKeyStatus(account);
        return (reg, alg, proven, pk.length);
    }

    /// @notice True when the account has a registered ML-DSA-87 key whose possession was proven.
    function isPqProtected(address account) public view returns (bool) {
        (bool reg, uint8 alg, bool proven, ) = keyStatus(account);
        return reg && proven && alg == ML_DSA_87;
    }

    /// @notice Key status of the authors of predictions [from, from + n), clipped to the ledger size.
    function authors(uint256 from, uint256 n) external view returns (AuthorStatus[] memory out) {
        uint256 total = calledIt.count();
        if (from >= total) return new AuthorStatus[](0);
        uint256 size = total - from < n ? total - from : n;
        out = new AuthorStatus[](size);
        for (uint256 i = 0; i < size; i++) {
            address a = calledIt.get(from + i).author;
            (bool reg, uint8 alg, bool proven, uint256 len) = keyStatus(a);
            out[i] = AuthorStatus(from + i, a, reg, alg, proven, len);
        }
    }
}
