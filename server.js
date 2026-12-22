const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json({ limit: "5mb" }));
app.use(express.static(path.join(__dirname, "public")));

const DB_FILE = path.join(__dirname, "db.json");
function loadDB() {
  try {
    if (fs.existsSync(DB_FILE)) return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (e) {}
  return {
    users: {
      "1005167": {
        uid: "1005167", name: "Mohammedsabit", coins: 595999753, points: 16813.744, frozenPoints: 0,
        commissionVault: 0, vip: 5, wealthLv: 59, vipExpire: Date.now() + 30 * 86400000, role: "owner",
        agencyName: "Mosabit Family", agencyId: "3712956", whatsapp: "+251919108311", telegram: "@0919108311",
        bag: [
          { name: "Golden Crown Frame", type: "Frame", expire: Date.now() + 30 * 86400000 },
          { name: "Royal Supercar Entry", type: "Entry", expire: Date.now() + 30 * 86400000 },
          { name: "DreamyNest Theme", type: "Theme", expire: Date.now() + 30 * 86400000 }
        ],
        equippedFrame: "Golden Crown Frame", following: ["1502782"], followers: ["1502782"],
        loan: 0, tasks: {}, lastTaskReset: Date.now(),
        sellerHistory: [], pointHistory: []
      },
      "1502782": {
        uid: "1502782", name: "Admin_ET", coins: 595999753, points: 5000, frozenPoints: 0,
        commissionVault: 0, vip: 5, wealthLv: 45, vipExpire: Date.now() + 30 * 86400000, role: "owner",
        agencyName: "Ethio VIP Agency", agencyId: "3712957", whatsapp: "+251919108311", telegram: "@0919108311",
        bag: [], equippedFrame: "", following: ["1005167"], followers: ["1005167"],
        loan: 0, tasks: {}, lastTaskReset: Date.now(), sellerHistory: [], pointHistory: []
      }
    },
    recharges: [],
    cashouts: [],
    moments: [
      {
        id: 1, uid: "1005167", name: "Mohammedsabit", topic: "#VoiceChatET",
        text: "Welcome to Voice Chat ET Global Edition! Tap the mic button to launch your personal voice room or send animated Jabanaa & Lion gifts! ☕🐱🦁🇪🇹",
        img: "", likedBy: ["1005167"], comments: [{ uid: "1502782", name: "Admin_ET", text: "Welcome everyone!" }],
        shares: 18, time: new Date().toLocaleString()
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
  "room_101": { id: "room_101", ownerUid: "1005167", name: "MAME VIP Party & Coffee Lounge", host: "Mohammedsabit", tag: "PARTY", country: "Ethiopia", seatCount: 30, announcement: "Welcome! Let's create a friendly and safe space together!", lockedSeats: [], seats: {} },
  "room_102": { id: "room_102", name: "ABDI ROOM & Global Chat", host: "ABDI (Ethiopia)", tag: "CHATTING", country: "Ethiopia", seatCount: 30, announcement: "Text Official Coin Seller to buy Coins!", lockedSeats: [], seats: {} },
  "room_103": { id: "room_103", name: "Diaspora Friends & Games", host: "Selena_ET (USA)", tag: "FRIENDS", country: "Global", seatCount: 30, announcement: "Play Money Wheel & Crash Games live!", lockedSeats: [], seats: {} }
};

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
      uid, name: name || "Member_" + uid.slice(-4), coins: 5000, points: 0, frozenPoints: 0,
      commissionVault: 0, vip: 0, wealthLv: 1, vipExpire: 0, role: "user",
      agencyName: "", agencyId: "", whatsapp: "", telegram: "",
      bag: [], equippedFrame: "", following: [], followers: [],
      loan: 0, tasks: {}, lastTaskReset: Date.now(), sellerHistory: [], pointHistory: []
    };
  }
  const u = db.users[uid];
  if (name && u.name !== name) u.name = name;
  if (!u.lastTaskReset || (Date.now() - u.lastTaskReset) >= 24 * 3600 * 1000) {
    u.tasks = {};
    u.lastTaskReset = Date.now();
  }
  if (Array.isArray(u.bag)) u.bag = u.bag.filter(b => !b.expire || b.expire > Date.now());
  saveDB();

  const agencies = Object.values(db.users).filter(x => x.agencyName).map(x => ({
    uid: x.uid, name: x.name, agencyName: x.agencyName, agencyId: x.agencyId, vip: x.vip, whatsapp: x.whatsapp || "+251919108311"
  }));
  const userDms = db.dms.filter(m => m.toUid === uid || m.fromUid === uid).slice(-50);
  res.json({ ok: true, user: u, moments: db.moments, dms: userDms, rooms: Object.values(rooms), agencies });
});

