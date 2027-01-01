const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
// crypto ready
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });


// === V156.0 FORCE NO-CACHE ON ALL HTML/JS SO ANDROID WEBVIEW ALWAYS LOADS LATEST CODE ===
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

app.use(express.json({ limit: "25mb" }));

// === V155.1 PRIORITY TOP-LEVEL CALL ROUTES (BEFORE ANY CATCH-ALL/404 HANDLER) ===
const __v155Calls = {};

// === V160.1 REAL-TIME SSE CALL PUSH STREAM (SINGLE INSTANCE) ===

// === V161.0 PERSISTENT TELEGRAM-STYLE CALL LOGS (MISSED / CANCELED / COMPLETED) ===
const __v161CallHistory = [];

function recordV161CallLog(callObj, outcome, durationSec) {
  if (!callObj || callObj._logged) return;
  callObj._logged = true;
  const entry = {
    id: "CLOG_" + Date.now(),
    fromUid: String(callObj.fromUid),
    fromName: callObj.fromName || "User",
    toUid: String(callObj.toUid),
    toName: callObj.toName || "User",
    outcome: outcome, // "canceled" | "missed" | "completed"
    durationSec: Number(durationSec || 0),
    timeStr: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    ts: Date.now()
  };
  const arr = (typeof db !== 'undefined' && db.callHistory) ? db.callHistory : __v161CallHistory; arr.push(entry); if (typeof db !== 'undefined') db.callHistory = arr;
  if (arr.length > 500) arr.splice(0, arr.length - 500);
  if (typeof saveDB === "function") saveDB();
}

app.get("/api/call/history/:uid1/:uid2", (req, res) => {
  const u1 = String(req.params.uid1 || "");
  const u2 = String(req.params.uid2 || "");
  const list = ((typeof db !== 'undefined' && db.callHistory) ? db.callHistory : __v161CallHistory).filter(x =>
    (x.fromUid === u1 && x.toUid === u2) || (x.fromUid === u2 && x.toUid === u1)
  );
  res.json({ ok: true, logs: list });
});

const __v160Streams = {};
app.get("/api/call/stream/:uid", (req, res) => {
  const uid = String(req.params.uid || "");
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  if (res.flushHeaders) res.flushHeaders();
  __v160Streams[uid] = res;
  if (__v155Calls[uid] && __v155Calls[uid].status === "ringing") {
    res.write("data: " + JSON.stringify(__v155Calls[uid]) + "\n\n");
  }
  const ka = setInterval(() => { try { res.write(": ping\n\n"); } catch (e) {} }, 15000);
  req.on("close", () => { clearInterval(ka); delete __v160Streams[uid]; });
});


// === V163.0 UNIFIED CASHOUT -> PAYROLL QUEUE & ADMIN NOTIFICATION ===
if (typeof __v163Payroll === "undefined") global.__v163Payroll = [];

function addV163PayrollItem(body) {
  const { uid, name, region, method, account, targetType, agentId, points, amount, clientPoints } = body || {};
  const sUid = String(uid || "");
  const pts = Math.max(0, Math.round(Number(points || amount || 0)));
  if (!sUid || pts < 100000) return { ok: false, error: "Minimum cash out is 100,000 Points" };

  if (typeof db !== "undefined") {
    if (!db.users) db.users = {};
    if (!db.users[sUid]) db.users[sUid] = { uid: sUid, name: name || ("User_" + sUid), coins: 0, points: Math.max(pts, Number(clientPoints || 0)) };
    const avail = Math.max(Number(db.users[sUid].points || 0), Number(clientPoints || 0));
    if (avail < pts) return { ok: false, error: "Insufficient Points (" + avail + ")" };
    db.users[sUid].points = avail - pts;
  }

  const grossUsd = +(pts / 100000 * 10).toFixed(2);
  const grossEtb = Math.round((pts / 100000) * 1800);
  const feeEtb = Math.round(grossEtb * 0.03);
  const usdVal = +(grossUsd * 0.97).toFixed(2);
  const etbVal = Math.round((pts / 100000) * 1746);
  const item = {
    id: "PAY_" + Date.now(),
    uid: sUid,
    name: name || (typeof db !== "undefined" && db.users && db.users[sUid] && db.users[sUid].name) || ("User_" + sUid),
    region: region || "Ethiopia (Local)",
    method: method || "Telebirr",
    account: String(account || "N/A"),
    targetType: targetType || "Admin Official Payroll",
    agentId: String(agentId || "1005167"),
    points: pts,
    usd: usdVal,
    etb: etbVal,
    status: "pending",
    createdAt: new Date().toISOString()
  };
  global.__v163Payroll.unshift(item);
  if (typeof db !== "undefined") {
    db.payrollRequests = global.__v163Payroll;
    if (typeof saveDB === "function") saveDB();
  }
  return { ok: true, request: item, points: (typeof db !== "undefined" && db.users && db.users[sUid]) ? db.users[sUid].points : 0 };
}


// === V173.0 PEER-TO-PEER ATOMIC GIFT ENGINE (RESOLVES BY UID OR NAME, +70% RECEIVER POINTS) ===
app.post("/api/gift/send-3d", (req, res) => {
  const { fromUid, toUid, toName, giftName, price } = req.body || {};
  const cost = Math.max(1, Math.round(Number(price || 0)));
  const sUid = String(fromUid || "").trim();
  let rUid = String(toUid || "").trim();

  if (typeof db !== "undefined") {
    if (!db.users) db.users = {};
    // Resolve recipient by username if rUid is empty or fallback
    if ((!rUid || !db.users[rUid]) && toName) {
      const clean = String(toName).trim().toLowerCase();
      const found = Object.values(db.users).find(u => u && u.name && String(u.name).trim().toLowerCase() === clean);
      if (found && found.uid) rUid = String(found.uid);
    }
    if (!rUid) rUid = sUid;

    if (!db.users[sUid]) db.users[sUid] = { uid: sUid, name: "User_" + sUid, coins: 0, points: 0 };
    if (!db.users[rUid]) db.users[rUid] = { uid: rUid, name: toName || ("User_" + rUid), coins: 0, points: 0 };

    if ((db.users[sUid].coins || 0) < cost) {
      return res.status(400).json({ ok: false, error: "Insufficient Coins (" + (db.users[sUid].coins || 0) + ")" });
    }

    const receiverPointsGain = Math.round(cost * 0.70);
    const ownerCommissionGain = cost - receiverPointsGain;

    db.users[sUid].coins = Math.round((db.users[sUid].coins || 0) - cost);
    db.users[rUid].points = Math.round((db.users[rUid].points || 0) + receiverPointsGain);

    if (!db.ownerVault) db.ownerVault = { coins: 0, points: 0 };
    db.ownerVault.coins = Math.round((db.ownerVault.coins || 0) + ownerCommissionGain);
    if (db.users["1005167"] && sUid !== "1005167") {
      db.users["1005167"].coins = Math.round((db.users["1005167"].coins || 0) + ownerCommissionGain);
    }

    if (typeof saveDB === "function") saveDB();
    return res.json({
      ok: true,
      senderUid: sUid,
      senderCoins: db.users[sUid].coins,
      receiverUid: rUid,
      receiverName: db.users[rUid].name || toName || ("User_" + rUid),
      receiverPoints: db.users[rUid].points,
      receiverPointsGain,
      ownerCommissionGain
    });
  }
  res.status(500).json({ ok: false, error: "DB not ready" });
});

