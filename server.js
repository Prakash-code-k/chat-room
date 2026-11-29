const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 10000,
  pingTimeout: 5000,
});

app.use(express.static('public'));

const users = new Map();

function roomUsers(room) {
  return [...users.values()]
    .filter((u) => u.room === room)
    .map((u) => u.name);
}

io.on('connection', (socket) => {
  socket.on('join', ({ name, room } = {}) => {
    name = String(name || '').trim().slice(0, 20);
    room = String(room || '').trim().toLowerCase().slice(0, 20);

    if (!name || !room) {
      return socket.emit('join-error', 'Name and room are required');
    }

    for (const u of users.values()) {
      if (u.name.toLowerCase() === name.toLowerCase() && u.room === room) {
        return socket.emit('join-error', 'Name already taken in this room.');
      }
    }

    users.set(socket.id, { name, room });
    socket.join(room);
    socket.emit('joined', { name, room });
    socket.to(room).emit('system', `${name} joined`);
    io.to(room).emit('users', roomUsers(room));
  });

  socket.on('message', (text) => {
    const user = users.get(socket.id);
    if (!user) return;
    text = String(text || '').trim().slice(0, 500);
    if (!text) return;
    io.to(user.room).emit('message', { name: user.name, text, time: Date.now() });
  });

  socket.on('typing', (isTyping) => {
    const user = users.get(socket.id);
    if (!user) return;
    socket.to(user.room).emit('typing', { name: user.name, isTyping: !!isTyping });
  });

  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (!user) return;
    users.delete(socket.id);
    socket.to(user.room).emit('typing', { name: user.name, isTyping: false });
    socket.to(user.room).emit('system', `${user.name} left`);
    io.to(user.room).emit('users', roomUsers(user.room));
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});