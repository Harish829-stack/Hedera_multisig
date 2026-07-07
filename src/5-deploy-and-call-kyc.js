const fs = require('fs');
const path = require('path');
const solc = require('solc');
const { ethers } = require('ethers');
const {
    ContractCreateFlow,
    ContractFunctionParameters,
    ContractExecuteTransaction,
    ScheduleCreateTransaction,
    ScheduleSignTransaction,
    TransactionRecordQuery,
    PrivateKey,
    AccountId,
    Client
} = require('@hashgraph/sdk');
const { client, loadState, saveState } = require('./config');

async function main() {
    console.log("==========================================");
    console.log("1. COMPILING KYC.SOL");
    console.log("==========================================");
    const contractPath = path.resolve(__dirname, '../contracts/KYC.sol');
    const source = fs.readFileSync(contractPath, 'utf8');

    const input = {
        language: 'Solidity',
        sources: { 'KYC.sol': { content: source } },
        settings: { outputSelection: { '*': { '*': ['*'] } } },
    };

    const compiled = JSON.parse(solc.compile(JSON.stringify(input)));
    const contract = compiled.contracts['KYC.sol']['KYC'];
    const bytecode = contract.evm.bytecode.object;
    const abi = contract.abi;

    console.log("==========================================");
    console.log("2. DEPLOYING KYC CONTRACT (Setting Multisig as Admin)");
    console.log("==========================================");

    const state = loadState("account.json");
    if (!state || !state.multisigAccountId) {
        throw new Error("Multisig account not found in states/account.json");
    }
    const multisigAccountId = state.multisigAccountId;
    const multisigIdObj = AccountId.fromString(multisigAccountId);
    const multisigEvmAddress = multisigIdObj.toSolidityAddress();

    console.log(`- Admin Native ID: ${multisigAccountId}`);
    console.log(`- Admin EVM Address: 0x${multisigEvmAddress}`);

    const contractCreate = new ContractCreateFlow()
        .setGas(1000000)
        .setBytecode(bytecode)
        .setConstructorParameters(new ContractFunctionParameters().addAddress(multisigEvmAddress));

    const txResponse = await contractCreate.execute(client);
    const receipt = await txResponse.getReceipt(client);
    const newContractId = receipt.contractId;
    const contractEvmAddress = `0x${newContractId.toSolidityAddress()}`;

    console.log(`- Contract Deployed! ID: ${newContractId} (EVM: ${contractEvmAddress})`);

    console.log("\n==========================================");
    console.log("3. SCHEDULING THE KYC.VERIFY() CALL");
    console.log("==========================================");

    const userToVerify = "0x1111111111111111111111111111111111111111"; // Dummy user EVM address
    console.log(`- Constructing call to verify user: ${userToVerify}`);

    // Build the contract call
    const verifyTx = new ContractExecuteTransaction()
        .setContractId(newContractId)
        .setGas(500000)
        .setFunction("verify", new ContractFunctionParameters().addAddress(userToVerify));

    // Wrap in a ScheduleCreateTransaction, setting the multisig account as the payer for execution.
    // This makes the multisig the 'msg.sender' in the smart contract!
    const scheduleTx = await new ScheduleCreateTransaction()
        .setScheduledTransaction(verifyTx)
        .setPayerAccountId(multisigIdObj)
        .execute(client);

    const scheduleReceipt = await scheduleTx.getReceipt(client);
    const scheduleId = scheduleReceipt.scheduleId.toString();
    const scheduledTxId = scheduleReceipt.scheduledTransactionId; // We need this to get the record later!

    console.log(`- Transaction Scheduled! Schedule ID: ${scheduleId}`);

    console.log("\n==========================================");
    console.log("4. SIGNING THE SCHEDULE VIA MULTISIG");
    console.log("==========================================");

    const keys = loadState("keys.json");
    const key1 = PrivateKey.fromString(keys.key1);

    console.log(`- Submitting Signature 1/1 (Threshold reached, execution will trigger natively!)...`);
    const signTx1 = await new ScheduleSignTransaction().setScheduleId(scheduleId).freezeWith(client);
    const signTx1Response = await (await signTx1.sign(key1)).execute(client);
    
    // Wait for the final signature receipt
    await signTx1Response.getReceipt(client);
    console.log("- Successfully executed via multisig!");

    console.log("\n==========================================");
    console.log("5. FETCHING AND DECODING THE EVENT LOG");
    console.log("==========================================");

    // Give the network a couple of seconds to finalize the scheduled transaction execution
    console.log("- Waiting 3 seconds for network consensus...");
    await new Promise(resolve => setTimeout(resolve, 3000));

    try {
        console.log("- Querying the Transaction Record for the scheduled execution...");
        const recordQuery = new TransactionRecordQuery().setTransactionId(scheduledTxId);
        const record = await recordQuery.execute(client);

        const logs = record.contractFunctionResult.logs;
        console.log(`- Found ${logs.length} EVM Logs!`);

        if (logs.length > 0) {
            // Setup ethers interface to decode the log
            const iface = new ethers.Interface(abi);

            // The Hedera SDK returns logs with raw uint8arrays, we must convert to hex strings
            logs.forEach((log, index) => {
                const data = '0x' + Buffer.from(log.data).toString('hex');
                const topics = log.topics.map(t => '0x' + Buffer.from(t).toString('hex'));

                try {
                    const parsedLog = iface.parseLog({ data, topics });
                    console.log(`\n🎉 [LOG ${index + 1}] DECODED EVENT: ${parsedLog.name}`);

                    parsedLog.args.forEach((value, i) => {
                        const paramName = parsedLog.fragment.inputs[i].name;
                        console.log(`   ➔ ${paramName}: ${value}`);
                    });
                } catch (e) {
                    console.log(`   Could not parse log ${index} using ABI.`);
                }
            });
        }
    } catch (e) {
        console.error("Failed to fetch or parse logs:", e.message);
    }
}

main().catch(console.error);


/**
 * node src/5-deploy-and-call-kyc.js
 * ==========================================
1. COMPILING KYC.SOL
==========================================
==========================================
2. DEPLOYING KYC CONTRACT (Setting Multisig as Admin)
==========================================
- Admin Native ID: 0.0.9401539
- Admin EVM Address: 0x00000000000000000000000000000000008f74c3
- Contract Deployed! ID: 0.0.9456575 (EVM: 0x0000000000000000000000000000000000904bbf)

==========================================
3. SCHEDULING THE KYC.VERIFY() CALL
==========================================
- Constructing call to verify user: 0x1111111111111111111111111111111111111111
- Transaction Scheduled! Schedule ID: 0.0.9456576

==========================================
4. SIGNING THE SCHEDULE VIA MULTISIG
==========================================
- Submitting Signature 1/2...
- Submitting Signature 2/2 (Threshold reached, execution will trigger natively!)...
- Successfully executed via multisig!

==========================================
5. FETCHING AND DECODING THE EVENT LOG
==========================================
- Waiting 3 seconds for network consensus...
- Querying the Transaction Record for the scheduled execution...
- Found 1 EVM Logs!

🎉 [LOG 1] DECODED EVENT: KYCVerified
   ➔ user: 0x1111111111111111111111111111111111111111
   ➔ verifiedBy: 0x00000000000000000000000000000000008f74C3

 */
