// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @dev Test double for QoreChain's pqcKeyStatus precompile (0x...0a02), installed with
///      hardhat_setCode in tests. Mirrors the real return shape.
contract MockPqcKeys {
    struct Status {
        bool registered;
        uint8 algorithmId;
        bool possessionProven;
        uint256 pubkeyLength;
    }

    mapping(address => Status) private _status;

    function set(address account, bool registered, uint8 algorithmId, bool possessionProven, uint256 pubkeyLength) external {
        _status[account] = Status(registered, algorithmId, possessionProven, pubkeyLength);
    }

    function pqcKeyStatus(address account)
        external
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven)
    {
        Status memory s = _status[account];
        return (s.registered, s.algorithmId, new bytes(s.pubkeyLength), s.possessionProven);
    }
}
