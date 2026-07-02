require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, PrivateKey } = require("@hashgraph/sdk");

const client = Client.forTestnet().setOperator(
    process.env.HEDERA_OPERATOR_ID, 
    process.env.HEDERA_OPERATOR_KEY
);

const statesDir = path.join(__dirname, '../states');
if (!fs.existsSync(statesDir)) fs.mkdirSync(statesDir);

function saveState(filename, data) {
    fs.writeFileSync(path.join(statesDir, filename), JSON.stringify(data, null, 2));
}

function loadState(filename) {
    return JSON.parse(fs.readFileSync(path.join(statesDir, filename), 'utf8'));
}

module.exports = { client, saveState, loadState, operatorId: process.env.HEDERA_OPERATOR_ID };
