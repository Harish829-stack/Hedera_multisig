# Hedera Native Multisig Comprehensive Guide

Hedera does not rely on smart contracts (like Gnosis Safe) for standard multisig functionality. Instead, it uses **Native Multisig** via a `KeyList` structure. This makes multisig operations faster, vastly cheaper, and deeply integrated into the consensus layer.

This guide uses the official and latest `@hiero-ledger/sdk`.

---

## 1. Creating a Native Multisig Account

To create a native multisig, you deploy a new Hedera account where the "Key" is a `KeyList` (an array of public keys) combined with a `threshold` (how many keys are required to sign).

```javascript
const { Client, PrivateKey, KeyList, AccountCreateTransaction, Hbar } = require('@hiero-ledger/sdk');

async function createMultisig(client) {
    // Generate 3 ECDSA keys for the members
    const member1 = PrivateKey.generateECDSA();
    const member2 = PrivateKey.generateECDSA();
    const member3 = PrivateKey.generateECDSA();

    // Create a 2-of-3 Threshold KeyList
    const multisigKeyList = new KeyList([
        member1.publicKey, 
        member2.publicKey, 
        member3.publicKey
    ], 2);

    // Create the account on Hedera
    const transaction = new AccountCreateTransaction()
        .setKey(multisigKeyList)
        .setInitialBalance(new Hbar(10)); // Seed with 10 HBAR

    const txResponse = await transaction.execute(client);
    const receipt = await txResponse.getReceipt(client);
    
    console.log(`New Multisig Account ID: ${receipt.accountId.toString()}`);
}
```

---

## 2. Executing a Native Transfer

When transferring HBAR or Tokens out of the multisig account, the transaction must be signed by at least the `threshold` number of keys (e.g., 2 out of 3).

```javascript
const { TransferTransaction } = require('@hiero-ledger/sdk');

async function transferFromMultisig(client, multisigId, recipientId, amount, member1Key, member2Key) {
    // Create the transfer transaction
    const transferTx = new TransferTransaction()
        .addHbarTransfer(multisigId, new Hbar(-amount)) // Send FROM multisig
        .addHbarTransfer(recipientId, new Hbar(amount)) // Send TO recipient
        .freezeWith(client); // MUST freeze before collecting signatures

    // Collect 2 signatures to meet the 2-of-3 threshold
    const signedTx1 = await transferTx.sign(member1Key);
    const fullySignedTx = await signedTx1.sign(member2Key);

    // Execute the transaction
    const txResponse = await fullySignedTx.execute(client);
    const receipt = await txResponse.getReceipt(client);
    
    console.log(`Transfer Status: ${receipt.status.toString()}`);
}
```

---

## 3. Calling a Smart Contract via Multisig

You can trigger a smart contract function using the multisig account. The multisig account's EVM address will be the `msg.sender` in the smart contract.

```javascript
const { ContractExecuteTransaction, ContractFunctionParameters } = require('@hiero-ledger/sdk');

async function callContractAsMultisig(client, multisigId, contractId, member1Key, member2Key) {
    // Build the smart contract call
    const contractCallTx = new ContractExecuteTransaction()
        .setContractId(contractId)
        .setGas(100000)
        .setFunction("verify", new ContractFunctionParameters().addAddress("0xUserAddress..."))
        .freezeWith(client);

    // Sign with the required threshold keys
    const signedTx1 = await contractCallTx.sign(member1Key);
    const fullySignedTx = await signedTx1.sign(member2Key);

    // Execute the transaction
    const txResponse = await fullySignedTx.execute(client);
    const receipt = await txResponse.getReceipt(client);
    
    console.log(`Contract Execution Status: ${receipt.status.toString()}`);
}
```

---

## 4. Changing Keys and Threshold (AccountUpdateTransaction)

Updating a multisig is highly secure. Hedera requires that any `AccountUpdateTransaction` altering the keys must be signed by **BOTH the old key structure AND the new key structure**. 

If changing from a 2-of-3 multisig to a 3-of-4 multisig, you need 2 signatures from the original members, and 3 signatures from the new members.

```javascript
const { AccountUpdateTransaction, KeyList, PrivateKey } = require('@hiero-ledger/sdk');

async function updateMultisigStructure(client, multisigId, oldMember1Key, oldMember2Key) {
    // 1. Define the NEW key structure (e.g., 3-of-4)
    const newMember1 = PrivateKey.generateECDSA();
    const newMember2 = PrivateKey.generateECDSA();
    const newMember3 = PrivateKey.generateECDSA();
    const newMember4 = PrivateKey.generateECDSA();

    const newKeyList = new KeyList([
        newMember1.publicKey,
        newMember2.publicKey,
        newMember3.publicKey,
        newMember4.publicKey
    ], 3); // Threshold is now 3

    // 2. Create the update transaction
    const updateTx = await new AccountUpdateTransaction()
        .setAccountId(multisigId)
        .setKey(newKeyList)
        .freezeWith(client);

    // 3. Sign with the OLD threshold (2-of-3)
    let signedTx = await updateTx.sign(oldMember1Key);
    signedTx = await signedTx.sign(oldMember2Key);

    // 4. Sign with the NEW threshold (3-of-4)
    signedTx = await signedTx.sign(newMember1);
    signedTx = await signedTx.sign(newMember2);
    signedTx = await signedTx.sign(newMember3);

    // 5. Execute
    const txResponse = await signedTx.execute(client);
    const receipt = await txResponse.getReceipt(client);
    
    console.log(`Multisig Updated! Status: ${receipt.status.toString()}`);
}
```

---

## 5. Scheduling Multisig Transactions (Asynchronous Signing)

If multisig members are in different locations and cannot sign the `Transaction` object synchronously in memory, you must use Hedera's Native Scheduling Service (`ScheduleCreateTransaction`).

1. **Member 1** creates a `ScheduleCreateTransaction` containing the inner `TransferTransaction`. They execute it to create a `ScheduleId`.
2. **Member 2** uses a `ScheduleSignTransaction` pointing to that `ScheduleId` to add their signature to the network.
3. Once the threshold is met on the network, Hedera automatically executes the inner transaction.

```javascript
const { ScheduleCreateTransaction, ScheduleSignTransaction, TransferTransaction } = require('@hiero-ledger/sdk');

// Member 1 creates the schedule
const transferTx = new TransferTransaction()... // setup transfer
const scheduleTx = new ScheduleCreateTransaction()
    .setScheduledTransaction(transferTx)
    .execute(client);
const scheduleReceipt = await scheduleTx.getReceipt(client);
const scheduleId = scheduleReceipt.scheduleId;

// Member 2 signs the schedule later
const signScheduleTx = await new ScheduleSignTransaction()
    .setScheduleId(scheduleId)
    .freezeWith(member2Client) // Member 2 freezes it with their own client
    .sign(member2Key);
await signScheduleTx.execute(member2Client); // Executes instantly once threshold is met
```