app.get("/api/user/lookup", (req, res) => {
  const target = String(req.query.uid || "").trim();
  if (!target) return res.json({ ok: false, msg: "Enter User ID" });
  const u = db.users[target];
  if (!u) return res.json({ ok: true, found: true, user: { uid: target, name: "Member_" + target.slice(-4), vip: 0, agencyName: "", whatsapp: "+251919108311" } });
  res.json({ ok: true, found: true, user: { uid: u.uid, name: u.name, vip: u.vip || 0, agencyName: u.agencyName || "", whatsapp: u.whatsapp || "+251919108311" } });
});

app.post("/api/social/follow", (req, res) => {
  const { uid, targetUid } = req.body || {};
  const me = db.users[uid];
  if (!me || !targetUid || uid === targetUid) return res.json({ ok: false, msg: "Enter a valid User ID" });
  if (!db.users[targetUid]) {
    db.users[targetUid] = { uid: targetUid, name: "Member_" + targetUid.slice(-4), coins: 0, points: 0, following: [], followers: [] };
  }
  const other = db.users[targetUid];
  if (!me.following) me.following = [];
  if (!other.followers) other.followers = [];
  if (!me.following.includes(targetUid)) me.following.push(targetUid);
  if (!other.followers.includes(uid)) other.followers.push(uid);
  saveDB();
  res.json({ ok: true, user: me, msg: `You are now following ${other.name} (ID: ${targetUid})!` });
});

