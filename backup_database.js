const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function backup() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse';
  console.log('Connecting to MongoDB for backup:', uri);
  await mongoose.connect(uri);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(__dirname, 'backups', `backup_${timestamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  const collections = await mongoose.connection.db.listCollections().toArray();
  const summary = {};

  for (const col of collections) {
    const docs = await mongoose.connection.db.collection(col.name).find({}).toArray();
    summary[col.name] = docs.length;
    const filePath = path.join(backupDir, `${col.name}.json`);
    fs.writeFileSync(filePath, JSON.stringify(docs, null, 2));
    console.log(`Backed up ${col.name}: ${docs.length} records -> ${col.name}.json`);
  }

  const metaPath = path.join(backupDir, 'summary.json');
  fs.writeFileSync(metaPath, JSON.stringify({ timestamp, summary }, null, 2));
  console.log('Backup complete! Location:', backupDir);
  console.log('Summary:', JSON.stringify(summary, null, 2));

  await mongoose.disconnect();
}

backup().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});

