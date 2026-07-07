// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract KYC {
    // Event emitted when a user is successfully verified
    event KYCVerified(address indexed user, address indexed verifiedBy);

    // The authorized address that can perform KYC verification (e.g., your multisig EVM address)
    address public admin;

    constructor(address _admin) {
        admin = _admin;
    }

    // The verify function that can be called via the multisig
    function verify(address _user) public {
        require(msg.sender == admin, "Not authorized: Only admin can verify");
        
        // Emitting the event
        emit KYCVerified(_user, msg.sender);
    }
}
