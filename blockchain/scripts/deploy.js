const { ethers, network } = require("hardhat");

async function main() {
  const signers = await ethers.getSigners();
  if (!signers || signers.length === 0) {
    console.error(`\n❌ DEPLOYMENT ERROR: No wallet signer accounts configured for network '${network.name}'.`);
    console.error(`👉 Please add your MetaMask PRIVATE_KEY to 'blockchain/.env' before running deployment.\n`);
    process.exit(1);
  }

  const deployer = signers[0];
  console.log(`\n🚀 Deploying MediTrustCrowdfunding on network '${network.name}' with deployer: ${deployer.address}`);

  const MediTrust = await ethers.getContractFactory("MediTrustCrowdfunding", deployer);
  const contract = await MediTrust.deploy();

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  // Pre-seed active healthcare campaigns (IDs 1, 2, 3) with 365-day funding deadlines
  const targetWei = ethers.parseEther("10.0");
  await contract.createCampaign(deployer.address, targetWei, 365, "QmDefaultMedicalCID1");
  await contract.createCampaign(deployer.address, targetWei, 365, "QmDefaultMedicalCID2");
  await contract.createCampaign(deployer.address, targetWei, 365, "QmDefaultMedicalCID3");
  console.log(`✨ Pre-seeded 3 active campaigns on-chain with 365-day deadlines!`);

  console.log(`\n=========================================`);
  console.log(`✅ MediTrustCrowdfunding contract deployed!`);
  console.log(`📍 Contract Address: ${address}`);
  console.log(`=========================================\n`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
