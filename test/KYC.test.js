const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("KYC Contract", function () {
  let KYC, kyc, admin, user, otherAccount;

  beforeEach(async function () {
    // Get the signers provided by Hardhat's local testing environment
    [admin, user, otherAccount] = await ethers.getSigners();

    // Deploy the contract, passing the admin's address to the constructor
    KYC = await ethers.getContractFactory("KYC");
    kyc = await KYC.deploy(admin.address);
  });

  it("Should set the right admin", async function () {
    expect(await kyc.admin()).to.equal(admin.address);
  });

  it("Should emit KYCVerified event when verified by admin", async function () {
    // The admin calls the verify function for the user
    await expect(kyc.connect(admin).verify(user.address))
      .to.emit(kyc, "KYCVerified")
      .withArgs(user.address, admin.address);
  });

  it("Should fail if a non-admin tries to verify", async function () {
    // A non-admin (otherAccount) tries to call the verify function
    await expect(kyc.connect(otherAccount).verify(user.address))
      .to.be.revertedWith("Not authorized: Only admin can verify");
  });
});
