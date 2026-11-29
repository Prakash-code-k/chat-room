const socket = io();
const $ = (id) => document.getElementById(id);

const joinForm = $("join");
const joinError = $("joinError");
const chat = $("chat");
const form = $("form");
const input = $("input");
const messages = $("messages");

const BASE_TITLE = "Chat Room";
const HUES = [0, 25, 45, 140, 170, 195, 220, 260, 290, 320];
let myName = "";
let unread = 0;
let last = { name: null, time: 0 };

function hashOf(str) {
  let h = 0;
  for (const ch of str) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}

function hueFor(name) {
  return HUES[hashOf(name) % HUES.length];
}

function colorFor(name) {
  return `hsl(${hueFor(name)} 85% 70%)`;
}

function makePlanet(name, online = false) {
  const h = hashOf(name);
  const hue = hueFor(name);
  const el = document.createElement("div");
  el.className = "planet " + ((h >>> 5) % 3 === 0 ? "mooned" : "ringed") + (online ? " online" : "");
  el.style.setProperty("--c1", `hsl(${hue} 85% 70%)`);
  el.style.setProperty("--c2", `hsl(${(hue + 30) % 360} 70% 30%)`);
  el.style.setProperty("--tilt", `${((h >>> 8) % 70) - 35}deg`);
  el.title = name;
  return el;
}

function formatTime(time) {
  return new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function append(el, force = false) {
  const nearBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 80;
  messages.appendChild(el);
  if (nearBottom || force) messages.scrollTop = messages.scrollHeight;
}

joinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  joinError.textContent = "";
  socket.emit("join", { name: $("name").value.trim(), room: $("room").value.trim() });
});

socket.on("join-error", (msg) => {
  joinError.textContent = msg;
  joinForm.classList.remove("shake");
  void joinForm.offsetWidth;
  joinForm.classList.add("shake");
});

socket.on("joined", (data) => {
  const name = typeof data === "string" ? data : data.name;
  const room = (typeof data === "object" && data.room) || $("room").value.trim().toLowerCase();
  myName = name;
  joinForm.style.display = "none";
  chat.classList.add("active");
  document.body.classList.add("in-chat");
  $("roomName").textContent = "#" + room;
  $("roomTitle").textContent = "#" + room;
  input.focus();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!input.value.trim()) return;
  socket.emit("message", input.value);
  input.value = "";
  stopTyping();
});

socket.on("message", ({ name, text, time }) => {
  typers.delete(name);
  renderTyping();

  const mine = name === myName;
  const grouped = last.name === name && time - last.time < 2 * 60 * 1000;
  last = { name, time };

  const row = document.createElement("div");
  row.className = "msg-row" + (mine ? " me" : "") + (grouped ? " grouped" : "");

  if (!mine) {
    if (grouped) {
      const spacer = document.createElement("div");
      spacer.className = "planet-spacer";
      row.appendChild(spacer);
    } else {
      row.appendChild(makePlanet(name));
    }
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  if (!grouped) {
    const meta = document.createElement("div");
    meta.className = "meta";
    if (!mine) {
      const who = document.createElement("b");
      who.textContent = name;
      who.style.color = colorFor(name);
      meta.appendChild(who);
    }
    meta.append(formatTime(time));
    bubble.appendChild(meta);
  }

  const body = document.createElement("div");
  body.textContent = text;
  bubble.appendChild(body);

  row.appendChild(bubble);
  append(row, mine);

  if (!mine && document.hidden) {
    unread++;
    document.title = `(${unread}) ${BASE_TITLE}`;
  }
});

socket.on("system", (text) => {
  last = { name: null, time: 0 };
  const div = document.createElement("div");
  div.className = "system";
  div.textContent = text;
  append(div);
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    unread = 0;
    document.title = BASE_TITLE;
  }
});

socket.on("users", (list) => {
  $("users").replaceChildren(
    ...list.map((name) => {
      const li = document.createElement("li");
      li.className = "user";
      const label = document.createElement("span");
      label.textContent = name;
      li.append(makePlanet(name, true), label);
      if (name === myName) {
        const you = document.createElement("span");
        you.className = "you";
        you.textContent = "(you)";
        li.appendChild(you);
      }
      return li;
    })
  );
  $("onlineCount").textContent = `${list.length} online`;
});

let typingTimer = null;
let isTyping = false;

function stopTyping() {
  clearTimeout(typingTimer);
  if (isTyping) {
    isTyping = false;
    socket.emit("typing", false);
  }
}

input.addEventListener("input", () => {
  if (!isTyping) {
    isTyping = true;
    socket.emit("typing", true);
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(stopTyping, 1500);
});

const typers = new Set();

function renderTyping() {
  const names = [...typers];
  $("typing").classList.toggle("active", names.length > 0);
  $("typingText").textContent =
    names.length === 1 ? `${names[0]} is typing` :
    names.length > 1 ? `${names.join(", ")} are typing` : "";
}

socket.on("typing", ({ name, isTyping }) => {
  if (isTyping) typers.add(name);
  else typers.delete(name);
  renderTyping();
});

window.addEventListener("pagehide", () => {
  socket.disconnect();
});