app.get("/api/users/lookup", (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q || typeof db === "undefined" || !db.users) return res.json({ ok: false });
  const u = db.users[q] || Object.values(db.users).find(x => x && x.name && String(x.name).trim().toLowerCase() === q);
  if (!u) return res.json({ ok: false });
  res.json({ ok: true, uid: String(u.uid), name: u.name, vip: u.vip || 1, points: u.points || 0 });
});


// === V168.0 LIVE USER COINS/POINTS SYNC & CATCH-ALL CASHOUT -> PAYROLL ===
app.get("/api/user/sync/:uid", (req, res) => {
  const uid = String(req.params.uid || "");
  const u = (typeof db !== "undefined" && db.users) ? db.users[uid] : null;
  if (!u) return res.json({ ok: false });
  res.json({ ok: true, uid, coins: u.coins || 0, points: u.points || 0, vip: u.vip || 0 });
});

app.post(["/api/payouts/request", "/api/cashout", "/api/points/cashout"], (req, res) => {
  const out = addV163PayrollItem(req.body);
  if (!out.ok) return res.status(400).json(out);
  res.json(out);
});

app.post("/api/payroll/request", (req, res) => {
  const out = addV163PayrollItem(req.body);
  if (!out.ok) return res.status(400).json(out);
  res.json(out);
});

app.get("/api/payroll/list", (req, res) => {
  const list = (typeof db !== "undefined" && Array.isArray(db.payrollRequests) && db.payrollRequests.length)
    ? db.payrollRequests : global.__v163Payroll;
  res.json({ ok: true, list });
});

app.post("/api/payroll/decide", (req, res) => {
  const { id, action } = req.body || {};
  const list = (typeof db !== "undefined" && Array.isArray(db.payrollRequests)) ? db.payrollRequests : global.__v163Payroll;
  const item = list.find(x => x.id === id);
  if (!item) return res.status(404).json({ ok: false, error: "Not found" });
  if (item.status === "pending") {
    if (action === "approve") {
      item.status = "paid";
      item.paidAt = new Date().toISOString();
    } else if (action === "reject") {
      item.status = "rejected";
      if (typeof db !== "undefined" && db.users && db.users[item.uid]) {
        db.users[item.uid].points = (db.users[item.uid].points || 0) + item.points;
      }
    }
    if (typeof saveDB === "function") saveDB();
  }
  res.json({ ok: true, item });
});



// === V186.0 REAL REGISTERED COIN SELLERS ONLY (EMPTY UNTIL USERS REGISTER) ===
if (typeof __v186Sellers === "undefined") global.__v186Sellers = {};

app.get("/api/coinsellers/list", (req, res) => {
  const dir = (typeof db !== "undefined" && db.coinSellers) ? db.coinSellers : global.__v186Sellers;
  res.json({ ok: true, sellers: Object.values(dir || {}) });
});


// === V200.0 COIN SELLER TRANSFER & LEND AS LOAN API ===
app.post("/api/coinseller/transfer", (req, res) => {
  const { sellerUid, buyerUid, amount, isLoan, clientSellerCoins } = req.body || {};
  const sUid = String(sellerUid || "").trim();
  const bUid = String(buyerUid || "").trim();
  const amt = Math.max(0, Math.round(Number(amount || 0)));

  if (!sUid || !bUid || amt < 1000) {
    return res.status(400).json({ ok: false, error: "Invalid User ID or Amount" });
  }
  if (sUid === bUid) {
    return res.status(400).json({ ok: false, error: "Cannot transfer to your own ID" });
  }

  if (typeof db !== "undefined") {
    if (!db.users) db.users = {};
    if (!db.users[sUid]) db.users[sUid] = { uid: sUid, name: "Seller_" + sUid, coins: Math.max(amt, Number(clientSellerCoins || 0)), points: 0 };
    if (!db.users[bUid]) db.users[bUid] = { uid: bUid, name: "User_" + bUid, coins: 0, points: 0 };

    const sellerBal = Math.max(Number(db.users[sUid].coins || 0), Number(clientSellerCoins || 0));
    if (sellerBal < amt) {
      return res.status(400).json({ ok: false, error: "Insufficient Coins (" + sellerBal + ")" });
    }
    db.users[sUid].coins = sellerBal;

    db.users[sUid].coins = Math.round((db.users[sUid].coins || 0) - amt);
    db.users[bUid].coins = Math.round((db.users[bUid].coins || 0) + amt);

    if (isLoan) {
      if (!db.coinLoans) db.coinLoans = [];
      db.coinLoans.unshift({
        id: "LN_" + Date.now(),
        sellerUid: sUid,
        buyerUid: bUid,
        buyerName: db.users[bUid].name || ("User_" + bUid),
        amount: amt,
        status: "unpaid",
        createdAt: new Date().toISOString()
      });
    }

    if (typeof saveDB === "function") saveDB();
    return res.json({
      ok: true,
      sellerCoins: db.users[sUid].coins,
      buyerCoins: db.users[bUid].coins,
      buyerName: db.users[bUid].name || ("User_" + bUid)
    });
  }
  res.status(500).json({ ok: false, error: "Database unavailable" });
});


// === V206.0 AGENCY REGISTRATION & DIRECTORY API ===
if (typeof __v206Agencies === "undefined") global.__v206Agencies = {};

app.get("/api/agencies/list", (req, res) => {
  const dir = (typeof db !== "undefined" && db.agencies) ? db.agencies : global.__v206Agencies;
  res.json({ ok: true, agencies: Object.values(dir || {}) });
});

app.post("/api/agencies/register", (req, res) => {
  const { uid, agencyName, whatsapp, telegram, payoutMethod } = req.body || {};
  const sUid = String(uid || "").trim();
  if (!sUid || !agencyName) return res.status(400).json({ ok: false, error: "Agency Name is required" });

  const dir = (typeof db !== "undefined") ? (db.agencies = db.agencies || global.__v206Agencies) : global.__v206Agencies;
  const existing = dir[sUid] || {};
  dir[sUid] = {
    uid: sUid,
    agencyName: String(agencyName).trim(),
    whatsapp: String(whatsapp || existing.whatsapp || "").trim(),
    telegram: String(telegram || existing.telegram || "").trim(),
    payoutMethod: String(payoutMethod || existing.payoutMethod || "Telebirr"),
    commissionRate: existing.commissionRate || "8%",
    createdAt: existing.createdAt || new Date().toISOString()
  };
  if (typeof saveDB === "function") saveDB();
  res.json({ ok: true, agency: dir[sUid] });
});

app.post("/api/coinsellers/register", (req, res) => {
  const { uid, shopName, whatsapp, methods, greeting } = req.body || {};
  const sUid = String(uid || "").trim();
  if (!sUid || !shopName) return res.status(400).json({ ok: false, error: "Shop name is required" });

  const dir = (typeof db !== "undefined") ? (db.coinSellers = db.coinSellers || global.__v186Sellers) : global.__v186Sellers;
  const existing = dir[sUid] || {};
  dir[sUid] = {
    uid: sUid,
    shopName: String(shopName).trim(),
    whatsapp: String(whatsapp || existing.whatsapp || "").replace(/[^0-9]/g, ""),
    level: existing.level || "Standard Seller",
    salesLabel: existing.salesLabel || "Verified Coin Seller",
    methods: Array.isArray(methods) && methods.length ? methods : (existing.methods || ["CBE", "Telebirr"]),
    greeting: typeof greeting === "string" ? greeting : (existing.greeting || "")
  };
  if (typeof saveDB === "function") saveDB();
  res.json({ ok: true, seller: dir[sUid] });
});

