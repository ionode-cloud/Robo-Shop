module.exports = {
  apps: [
    {
      name: 'robo-shop-api',
      script: './server.js',
      instances: 'max', // Spawns 1 load-balanced instance per CPU core automatically
      exec_mode: 'cluster', // Enables PM2 Built-In Cluster Load Balancer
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
