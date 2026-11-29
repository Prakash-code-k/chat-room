<div align="center">

# Chat Room

A real-time, multi-room chat application built with Node.js, Express and Socket.io.

[![Live Demo](https://img.shields.io/badge/Live_Demo-chat--room--g2rp.onrender.com-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://chat-room-g2rp.onrender.com)

![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=flat-square&logo=socketdotio&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Render](https://img.shields.io/badge/Deployed_on-Render-46E3B7?style=flat-square&logo=render&logoColor=white)

</div>

---

## Overview

Chat Room lets anyone pick a name, enter a room and talk with everyone in that room instantly. Messages, typing status and the list of online users update live, without refreshing the page.

The client is written in plain HTML, CSS and JavaScript with no frontend framework. The server uses Express to serve the interface and Socket.io for real-time, two-way communication. The app is containerized with Docker and deployed on Render, with every push to `main` deployed automatically.

> **Note:** The live demo runs on Render's free tier. If it has been idle for a while, the first load can take up to a minute while the server wakes up.

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [How It Works](#how-it-works)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Author](#author)

## Features

### Chat
- **Rooms:** join any room by name. Messages, typing status and presence are scoped to that room only.
- **Real-time messaging** with timestamps set by the server, so every user sees the same time.
- **Message grouping:** consecutive messages from the same person within two minutes are grouped together.
- **Join and leave notices** keep everyone aware of who comes and goes.

### Presence
- **Live online list** for the current room, with an online count in the header.
- **Typing indicator** that handles one or several people, for example "Rahul is typing" or "Rahul, Ananya are typing".
- **Fast leave detection:** closing a tab disconnects instantly, and silently dropped connections are detected within about 15 seconds.

### Interface
- **Planet avatars:** every user gets a generated planet whose color, ring tilt, and ring or moon come from their name. The same name always produces the same planet on every device.
- **Unread counter** in the browser tab title, such as `(3) Chat Room`, while the tab is in the background.
- **Smart auto-scroll** that follows new messages but does not interrupt you while you read older ones.
- **Animated orbital background** in the chat view.
- **Responsive layout:** the sidebar collapses on screens narrower than 640 px.
- **Reduced motion support:** animations are disabled for users who enable "reduce motion" in their system settings.

### Security and validation
- All input is validated on the server, never trusted from the client.
- Names and room names are trimmed and limited to 20 characters, and messages to 500 characters.
- Room names are case-insensitive, so `General` and `general` are the same room.
- Duplicate names in the same room are rejected, without regard to letter case.
- User content is rendered with `textContent`, never `innerHTML`, which prevents HTML and script injection.
- The Docker container runs as a non-root user.

## Screenshots

| Join screen | Chat room |
|---|---|
| ![Join screen](docs/join.png) | ![Chat room](docs/chat.png) |

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22 |
| Server | Express (serves the static interface), Socket.io (real-time events) |
| Client | HTML, CSS, vanilla JavaScript, Socket.io client |
| Container | Docker (`node:22-alpine`) |
| Hosting | Render web service with auto-deploy from GitHub |

## Architecture

```
   Browser A                                  Browser B
  (HTML, CSS, JS)                            (HTML, CSS, JS)
        |                                          |
        |          Socket.io over WebSocket        |
        |      (falls back to HTTP long-polling)   |
        v                                          v
 +---------------------------------------------------+
 |              Node.js server  (server.js)          |
 |                                                   |
 |   Express     serves the static UI from /public   |
 |   Socket.io   receives and broadcasts events      |
 |   users Map   socket.id  ->  { name, room }       |
 +---------------------------------------------------+
```

The server is the single source of truth for who is in which room. It keeps an in-memory `Map` from each connection's `socket.id` to that user's name and room. Each user's socket also joins a Socket.io room named after the chat room, so a broadcast to that room reaches only its members.

## How It Works

### Socket events

| Direction | Event | Payload | Purpose |
|---|---|---|---|
| Client to server | `join` | `{ name, room }` | Ask to join a room |
| Client to server | `message` | `text` | Send a chat message |
| Client to server | `typing` | `true` or `false` | Start or stop typing |
| Server to client | `joined` | `{ name, room }` | Join accepted, with the cleaned name and room |
| Server to client | `join-error` | `text` | Join rejected (missing or duplicate name) |
| Server to client | `message` | `{ name, text, time }` | New message in the room |
| Server to client | `typing` | `{ name, isTyping }` | Someone started or stopped typing |
| Server to client | `users` | `[names]` | Updated list of online users |
| Server to client | `system` | `text` | Join and leave notices |

### Rooms
When a user joins, the server validates the name and room, rejects duplicate names, stores the user and adds their socket to a Socket.io room. Every broadcast is sent with `io.to(room)` or `socket.to(room)`, so events never leak between rooms.

### Typing indicator
The client sends `typing: true` on the first keystroke and `typing: false` after 1.5 seconds without input. This technique is called debouncing: a long message costs two events instead of one per key. The indicator is also cleared when a message is sent or when the user disconnects.

### Presence and disconnects
Whenever someone joins or leaves, the server sends the complete user list to the room instead of small "add" or "remove" updates, so clients can never drift out of sync. Leaving is detected in two ways:

1. The page sends an explicit disconnect on `pagehide` when a tab is closed.
2. A heartbeat (`pingInterval` 10 s, `pingTimeout` 5 s) catches connections that drop silently, such as a phone losing signal.

## Project Structure

```
chat-room/
├── public/
│   ├── index.html        Markup for the join screen and chat view
│   ├── style.css         Layout, chat interface and component styles
│   ├── background.css    Animated orbital background
│   └── script.js         Client-side Socket.io logic and rendering
├── server.js             Express and Socket.io server
├── Dockerfile            Production container image
├── .dockerignore
├── .gitignore
├── package.json
└── package-lock.json
```

## Getting Started

### Prerequisites
- Node.js 18 or later (22 recommended)
- npm
- Git
- Docker (optional, for running in a container)

### Run locally

```bash
git clone https://github.com/Prakash-code-k/chat-room.git
cd chat-room
npm install
node server.js
```

Open `http://localhost:3000` in two browser tabs, join the same room in both and start chatting.

### Run with Docker

```bash
docker build -t chat-room .
docker run -p 3000:3000 chat-room
```

## Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port the server listens on. Render sets this automatically. |

The heartbeat timing is set in `server.js`:

```js
const io = new Server(server, {
  pingInterval: 10000,
  pingTimeout: 5000,
});
```

## Deployment

The app is deployed on Render as a Docker web service:

1. Push the repository to GitHub.
2. On Render, create a new **Web Service** and connect the repository.
3. Render detects the `Dockerfile` automatically. Choose the **Free** instance type and a region.
4. Deploy. Every push to `main` triggers an automatic redeploy, and any earlier version can be restored with one-click rollback.

The same Docker image runs anywhere containers are supported, including AWS, Azure, Google Cloud and any Linux server.

## Limitations

- **In-memory state:** the online list resets when the server restarts, and messages are not stored.
- **Single instance:** running several server instances would need a shared adapter, such as the Socket.io Redis adapter, so that all instances see the same rooms.
- **Cold starts:** on the free tier, the server sleeps when idle and takes a moment to wake up.
- **No authentication:** names are claimed per room and are not tied to accounts.

## Roadmap

- [ ] Persistent message history (MongoDB or PostgreSQL)
- [ ] Redis adapter for horizontal scaling
- [ ] List of active rooms on the join screen
- [ ] Private messages
- [ ] Message reactions
- [ ] User accounts and authentication

## Author

**Prakash Kumar**
B.Tech Computer Science and Engineering

GitHub: [Prakash-code-k](https://github.com/Prakash-code-k)
