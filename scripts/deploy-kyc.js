const hre = require("hardhat");

async function main() {
  console.log("Compiling contracts...");
  await hre.run('compile');

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  // We are setting the deployer as the admin here for simplicity,
  // but you could pass in your Hedera Native Multisig EVM address just like in your other scripts!
  const kyc = await hre.ethers.deployContract("KYC", [deployer.address]);

  await kyc.waitForDeployment();

  console.log("KYC Contract deployed to:", await kyc.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
