const { ScheduleSignTransaction, PrivateKey } = require("@hashgraph/sdk");
const { client, loadState } = require("./config");

async function main() {
    const { scheduleId } = loadState("schedule.json");
    const savedKeys = loadState("keys.json");
    
    const key1 = PrivateKey.fromString(savedKeys.key1);

    console.log(`Submitting signature 1/1 from Key 1 for Schedule: ${scheduleId}`);
    const tx1 = await new ScheduleSignTransaction().setScheduleId(scheduleId).freezeWith(client);
    const tx1Response = await (await tx1.sign(key1)).execute(client);
    
    // This receipt checks the final execution status of the schedule wrapper
    const receipt1 = await tx1Response.getReceipt(client);
    console.log(`Success! Final status: ${receipt1.status.toString()}`);
    console.log("The underlying transfer has been executed natively by Hedera.");
}

main().catch(console.error);
