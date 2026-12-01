// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CalledIt - sealed predictions you can prove you made first
/// @notice Seal a prediction today as a hash only. Nobody can read it, and you
///         cannot change it. After the unlock time you reveal the text and the
///         contract checks it against the hash you sealed, so the chain itself
///         proves when you said it.
/// @dev    The commitment binds the author: keccak256(abi.encode(author, text, salt)).
///         A watcher who copies a revealed text and salt cannot claim it for
///         another address, and a front-run reveal cannot steal authorship.
///         On QoreChain every EVM transaction comes through an authorisation
///         window opened with a hybrid secp256k1 + ML-DSA-87 signature, so a
///         stolen classical key alone cannot seal or reveal in your name.
contract CalledIt {
    struct Prediction {
        address author;
        uint64 sealedAt; // timestamp of the seal
        uint64 unlockAt; // earliest reveal time
        uint64 revealedAt; // 0 until revealed
        uint32 witnesses; // addresses that witnessed it while still sealed
        bytes32 commitment; // keccak256(abi.encode(author, text, salt))
        string topic; // public label, e.g. "BTC price on 1 Jan 2027"
        string text; // empty until revealed
        bytes32 salt; // zero until revealed, so anyone can re-check the hash
    }

    uint256 public constant MAX_TOPIC = 80;
    uint256 public constant MAX_TEXT = 280;
    uint64 public constant MIN_LOCK = 60; // seconds
    uint64 public constant MAX_LOCK = 3650 days;

    Prediction[] private _predictions;
    mapping(uint256 => mapping(address => bool)) public hasWitnessed;
    mapping(address => uint256[]) private _byAuthor;

    event Sealed(uint256 indexed id, address indexed author, bytes32 commitment, uint64 unlockAt, string topic);
    event Witnessed(uint256 indexed id, address indexed witness, uint32 witnesses);
    event Revealed(uint256 indexed id, address indexed author, string text, bytes32 salt);

    error EmptyTopic();
    error TopicTooLong();
    error TextTooLong();
    error BadLock();
    error UnknownPrediction();
    error NotAuthor();
    error StillSealed();
    error AlreadyRevealed();
    error AlreadyWitnessed();
    error OwnPrediction();
    error CommitmentMismatch();

    /// @notice The commitment an author must seal for a given text and salt.
    function commitmentOf(address author, string calldata text, bytes32 salt) public pure returns (bytes32) {
        return keccak256(abi.encode(author, text, salt));
    }

    /// @notice Seal a prediction. Only its hash goes on chain.
    /// @param commitment commitmentOf(msg.sender, text, salt), computed off chain.
    /// @param unlockAt   Earliest time (unix seconds) the text may be revealed.
    /// @param topic      Public label, so others know what the prediction is about.
    function seal(bytes32 commitment, uint64 unlockAt, string calldata topic) external returns (uint256 id) {
        uint256 topicLen = bytes(topic).length;
        if (topicLen == 0) revert EmptyTopic();
        if (topicLen > MAX_TOPIC) revert TopicTooLong();
        if (unlockAt < block.timestamp + MIN_LOCK || unlockAt > block.timestamp + MAX_LOCK) revert BadLock();

        id = _predictions.length;
        _predictions.push(
            Prediction({
                author: msg.sender,
                sealedAt: uint64(block.timestamp),
                unlockAt: unlockAt,
                revealedAt: 0,
                witnesses: 0,
                commitment: commitment,
                topic: topic,
                text: "",
                salt: bytes32(0)
            })
        );
        _byAuthor[msg.sender].push(id);
        emit Sealed(id, msg.sender, commitment, unlockAt, topic);
    }

    /// @notice Put your address on record as a witness while the prediction is
    ///         still sealed. Witnesses make it harder for an author to quietly
    ///         seal many contradicting predictions and reveal only the lucky one.
    function witness(uint256 id) external {
        Prediction storage p = _get(id);
        if (p.author == msg.sender) revert OwnPrediction();
        if (p.revealedAt != 0) revert AlreadyRevealed();
        if (hasWitnessed[id][msg.sender]) revert AlreadyWitnessed();
        hasWitnessed[id][msg.sender] = true;
        p.witnesses += 1;
        emit Witnessed(id, msg.sender, p.witnesses);
    }

    /// @notice Reveal a prediction after its unlock time.
    function reveal(uint256 id, string calldata text, bytes32 salt) external {
        Prediction storage p = _get(id);
        if (p.author != msg.sender) revert NotAuthor();
        if (p.revealedAt != 0) revert AlreadyRevealed();
        if (block.timestamp < p.unlockAt) revert StillSealed();
        if (bytes(text).length > MAX_TEXT) revert TextTooLong();
        if (commitmentOf(msg.sender, text, salt) != p.commitment) revert CommitmentMismatch();
        p.text = text;
        p.salt = salt;
        p.revealedAt = uint64(block.timestamp);
        emit Revealed(id, msg.sender, text, salt);
    }

    function count() external view returns (uint256) {
        return _predictions.length;
    }

    function get(uint256 id) external view returns (Prediction memory) {
        return _get(id);
    }

    /// @notice Newest-first page of predictions, for front ends.
    function latest(uint256 offset, uint256 limit) external view returns (Prediction[] memory page, uint256[] memory ids) {
        uint256 n = _predictions.length;
        if (offset >= n) return (new Prediction[](0), new uint256[](0));
        uint256 size = n - offset < limit ? n - offset : limit;
        page = new Prediction[](size);
        ids = new uint256[](size);
        for (uint256 i = 0; i < size; i++) {
            uint256 id = n - 1 - offset - i;
            page[i] = _predictions[id];
            ids[i] = id;
        }
    }

    function predictionsOf(address author) external view returns (uint256[] memory) {
        return _byAuthor[author];
    }

    function _get(uint256 id) private view returns (Prediction storage) {
        if (id >= _predictions.length) revert UnknownPrediction();
        return _predictions[id];
    }
}
