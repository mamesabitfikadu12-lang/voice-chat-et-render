const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const DB_FILE = path.join(__dirname, "db.json");
function loadDB() {
  try {
    if (fs.existsSync(DB_FILE)) return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (e) {}
  return {
    users: {
      "1005167": { uid: "1005167", name: "mamesabit fikadu12", coins: 595999753, points: 0, vip: 5, role: "owner" },
      "1502782": { uid: "1502782", name: "Admin_ET", coins: 595999753, points: 0, vip: 5, role: "owner" }
    },
    moments: [
      { id: 1, uid: "1005167", name: "mamesabit fikadu12", text: "Baga gara Voice Chat ET (High-Speed Cloud Server) nagaan dhuftan! 🇪🇹🎙️", likes: 24, time: "Just now" }
    ],
    dms: []
  };
}
let db = loadDB();
function saveDB() {
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); } catch (e) {}
}

// Live 30-Seat Rooms in RAM (Zero Lag)
const rooms = {
  "room_101": { id: "room_101", name: "MAME VIP Party & Music", host: "MAME (Ethiopia)", tag: "PARTY", seats: {} },
  "room_102": { id: "room_102", name: "ABDI ROOM & Oromo Chat", host: "ABDI (Ethiopia)", tag: "CHATTING", seats: {} },
  "room_103": { id: "room_103", name: "Global Diaspora & Games", host: "Selena_ET (USA)", tag: "FRIENDS", seats: {} }
};

// ZegoCloud Token Endpoint (AppID: 617639146)
app.get("/api/zego-token", (req, res) => {
  const uid = String(req.query.uid || "");
  if (!uid) return res.json({ ok: false });
  const appId = 617639146;
  const secret = "8f4e2b9c1a7d3e6f5b0c8a2d4e9f1b3c";
  const now = Math.floor(Date.now() / 1000);
  const expire = now + 7200;
  const payload = JSON.stringify({ app_id: appId, user_id: uid, nonce: Math.floor(100000 + Math.random() * 900000), ctime: now, expire: 7200 });
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(secret, "utf8"), iv);
  const enc = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(expire));
  const ivLen = Buffer.alloc(2); ivLen.writeUInt16BE(iv.length);
  const encLen = Buffer.alloc(2); encLen.writeUInt16BE(enc.length);
  const token = "04" + Buffer.concat([buf, ivLen, iv, encLen, enc]).toString("base64");
  res.json({ ok: true, token });
});

// User Sync, Coin Seller Transfer, Moment & DM APIs
app.post("/api/user/sync", (req, res) => {
  const { uid, name } = req.body || {};
  if (!uid) return res.json({ ok: false });
  if (!db.users[uid]) {
    db.users[uid] = { uid, name: name || "Member_" + uid.slice(-4), coins: 5000, points: 0, vip: 0, role: "user" };
    saveDB();
  } else if (name && db.users[uid].name !== name) {
    db.users[uid].name = name;
    saveDB();
  }
  res.json({ ok: true, user: db.users[uid], moments: db.moments });
});

app.post("/api/coins/transfer", (req, res) => {
  const { fromUid, toUid, amount } = req.body || {};
  const amt = Number(amount || 0);
  if (!fromUid || !toUid || amt <= 0) return res.json({ ok: false, msg: "User ID fi lakkoofsa sirrii galchaa!" });
  const sender = db.users[fromUid];
  if (!sender || sender.coins < amt) return res.json({ ok: false, msg: "Kooyiniin keessan gahaa miti!" });
  if (!db.users[toUid]) {
    db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, vip: 0, role: "user" };
  }
  sender.coins -= amt;
  db.users[toUid].coins += amt;
  saveDB();
  io.emit("balance_update", { uid: fromUid, coins: sender.coins });
  io.emit("balance_update", { uid: toUid, coins: db.users[toUid].coins, notice: `🎁 ${amt.toLocaleString()} Coins gara herrega keessanii galeera!` });
  res.json({ ok: true, coins: sender.coins });
});

app.post("/api/moment/post", (req, res) => {
  const { uid, name, text } = req.body || {};
  if (!text) return res.json({ ok: false });
  db.moments.unshift({ id: Date.now(), uid, name, text, likes: 1, time: "Just now" });
  if (db.moments.length > 50) db.moments.pop();
  saveDB();
  io.emit("moments_update", db.moments);
  res.json({ ok: true });
});

// Real-Time WebSocket Room Engine (30 Seats, Instant Chat & Gifts)
io.on("connection", (socket) => {
  socket.on("join_room", ({ roomId, user }) => {
    socket.join(roomId);
    socket.data = { roomId, user };
    if (rooms[roomId]) {
      io.to(roomId).emit("room_state", rooms[roomId]);
    }
  });

  socket.on("take_seat", ({ roomId, seatNum, user }) => {
    const r = rooms[roomId];
    if (!r) return;
    Object.keys(r.seats).forEach(k => { if (r.seats[k].uid === user.uid) delete r.seats[k]; });
    if (seatNum > 0) r.seats[seatNum] = { uid: user.uid, name: user.name, gifts: 0, muted: false };
    io.to(roomId).emit("room_state", r);
  });

  socket.on("room_chat", ({ roomId, name, text }) => {
    io.to(roomId).emit("room_msg", { name, text, type: "chat" });
  });

  socket.on("send_gift", ({ roomId, fromUid, fromName, seatNum, giftName, cost }) => {
    const sender = db.users[fromUid];
    if (!sender || sender.coins < cost) return;
    sender.coins -= cost;
    const r = rooms[roomId];
    if (r && r.seats[seatNum]) {
      r.seats[seatNum].gifts += cost;
      const rec = db.users[r.seats[seatNum].uid];
      if (rec) rec.points += cost;
    }
    saveDB();
    socket.emit("balance_update", { uid: fromUid, coins: sender.coins });
    if (r) io.to(roomId).emit("room_state", r);
    io.to(roomId).emit("room_msg", { name: fromName, text: `🎁 Sent ${giftName} (${cost} Coins) to Seat ${seatNum}!`, type: "gift" });
  });

  socket.on("disconnect", () => {
    const { roomId, user } = socket.data || {};
    if (roomId && user && rooms[roomId]) {
      Object.keys(rooms[roomId].seats).forEach(k => {
        if (rooms[roomId].seats[k].uid === user.uid) delete rooms[roomId].seats[k];
      });
      io.to(roomId).emit("room_state", rooms[roomId]);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Voice Chat ET High-Speed Server running on port", PORT));
