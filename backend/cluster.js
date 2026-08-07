const cluster = require('cluster');
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const numCPUs = os.cpus().length;

if (cluster.isMaster || cluster.isPrimary) {
  console.log(`\n==================================================`);
  console.log(`⚡ ROBO-SHOP CLUSTER LOAD BALANCER MASTER ACTIVE`);
  console.log(`==================================================`);
  console.log(`📌 Master Process PID : ${process.pid}`);
  console.log(`💻 Total CPU Cores    : ${numCPUs}`);
  console.log(`🚀 Spawning ${numCPUs} load-balanced worker processes...\n`);

  // Fork worker process per CPU core
  for (let i = 0; i < numCPUs; i++) {
    const worker = cluster.fork();
    console.log(`   ├─ Spawned Worker #${i + 1} (PID: ${worker.process.pid})`);
  }
  console.log(`==================================================\n`);

  // Auto-healing: If a worker process dies, spawn a new replacement worker instantly
  cluster.on('exit', (worker, code, signal) => {
    console.warn(`⚠️ [Load Balancer] Worker ${worker.process.pid} exited (Code: ${code}, Signal: ${signal}). Auto-healing: Spawning replacement worker...`);
    const newWorker = cluster.fork();
    console.log(`   └─ Replacement Worker spawned (PID: ${newWorker.process.pid})`);
  });
} else {
  // Worker process runs server.js logic
  require('./server.js');
}