app.post("/api/task/action", (req, res) => {
  const { uid, taskId, action, reward, type } = req.body || {};
  const u = db.users[uid];
  if (!u) return res.json({ ok: false });
  if (!u.tasks) u.tasks = {};
  if (!u.tasks[taskId]) u.tasks[taskId] = { done: false, claimed: false };

  if (action === "complete") {
    u.tasks[taskId].done = true;
    saveDB();
    return res.json({ ok: true, user: u });
  }
  if (action === "claim") {
    if (!u.tasks[taskId].done) return res.json({ ok: false, msg: "Security Alert: Complete the task within 24 hours before claiming!" });
    if (u.tasks[taskId].claimed) return res.json({ ok: false, msg: "Already claimed today! Resets in 24h." });
    u.tasks[taskId].claimed = true;
    const val = Number(reward || 0);
    if (type === "points") u.points += val;
    else u.coins += val;
    u.wealthLv = (u.wealthLv || 1) + 1;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Claimed +${val.toLocaleString()} ${type === 'points' ? 'Points' : 'Coins'}!` });
  }
  res.json({ ok: false });
});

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
  u.equippedFrame = item;
  creditOwnerCommission(price);
  saveDB();
  res.json({ ok: true, user: u, msg: `${item} purchased for 30 Days & Equipped!` });
});

app.post("/api/recharge/submit", (req, res) => {
  const { uid, name, method, coins, moneyLabel, txRef } = req.body || {};
  if (!uid || !txRef || Number(coins) <= 0) return res.json({ ok: false, msg: "Please select amount and enter Transaction ID / Receipt Reference." });
  const u = db.users[uid];
  db.recharges.unshift({ id: Date.now(), uid, name, method, coins: Number(coins), moneyLabel: moneyLabel || "", txRef, status: "Pending", time: new Date().toLocaleString() });
  if (u) {
    if (!u.sellerHistory) u.sellerHistory = [];
    u.sellerHistory.unshift({ type: "Recharge", coins: Number(coins), detail: `${method} (${moneyLabel || ''}) Ref: ${txRef}`, time: new Date().toLocaleString() });
  }
  saveDB();
  res.json({ ok: true, user: u, msg: `Recharge order for ${Number(coins).toLocaleString()} Coins (${moneyLabel || method}) submitted! Ref: ${txRef}` });
});

app.post("/api/coins/transfer", (req, res) => {
  const { fromUid, toUid, amount, note } = req.body || {};
  const amt = Number(amount || 0);
  if (!fromUid || !toUid || amt <= 0) return res.json({ ok: false, msg: "Enter valid User ID and Coin amount." });
  const sender = db.users[fromUid];
  if (!sender || sender.coins < amt) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  if (!db.users[toUid]) {
    db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, following: [], followers: [], sellerHistory: [], pointHistory: [] };
  }
  sender.coins -= amt;
  db.users[toUid].coins += amt;
  if (!sender.sellerHistory) sender.sellerHistory = [];
  sender.sellerHistory.unshift({ type: "Transfer", coins: amt, detail: `To ID: ${toUid} ${note ? '(' + note + ')' : ''}`, time: new Date().toLocaleString() });
  saveDB();
  io.emit("balance_update", { uid: fromUid, coins: sender.coins, points: sender.points, commissionVault: sender.commissionVault || 0 });
  io.emit("balance_update", { uid: toUid, coins: db.users[toUid].coins, points: db.users[toUid].points, notice: `🎁 You received ${amt.toLocaleString()} Coins from ${sender.name} (ID: ${fromUid})!` });
  res.json({ ok: true, user: sender, msg: `Transferred ${amt.toLocaleString()} Coins to ${db.users[toUid].name} (ID: ${toUid})!` });
});

app.post("/api/points/action", (req, res) => {
  const { uid, mode, points, currency, method, account, toUid } = req.body || {};
  const u = db.users[uid];
  const pts = Number(points || 0);
  if (!u || pts < 100000 || u.points < pts) return res.json({ ok: false, msg: "Minimum amount is 100,000 Points (or insufficient Points Balance)." });

  const comm = creditOwnerCommission(pts);
  const netPts = pts - comm;
  if (!u.pointHistory) u.pointHistory = [];

  if (mode === "cashout") {
    if (!account) return res.json({ ok: false, msg: "Please enter your account number or wallet address." });
    u.points -= pts;
    db.cashouts.unshift({ id: Date.now(), uid, currency, method, account, grossPoints: pts, netPoints: netPts, ownerComm: comm, status: "Pending", time: new Date().toLocaleString() });
    u.pointHistory.unshift({ type: "Cash out", points: pts, detail: `${currency} • ${method} (${account})`, time: new Date().toLocaleString() });
    saveDB();
    return res.json({ ok: true, user: u, msg: `Withdraw submitted! ${pts.toLocaleString()} Pts via ${method} (${currency}). 3% fee (${comm.toLocaleString()} Pts) settled to platform.` });
  }
  if (mode === "exchange") {
    u.points -= pts;
    const coinsAdded = Math.floor(pts * 0.9);
    u.coins += coinsAdded;
    u.pointHistory.unshift({ type: "Exchange", points: pts, detail: `Received +${coinsAdded.toLocaleString()} Coins`, time: new Date().toLocaleString() });
    saveDB();
    return res.json({ ok: true, user: u, msg: `Exchanged ${pts.toLocaleString()} Points into +${coinsAdded.toLocaleString()} Coins!` });
  }
  if (mode === "transfer") {
    if (!toUid) return res.json({ ok: false, msg: "Enter Target User ID and click Check." });
    if (!db.users[toUid]) db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, following: [], followers: [] };
    u.points -= pts;
    db.users[toUid].points += netPts;
    u.pointHistory.unshift({ type: "Transfer", points: pts, detail: `To ID: ${toUid} (Net: ${netPts.toLocaleString()} Pts)`, time: new Date().toLocaleString() });
    saveDB();
    return res.json({ ok: true, user: u, msg: `Transferred ${netPts.toLocaleString()} Points to ${db.users[toUid].name} (ID: ${toUid})!` });
  }
  res.json({ ok: false });
});

app.post("/api/moment/post", (req, res) => {
  const { uid, name, topic, text, img } = req.body || {};
  if (!text && !img) return res.json({ ok: false });
  db.moments.unshift({
    id: Date.now(), uid, name, topic: topic || "#GlobalChat", text: text || "", img: img || "",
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
    if (m.likedBy.includes(uid)) return res.json({ ok: false, msg: "You already liked this post (1 Like per user)." });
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

app.post("/api/dm/send", (req, res) => {
  const { fromUid, fromName, toUid, text, tradeCoins, tradeMoney } = req.body || {};
  if (!fromUid || !toUid || (!text && !tradeCoins)) return res.json({ ok: false, msg: "Enter recipient ID and message." });
  const msg = {
    id: Date.now(), fromUid, fromName, toUid,
    text: text || "", tradeCoins: Number(tradeCoins || 0), tradeMoney: tradeMoney || "",
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  db.dms.push(msg);
  if (db.dms.length > 250) db.dms.shift();
  saveDB();
  io.emit("dm_new", msg);
  res.json({ ok: true, msg });
});

app.post("/api/room/open-personal", (req, res) => {
  const { uid, name, roomName, tag, seatCount, announcement } = req.body || {};
  const id = "room_u_" + uid;
  if (!rooms[id]) {
    rooms[id] = {
      id, ownerUid: uid, name: roomName || `${name}'s Voice Room`, host: name,
      tag: tag || "PARTY", country: "Ethiopia", seatCount: Number(seatCount || 9),
      announcement: announcement || "Welcome to my live voice room!", lockedSeats: [], seats: {}
    };
  } else {
    if (roomName) rooms[id].name = roomName;
    if (tag) rooms[id].tag = tag;
    if (seatCount) rooms[id].seatCount = Number(seatCount);
    if (announcement) rooms[id].announcement = announcement;
  }
  io.emit("rooms_list_update", Object.values(rooms));
  res.json({ ok: true, room: rooms[id] });
});

