require("@nomicfoundation/hardhat-toolbox");
require('dotenv').config();

module.exports = {
  solidity: "0.8.24",
  networks: {
    // This connects Hardhat to the Hedera Testnet via the public JSON-RPC relay
    hederaTestnet: {
      url: "https://testnet.hashio.io/api",
      // Hardhat requires an ECDSA private key.
      // Make sure OPERATOR_ECDSA_PRIVATE_KEY is set in your .env
      accounts: process.env.OPERATOR_ECDSA_PRIVATE_KEY 
        ? [process.env.OPERATOR_ECDSA_PRIVATE_KEY] 
        : []
    }
  }
};
