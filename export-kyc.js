const fs = require('fs');
const path = require('path');
const solc = require('solc');

async function main() {
    console.log("Compiling KYC.sol...");
    const contractPath = path.resolve(__dirname, 'contracts/KYC.sol');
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

    const exportData = {
        abi: abi,
        bytecode: bytecode
    };

    const frontendDir = path.resolve(__dirname, 'frontend');
    if (!fs.existsSync(frontendDir)) {
        fs.mkdirSync(frontendDir);
    }
    
    fs.writeFileSync(path.join(frontendDir, 'kyc-build.json'), JSON.stringify(exportData, null, 2));
    console.log("Successfully exported ABI and Bytecode to frontend/kyc-build.json");
}

main().catch(console.error);
