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
      "1005167": { uid: "1005167", name: "mamesabit fikadu12", coins: 595999753, points: 12500, commissionVault: 0, vip: 5, role: "owner", bag: ["Golden Crown Frame", "Royal Supercar"], equippedFrame: "Golden Crown Frame", loan: 0, agencyId: "AG-1001" },
      "1502782": { uid: "1502782", name: "Admin_ET", coins: 595999753, points: 5000, commissionVault: 0, vip: 5, role: "owner", bag: [], equippedFrame: "", loan: 0, agencyId: "AG-1002" }
    },
    recharges: [],
    cashouts: [],
    moments: [
      { id: 1, uid: "1005167", name: "mamesabit fikadu12", text: "Welcome to Voice Chat ET Global Edition! Join any 30-seat party room and talk live! 🇪🇹🌍🎙️", likes: 48, time: "Just now" }
    ],
    dms: []
  };
}
let db = loadDB();
function saveDB() {
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); } catch (e) {}
}

const rooms = {
  "room_101": { id: "room_101", name: "MAME VIP Party & Music", host: "MAME (Ethiopia)", tag: "PARTY", seats: {} },
  "room_102": { id: "room_102", name: "ABDI ROOM & Global Chat", host: "ABDI (Ethiopia)", tag: "CHATTING", seats: {} },
  "room_103": { id: "room_103", name: "Diaspora Friends & Games", host: "Selena_ET (USA)", tag: "FRIENDS", seats: {} }
};

// ZegoCloud Token Generator (AppID: 617639146)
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
  const buf = Buffer.alloc(8); buf.writeBigInt64BE(BigInt(expire));
  const ivLen = Buffer.alloc(2); ivLen.writeUInt16BE(iv.length);
  const encLen = Buffer.alloc(2); encLen.writeUInt16BE(enc.length);
  const token = "04" + Buffer.concat([buf, ivLen, iv, encLen, enc]).toString("base64");
  res.json({ ok: true, token });
});

app.post("/api/user/sync", (req, res) => {
  const { uid, name } = req.body || {};
  if (!uid) return res.json({ ok: false });
  if (!db.users[uid]) {
    db.users[uid] = { uid, name: name || "Member_" + uid.slice(-4), coins: 5000, points: 0, commissionVault: 0, vip: 0, role: "user", bag: [], equippedFrame: "", loan: 0, agencyId: "" };
    saveDB();
  } else if (name && db.users[uid].name !== name) {
    db.users[uid].name = name;
    saveDB();
  }
  const userDms = db.dms.filter(m => m.toUid === uid || m.fromUid === uid).slice(-30);
  res.json({ ok: true, user: db.users[uid], moments: db.moments, dms: userDms, rooms: Object.values(rooms), recharges: (uid === "1005167" || uid === "1502782") ? db.recharges.slice(-20) : [] });
});

app.post("/api/recharge/submit", (req, res) => {
  const { uid, name, method, coins, txRef } = req.body || {};
  if (!uid || !txRef || Number(coins) <= 0) return res.json({ ok: false, msg: "Please enter package and payment transaction ID." });
  const rec = { id: Date.now(), uid, name, method, coins: Number(coins), txRef, status: "Pending", time: new Date().toLocaleString() };
  db.recharges.unshift(rec);
  saveDB();
  res.json({ ok: true, msg: `Recharge order for ${Number(coins).toLocaleString()} Coins via ${method} submitted! Ref: ${txRef}` });
});

app.post("/api/coins/transfer", (req, res) => {
  const { fromUid, toUid, amount } = req.body || {};
  const amt = Number(amount || 0);
  if (!fromUid || !toUid || amt <= 0) return res.json({ ok: false, msg: "Please enter a valid User ID and coin amount." });
  const sender = db.users[fromUid];
  if (!sender || sender.coins < amt) return res.json({ ok: false, msg: "Insufficient Coins Balance." });
  if (!db.users[toUid]) {
    db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, commissionVault: 0, vip: 0, role: "user", bag: [], equippedFrame: "", loan: 0, agencyId: "" };
  }
  sender.coins -= amt;
  db.users[toUid].coins += amt;
  saveDB();
  io.emit("balance_update", { uid: fromUid, coins: sender.coins, points: sender.points, commissionVault: sender.commissionVault || 0 });
  io.emit("balance_update", { uid: toUid, coins: db.users[toUid].coins, points: db.users[toUid].points, notice: `🎁 You received ${amt.toLocaleString()} Coins from ID: ${fromUid}!` });
  res.json({ ok: true, coins: sender.coins });
});