app.post("/api/call/invite", (req, res) => {
  const { fromUid, fromName, toUid, toName } = req.body || {};
  if (!fromUid || !toUid) return res.status(400).json({ ok: false });
  const channel = "pcall_" + [String(fromUid), String(toUid)].sort().join("_");
  const c = { id: "CALL_" + Date.now(), channel, fromUid: String(fromUid), fromName: fromName || "User", toUid: String(toUid), toName: toName || "User", status: "ringing", createdAt: Date.now(), candidates: [] };
  __v155Calls[String(toUid)] = c;
  __v155Calls[String(fromUid)] = c;
  if (__v160Streams[String(toUid)]) { try { __v160Streams[String(toUid)].write("data: " + JSON.stringify(c) + "\n\n"); } catch (e) {} }
  res.json({ ok: true, call: c });
});
app.get("/api/call/poll/:uid", (req, res) => {
  const uid = String(req.params.uid || "");
  const c = __v155Calls[uid];
  if (!c || (Date.now() - c.createdAt > 55000 && c.status === "ringing")) {
    recordV161CallLog(c, "missed", 0);
    delete __v155Calls[uid];
    return res.json({ ok: true, call: null });
  }
  res.json({ ok: true, call: c });
});
app.post("/api/call/respond", (req, res) => {
  const { uid, action } = req.body || {};
  const c = __v155Calls[String(uid)];
  if (!c) return res.json({ ok: true, call: null });
  if (action === "answer") { c.status = "connected"; c.answeredAt = Date.now(); return res.json({ ok: true, call: c }); }
  const dur = c.answeredAt ? Math.max(1, Math.round((Date.now() - c.answeredAt)/1000)) : 0;
  const out = c.status === "connected" ? "completed" : (String(uid) === String(c.fromUid) ? "canceled" : "missed");
  recordV161CallLog(c, out, dur);
  delete __v155Calls[c.fromUid]; delete __v155Calls[c.toUid];
  res.json({ ok: true, call: null });
});
app.post("/api/call/signal", (req, res) => {
  const { uid, offer, answer, candidate } = req.body || {};
  const c = __v155Calls[String(uid)];
  if (!c) return res.json({ ok: false });
  if (offer) c.offer = offer;
  if (answer) c.answer = answer;
  if (candidate) c.candidates.push({ from: String(uid), cand: candidate });
  res.json({ ok: true, call: c });
});
app.use(express.urlencoded({ limit: "25mb", extended: true }));
app.use(express.static(path.join(__dirname, "public")));

const DB_FILE = fs.existsSync("/var/data") ? "/var/data/db.json" : path.join(__dirname, "db.json");
function loadDB() {
  try {
    if (fs.existsSync(DB_FILE)) return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (e) {}
  return {
    users: {
      "1005167": {
        uid: "1005167", name: "mamesabit fikadu12", coins: 595999753, points: 0,
        frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0, role: "owner",
        bag: [], equippedFrame: "", equippedTheme: "", badges: ["Gold Agent"],
        following: [], followers: [], loan: 0, tasks: {}, lastTaskReset: Date.now(),
        stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 }
      },
      "1502782": {
        uid: "1502782", name: "Admin_ET", coins: 595999753, points: 0,
        frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0, role: "owner",
        bag: [], equippedFrame: "", equippedTheme: "", badges: ["Gold Agent"],
        following: [], followers: [], loan: 0, tasks: {}, lastTaskReset: Date.now(),
        stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 }
      }
    },
    recharges: [],
    cashouts: [],
    moments: [],
    dms: [],
    supports: []
  };
}
let db = loadDB();

const GH_TOKEN = process.env.GH_TOKEN || "";
const GH_REPO = "mamesabitfikadu12-lang/voice-chat-et-render";
const GH_PATH = "db_cloud_backup.json";
const GH_API_URL = "https://" + "api." + "github.com" + "/repos/" + GH_REPO + "/contents/" + GH_PATH;
let ghSha = "";
let ghSaveTimer = null;

async function restoreCloudDB() {
  if (!GH_TOKEN) return;
  try {
    const r = await fetch(GH_API_URL, {
      headers: { Authorization: "token " + GH_TOKEN, Accept: "application/vnd.github.v3+json" }
    });
    if (r.ok) {
      const j = await r.json();
      ghSha = j.sha || "";
      const raw = Buffer.from(j.content, "base64").toString("utf8");
      const parsed = JSON.parse(raw);
      if (parsed && parsed.users) {
        db.users = Object.assign({}, parsed.users, db.users);
        if (parsed.rooms) db.rooms = Object.assign({}, parsed.rooms, db.rooms);
        if (parsed.moments && parsed.moments.length > (db.moments || []).length) db.moments = parsed.moments;
        if (parsed.dms) db.dms = Object.assign({}, parsed.dms, db.dms);
        db = Object.assign(db, parsed);
        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); scheduleCloudBackup();
        console.log("✅ CLOUD DB RESTORED:", Object.keys(db.users).length, "users");
      }
    }
  } catch (e) { console.log("Cloud restore skip:", e.message); }
}

