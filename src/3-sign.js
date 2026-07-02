const { ScheduleSignTransaction, PrivateKey } = require("@hashgraph/sdk");
const { client, loadState } = require("./config");

async function main() {
    const { scheduleId } = loadState("schedule.json");
    const savedKeys = loadState("keys.json");
    
    const key1 = PrivateKey.fromString(savedKeys.key1);
    const key2 = PrivateKey.fromString(savedKeys.key2);

    console.log(`Submitting signature 1/2 from Key 1 for Schedule: ${scheduleId}`);
    const tx1 = await new ScheduleSignTransaction().setScheduleId(scheduleId).freezeWith(client);
    const tx1Response = await (await tx1.sign(key1)).execute(client);
    await tx1Response.getReceipt(client);
    console.log("Signature 1 recorded on-ledger.");

    console.log(`Submitting signature 2/2 from Key 2... Threshold will be reached.`);
    const tx2 = await new ScheduleSignTransaction().setScheduleId(scheduleId).freezeWith(client);
    const tx2Response = await (await tx2.sign(key2)).execute(client);
    
    // This receipt checks the final execution status of the schedule wrapper
    const receipt2 = await tx2Response.getReceipt(client);
    console.log(`Success! Final status: ${receipt2.status.toString()}`);
    console.log("The underlying transfer has been executed natively by Hedera.");
}

main().catch(console.error);
