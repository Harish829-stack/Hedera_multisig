const { PrivateKey, KeyList, AccountCreateTransaction, Hbar } = require("@hashgraph/sdk");
const { client, saveState } = require("./config");

async function main() {
    const key1 = PrivateKey.generateED25519();

    const thresholdKey = new KeyList([key1.publicKey], 1);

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
        key1: key1.toString()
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