function scheduleCloudBackup() {
  if (!GH_TOKEN) return;
  if (ghSaveTimer) clearTimeout(ghSaveTimer);
  ghSaveTimer = setTimeout(async () => {
    try {
      const contentB64 = Buffer.from(JSON.stringify(db)).toString("base64");
      const body = { message: "Auto-backup user database", content: contentB64 };
      if (ghSha) body.sha = ghSha;
      const r = await fetch(GH_API_URL, {
        method: "PUT",
        headers: { Authorization: "token " + GH_TOKEN, Accept: "application/vnd.github.v3+json", "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (r.ok) {
        const j = await r.json();
        if (j.content && j.content.sha) ghSha = j.content.sha;
      }
    } catch (e) {}
  }, 4000);
}


if (db.users["8844427"]) {
  db.users["8844427"].coins = Math.max(db.users["8844427"].coins || 0, 596000000);
  db.users["8844427"].points = Math.max(db.users["8844427"].points || 0, 200000);
  db.users["8844427"].role = "owner";
}



function resolveOwnerUid(rawUid, email) {
  const e = String(email || "").toLowerCase().trim();
  const u = String(rawUid || "").trim();
  if (e === "mamesabitfikadu12@gmail.com" || u === "8844427" || u === "1005167") return "1005167";
  if (!u || u === "undefined" || u === "null") return String(Math.floor(1000000 + Math.random() * 8999999));
  return u;
}


// === V27.0 FULL ACCOUNTING, COMMISSION SPLIT & TRANSACTION LEDGER ===
if (!db.economy) {
  db.economy = {
    ownerCutPct: 30,
    agencyCutPct: 10,
    hostSharePct: 60,
    coinBuyEtbPer10k: 200,
    coinBuyUsdtPer10k: 1.50,
    pointCashoutEtbPer10k: 180,
    pointCashoutUsdtPer10k: 1.00,
    vaultCoins: 48756,
    totalRevenueEtb: 0
  };
}
if (!Array.isArray(db.ledger)) db.ledger = [];

function logTx(type, uid, coins, points, etb, note) {
  if (!Array.isArray(db.ledger)) db.ledger = [];
  db.ledger.unshift({
    id: "TX" + Date.now().toString().slice(-6),
    time: new Date().toISOString().replace("T", " ").slice(0, 16),
    type, uid, coins: Number(coins || 0), points: Number(points || 0), etb: Number(etb || 0), note: note || ""
  });
  if (db.ledger.length > 200) db.ledger.length = 200;
}

app.get("/api/admin/economy", (req, res) => {
  res.json({ ok: true, economy: db.economy, ledger: (db.ledger || []).slice(0, 50) });
});

app.post("/api/admin/economy", (req, res) => {
  const b = req.body || {};
  if (b.ownerCutPct !== undefined) db.economy.ownerCutPct = Math.max(5, Math.min(70, Number(b.ownerCutPct)));
  if (b.agencyCutPct !== undefined) db.economy.agencyCutPct = Math.max(0, Math.min(30, Number(b.agencyCutPct)));
  db.economy.hostSharePct = Math.max(10, 100 - db.economy.ownerCutPct - db.economy.agencyCutPct);
  if (b.coinBuyEtbPer10k !== undefined) db.economy.coinBuyEtbPer10k = Number(b.coinBuyEtbPer10k);
  if (b.coinBuyUsdtPer10k !== undefined) db.economy.coinBuyUsdtPer10k = Number(b.coinBuyUsdtPer10k);
  if (b.pointCashoutEtbPer10k !== undefined) db.economy.pointCashoutEtbPer10k = Number(b.pointCashoutEtbPer10k);
  if (b.pointCashoutUsdtPer10k !== undefined) db.economy.pointCashoutUsdtPer10k = Number(b.pointCashoutUsdtPer10k);
  logTx("RATE_UPDATE", "1005167", 0, 0, 0, `Split ${db.economy.ownerCutPct}%/${db.economy.agencyCutPct}%/${db.economy.hostSharePct}%`);
  saveDB();
  res.json({ ok: true, economy: db.economy });
});


// === V45.0 REAL-TIME ONLINE USERS, DM DELETE FOR EVERYONE & BLOCK/UNBLOCK ===
const onlineUsersMap = new Map();
if (!db.blocks) db.blocks = {};

io.on("connection", (socket) => {
  socket.on("user_online", (data) => {
    if (data && data.uid) {
      socket.vcUid = String(data.uid);
      onlineUsersMap.set(String(data.uid), {
        uid: String(data.uid),
        name: data.name || ("User_" + String(data.uid).slice(-4)),
        socketId: socket.id,
        online: true
      });
      io.emit("online_users_list", Array.from(onlineUsersMap.values()));
    }
  });

  socket.on("dm_delete_everyone", (data) => {
    if (!data || !data.msgId) return;
    if (db.dms) {
      Object.keys(db.dms).forEach((k) => {
        if (Array.isArray(db.dms[k])) {
          db.dms[k] = db.dms[k].filter((m) => String(m.id) !== String(data.msgId));
        }
      });
      saveDB();
    }
    io.emit("dm_deleted", { msgId: data.msgId });
  });

  socket.on("disconnect", () => {
    if (socket.vcUid) {
      onlineUsersMap.delete(socket.vcUid);
      io.emit("online_users_list", Array.from(onlineUsersMap.values()));
    }
  });
});

app.get("/api/online-users", (req, res) => {
  res.json({ ok: true, users: Array.from(onlineUsersMap.values()) });
});

app.post("/api/user/block", (req, res) => {
  const { uid, targetUid, action } = req.body || {};
  if (!uid || !targetUid) return res.json({ ok: false });
  if (!db.blocks[uid]) db.blocks[uid] = [];
  if (action === "unblock") {
    db.blocks[uid] = db.blocks[uid].filter((x) => String(x) !== String(targetUid));
  } else if (!db.blocks[uid].includes(String(targetUid))) {
    db.blocks[uid].push(String(targetUid));
  }
  saveDB();
  res.json({ ok: true, blocked: db.blocks[uid] });
});


// === V46.0 DM PHOTO SHARING & 1-ON-1 PRIVATE VOICE CALL RELAY ===
io.on("connection", (socket) => {
  socket.on("dm_send_photo", (data) => {
    if (!data || !data.toUid || !data.img) return;
    const msgId = "img_" + Date.now();
    const payload = {
      id: msgId,
      fromUid: String(data.fromUid),
      fromName: data.fromName || "User",
      toUid: String(data.toUid),
      img: data.img,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    if (db.dms) {
      const key = [String(data.fromUid), String(data.toUid)].sort().join("_");
      if (!Array.isArray(db.dms[key])) db.dms[key] = [];
      db.dms[key].push({ id: msgId, from: String(data.fromUid), text: "[📷 Photo]", img: data.img, time: payload.time });
      saveDB();
    }
    io.emit("dm_receive_photo", payload);
  });

  socket.on("private_call_signal", (data) => {
    if (!data || !data.toUid) return;
    io.emit("private_call_signal", data);
  });

  socket.on("private_call_pcm", (data) => {
    if (!data || !data.toUid || !data.pcm) return;
    socket.broadcast.emit("private_call_pcm", data);
  });
});


// === V48.0 INSTANT ROOM CHAT & HD VOICE RELAY ===
io.on("connection", (socket) => {
  socket.on("room_chat", (data) => {
    if (!data || !data.roomId || !data.text) return;
    const msg = {
      roomId: String(data.roomId),
      uid: String(data.uid || ""),
      name: String(data.name || "User"),
      text: String(data.text).slice(0, 300),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    io.to(msg.roomId).emit("room_chat", msg);
    io.emit("room_chat_global", msg);
  });
});


// === V50.0 INSTANT ROOM SEAT VISIBILITY & WEBRTC SIGNAL RELAY ===
io.on("connection", (socket) => {
  socket.on("seat_action", (data) => {
    if (!data || !data.roomId) return;
    io.emit("room_seat_broadcast", data);
  });
  socket.on("webrtc_voice_sig", (data) => {
    if (!data || !data.roomId) return;
    socket.to(String(data.roomId)).emit("webrtc_voice_sig", data);
    socket.broadcast.emit("webrtc_voice_sig", data);
  });
});


// === V51.0 REAL PERSISTENT FOLLOW, FRIENDS & UNFOLLOW SYSTEM ===
if (!db.follows) db.follows = {}; // { uid: [targetUid1, targetUid2] }

app.get("/api/user/relations/:uid", (req, res) => {
  const u = String(req.params.uid || "");
  if (!db.follows) db.follows = {};
  const following = Array.isArray(db.follows[u]) ? db.follows[u] : [];
  const followers = Object.keys(db.follows).filter((k) => Array.isArray(db.follows[k]) && db.follows[k].includes(u));
  const friends = following.filter((fid) => followers.includes(fid));
  res.json({ ok: true, following, followers, friends });
});

app.post("/api/user/follow", (req, res) => {
  const { uid, targetUid, action } = req.body || {};
  const u = String(uid || "");
  const t = String(targetUid || "");
  if (!u || !t || u === t) return res.json({ ok: false });
  if (!db.follows) db.follows = {};
  if (!Array.isArray(db.follows[u])) db.follows[u] = [];

  if (action === "unfollow") {
    db.follows[u] = db.follows[u].filter((x) => x !== t);
  } else if (!db.follows[u].includes(t)) {
    db.follows[u].push(t);
  }
  saveDB();
  const following = db.follows[u];
  const followers = Object.keys(db.follows).filter((k) => Array.isArray(db.follows[k]) && db.follows[k].includes(u));
  const friends = following.filter((fid) => followers.includes(fid));
  const targetFollowsMe = Array.isArray(db.follows[t]) && db.follows[t].includes(u);
  const status = !following.includes(t) ? "none" : (targetFollowsMe ? "friends" : "following");
  res.json({ ok: true, status, following, followers, friends });
});


// === V66.0 DIRECT GAME COINS PERSISTENCE ===
app.post("/api/user/set-coins", (req, res) => {
  const { uid, coins } = req.body || {};
  const u = String(uid || "");
  if (!u || typeof coins !== "number" || isNaN(coins)) return res.json({ ok: false });
  if (db.users && db.users[u]) {
    db.users[u].coins = Math.max(0, Math.round(coins));
    saveDB();
    return res.json({ ok: true, coins: db.users[u].coins });
  }
  res.json({ ok: false });
});


// === V82.0 FORCE RESTORE OWNER COINS (1005167 -> 586,700,000) ===
if (db && db.users && db.users["1005167"] && (db.users["1005167"].coins || 0) < 500000000) {
  db.users["1005167"].coins = 586700000;
  if (typeof saveDB === "function") saveDB();
}


// === V98.0 OFFICIAL ZEGOCLOUD TOKEN04 GENERATOR (APPID: 898171794) ===
// crypto ready
const ZEGO_APP_ID = 898171794;
const ZEGO_SERVER_SECRET = "34e0210b7e31aaf0bc8fd4a52f201df6";

function generateZegoToken04(appId, userId, secret, effectiveTimeInSeconds, payload) {
  const createTime = Math.floor(Date.now() / 1000);
  const tokenInfo = {
    app_id: appId,
    user_id: String(userId),
    nonce: Math.floor(Math.random() * 2147483647),
    ctime: createTime,
    expire: createTime + (effectiveTimeInSeconds || 3600),
    payload: payload || ""
  };
  const plaintText = JSON.stringify(tokenInfo);
  const iv = require("crypto").randomBytes(16).toString("hex").slice(0, 16);
  const cipher = require("crypto").createCipheriv("aes-256-cbc", Buffer.from(secret, "utf8"), Buffer.from(iv, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintText, "utf8"), cipher.final()]);
  const b1 = Buffer.alloc(8);
  b1.writeBigInt64BE(BigInt(tokenInfo.expire), 0);
  const b2 = Buffer.alloc(2);
  b2.writeUInt16BE(iv.length, 0);
  const b3 = Buffer.from(iv, "utf8");
  const b4 = Buffer.alloc(2);
  b4.writeUInt16BE(encrypted.length, 0);
  return "04" + Buffer.concat([b1, b2, b3, b4, encrypted]).toString("base64");
}

app.post("/api/zego/token", (req, res) => {
  const { uid, roomId } = req.body || {};
  const u = String(uid || "guest_" + Date.now());
  const r = String(roomId || "room_1");
  const payload = JSON.stringify({
    room_id: r,
    privilege: { 1: 1, 2: 1 },
    stream_id_list: null
  });
  const token = generateZegoToken04(ZEGO_APP_ID, u, ZEGO_SERVER_SECRET, 7200, payload);
  res.json({
    ok: true,
    appId: ZEGO_APP_ID,
    serverUrl: "wss://coolzcloud.com",
    token,
    userId: u
  });
});


// === V99.0 ZEGOCLOUD TOKEN04 GENERATOR (APPID: 898171794) ===
const _zegoCryptoV99 = require("crypto");
const ZEGO_APP_ID_V99 = 898171794;
const ZEGO_SERVER_SECRET_V99 = "34e0210b7e31aaf0bc8fd4a52f201df6";

function generateZegoToken04V99(appId, userId, secret, effectiveTimeInSeconds, payload) {
  const createTime = Math.floor(Date.now() / 1000);
  const tokenInfo = {
    app_id: appId,
    user_id: String(userId),
    nonce: Math.floor(Math.random() * 2147483647),
    ctime: createTime,
    expire: createTime + (effectiveTimeInSeconds || 7200),
    payload: payload || ""
  };
  const plaintText = JSON.stringify(tokenInfo);
  const iv = _zegoCryptoV99.randomBytes(16).toString("hex").slice(0, 16);
  const cipher = _zegoCryptoV99.createCipheriv("aes-256-cbc", Buffer.from(secret, "utf8"), Buffer.from(iv, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintText, "utf8"), cipher.final()]);
  const b1 = Buffer.alloc(8);
  b1.writeBigInt64BE(BigInt(tokenInfo.expire), 0);
  const b2 = Buffer.alloc(2);
  b2.writeUInt16BE(iv.length, 0);
  const b3 = Buffer.from(iv, "utf8");
  const b4 = Buffer.alloc(2);
  b4.writeUInt16BE(encrypted.length, 0);
  return "04" + Buffer.concat([b1, b2, b3, b4, encrypted]).toString("base64");
}

app.post("/api/zego/token", (req, res) => {
  const { uid, roomId } = req.body || {};
  const u = String(uid || "guest_" + Date.now());
  const r = String(roomId || "room_1");
  const payload = JSON.stringify({ room_id: r, privilege: { 1: 1, 2: 1 }, stream_id_list: null });
  const token = generateZegoToken04V99(ZEGO_APP_ID_V99, u, ZEGO_SERVER_SECRET_V99, 7200, payload);
  res.json({
    ok: true,
    appId: ZEGO_APP_ID_V99,
    serverUrl: "wss://coolzcloud.com",
    token,
    userId: u
  });
});


function saveDB() {
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); scheduleCloudBackup(); } catch (e) {}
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

app.get("/api/zego-token", (req, res) => {
  const uid = String(req.query.uid || "");
  if (!uid) return res.json({ ok: false });
  const appId = 617639146;
  const secret = "8f4e2b9c1a7d3e6f5b0c8a2d4e9f1b3c";
  const now = Math.floor(Date.now() / 1000);
  const expire = now + 7200;
  const payload = JSON.stringify({ app_id: appId, user_id: uid, nonce: Math.floor(100000 + Math.random() * 9000000), ctime: now, expire: 7200 });
  const iv = require("crypto").randomBytes(16);
  const cipher = require("crypto").createCipheriv("aes-256-cbc", Buffer.from(secret, "utf8"), iv);
  const enc = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const buf = Buffer.alloc(8); buf.writeBigInt64BE(BigInt(expire));
  const ivLen = Buffer.alloc(2); ivLen.writeUInt16BE(iv.length);
  const encLen = Buffer.alloc(2); encLen.writeUInt16BE(enc.length);
  const token = "04" + Buffer.concat([buf, ivLen, iv, encLen, enc]).toString("base64");
  res.json({ ok: true, token });
});

app.get("/api/user/lookup", (req, res) => {
  const uid = String(req.query.uid || "").trim();
  const u = db.users[uid];
  res.json({ ok: true, uid: uid, name: u ? u.name : ("Member_" + uid.slice(-4)) });
});

app.post("/api/social/follow", (req, res) => {
  const { uid, targetUid } = req.body || {};
  const u = db.users[uid];
  if (!u || !targetUid) return res.json({ ok: false });
  if (!u.following) u.following = [];
  if (!u.following.includes(targetUid)) u.following.push(targetUid);
  if (db.users[targetUid]) {
    if (!db.users[targetUid].followers) db.users[targetUid].followers = [];
    if (!db.users[targetUid].followers.includes(uid)) db.users[targetUid].followers.push(uid);
  }
  saveDB();
  res.json({ ok: true, user: u });
});


app.post("/api/invite/claim", (req, res) => {
  const { uid, inviterUid } = req.body || {};
  const u = db.users[uid];
  const inv = db.users[inviterUid];
  if (!u || !inv || uid === inviterUid || u.invitedBy) return res.json({ ok: false });
  u.invitedBy = inviterUid;
  u.coins += 2000;
  if (!inv.invitedUsers) inv.invitedUsers = [];
  if (!inv.invitedUsers.includes(uid)) {
    inv.invitedUsers.push(uid);
    inv.coins += 5000;
    inv.inviteEarnings = (inv.inviteEarnings || 0) + 5000;
  }
  saveDB();
  io.emit("balance_update", { uid: inviterUid, coins: inv.coins, points: inv.points, commissionVault: inv.commissionVault || 0, notice: `🎉 Friend ID: ${uid} joined via your Invite Link! +5,000 Coins added!` });
  res.json({ ok: true, user: u });
});


app.post("/api/user/profile", (req, res) => {
  const { uid, name, avatar, familyName, familyLogo } = req.body || {};
  const u = db.users[uid];
  if (!u) return res.json({ ok: false });
  if (name) u.name = name;
  if (avatar !== undefined) u.avatar = avatar;
  if (familyName !== undefined) u.familyName = familyName;
  if (familyLogo !== undefined) u.familyLogo = familyLogo;
  saveDB();
  res.json({ ok: true, user: u });
});

app.get("/api/users/discover", (req, res) => {
  const list = Object.values(db.users).map(u => ({
    uid: u.uid, name: u.name, avatar: u.avatar || "", coins: u.coins || 0, vip: u.vip || 1
  })).slice(0, 40);
  res.json({ ok: true, users: list });
});

app.post("/api/auth/login", (req, res) => {
  if (req.body) req.body.uid = resolveOwnerUid(req.body.uid, req.body.email);
  const { mode, name, email, password, refUid, loginUid } = req.body || {};
  if (mode === "login") {
    const id = String(loginUid || "").trim();
    const found = db.users[id] || Object.values(db.users).find(u => u.email && u.email.toLowerCase() === id.toLowerCase());
    if (!found) return res.json({ ok: false, msg: "Account not found! Please check your User ID or Email, or Sign Up." });
    if (found.password && password && found.password !== password) return res.json({ ok: false, msg: "Incorrect password!" });
    return res.json({ ok: true, user: found });
  }
  let newUid = "";
  do {
    newUid = String(Math.floor(2000000 + Math.random() * 7999999));
  } while (db.users[newUid]);

  const cleanName = (name || (email ? email.split("@")[0] : "") || ("User_" + newUid.slice(-4))).trim();
  const newUser = {
    uid: newUid, name: cleanName, email: email || "", password: password || "",
    coins: 0, points: 0, frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0, role: "user",
    bag: [], equippedFrame: "", equippedTheme: "", badges: [],
    following: [], followers: [], loan: 0, tasks: {}, lastTaskReset: Date.now(),
    stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 }
  };
  if (refUid && db.users[refUid] && refUid !== newUid) {
    newUser.invitedBy = refUid;
    newUser.coins = 2000;
    if (!db.users[refUid].invitedUsers) db.users[refUid].invitedUsers = [];
    db.users[refUid].invitedUsers.push(newUid);
    db.users[refUid].coins += 5000;
    db.users[refUid].inviteEarnings = (db.users[refUid].inviteEarnings || 0) + 5000;
  }
  db.users[newUid] = newUser;
  saveDB();
  res.json({ ok: true, user: newUser });
});

