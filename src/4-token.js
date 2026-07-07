const { 
    TokenCreateTransaction, 
    TokenMintTransaction, 
    TransferTransaction, 
    TokenType, 
    TokenSupplyType,
    PrivateKey,
    AccountId
} = require("@hashgraph/sdk");
const { client, operatorId } = require("./config");
require('dotenv').config();

async function main() {
    const operatorAccountId = AccountId.fromString(operatorId);
    // The operator's private key is used to sign the creation and minting
    const operatorKey = PrivateKey.fromString(process.env.HEDERA_OPERATOR_KEY);

    console.log("1. Creating a new Hedera Native Token...");
    
    // Create the token
    const tokenCreateTx = await new TokenCreateTransaction()
        .setTokenName("Testnet Native Token")
        .setTokenSymbol("TNT")
        .setTokenType(TokenType.FungibleCommon)
        .setDecimals(2)
        .setInitialSupply(1000) // 10.00 TNT
        .setTreasuryAccountId(operatorAccountId)
        .setSupplyType(TokenSupplyType.Infinite)
        .setSupplyKey(operatorKey) // Allows minting/burning
        .setAdminKey(operatorKey) // Allows updating the token
        .freezeWith(client);

    const tokenCreateSign = await tokenCreateTx.sign(operatorKey);
    const tokenCreateSubmit = await tokenCreateSign.execute(client);
    const tokenCreateRx = await tokenCreateSubmit.getReceipt(client);
    const tokenId = tokenCreateRx.tokenId;
    
    console.log(`- Token Created Successfully! Token ID: ${tokenId}`);
    console.log(`- The operator (treasury) now has 10.00 TNT.`);

    // -----------------------------------------------------
    console.log("\n2. Minting new tokens...");
    
    const mintTx = await new TokenMintTransaction()
        .setTokenId(tokenId)
        .setAmount(500) // Minting 5.00 more TNT
        .freezeWith(client);

    const mintSign = await mintTx.sign(operatorKey);
    const mintSubmit = await mintSign.execute(client);
    const mintRx = await mintSubmit.getReceipt(client);
    
    console.log(`- Minted 5.00 additional TNT. Status: ${mintRx.status.toString()}`);
    console.log(`- Total Supply is now 15.00 TNT.`);

    // -----------------------------------------------------
    console.log("\n3. Transferring tokens...");
    
    const recipientId = AccountId.fromString(process.env.RECIPIENT_ACCOUNT_ID);
    
    console.log(`Note: On Hedera, the recipient (${recipientId}) usually must manually associate with the token first using TokenAssociateTransaction.`);
    console.log(`Since we don't have the recipient's private key to sign the association, we will simulate the transfer transaction construction.`);

    // Constructing the transfer transaction
    const transferTx = new TransferTransaction()
        .addTokenTransfer(tokenId, operatorAccountId, -200) // Deduct 2.00 TNT from Operator
        .addTokenTransfer(tokenId, recipientId, 200)       // Add 2.00 TNT to Recipient
        .freezeWith(client);

    console.log(`- Transfer transaction built successfully. To execute this, the recipient must have auto-association slots available or have manually associated with Token ID: ${tokenId}.`);
    
    // Attempting to execute the transfer (may fail if recipient isn't associated)
    try {
        console.log("- Attempting to execute transfer to recipient...");
        const transferSign = await transferTx.sign(operatorKey);
        const transferSubmit = await transferSign.execute(client);
        const transferRx = await transferSubmit.getReceipt(client);
        console.log(`- Transfer Success! Status: ${transferRx.status.toString()}`);
    } catch (error) {
        console.log(`- Transfer failed as expected (Likely TOKEN_NOT_ASSOCIATED_TO_ACCOUNT).`);
        console.log(`  Error: ${error.status ? error.status.toString() : error.message}`);
    }
}

main().catch(console.error);
