require('dotenv').config();
const { connectDB } = require('./config/db');
const fs = require('fs');
const path = require('path');
const LogEvent = require('./models/LogEvent');
const Evidence = require('./models/Evidence');
const Operation = require('./models/Operation');
const Execution = require('./models/Execution');
const Technique = require('./models/Technique');
const Target = require('./models/Target');

async function clearAll() {
  await connectDB();

  // 1. Clear LogEvent
  const resLogs = await LogEvent.deleteMany({});
  console.log(`[+] Cleared LogEvent: ${resLogs.deletedCount} documents deleted`);

  // 2. Clear Evidence
  const resEvid = await Evidence.deleteMany({});
  console.log(`[+] Cleared Evidence: ${resEvid.deletedCount} documents deleted`);

  // 3. Clear Operation
  const resOps = await Operation.deleteMany({});
  console.log(`[+] Cleared Operation: ${resOps.deletedCount} documents deleted`);

  // 4. Clear Execution
  const resExec = await Execution.deleteMany({});
  console.log(`[+] Cleared Execution: ${resExec.deletedCount} documents deleted`);

  // 5. Reset Technique targets to 'not_started' and clear all evidence/results
  const resTech = await Technique.updateMany(
    {},
    {
      $set: {
        'targets.$[].status': 'not_started',
        'targets.$[].operationId': null,
        'targets.$[].abilityId': null,
        'targets.$[].result': null,
        'targets.$[].evidence': null,
      }
    }
  );
  console.log(`[+] Reset ${resTech.modifiedCount} techniques to 'not_started'`);

  // 6. Delete all log files from logs directory
  const logRoot = path.resolve('N:/Test_Tool/attack-platform/logs');
  function deleteFiles(dir) {
    if (!fs.existsSync(dir)) return 0;
    let count = 0;
    for (const item of fs.readdirSync(dir)) {
      const p = path.join(dir, item);
      if (fs.statSync(p).isDirectory()) {
        count += deleteFiles(p);
      } else {
        try {
          fs.unlinkSync(p);
          count++;
        } catch (e) {
          console.error(`Failed to delete ${p}:`, e.message);
        }
      }
    }
    return count;
  }

  const deletedFiles = deleteFiles(logRoot);
  console.log(`[+] Deleted ${deletedFiles} log files from disk in ${logRoot}`);

  console.log('--- ALL PLATFORM DATA AND LOGS CLEARED SUCCESSFULLY ---');
  process.exit(0);
}

clearAll().catch(err => {
  console.error('Fatal error during clear:', err);
  process.exit(1);
});