app.post("/api/user/sync", (req, res) => {
  const { uid, name } = req.body || {};
  if (!uid) return res.json({ ok: false, needAuth: true });
  if (!db.users[uid]) {
    db.users[uid] = {
      uid: String(uid), name: name || ("User_" + String(uid).slice(-4)),
      coins: (uid === "1005167" || uid === "1502782" || uid === "8844427") ? 596000000 : 0,
      points: (uid === "1005167" || uid === "1502782" || uid === "8844427") ? 200000 : 0,
      frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0,
      role: (uid === "1005167" || uid === "1502782" || uid === "8844427") ? "owner" : "user",
      bag: [], equippedFrame: "", equippedTheme: "", badges: [],
      following: [], followers: [], loan: 0, tasks: {}, lastTaskReset: Date.now(),
      stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 }
    };
    saveDB();
  }
  const u = db.users[uid];
  if (!u.stats) u.stats = { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 };
  if (name && u.name !== name) u.name = name;
  if (!u.lastTaskReset || (Date.now() - u.lastTaskReset) >= 24 * 3600 * 1000) {
    u.tasks = {};
    u.lastTaskReset = Date.now();
  }
  saveDB();
  const userDms = db.dms.filter(m => m.toUid === uid || m.fromUid === uid).slice(-40);
  const isOwner = (uid === "1005167" || uid === "1502782" || uid === "8844427");
  const supList = (db.supports || []).filter(x => isOwner || x.uid === uid).slice(-50);
  res.json({ ok: true, user: u, moments: db.moments, dms: userDms, supports: supList, rooms: Object.values(rooms) });
});

