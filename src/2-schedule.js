require('dotenv').config();
// 1. ADD AccountId TO YOUR IMPORTS
const { TransferTransaction, ScheduleCreateTransaction, Hbar, AccountId } = require("@hashgraph/sdk");
const { client, loadState, saveState, operatorId } = require("./config");

async function main() {
    const { multisigAccountId } = loadState("account.json");
    const recipientAccountId = process.env.RECIPIENT_ACCOUNT_ID;

    const transferTx = new TransferTransaction()
        .addHbarTransfer(multisigAccountId, new Hbar(-5))
        .addHbarTransfer(recipientAccountId, new Hbar(5));

    console.log(`Scheduling transfer of 5 HBAR from ${multisigAccountId} to ${recipientAccountId}...`);
    
    // 2. PARSE THE STRINGS INTO AccountId OBJECTS
    const payerIdObj = AccountId.fromString(operatorId);

    const scheduleTx = await new ScheduleCreateTransaction()
        .setScheduledTransaction(transferTx)
        .setPayerAccountId(payerIdObj) // <-- FIX: Passes a proper AccountId object instead of a string
        .execute(client);

    const scheduleReceipt = await scheduleTx.getReceipt(client);
    const scheduleId = scheduleReceipt.scheduleId.toString();
    
    console.log("Transaction Scheduled! Schedule ID:", scheduleId);
    saveState("schedule.json", { scheduleId });
}

main().catch(console.error);


/**
 * node src/2-schedule.js
Scheduling transfer of 5 HBAR from 0.0.9401539 to 0.0.9371693...
Transaction Scheduled! Schedule ID: 0.0.9401569

 */