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
      "1005167": {
        uid: "1005167", name: "mamesabit fikadu12", coins: 595999753, points: 16813,
        commissionVault: 0, vip: 5, vipExpire: Date.now() + 30 * 86400000, role: "owner",
        bag: [
          { name: "Golden Crown Frame", type: "Frame", expire: Date.now() + 30 * 86400000 },
          { name: "Royal Supercar Entry", type: "Entry", expire: Date.now() + 30 * 86400000 },
          { name: "DreamyNest Theme", type: "Theme", expire: Date.now() + 30 * 86400000 }
        ],
        equippedFrame: "Golden Crown Frame", equippedTheme: "DreamyNest Theme",
        badges: ["Gold Agent", "1st Anniv.", "Anniv. Agency", "Rising Star", "Royal Gallop"],
        loan: 0, tasks: {}, lastTaskReset: Date.now()
      },
      "1502782": {
        uid: "1502782", name: "Admin_ET", coins: 595999753, points: 5000,
        commissionVault: 0, vip: 5, vipExpire: Date.now() + 30 * 86400000, role: "owner",
        bag: [], equippedFrame: "", equippedTheme: "", badges: ["Gold Agent"],
        loan: 0, tasks: {}, lastTaskReset: Date.now()
      }
    },
    recharges: [],
    cashouts: [],
    moments: [
      {
        id: 1, uid: "1005167", name: "mamesabit fikadu12",
        text: "Welcome to Voice Chat ET Global Edition! Enjoy 30-Seat Live Voice, Animated Jabanaa & Lion Gifts, and 130+ Games! ☕🐱🦁🇪🇹",
        likedBy: ["1005167"], comments: [{ uid: "1502782", name: "Admin_ET", text: "Amazing platform! Welcome everyone!" }],
        shares: 12, time: new Date().toLocaleString()
      }
    ],
    dms: []
  };
}
let db = loadDB();
function saveDB() {
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); } catch (e) {}
}

function creditOwnerCommission(amount) {
  const comm = Math.floor(Number(amount || 0) * 0.03);
  if (comm > 0 && db.users["1005167"]) {
    db.users["1005167"].commissionVault = (db.users["1005167"].commissionVault || 0) + comm;
    io.emit("balance_update", {
      uid: "1005167",
      coins: db.users["1005167"].coins,
      points: db.users["1005167"].points,
      commissionVault: db.users["1005167"].commissionVault
    });
  }
  return comm;
}

const rooms = {
  "room_101": { id: "room_101", name: "MAME VIP Party & Coffee Lounge", host: "MAME (Ethiopia)", tag: "PARTY", seats: {} },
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
    db.users[uid] = {
      uid, name: name || "Member_" + uid.slice(-4), coins: 5000, points: 0,
      commissionVault: 0, vip: 0, vipExpire: 0, role: "user",
      bag: [], equippedFrame: "", equippedTheme: "", badges: ["Star Host"],
      loan: 0, tasks: {}, lastTaskReset: Date.now()
    };
  }
  const u = db.users[uid];
  if (name && u.name !== name) u.name = name;
  // 24-Hour Task Reset Security
  if (!u.lastTaskReset || (Date.now() - u.lastTaskReset) >= 24 * 3600 * 1000) {
    u.tasks = {};
    u.lastTaskReset = Date.now();
  }
  // Remove expired 30-day store items
  if (Array.isArray(u.bag)) {
    u.bag = u.bag.filter(b => !b.expire || b.expire > Date.now());
  }
  saveDB();
  const userDms = db.dms.filter(m => m.toUid === uid || m.fromUid === uid).slice(-40);
  res.json({ ok: true, user: u, moments: db.moments, dms: userDms, rooms: Object.values(rooms) });
});

