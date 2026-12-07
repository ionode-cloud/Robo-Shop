module.exports = {
  apps: [
    {
      name: 'robo-shop-api',
      script: './server.js',
      // Single-instance fork mode keeps Socket.IO polling/websocket sessions and emitUpdate() in sync
      // without requiring sticky sessions or a Redis adapter.
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 5226,
      },
      env_development: {
        NODE_ENV: 'development',
        PORT: 5226,
      },
    },
  ],
};
