module.exports = function (io) {
  io.on('connection', (socket) => {
    console.log('[socket] Client connected:', socket.id);

    socket.on('subscribe-logs', (param) => {
      let room = 'logs-all';
      if (typeof param === 'string' && param.trim()) {
        const clean = param.trim();
        room = clean.startsWith('logs-') ? clean : `logs-${clean}`;
      } else if (param && typeof param === 'object') {
        const target = param.hostname || param.container || param.room || 'all';
        room = `logs-${target}`;
      }
      socket.join(room);
      socket.join('logs-all');
      console.log(`[socket] ${socket.id} subscribed to ${room}`);
    });

    socket.on('unsubscribe-logs', () => {
      const rooms = Array.from(socket.rooms).filter((r) => r.startsWith('logs-'));
      rooms.forEach((room) => socket.leave(room));
      console.log(`[socket] ${socket.id} unsubscribed from log rooms`);
    });

    socket.on('disconnect', () => {
      console.log('[socket] Client disconnected:', socket.id);
    });
  });
};