app.post("/api/room/settings", (req, res) => {
  const { roomId, name, announcement, seatCount, toggleLockSeat } = req.body || {};
  const r = rooms[roomId];
  if (!r) return res.json({ ok: false });
  if (name) r.name = name;
  if (announcement) r.announcement = announcement;
  if (seatCount) r.seatCount = Number(seatCount);
  if (toggleLockSeat) {
    const s = Number(toggleLockSeat);
    if (!r.lockedSeats) r.lockedSeats = [];
    if (r.lockedSeats.includes(s)) r.lockedSeats = r.lockedSeats.filter(x => x !== s);
    else r.lockedSeats.push(s);
  }
  io.to(roomId).emit("room_state", r);
  io.emit("rooms_list_update", Object.values(rooms));
  res.json({ ok: true, room: r });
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
    if (seatNum > 0 && (r.lockedSeats || []).includes(seatNum)) return;
    Object.keys(r.seats).forEach(k => { if (r.seats[k].uid === user.uid) delete r.seats[k]; });
    if (seatNum > 0) r.seats[seatNum] = { uid: user.uid, name: user.name, gifts: 0, frame: user.equippedFrame || "" };
    io.to(roomId).emit("room_state", r);
  });

  socket.on("room_chat", ({ roomId, name, text, tabType }) => {
    io.to(roomId).emit("room_msg", { name, text, type: tabType || "chat" });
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
server.listen(PORT, () => console.log("Voice Chat ET Hala-Grade Complete Server running on port", PORT));