app.post("/api/support/send", (req, res) => {
  const { uid, name, text, img, isAdminReply, targetUid } = req.body || {};
  if (!uid || (!text && !img)) return res.json({ ok: false });
  if (!db.supports) db.supports = [];
  const item = {
    id: Date.now(),
    uid: isAdminReply ? targetUid : uid,
    senderName: isAdminReply ? "Voice Chat ET Support" : name,
    fromAdmin: Boolean(isAdminReply),
    text: text || "",
    img: img || "",
    time: new Date().toLocaleString()
  };
  db.supports.push(item);
  saveDB();
  io.emit("support_new", item);
  res.json({ ok: true, item });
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
      return res.json({ ok: false, msg: "Task Incomplete! Complete the live activity first before claiming." });
    }
    if (u.tasks[taskId] && u.tasks[taskId].claimed) {
      return res.json({ ok: false, msg: "Already claimed today! Resets after 24 hours." });
    }
    const val = Number(reward || 0);
    u.tasks[taskId] = { claimed: true, val: val };
    if (type === "points") u.points += val;
    else u.coins += val;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Verified & Claimed +${val.toLocaleString()} ${type === "points" ? "Points" : "Coins"}!` });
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
  u.bag.push({ name: item, type: category || "Frame", expire: Date.now() + 30 * 86400000 });
  if (category === "Theme") u.equippedTheme = item;
  else u.equippedFrame = item;
  creditOwnerCommission(price);
  saveDB();
  res.json({ ok: true, user: u, msg: `${item} purchased for 30 Days & Equipped!` });
});


const SHEGERPAY_API_KEY = process.env.SHEGERPAY_API_KEY || "HzRPDJ8s6yiW0dtosLz4";
const USD_TO_ETB_RATE = 180;

app.post("/api/shegerpay/checkout", (req, res) => {
  const { uid, name, amountUsd, coins, cardHolder, cardLast4 } = req.body || {};
  const usd = Number(amountUsd || 0);
  const cns = Number(coins || Math.floor(usd * 10000));
  if (!uid || usd <= 0 || cns <= 0) return res.json({ ok: false, msg: "Enter valid USD amount and card details." });
  const etbConverted = Math.round(usd * USD_TO_ETB_RATE);
  const orderId = "SHG_" + Date.now();
  if (db.users[uid]) {

    let netCredit = cns;
    if ((db.users[uid].loan || 0) > 0 && db.users[uid].loanFrom && db.users[db.users[uid].loanFrom]) {
      const repay = Math.min(db.users[uid].loan, netCredit);
      db.users[uid].loan -= repay;
      netCredit -= repay;
      db.users[db.users[uid].loanFrom].coins += repay;
      io.emit("balance_update", { uid: db.users[uid].loanFrom, coins: db.users[db.users[uid].loanFrom].coins, points: db.users[db.users[uid].loanFrom].points, notice: `✅ Auto-Repaid +${repay.toLocaleString()} Coins from Loan ID: ${uid}!` });
    }
    db.users[uid].coins += netCredit;
    if (!db.users[uid].stats) db.users[uid].stats = {};
    db.users[uid].stats.recharged = (db.users[uid].stats.recharged || 0) + 1;
    creditOwnerCommission(cns);
    io.emit("balance_update", { uid, coins: db.users[uid].coins, points: db.users[uid].points, commissionVault: db.users[uid].commissionVault || 0 });
  }
  db.recharges.unshift({
    id: orderId, uid, name: name || uid, method: `ShegerPay Visa/USD ($${usd} -> ${etbConverted.toLocaleString()} ETB)`,
    coins: cns, txRef: orderId + (cardLast4 ? "_****" + cardLast4 : ""), status: "Completed", time: new Date().toLocaleString()
  });
  saveDB();
  res.json({
    ok: true, orderId, etbConverted, coins: cns, user: db.users[uid],
    msg: `✅ ShegerPay Payment Approved! $${usd} USD converted to ${etbConverted.toLocaleString()} ETB -> +${cns.toLocaleString()} Coins added!`
  });
});

app.post("/api/shegerpay/webhook", (req, res) => {
  const { apiKey, uid, amountUsd, txRef } = req.body || {};
  if (apiKey !== SHEGERPAY_API_KEY) return res.status(401).json({ ok: false, msg: "Invalid ShegerPay API Key" });
  const cns = Math.floor(Number(amountUsd || 0) * 10000);
  if (db.users[uid] && cns > 0) {
    let netCredit = cns;
    if ((db.users[uid].loan || 0) > 0 && db.users[uid].loanFrom && db.users[db.users[uid].loanFrom]) {
      const repay = Math.min(db.users[uid].loan, netCredit);
      db.users[uid].loan -= repay;
      netCredit -= repay;
      db.users[db.users[uid].loanFrom].coins += repay;
      io.emit("balance_update", { uid: db.users[uid].loanFrom, coins: db.users[db.users[uid].loanFrom].coins, points: db.users[db.users[uid].loanFrom].points, notice: `✅ Auto-Repaid +${repay.toLocaleString()} Coins from Loan ID: ${uid}!` });
    }
    db.users[uid].coins += netCredit;
    creditOwnerCommission(cns);
    saveDB();
    io.emit("balance_update", { uid, coins: db.users[uid].coins, points: db.users[uid].points, commissionVault: db.users[uid].commissionVault || 0 });
  }
  res.json({ ok: true, txRef, coinsCredited: cns });
});

app.post("/api/user/delete", (req, res) => {
  const { uid } = req.body || {};
  if (!uid || uid === "1005167" || uid === "1502782") return res.json({ ok: false, msg: "Protected owner account cannot be deleted." });
  delete db.users[uid];
  saveDB();
  res.json({ ok: true, msg: "Your account and personal data have been permanently deleted." });
});

app.post("/api/recharge/submit", (req, res) => {
  const { uid, name, method, coins, txRef } = req.body || {};
  if (!uid || !txRef || Number(coins) <= 0) return res.json({ ok: false, msg: "Please select package and enter Transaction ID." });
  if (db.users[uid]) {

    if (!db.users[uid].stats) db.users[uid].stats = {};
    db.users[uid].stats.recharged = (db.users[uid].stats.recharged || 0) + 1;
  }
  db.recharges.unshift({ id: Date.now(), uid, name, method, coins: Number(coins), txRef, status: "Pending", time: new Date().toLocaleString() });
  saveDB();
  res.json({ ok: true, msg: `Recharge order for ${Number(coins).toLocaleString()} Coins via ${method} submitted! Ref: ${txRef}` });
});


app.post("/api/game/sync-coins", (req, res) => {
  const { uid, coins } = req.body || {};
  const u = db.users[uid];
  const val = Math.max(0, Math.floor(Number(coins || 0)));
  if (!u || isNaN(val)) return res.json({ ok: false });
  u.coins = val;
  saveDB();
  io.emit("balance_update", { uid, coins: u.coins, points: u.points, commissionVault: u.commissionVault || 0 });
  res.json({ ok: true, coins: u.coins });
});


app.post("/api/coins/loan", (req, res) => {
  const { fromUid, toUid, amount } = req.body || {};
  const amt = Math.floor(Number(amount || 0));
  if (!fromUid || !toUid || amt <= 0) return res.json({ ok: false, msg: "Enter valid User ID and Loan amount." });
  const lender = db.users[fromUid];
  if (!lender || lender.coins < amt) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  if (!db.users[toUid]) {
    db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0, role: "user", bag: [], equippedFrame: "", equippedTheme: "", badges: [], following: [], followers: [], loan: 0, loanFrom: "", tasks: {}, lastTaskReset: Date.now(), stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 } };
  }
  lender.coins -= amt;
  db.users[toUid].coins += amt;
  db.users[toUid].loan = (db.users[toUid].loan || 0) + amt;
  db.users[toUid].loanFrom = fromUid;

  const loanMsg = {
    id: Date.now(), fromUid, fromName: lender.name, toUid,
    type: "coin_receipt", amount: amt,
    text: `🤝 Coin Loan Issued: +${amt.toLocaleString()} Coins loaned by Seller ${lender.name} (ID: ${fromUid}). Auto-repayment active on Recharge/Points!`,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  db.dms.push(loanMsg);
  saveDB();
  io.emit("dm_new", loanMsg);
  io.emit("balance_update", { uid: fromUid, coins: lender.coins, points: lender.points, commissionVault: lender.commissionVault || 0 });
  io.emit("balance_update", { uid: toUid, coins: db.users[toUid].coins, points: db.users[toUid].points, notice: `You received a ${amt.toLocaleString()} Coins Loan from ID: ${fromUid}!` });
  res.json({ ok: true, coins: lender.coins, msg: `Loan of ${amt.toLocaleString()} Coins sent to ID: ${toUid}! Total Loan owed: ${db.users[toUid].loan.toLocaleString()} Coins.` });
});

app.post("/api/coins/transfer", (req, res) => {
  const { fromUid, toUid, amount } = req.body || {};
  const amt = Number(amount || 0);
  if (!fromUid || !toUid || amt <= 0) return res.json({ ok: false, msg: "Enter valid User ID and Coin amount." });
  const sender = db.users[fromUid];
  if (!sender || sender.coins < amt) return res.json({ ok: false, msg: "Insufficient Coins Balance!" });
  if (!db.users[toUid]) {
    db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0, role: "user", bag: [], equippedFrame: "", equippedTheme: "", badges: [], following: [], followers: [], loan: 0, tasks: {}, lastTaskReset: Date.now(), stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 } };
  }
  sender.coins -= amt;
  db.users[toUid].coins += amt;
  saveDB();
  io.emit("balance_update", { uid: fromUid, coins: sender.coins, points: sender.points, commissionVault: sender.commissionVault || 0 });
  const receiptMsg = {
    id: Date.now(), fromUid, fromName: sender.name, toUid,
    type: "coin_receipt", amount: amt,
    text: `🪙 Coin Purchase Receipt: +${amt.toLocaleString()} Coins credited from Seller ${sender.name} (ID: ${fromUid})!`,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  db.dms.push(receiptMsg);
  io.emit("dm_new", receiptMsg);
  io.emit("balance_update", { uid: toUid, coins: db.users[toUid].coins, points: db.users[toUid].points, notice: `You received ${amt.toLocaleString()} Coins from ID: ${fromUid}!` });
  res.json({ ok: true, coins: sender.coins, msg: `Successfully transferred ${amt.toLocaleString()} Coins to ID: ${toUid}!` });
});

app.post("/api/points/action", (req, res) => {
  const { uid, mode, points, method, account, toUid } = req.body || {};
  const u = db.users[uid];
  const pts = Number(points || 0);
  if (!u || pts < 100000 || u.points < pts) return res.json({ ok: false, msg: "Minimum amount is 100,000 Points (or insufficient Points)." });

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
    const coinsAdded = Math.floor((pts / 100000) * 90000);
    u.coins += coinsAdded;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Exchanged ${pts.toLocaleString()} Points into +${coinsAdded.toLocaleString()} Coins!` });
  }
  if (mode === "transfer") {
    if (!toUid) return res.json({ ok: false, msg: "Please enter recipient User ID." });
    if (!db.users[toUid]) {
      db.users[toUid] = { uid: toUid, name: "Member_" + toUid.slice(-4), coins: 0, points: 0, frozenPoints: 0, commissionVault: 0, vip: 1, vipExpire: 0, role: "user", bag: [], equippedFrame: "", equippedTheme: "", badges: [], following: [], followers: [], loan: 0, tasks: {}, lastTaskReset: Date.now(), stats: { roomMins: 0, micMins: 0, giftsSent: 0, giftsRecv: 0, gamesPlayed: 0, recharged: 0 } };
    }
    u.points -= pts;
    db.users[toUid].points += netPts;
    saveDB();
    return res.json({ ok: true, user: u, msg: `Transferred ${netPts.toLocaleString()} Points to ID: ${toUid} (3% fee: ${comm.toLocaleString()}).` });
  }
  res.json({ ok: false });
});

