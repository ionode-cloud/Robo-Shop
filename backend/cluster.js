const cluster = require('cluster');
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// Multi-worker cluster mode without sticky sessions & a Redis adapter causes Socket.IO
// polling/websocket handshakes to fail with HTTP 400 ("Session ID unknown").
// Only fork multiple workers when ENABLE_CLUSTER=true is explicitly configured with sticky sessions.
const enableCluster = process.env.ENABLE_CLUSTER === 'true';
const numCPUs = os.cpus().length;

if (enableCluster && (cluster.isMaster || cluster.isPrimary)) {
  console.log(`\n==================================================`);
  console.log(`⚡ ROBO-SHOP CLUSTER LOAD BALANCER MASTER ACTIVE`);
  console.log(`==================================================`);
  console.log(`📌 Master Process PID : ${process.pid}`);
  console.log(`💻 Total CPU Cores    : ${numCPUs}`);
  console.log(`🚀 Spawning ${numCPUs} load-balanced worker processes...\n`);

  for (let i = 0; i < numCPUs; i++) {
    const worker = cluster.fork();
    console.log(`   ├─ Spawned Worker #${i + 1} (PID: ${worker.process.pid})`);
  }
  console.log(`==================================================\n`);

  cluster.on('exit', (worker, code, signal) => {
    console.warn(`⚠️ [Load Balancer] Worker ${worker.process.pid} exited (Code: ${code}, Signal: ${signal}). Auto-healing: Spawning replacement worker...`);
    const newWorker = cluster.fork();
    console.log(`   └─ Replacement Worker spawned (PID: ${newWorker.process.pid})`);
  });
} else {
  // Single-process server mode keeps Socket.IO sessions and broadcasts consistent
  require('./server.js');
}
