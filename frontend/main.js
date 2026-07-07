import { Client, ContractCreateTransaction, ContractCreateFlow, ContractFunctionParameters, LedgerId, TransactionId } from '@hiero-ledger/sdk';
import { HederaSessionEvent, HederaJsonRpcMethod, DAppConnector, HederaChainId } from '@hashgraph/hedera-wallet-connect';
import kycData from './kyc-build.json';

// ==========================================
// ⚠️ ACTION REQUIRED: WALLETCONNECT PROJECT ID
// ==========================================
const WALLETCONNECT_PROJECT_ID = "cd959e706e630f9a5efaf874d3c307ae";

const appMetadata = {
    name: "Hedera KYC Deployer",
    description: "Deploy smart contracts via HashPack",
    url: window.location.origin,
    icons: ["https://www.hashpack.app/img/logo.svg"]
};

let dAppConnector;
let connectedSigner = null;

// UI Elements
const connectBtn = document.getElementById('connect-btn');
const disconnectBtn = document.getElementById('disconnect-btn');
const walletStatus = document.getElementById('wallet-status');
const deploymentCard = document.getElementById('deployment-card');
const deployBtn = document.getElementById('deploy-btn');
const adminInput = document.getElementById('admin-address');
const deployStatusContainer = document.getElementById('deploy-status-container');
const deployStatus = document.getElementById('deploy-status');
const contractInfo = document.getElementById('contract-info');
const deployedAddressText = document.getElementById('deployed-address');

async function init() {
    dAppConnector = new DAppConnector(
        appMetadata,
        LedgerId.TESTNET,
        WALLETCONNECT_PROJECT_ID,
        Object.values(HederaJsonRpcMethod),
        [HederaSessionEvent.ChainChanged, HederaSessionEvent.AccountsChanged],
        [HederaChainId.Testnet]
    );

    await dAppConnector.init({ logger: 'error' });
    
    // Check if there is an existing session
    const signers = dAppConnector.signers;
    if (signers.length > 0) {
        onConnect(signers[0]);
    }
}

function onConnect(signer) {
    connectedSigner = signer;
    const accountId = signer.getAccountId().toString();
    console.log("Connected account:", accountId);
    
    walletStatus.innerText = `Connected: ${accountId}`;
    walletStatus.className = "status-text text-green";
    
    deploymentCard.classList.remove('disabled');
    deployBtn.disabled = false;
    connectBtn.style.display = "none";
    disconnectBtn.style.display = "inline-block";
}

async function disconnectWallet() {
    try {
        await dAppConnector.disconnectAll();
        connectedSigner = null;
        walletStatus.innerText = "Disconnected";
        walletStatus.className = "status-text text-gray";
        deploymentCard.classList.add('disabled');
        deployBtn.disabled = true;
        connectBtn.style.display = "inline-block";
        disconnectBtn.style.display = "none";
        console.log("Disconnected all WalletConnect sessions.");
    } catch (error) {
        console.error("Disconnect error:", error);
    }
}

// 1. Connect to HashPack
async function connectWallet() {
    walletStatus.innerText = "Connecting via WalletConnect...";
    walletStatus.className = "status-text text-blue";
    
    try {
        await dAppConnector.openModal(); // Opens the official modal with QR / Copy String
        
        const signers = dAppConnector.signers;
        if (signers.length > 0) {
            onConnect(signers[0]);
        }
    } catch (error) {
        console.error(error);
        walletStatus.innerText = "Connection failed.";
        walletStatus.className = "status-text text-gray";
    }
}

// 2. Deploy Contract
async function deployContract() {
    if (!connectedSigner) return;
    
    const adminAddress = adminInput.value.trim();
    if (!adminAddress || !adminAddress.startsWith('0x')) {
        alert("Please enter a valid EVM Admin Address!");
        return;
    }

    try {
        deployBtn.disabled = true;
        deployStatusContainer.classList.remove('hidden');
        deployStatus.innerText = "Please confirm the transaction in HashPack...";
        deployStatus.className = "status-text text-blue";
        contractInfo.classList.add('hidden');

        // Execute the native contract deployment using the WalletConnect signer
        // We use ContractCreateTransaction instead of ContractCreateFlow because Flow is not supported by standard Signers
        
        
        const accountId = connectedSigner.getAccountId();
        
        // ABI encode the constructor parameters manually
        const params = new ContractFunctionParameters().addAddress(adminAddress);
        const paramsHex = Buffer.from(params._build()).toString('hex');
        
        // Append the encoded parameters directly to the end of the initcode (Ethereum standard)
        // This bypasses any Hedera API parameter serialization bugs when using WalletConnect
        const fullBytecodeHex = kycData.bytecode.replace('0x', '') + paramsHex;
        const bytecodeBuffer = Buffer.from(fullBytecodeHex, 'hex');
        
        const contractCreate = new ContractCreateTransaction()
            .setTransactionId(TransactionId.generate(accountId))
            .setGas(2000000)
            .setBytecode(bytecodeBuffer);
            
        // Freeze the transaction with a Testnet client so it gets a valid node ID
        const client = Client.forTestnet();
        contractCreate.freezeWith(client);
        
        const txResponse = await contractCreate.executeWithSigner(connectedSigner);
        
        deployStatus.innerText = "Transaction submitted. Waiting for network confirmation...";
        console.log("Transaction ID:", txResponse.transactionId.toString());
        
        // Fetch receipt directly from the Hedera network using the client to prevent WalletConnect timeouts
        const receipt = await txResponse.getReceipt(client);
        const newContractId = receipt.contractId;
        
        if (!newContractId) {
            throw new Error("Contract ID was not returned in the receipt!");
        }
        
        const contractEvmAddress = `0x${newContractId.toSolidityAddress()}`;
        console.log("Deployed Contract ID:", newContractId.toString());
        console.log("Deployed EVM Address:", contractEvmAddress);

        deployStatus.classList.add('hidden');
        contractInfo.classList.remove('hidden');
        
        // Make the address clickable to view on HashScan
        deployedAddressText.innerHTML = `<a href="https://hashscan.io/testnet/contract/${newContractId.toString()}" target="_blank" style="color: #00ff00;">${contractEvmAddress}</a>`;
        
    } catch (error) {
        console.error(error);
        deployStatus.innerText = `Deployment failed: ${error.message}`;
        deployStatus.className = "status-text text-gray";
        deployBtn.disabled = false;
    }
}

// Initialize on load
init();

// Event Listeners
connectBtn.addEventListener('click', connectWallet);
disconnectBtn.addEventListener('click', disconnectWallet);
deployBtn.addEventListener('click', deployContract);