app.post("/api/moment/post", (req, res) => {
  const { uid, name, text, img, topic } = req.body || {};
  if (!text && !img) return res.json({ ok: false });
  db.moments.unshift({
    id: Date.now(), uid, name, text: text || "", img: img || "", topic: topic || "",
    likedBy: [], comments: [], shares: 0, time: new Date().toLocaleString()
  });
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
    m.comments.push({ uid, name, text: commentText, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  } else if (action === "share") {
    m.shares = (m.shares || 0) + 1;
  }
  saveDB();
  io.emit("moments_update", db.moments);
  res.json({ ok: true });
});

app.post("/api/dm/send", (req, res) => {
  const { fromUid, fromName, toUid, text, type, mediaUrl, roomId } = req.body || {};
  if (!fromUid || !toUid || (!text && !mediaUrl && !roomId)) return res.json({ ok: false, msg: "Enter recipient User ID and message." });
  const msg = {
    id: Date.now(), fromUid, fromName, toUid,
    type: type || "text",
    text: text || (type === "voice" ? "🎙️ Voice Message" : (type === "room_invite" ? "Invite you to join the room" : "📷 Photo")),
    mediaUrl: mediaUrl || "",
    roomId: roomId || "",
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  db.dms.push(msg);
  saveDB();
  io.emit("dm_new", msg);
  res.json({ ok: true, msg });
});

app.post("/api/checkin/claim", (req, res) => {
  const { uid } = req.body || {};
  const u = db.users[uid];
  if (!u) return res.json({ ok: false });
  const today = new Date().toDateString();
  if (u.lastCheckinDate === today) return res.json({ ok: false, msg: "Already checked in today! Come back tomorrow." });
  u.checkinStreak = ((u.checkinStreak || 0) % 7) + 1;
  u.lastCheckinDate = today;
  const rewards = [200, 500, 1000, 1500, 2500, 3500, 5000];
  const bonus = rewards[u.checkinStreak - 1] || 200;
  u.coins += bonus;
  saveDB();
  res.json({ ok: true, user: u, bonus, day: u.checkinStreak, msg: `🎉 Day ${u.checkinStreak} Check-in Complete! +${bonus.toLocaleString()} Coins added!` });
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

  
  socket.on("rtc_signal", ({ roomId, toSocket, fromUid, signal }) => {
    if (toSocket) io.to(toSocket).emit("rtc_signal", { fromSocket: socket.id, fromUid, signal });
    else socket.to(roomId).emit("rtc_signal", { fromSocket: socket.id, fromUid, signal });
  });

  
  socket.on("voice_pcm", ({ roomId, fromUid, pcm }) => {
    if (roomId && pcm) socket.to(roomId).emit("voice_pcm", { fromUid, fromSocket: socket.id, pcm });
  });

  socket.on("room_chat", ({ roomId, name, text }) => {
    io.to(roomId).emit("room_msg", { name, text, type: "chat" });
  });

  socket.on("send_gift", ({ roomId, fromUid, fromName, seatNum, giftName, giftIcon, giftAnim, cost }) => {
    const sender = db.users[fromUid];
    if (!sender || sender.coins < cost) return;
    sender.coins -= cost;
    if (!sender.stats) sender.stats = {};
    sender.stats.giftsSent = (sender.stats.giftsSent || 0) + 1;

    const comm = creditOwnerCommission(cost);
    const hostShare = cost - comm;

    const r = rooms[roomId];
    if (r && r.seats[seatNum]) {
      r.seats[seatNum].gifts += cost;
      const rec = db.users[r.seats[seatNum].uid];
      if (rec) {
        rec.points += hostShare;
        if (!rec.stats) rec.stats = {};
        rec.stats.giftsRecv = (rec.stats.giftsRecv || 0) + 1; if (cost >= 15000) rec.stats.luxGiftsRecv = (rec.stats.luxGiftsRecv || 0) + 1;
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
restoreCloudDB().then(() => server.listen(PORT, () => console.log("Voice Chat ET V3.0 Clean Server running on port", PORT)));