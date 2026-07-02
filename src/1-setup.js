const { PrivateKey, KeyList, AccountCreateTransaction, Hbar } = require("@hashgraph/sdk");
const { client, saveState } = require("./config");

async function main() {
    const key1 = PrivateKey.generateED25519();
    const key2 = PrivateKey.generateED25519();
    const key3 = PrivateKey.generateED25519();

    const thresholdKey = new KeyList([key1.publicKey, key2.publicKey, key3.publicKey], 2);

    console.log("Deploying multisig account...");
    const accountCreateTx = await new AccountCreateTransaction()
        .setKey(thresholdKey)
        .setInitialBalance(new Hbar(10))
        .execute(client);

    const receipt = await accountCreateTx.getReceipt(client);
    const multisigAccountId = receipt.accountId.toString();
    
    console.log("Multisig account deployed successfully:", multisigAccountId);

    // Persist data for subsequent testing steps
    saveState("keys.json", {
        key1: key1.toString(),
        key2: key2.toString(),
        key3: key3.toString()
    });
    saveState("account.json", { multisigAccountId });
}

main().catch(console.error);

/**
node src/1-setup.js
Deploying multisig account...
Multisig account deployed successfully: 0.0.9401539
 * 
 */