// Task Progress & 24-Hour Strict Security Claim
app.post("/api/task/action", (req, res) => {
  const { uid, taskId, action, reward, type } = req.body || {};
  const u = db.users[uid];
  if (!u) return res.json({ ok: false, msg: "User not found." });
  if (!u.tasks) u.tasks = {};
  if (!u.tasks[taskId]) u.tasks[taskId] = { done: false, claimed: false };

  if (action === "complete") {
    u.tasks[taskId].done = true;
    saveDB();
    return res.json({ ok: true, user: u });
  }
  if (action === "claim") {
    if (!u.tasks[taskId].done) {
      return res.json({ ok: false, msg: "Security Alert: You must complete this task within 24 hours before claiming!" });
    }
    if (u.tasks[taskId].claimed) {
      return res.json({ ok: false, msg: "Already claimed today! Resets after 24 hours." });
    }
    u.tasks[taskId].claimed = true;
    const val = Number(reward || 0);
    if (type === "points") u.points += val;
    else u.coins += val;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Claimed +${val.toLocaleString()} ${type === 'points' ? 'Points' : 'Coins'}!` });
  }
  res.json({ ok: false });
});

// VIP Club 30-Day Purchase
app.post("/api/vip/buy", (req, res) => {
  const { uid, level, cost } = req.body || {};
  const u = db.users[uid];
  const price = Number(cost || 0);
  if (!u || u.coins < price) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  u.coins -= price;
  u.vip = Number(level);
  u.vipExpire = Date.now() + 30 * 86400000;
  creditOwnerCommission(price);
  saveDB();
  res.json({ ok: true, user: u, msg: `VIP ${level} activated for 30 Days!` });
});

// Store 30-Day Purchase & Equip
app.post("/api/store/buy", (req, res) => {
  const { uid, item, category, cost } = req.body || {};
  const u = db.users[uid];
  const price = Number(cost || 0);
  if (!u || u.coins < price) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  u.coins -= price;
  if (!u.bag) u.bag = [];
  const existing = u.bag.find(b => b.name === item);
  if (existing) existing.expire = Date.now() + 30 * 86400000;
  else u.bag.push({ name: item, type: category || "Frame", expire: Date.now() + 30 * 86400000 });
  if (category === "Theme") u.equippedTheme = item;
  else u.equippedFrame = item;
  creditOwnerCommission(price);
  saveDB();
  res.json({ ok: true, user: u, msg: `${item} purchased for 30 Days & Equipped!` });
});

// Recharge Submit
app.post("/api/recharge/submit", (req, res) => {
  const { uid, name, method, coins, txRef } = req.body || {};
  if (!uid || !txRef || Number(coins) <= 0) return res.json({ ok: false, msg: "Please select package and enter Transaction ID." });
  db.recharges.unshift({ id: Date.now(), uid, name, method, coins: Number(coins), txRef, status: "Pending", time: new Date().toLocaleString() });
  saveDB();
  res.json({ ok: true, msg: `Recharge order for ${Number(coins).toLocaleString()} Coins via ${method} submitted! Ref: ${txRef}` });
});

// Coin Seller Transfer
app.post("/api/coins/transfer", (req, res) => {
  const { fromUid, toUid, amount } = req.body || {};
  const amt = Number(amount || 0);
  if (!fromUid || !toUid || amt <= 0) return res.json({ ok: false, msg: "Enter valid User ID and Coin amount." });
  const sender = db.users[fromUid];
  if (!sender || sender.coins < amt) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  if (!db.users[toUid]) {
    db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, commissionVault: 0, vip: 0, vipExpire: 0, role: "user", bag: [], equippedFrame: "", equippedTheme: "", badges: [], loan: 0, tasks: {}, lastTaskReset: Date.now() };
  }
  sender.coins -= amt;
  db.users[toUid].coins += amt;
  saveDB();
  io.emit("balance_update", { uid: fromUid, coins: sender.coins, points: sender.points, commissionVault: sender.commissionVault || 0 });
  io.emit("balance_update", { uid: toUid, coins: db.users[toUid].coins, points: db.users[toUid].points, notice: `🎁 You received ${amt.toLocaleString()} Coins from ID: ${fromUid}!` });
  res.json({ ok: true, coins: sender.coins, msg: `Successfully transferred ${amt.toLocaleString()} Coins to ID: ${toUid}!` });
});

// Points: Cash out, Exchange to Coins, or Transfer (with 3% Owner Commission)
app.post("/api/points/action", (req, res) => {
  const { uid, mode, points, method, account, toUid } = req.body || {};
  const u = db.users[uid];
  const pts = Number(points || 0);
  if (!u || pts < 10000 || u.points < pts) return res.json({ ok: false, msg: "Minimum amount is 10,000 Points (or insufficient Points)." });

  const comm = creditOwnerCommission(pts);
  const netPts = pts - comm;

  if (mode === "cashout") {
    if (!account) return res.json({ ok: false, msg: "Please enter your account number or wallet address." });
    u.points -= pts;
    db.cashouts.unshift({ id: Date.now(), uid, method, account, grossPoints: pts, netPoints: netPts, ownerComm: comm, status: "Pending", time: new Date().toLocaleString() });
    saveDB();
    return res.json({ ok: true, user: u, msg: `Cashout submitted! Net payout: ${netPts.toLocaleString()} Pts (3% platform fee: ${comm.toLocaleString()} Pts) via ${method}.` });
  }
  if (mode === "exchange") {
    u.points -= pts;
    const coinsAdded = Math.floor(netPts * 0.9);
    u.coins += coinsAdded;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Exchanged ${pts.toLocaleString()} Points into +${coinsAdded.toLocaleString()} Coins!` });
  }
  if (mode === "transfer") {
    if (!toUid || !db.users[toUid]) return res.json({ ok: false, msg: "Target User ID not found." });
    u.points -= pts;
    db.users[toUid].points += netPts;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Transferred ${netPts.toLocaleString()} Points to ID: ${toUid} (3% fee: ${comm.toLocaleString()}).` });
  }
  res.json({ ok: false });
});

// Coin Loan
app.post("/api/loan/take", (req, res) => {
  const { uid, amount } = req.body || {};
  const u = db.users[uid];
  const amt = Number(amount || 0);
  if (!u || amt <= 0 || amt > 50000) return res.json({ ok: false, msg: "Loan limit is 50,000 Coins." });
  if ((u.loan || 0) > 0) return res.json({ ok: false, msg: "Please repay your active loan first." });
  u.loan = amt;
  u.coins += amt;
  saveDB();
  res.json({ ok: true, user: u, msg: `Loan of +${amt.toLocaleString()} Coins added!` });
});

// Moments: Post, Single Like per User, Unlimited Comments & Shares
app.post("/api/moment/post", (req, res) => {
  const { uid, name, text, img } = req.body || {};
  if (!text && !img) return res.json({ ok: false });
  db.moments.unshift({
    id: Date.now(), uid, name, text: text || "", img: img || "",
    likedBy: [], comments: [], shares: 0, time: new Date().toLocaleString()
  });
  if (db.moments.length > 60) db.moments.pop();
  saveDB();
  io.emit("moments_update", db.moments);
  res.json({ ok: true });
});

app.post("/api/moment/interact", (req, res) => {
  const { momentId, uid, name, action, commentText } = req.body || {};
  const m = db.moments.find(x => x.id === Number(momentId));
  if (!m) return res.json({ ok: false });
  if (action === "like") {
    if (!m.likedBy) m.likedBy = [];
    if (m.likedBy.includes(uid)) {
      return res.json({ ok: false, msg: "You already liked this post (1 Like per user)." });
    }
    m.likedBy.push(uid);
  } else if (action === "comment" && commentText) {
    if (!m.comments) m.comments = [];
    m.comments.push({ uid, name, text: commentText, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  } else if (action === "share") {
    m.shares = (m.shares || 0) + 1;
  }
  saveDB();
  io.emit("moments_update", db.moments);
  res.json({ ok: true });
});

// Direct Message (Only Name & Message Data)
app.post("/api/dm/send", (req, res) => {
  const { fromUid, fromName, toUid, text } = req.body || {};
  if (!fromUid || !toUid || !text) return res.json({ ok: false, msg: "Enter recipient User ID and message." });
  const msg = { id: Date.now(), fromUid, fromName, toUid, text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
  db.dms.push(msg);
  if (db.dms.length > 250) db.dms.shift();
  saveDB();
  io.emit("dm_new", msg);
  res.json({ ok: true, msg });
});

// Create Room
app.post("/api/room/create", (req, res) => {
  const { uid, hostName, roomName, tag } = req.body || {};
  if (!roomName) return res.json({ ok: false });
  const id = "room_" + uid;
  rooms[id] = { id, name: roomName, host: hostName, tag: tag || "PARTY", seats: {} };
  io.emit("rooms_list_update", Object.values(rooms));
  res.json({ ok: true, room: rooms[id] });
});

// Real-Time WebSocket Room Engine (30 Seats + Animated Gifts + 3% Commission)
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

  socket.on("send_gift", ({ roomId, fromUid, fromName, seatNum, giftName, giftIcon, giftAnim, cost }) => {
    const sender = db.users[fromUid];
    if (!sender || sender.coins < cost) return;
    sender.coins -= cost;

    const comm = creditOwnerCommission(cost);
    const hostShare = cost - comm;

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
    io.to(roomId).emit("room_gift_anim", { fromName, seatNum, giftName, giftIcon, giftAnim, cost });
    io.to(roomId).emit("room_msg", { name: fromName, text: `${giftIcon} Sent ${giftName} (${cost.toLocaleString()} Coins) to Seat ${seatNum}!`, type: "gift" });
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
server.listen(PORT, () => console.log("Voice Chat ET Hala-Grade Server running on port", PORT));
