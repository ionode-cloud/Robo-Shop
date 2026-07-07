const { Server } = require('socket.io');

let io;

const initSocket = (server, allowedOrigins) => {
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        
        // Normalize origin
        const normalizedOrigin = origin.replace(/^https?:\/\//, '').replace(/\/$/, '');
        
        // Normalize allowed list
        const normalizedAllowed = allowedOrigins.map(url => url.replace(/^https?:\/\//, '').replace(/\/$/, ''));
        
        if (
          normalizedAllowed.includes(normalizedOrigin) ||
          normalizedOrigin.endsWith('.ionode.cloud') ||
          normalizedOrigin === 'ionode.cloud'
        ) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS for Socket.io'));
        }
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io is not initialized!');
  }
  return io;
};

// Global broadcast helper
const emitUpdate = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

module.exports = { initSocket, getIO, emitUpdate };
