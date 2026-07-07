const { Client, PrivateKey, KeyList, AccountCreateTransaction, Hbar } = require('@hiero-ledger/sdk');
const hre = require('hardhat');
require('dotenv').config();

async function main() {
    console.log("Starting Hedera Native Multisig Deployment via Hardhat...");

    // 1. Initialize Hedera Client
    const accountId = process.env.OPERATOR_ACCOUNT_ID;
    const privateKey = process.env.OPERATOR_ECDSA_PRIVATE_KEY || process.env.OPERATOR_PRIVATE_KEY;

    if (!accountId || !privateKey) {
        throw new Error("❌ Missing OPERATOR_ACCOUNT_ID or OPERATOR_ECDSA_PRIVATE_KEY in .env");
    }

    const client = Client.forTestnet();
    
    // Parse the private key
    let operatorKey;
    if (privateKey.startsWith("0x") || privateKey.length === 64 || privateKey.length === 66) {
        operatorKey = PrivateKey.fromStringECDSA(privateKey);
    } else {
        operatorKey = PrivateKey.fromString(privateKey);
    }
    
    client.setOperator(accountId, operatorKey);
    console.log(`✅ Hedera Client Initialized with Operator: ${accountId}`);

    // 2. Generate new keys for the Multisig members
    // For this example, we generate 3 new ECDSA keys
    const member1Key = PrivateKey.generateECDSA();
    const member2Key = PrivateKey.generateECDSA();
    const member3Key = PrivateKey.generateECDSA();

    console.log("\n--- Generated Member Keys (Save these securely!) ---");
    console.log("Member 1 Private Key:", member1Key.toStringRaw());
    console.log("Member 2 Private Key:", member2Key.toStringRaw());
    console.log("Member 3 Private Key:", member3Key.toStringRaw());

    // 3. Create a KeyList with a Threshold of 2 (2-of-3 Multisig)
    const threshold = 2;
    const multisigKeyList = new KeyList([
        member1Key.publicKey,
        member2Key.publicKey,
        member3Key.publicKey
    ], threshold);

    console.log(`\nCreated a ${threshold}-of-3 Threshold KeyList.`);

    // 4. Create the native Hedera Multisig Account
    console.log("Deploying Multisig Account to Hedera Testnet...");
    const createTx = new AccountCreateTransaction()
        .setKey(multisigKeyList)
        .setInitialBalance(new Hbar(2)) // Seed it with 2 HBAR for transaction fees
        .setAccountMemo("Hardhat Native Multisig Demo");

    // Freeze and sign with the operator (paying for the creation)
    const txResponse = await createTx.execute(client);
    const receipt = await txResponse.getReceipt(client);
    
    const newAccountId = receipt.accountId;
    console.log(`\n🚀 Native Multisig Account Created Successfully!`);
    console.log(`Hedera Account ID: ${newAccountId.toString()}`);

    // 5. Utilize ethers.js (via Hardhat) to format the EVM address
    const { ethers } = hre;
    const rawEvmAddress = `0x${newAccountId.toSolidityAddress()}`;
    const checksumAddress = ethers.getAddress(rawEvmAddress);
    
    console.log(`EVM Address (Raw): ${rawEvmAddress}`);
    console.log(`EVM Address (Checksum via ethers): ${checksumAddress}`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
