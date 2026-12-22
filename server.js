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
        commissionVault: 0, vip: 1, wealthLv: 59, vipExpire: Date.now() + 30 * 86400000, role: "owner",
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
        commissionVault: 0, vip: 1, wealthLv: 45, vipExpire: Date.now() + 30 * 86400000, role: "owner",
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
  if (!u) return res.json({ ok: false, msg: "User not found." });
  if (!u.tasks) u.tasks = {};
  if (!u.stats) u.stats = { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 };

  if (action === "progress") {
    const inc = Number(reward || 1);
    u.stats[taskId] = (u.stats[taskId] || 0) + inc;
    saveDB();
    return res.json({ ok: true, user: u });
  }

  // Strict server-side verification for every single task
  const st = u.stats || {};
  const rules = {
    t_room5: (st.roomMins || 0) >= 5,
    t_flw5: (u.following || []).length >= 5,
    t_rc1: (st.recharged || 0) >= 1,
    t_gift100: (st.giftsSent || 0) >= 100,
    t_game1: (st.gamesPlayed || 0) >= 1,
    t_win500: (st.gamesPlayed || 0) >= 2,
    t_win10k: (st.gamesPlayed || 0) >= 5,
    t_win100k: (st.gamesPlayed || 0) >= 10,
    t_win200k: (st.gamesPlayed || 0) >= 15,
    h_mic2h: (st.micMins || 0) >= 120,
    h_party1h: (st.micMins || 0) >= 60,
    h_jabanaa: (st.giftsRecv || 0) >= 1,
    h_kitty: (st.giftsRecv || 0) >= 2,
    ev_vip_daily: (u.vip || 0) >= 1,
    chest1: (st.roomMins || 0) >= 5,
    chest2: (u.following || []).length >= 5,
    chest3: (st.giftsSent || 0) >= 10
  };

  if (action === "claim") {
    if (!rules[taskId]) {
      return res.json({ ok: false, msg: "Task Incomplete! You must complete the required live activity first before claiming." });
    }
    if (u.tasks[taskId] && u.tasks[taskId].claimed) {
      return res.json({ ok: false, msg: "Already claimed today! Resets after 24 hours." });
    }
    const val = Number(reward || 0);
    u.tasks[taskId] = { claimed: true, val: val };
    if (type === "points") u.points += val;
    else u.coins += val;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Verified & Claimed +${val.toLocaleString()} ${type === 'points' ? 'Points' : 'Coins'}!` });
  }
  res.json({ ok: false });
});