app.post("/api/store/buy", (req, res) => {
  const { uid, item, cost } = req.body || {};
  const u = db.users[uid];
  const price = Number(cost || 0);
  if (!u || u.coins < price) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  u.coins -= price;
  if (!u.bag) u.bag = [];
  if (!u.bag.includes(item)) u.bag.push(item);
  u.equippedFrame = item;
  // Credit 3% Owner Commission Vault
  const comm = Math.floor(price * 0.03);
  if (db.users["1005167"]) db.users["1005167"].commissionVault = (db.users["1005167"].commissionVault || 0) + comm;
  saveDB();
  res.json({ ok: true, user: u });
});

app.post("/api/loan/take", (req, res) => {
  const { uid, amount } = req.body || {};
  const u = db.users[uid];
  const amt = Number(amount || 0);
  if (!u || amt <= 0 || amt > 50000) return res.json({ ok: false, msg: "Loan limit is 50,000 Coins." });
  if ((u.loan || 0) > 0) return res.json({ ok: false, msg: "Please repay your existing coin loan first." });
  u.loan = amt;
  u.coins += amt;
  saveDB();
  res.json({ ok: true, user: u });
});

app.post("/api/cashout", (req, res) => {
  const { uid, method, account, points } = req.body || {};
  const u = db.users[uid];
  const pts = Number(points || 0);
  if (!u || pts < 10000 || u.points < pts) return res.json({ ok: false, msg: "Minimum cashout is 10,000 Points." });
  u.points -= pts;
  db.cashouts.unshift({ id: Date.now(), uid, method, account, points: pts, status: "Pending", time: new Date().toLocaleString() });
  saveDB();
  res.json({ ok: true, user: u, msg: `Cashout request of ${pts.toLocaleString()} Points via ${method} (${account}) submitted!` });
});

app.post("/api/dm/send", (req, res) => {
  const { fromUid, fromName, toUid, text } = req.body || {};
  if (!fromUid || !toUid || !text) return res.json({ ok: false, msg: "Please enter recipient ID and message." });
  const msg = { id: Date.now(), fromUid, fromName, toUid, text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
  db.dms.push(msg);
  if (db.dms.length > 200) db.dms.shift();
  saveDB();
  io.emit("dm_new", msg);
  res.json({ ok: true, msg });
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

app.post("/api/room/create", (req, res) => {
  const { uid, hostName, roomName, tag } = req.body || {};
  if (!roomName) return res.json({ ok: false });
  const id = "room_" + uid;
  rooms[id] = { id, name: roomName, host: hostName, tag: tag || "PARTY", seats: {} };
  io.emit("rooms_list_update", Object.values(rooms));
  res.json({ ok: true, room: rooms[id] });
});

io.on("connection", (socket) => {
  socket.on("join_room", ({ roomId, user }) => {
    socket.join(roomId);
    socket.data = { roomId, user };
    if (rooms[roomId]) io.to(roomId).emit("room_state", rooms[roomId]);
  });

  socket.on("take_seat", ({ roomId, seatNum, user }) => {
    const r = rooms[roomId];
    if (!r) return;
    Object.keys(r.seats).forEach(k => { if (r.seats[k].uid === user.uid) delete r.seats[k]; });
    if (seatNum > 0) r.seats[seatNum] = { uid: user.uid, name: user.name, gifts: 0, frame: user.equippedFrame || "" };
    io.to(roomId).emit("room_state", r);
  });

  socket.on("room_chat", ({ roomId, name, text }) => {
    io.to(roomId).emit("room_msg", { name, text, type: "chat" });
  });

  socket.on("send_gift", ({ roomId, fromUid, fromName, seatNum, giftName, cost }) => {
    const sender = db.users[fromUid];
    if (!sender || sender.coins < cost) return;
    sender.coins -= cost;

    // 3% Owner Commission Vault + 97% Host Points
    const comm = Math.floor(cost * 0.03);
    const hostShare = cost - comm;
    if (db.users["1005167"]) {
      db.users["1005167"].commissionVault = (db.users["1005167"].commissionVault || 0) + comm;
      io.emit("balance_update", { uid: "1005167", coins: db.users["1005167"].coins, points: db.users["1005167"].points, commissionVault: db.users["1005167"].commissionVault });
    }

    const r = rooms[roomId];
    if (r && r.seats[seatNum]) {
      r.seats[seatNum].gifts += cost;
      const rec = db.users[r.seats[seatNum].uid];
      if (rec) {
        rec.points += hostShare;
        io.emit("balance_update", { uid: rec.uid, coins: rec.coins, points: rec.points, commissionVault: rec.commissionVault || 0 });
      }
    }
    saveDB();
    socket.emit("balance_update", { uid: fromUid, coins: sender.coins, points: sender.points, commissionVault: sender.commissionVault || 0 });
    if (r) io.to(roomId).emit("room_state", r);
    io.to(roomId).emit("room_msg", { name: fromName, text: `🎁 Sent ${giftName} (${cost.toLocaleString()} Coins) to Seat ${seatNum}!`, type: "gift" });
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
server.listen(PORT, () => console.log("Voice Chat ET Global Payment & Voice Server running on port", PORT));
