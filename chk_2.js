
(function(){
  var s = document.createElement("script");
  s.src = "https:" + "unpkg.com";
  document.head.appendChild(s);
})();
var socket = io();
var uid = localStorage.getItem("vc_uid") || "1005167";
var userName = localStorage.getItem("vc_name") || "mamesabit fikadu12";
localStorage.setItem("vc_uid", uid);
var user = { uid: uid, name: userName, coins: 595999753, points: 0, frozenPoints: 0, commissionVault: 0, vip: 1, bag: [], tasks: {}, following: [], followers: [] };
var moments = [], dms = [], agencies = [];
var roomList = [
  { id: "room_101", name: "MAME VIP Party & Coffee Lounge", host: "MAME (Ethiopia)", tag: "PARTY", online: "4.64k" },
  { id: "room_102", name: "ABDI ROOM & Global Chat", host: "ABDI (Ethiopia)", tag: "CHATTING", online: "3.18k" },
  { id: "room_103", name: "Diaspora Friends & Games", host: "Selena_ET (USA)", tag: "FRIENDS", online: "2.12k" }
];
var tab = "room", activeRoomId = null, isRoomMinimized = false, roomState = null, mySeat = 0;
var zego = null, zegoStream = null, pubId = "", muted = false, zegoStatus = "Ready";
var navHistory = ["room"], showFrozenEye = false, selectedCurrency = "Ethiopia ETB", selectedPayMethod = "Telebirr";
var checkedTargetName = "", sellerPayCur = "USDT", sellerCustomCoins = 990000, sellerCustomCost = 100;

function goBack() {
  if (document.getElementById("modal-root").innerHTML !== "") { closeModal(); return; }
  if (activeRoomId && !isRoomMinimized) { minimizeRoom(); return; }
  if (navHistory.length > 1) { navHistory.pop(); tab = navHistory[navHistory.length - 1]; render(); }
}

fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: uid, name: userName }) })
  .then(function(r) { return r.json(); }).then(function(d) {
    if (d.ok) { user = d.user; moments = d.moments || []; dms = d.dms || []; agencies = d.agencies || []; if (d.rooms && d.rooms.length) roomList = d.rooms; render(); }
  });

socket.on("balance_update", function(d) {
  if (d.uid === user.uid) { user.coins = d.coins; if (typeof d.points === "number") user.points = d.points; if (typeof d.commissionVault === "number") user.commissionVault = d.commissionVault; if (d.notice) alert(d.notice); render(); }
});
socket.on("moments_update", function(list) { moments = list; if (tab === "moment") render(); });
socket.on("rooms_list_update", function(list) { roomList = list; if (tab === "room") render(); });
socket.on("dm_new", function(m) { if (m.toUid === user.uid || m.fromUid === user.uid) { dms.push(m); if (tab === "message") render(); } });
socket.on("room_state", function(st) { if (activeRoomId === st.id) { roomState = st; render(); } });
socket.on("room_msg", function(m) {
  var box = document.getElementById("r-chat");
  if (box) { box.innerHTML += '<div style="margin-top:4px;color:' + (m.type==='gift'?'#38bdf8':'#fff') + ';"><b>' + m.name + ':</b> ' + m.text + '</div>'; box.scrollTop = box.scrollHeight; }
});
socket.on("room_gift_anim", function(g) {
  var stage = document.getElementById("anim-root");
  if (!stage) return;
  var cls = g.giftAnim === "drive" ? "gift-box-drive" : "gift-box-roar";
  var size = g.cost >= 50000 ? "88px" : (g.cost >= 10000 ? "68px" : "52px");
  stage.innerHTML = '<div class="gift-stage"><div class="' + cls + '"><div style="font-size:' + size + ';">' + g.giftIcon + '</div><div style="background:rgba(0,0,0,0.75);border:1.5px solid #fde047;border-radius:16px;padding:8px 16px;margin-top:6px;"><div style="font-weight:900;color:#fde047;font-size:15px;">' + g.giftName + '</div><div style="font-size:12px;">' + g.fromName + ' -> Seat ' + g.seatNum + ' (' + g.cost.toLocaleString() + ' Coins)</div></div></div></div>';
  setTimeout(function() { stage.innerHTML = ""; }, 3600);
});

async function startZego(roomId) {
  if (!window.ZegoExpressEngine) { zegoStatus = "Loading SDK..."; return; }
  try {
    zegoStatus = "Connecting Voice...";
    if (!zego) {
      var wssUrl = "wss://webliveroom617639146-api." + "coolzcloud.com";
      zego = new window.ZegoExpressEngine(617639146, wssUrl);
      zego.on("roomStreamUpdate", function(rId, type, list) {
        if (type === "ADD") list.forEach(function(s) {
          zego.startPlayingStream(s.streamID).then(function(st) { var a = document.createElement("audio"); a.autoplay = true; a.playsInline = true; a.srcObject = st; document.body.appendChild(a); }).catch(function() {});
        });
      });
    }
    var tk = await fetch("/api/zego-token?uid=u_" + user.uid).then(function(r) { return r.json(); });
    await zego.loginRoom(roomId, tk.token || "", { userID: "u_" + user.uid, userName: user.name }, { userUpdate: true });
    zegoStatus = "Live Voice ON"; await pubMic(); render();
  } catch (e) { zegoStatus = "Mic Ready"; }
}
async function pubMic() {
  if (!zego) return;
  try { zegoStream = await zego.createStream({ camera: { audio: true, video: false } }); pubId = "st_" + user.uid + "_" + Date.now(); zego.startPublishingStream(pubId, zegoStream); zego.muteMicrophone(muted); } catch (e) {}
}
function stopMic() {
  try { if (zego && pubId) { zego.stopPublishingStream(pubId); pubId = ""; } if (zegoStream) { zegoStream.getTracks().forEach(function(t) { t.stop(); }); zegoStream = null; } } catch (e) {}
}
function closeModal() { document.getElementById("modal-root").innerHTML = ""; checkedTargetName = ""; }
function openModal(title, html) {
  document.getElementById("modal-root").innerHTML = '<div class="modal" onclick="if(event.target===this)closeModal()"><div class="mbox"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><button onclick="goBack()" style="border:none;background:#f1f5f9;border-radius:8px;padding:4px 10px;font-weight:900;">&lt; Back</button><b style="font-size:15px;">' + title + '</b><button onclick="closeModal()" style="border:none;background:#f1f5f9;border-radius:50%;width:28px;height:28px;font-weight:900;">X</button></div>' + html + '</div></div>';
}
function checkTargetUser(inputId, badgeId) {
  var target = (document.getElementById(inputId).value || "").trim();
  if (!target) { alert("Enter User ID first!"); return; }
  fetch("/api/user/lookup?uid=" + encodeURIComponent(target)).then(function(r) { return r.json(); }).then(function(d) {
    checkedTargetName = d.name;
    var el = document.getElementById(badgeId);
    if (el) el.innerHTML = '<span style="color:#10b981;font-weight:800;">Verified User: ' + d.name + ' (ID: ' + d.uid + ')</span>';
  });
}
function openPointsHub(mode) {
  mode = mode || "cashout";
  var currencies = ["Ethiopia ETB", "BINANCE-USDT", "Epay-USD", "Kenya KES", "Uganda UGX", "USA USD", "UAE AED", "Saudi SAR"];
  var methods = ["Telebirr", "CBE (Commercial Bank)", "CBE Birr", "Coopay-Ebirr", "Dashen Bank", "Awash Bank", "Bank of Abyssinia (BOA)", "M-Pesa", "USDT (TRC20)", "USDT (BEP20)", "Binance Pay ID", "Epay-USD", "PayPal"];
  var curOpts = currencies.map(function(c) { return '<option value="' + c + '"' + (c===selectedCurrency?' selected':'') + '>' + c + '</option>'; }).join("");
  var payOpts = methods.map(function(m) { return '<option value="' + m + '"' + (m===selectedPayMethod?' selected':'') + '>' + m + '</option>'; }).join("");
  var frozenText = showFrozenEye ? ((user.frozenPoints || 0).toLocaleString() + " Pts") : "****";

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
async function openStore() {
  var dynAssets = [];
  try { var r = await fetch("/assets-list.json"); dynAssets = await r.json(); } catch (e) {}
  var baseItems = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟", img: "" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈", img: "" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️", img: "" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅", img: "" }
  ];
  dynAssets.filter(function(a) { return a.name.length > 2 && !a.name[0].isdigit(); }).slice(0, 30).forEach(function(a, idx) {
    baseItems.push({ name: a.name, cat: "VIP Asset", cost: 10000 + (idx * 2500), icon: "✨", img: a.url });
  });
  openModal("VIP Store (" + baseItems.length + " Items)", baseItems.map(function(it) {
    var media = it.img ? '<img src="' + it.img + '" style="width:36px;height:36px;border-radius:8px;object-fit:contain;background:#0f172a;padding:2px;margin-right:8px;">' : '<span style="font-size:22px;margin-right:8px;">' + it.icon + '</span>';
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? '30 Seats Mode' : '9 Seats Mode') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });
    var seatsArea = "";
    if (roomState.isPersonal) {
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)"><div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;">' + (s1 ? '🎙️' : '👑') + '</div><div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';
      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" onclick="' + (isLock9 ? \'seat9Locked=false;render();\' : \'tapSeat(\' + i + ')\') + '"><div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div><div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div></div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')"><div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div><div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div><div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }
    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;gap:8px;"><div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div><div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div></div><div style="display:flex;gap:6px;"><button onclick="shareCurrentRoom()" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button><button onclick="minimizeRoom()" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button><button onclick="exitRoom()" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button></div></div><div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;"><span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span><span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span></div>' + seatsArea + '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:130px;"><div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;"><div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';">All</div><div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';">Room</div><div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';">Chat</div></div><div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;"><div style="color:#fde047;">🔔 <b>System:</b> Welcome! Be respectful on mic.</div><div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div><div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined</div></div><div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;"><div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;">📋<br>Task</div><div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;">🎁<br>Chest</div></div></div><div style="display:flex;gap:6px;margin-top:10px;align-items:center;"><input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello..."><button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button><button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button><button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button><button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button><button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button></div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? '30 Seats Mode' : '9 Seats Mode') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="seat9Locked=false;render();"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      // Hala 9-Seat Personal Room: #1 Host Throne on top, #2-#8 Crown Seats, #9 Lockable Seat
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="if(confirm(\'Unlock Seat 9?\')){seat9Locked=false;render();}"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      // Big Party Room: 30 Seats (6x5 Grid)
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}

function _oldRoomSettings() {
  openModal("Room Settings", '<button onclick="closeModal();openCreateRoom()" class="btn" style="width:100%;margin-bottom:8px;">Edit Room Title</button><button onclick="alert(\'Room Wallpaper Updated!\');closeModal()" class="btn-sub" style="width:100%;">Change Wallpaper</button>');
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="seat9Locked=false;render();"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      // Hala 9-Seat Personal Room: #1 Host Throne on top, #2-#8 Crown Seats, #9 Lockable Seat
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="if(confirm(\'Unlock Seat 9?\')){seat9Locked=false;render();}"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      // Big Party Room: 30 Seats (6x5 Grid)
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}

function _oldRoomSettings() {
  openModal("Room Settings", '<button onclick="closeModal();openCreateRoom()" class="btn" style="width:100%;margin-bottom:8px;">Edit Room Title</button><button onclick="alert(\'Room Wallpaper Updated!\');closeModal()" class="btn-sub" style="width:100%;">Change Wallpaper</button>');
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var rec = micMins > 0 ? '<div style="display:flex;justify-content:space-between;padding:8px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' : '<div style="text-align:center;padding:20px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';
  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;"><div style="display:flex;align-items:center;gap:10px;"><div style="width:42px;height:42px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div><div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;">ID: ' + user.uid + ' 📋</div></div></div><div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);"><span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()">👥 Mosabit Family &gt;</span></div><div style="display:flex;justify-content:space-between;margin-top:8px;"><div><div style="font-size:10.5px;">Gift Income (7d)</div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div><div style="text-align:right;"><div style="font-size:10.5px;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div></div><div style="background:#fff;color:#0f172a;border-radius:12px;padding:8px;margin-top:8px;"><div style="font-size:11px;">Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin:5px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div><div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div></div></div>' +
    '<div style="font-weight:900;font-size:13px;color:#7e22ce;margin:6px 0;">| Points Overview</div>' +
    '<div class="pkg-grid"><div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div><div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;">0</b></div><div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div><div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div></div>' +
    '<div style="font-weight:900;font-size:13px;color:#7e22ce;margin:6px 0;">| Work Detail • Live Duration: ' + micMins + ' mins</div>' +
    '<div class="tab-row"><div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div><div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div></div>' + rec
  );
}
function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });
    var seatsArea = "";
    if (roomState.isPersonal) {
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)"><div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;">' + (s1 ? '🎙️' : '👑') + '</div><div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';
      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" onclick="' + (isLock9 ? \'seat9Locked=false;render();\' : \'tapSeat(\' + i + ')\') + '"><div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div><div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div></div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')"><div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div><div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div><div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }
    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;gap:8px;"><div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div><div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div></div><div style="display:flex;gap:6px;"><button onclick="shareCurrentRoom()" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button><button onclick="minimizeRoom()" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button><button onclick="exitRoom()" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button></div></div><div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;"><span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span><span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span></div>' + seatsArea + '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:130px;"><div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;"><div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';">All</div><div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';">Room</div><div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';">Chat</div></div><div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;"><div style="color:#fde047;">🔔 <b>System:</b> Welcome! Be respectful on mic.</div><div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div><div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined</div></div><div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;"><div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;">📋<br>Task</div><div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;">🎁<br>Chest</div></div></div><div style="display:flex;gap:6px;margin-top:10px;align-items:center;"><input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello..."><button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button><button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button><button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button><button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button><button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button></div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? '30 Seats Mode' : '9 Seats Mode') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="seat9Locked=false;render();"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      // Hala 9-Seat Personal Room: #1 Host Throne on top, #2-#8 Crown Seats, #9 Lockable Seat
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="if(confirm(\'Unlock Seat 9?\')){seat9Locked=false;render();}"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      // Big Party Room: 30 Seats (6x5 Grid)
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}

function _oldRoomSettings() {
  openModal("Room Settings", '<button onclick="closeModal();openCreateRoom()" class="btn" style="width:100%;margin-bottom:8px;">Edit Room Title</button><button onclick="alert(\'Room Wallpaper Updated!\');closeModal()" class="btn-sub" style="width:100%;">Change Wallpaper</button>');
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="seat9Locked=false;render();"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

var hostRecordTab = "today";
function openHostCenterModal(sub) {
  if (sub) hostRecordTab = sub;
  var st = user.stats || {};
  var micMins = Number(st.micMins || 0);
  var pts = Number(user.points || 0);
  var needPts = Math.max(0, 24000 - pts);
  var pct = Math.min(100, Math.floor((pts / 24000) * 100));
  var dt = new Date();
  var dateTag = (dt.getMonth()+1) + "." + dt.getDate() + "-" + (dt.getMonth()+1) + "." + dt.getDate();

  var recordHtml = micMins > 0 ?
    '<div style="display:flex;justify-content:space-between;padding:9px 4px;border-bottom:1px solid #f1f5f9;font-size:11.5px;"><span>Today</span><span>Live</span><b>' + micMins + ' mins</b><b style="color:#0d9488;">' + pts + '</b></div>' :
    '<div style="text-align:center;padding:24px 10px;color:#94a3b8;font-size:12px;">📄<br>No live record yet</div>';

  openModal("Host Center",
    '<div style="background:linear-gradient(135deg,#9333ea,#ec4899);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
        '<div style="width:44px;height:44px;border-radius:50%;background:#fde047;color:#78350f;font-weight:900;font-size:10px;display:flex;align-items:center;justify-content:center;text-align:center;">Mame<br>Family</div>' +
        '<div><b style="font-size:15px;">' + user.name + '</b><div style="font-size:11px;opacity:0.9;">ID: ' + user.uid + ' 📋</div></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.2);">' +
        '<span>🕒 ' + micMins + ' mins (UTC+3)</span><span onclick="closeModal();openAgency()" style="cursor:pointer;">👥 Mosabit Family &gt;</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:10px;">' +
        '<div><div style="font-size:10.5px;opacity:0.9;">Gift Income <span style="background:rgba(255,255,255,0.2);padding:1px 5px;border-radius:6px;">Last 7 days</span></div><b style="font-size:20px;">' + pts.toLocaleString() + '</b></div>' +
        '<div style="text-align:right;"><div style="font-size:10.5px;opacity:0.9;">Hourly income</div><b style="font-size:20px;">' + (pts >= 24000 ? '600' : '0') + ' /h</b></div>' +
      '</div>' +
      '<div style="background:#fff;color:#0f172a;border-radius:12px;padding:9px;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;"><span>Still need <b style="color:#ea580c;">' + needPts.toLocaleString() + ' points</b> to reach 600 /h</span><span onclick="alert(\'Reach 24,000 weekly gift points to unlock 600/h base salary!\')" style="color:#64748b;cursor:pointer;">Rules &gt;</span></div>' +
        '<div style="height:6px;background:#e2e8f0;border-radius:99px;margin:6px 0;"><div style="height:6px;background:#a855f7;border-radius:99px;width:' + pct + '%;"></div></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;"><span>0 /h</span><span>600 /h</span></div>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0;"><b style="font-size:13.5px;color:#7e22ce;">| Points Overview</b><span style="font-size:11px;background:#f1f5f9;padding:3px 8px;border-radius:8px;">📅 ' + dateTag + '</span></div>' +
    '<div class="pkg-grid">' +
      '<div style="background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;">Total Income</div><b style="font-size:18px;">' + pts.toLocaleString() + '</b></div>' +
      '<div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:11px;color:#0f766e;">Consume &gt;</div><b style="font-size:18px;color:#0f172a;">0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gifts &gt;</div><b>💎 ' + pts.toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Base Salary &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Invitation &gt;</div><b>💎 0</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Tasks &gt;</div><b>💎 0</b></div>' +
    '</div>' +
    '<div style="font-weight:900;font-size:13.5px;color:#7e22ce;margin:8px 0;">| Work Detail</div>' +
    '<div class="acc-box" style="width:50%;text-align:center;"><div style="font-size:11px;color:#64748b;">Live Duration</div><b style="font-size:16px;">' + micMins + ' mins</b></div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (hostRecordTab==='today'?'act':'') + '" onclick="openHostCenterModal(\'today\')">Today\'s live record</div>' +
      '<div class="tab-btn ' + (hostRecordTab==='stats'?'act':'') + '" onclick="openHostCenterModal(\'stats\')">Daily Statistics</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;padding:4px;"><span>Start time</span><span>End time</span><span>Duration</span><span>points</span></div>' +
    recordHtml +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;margin-top:10px;">Go to Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      // Hala 9-Seat Personal Room: #1 Host Throne on top, #2-#8 Crown Seats, #9 Lockable Seat
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="if(confirm(\'Unlock Seat 9?\')){seat9Locked=false;render();}"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      // Big Party Room: 30 Seats (6x5 Grid)
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}

function _oldRoomSettings() {
  openModal("Room Settings", '<button onclick="closeModal();openCreateRoom()" class="btn" style="width:100%;margin-bottom:8px;">Edit Room Title</button><button onclick="alert(\'Room Wallpaper Updated!\');closeModal()" class="btn-sub" style="width:100%;">Change Wallpaper</button>');
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

function openHostCenterModal() {
  openModal("Host Center",
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Today Live Duration</div><b>01h 45m</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Hourly Income</div><b>600/h</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gift Income</div><b>' + Number(user.points).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Agency</div><b>Mosabit Family</b></div>' +
    '</div>' +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;">View Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var totalGifts = 0;
    Object.keys(roomState.seats || {}).forEach(function(k) { totalGifts += Number(roomState.seats[k].gifts || 0); });

    var seatsArea = "";
    if (roomState.isPersonal) {
      // Hala 9-Seat Personal Room: #1 Host Throne on top, #2-#8 Crown Seats, #9 Lockable Seat
      var s1 = roomState.seats[1];
      var topThrone = '<div style="text-align:center;margin:6px 0 10px;" onclick="tapSeat(1)">' +
        '<div style="width:54px;height:54px;margin:0 auto;border-radius:50%;background:' + (s1 ? '#10b981' : 'rgba(255,255,255,0.14)') + ';border:2.5px solid #fde047;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 0 16px rgba(253,224,71,0.5);">' + (s1 ? '🎙️' : '👑') + '</div>' +
        '<div style="font-size:11px;font-weight:800;color:#fde047;margin-top:3px;">' + (s1 ? s1.name : '1 • Host') + '</div></div>';

      var subSeats = "";
      for (var i = 2; i <= 9; i++) {
        var occ = roomState.seats[i];
        var isLock9 = (i === 9 && seat9Locked && !occ);
        var clickFn = isLock9 ? 'onclick="if(confirm(\'Unlock Seat 9?\')){seat9Locked=false;render();}"' : 'onclick="tapSeat(\' + i + ')"';
        subSeats += '<div class="seat ' + (occ ? 'on' : '') + '" ' + clickFn + '>' +
          '<div class="seat-c" style="width:44px;height:44px;background:' + (isLock9 ? 'rgba(255,255,255,0.08)' : (occ ? '#10b981' : 'rgba(234,179,8,0.22)')) + ';border-color:' + (isLock9 ? '#94a3b8' : '#fde047') + ';">' + (isLock9 ? '🔒' : (occ ? '🎙️' : '👑')) + '</div>' +
          '<div class="seat-n" style="color:' + (occ ? '#fde047' : '#e2e8f0') + '">' + (isLock9 ? '9' : (occ ? occ.name : i)) + '</div>' +
        '</div>';
      }
      seatsArea = topThrone + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin-bottom:8px;">' + subSeats + '</div>';
    } else {
      // Big Party Room: 30 Seats (6x5 Grid)
      var seatsHtml = "";
      for (var j = 1; j <= 30; j++) {
        var occ30 = roomState.seats[j];
        seatsHtml += '<div class="seat ' + (occ30 ? 'on' : '') + '" onclick="tapSeat(\' + j + ')">' +
          '<div class="seat-c">' + (occ30 ? '🎙️' : j) + '</div>' +
          '<div class="seat-n" style="color:' + (occ30 ? '#fde047' : '#fff') + '">' + (occ30 ? occ30.name : 'Seat ' + j) + '</div>' +
          '<div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ30 ? occ30.gifts : 0) + '</div></div>';
      }
      seatsArea = '<div class="seats">' + seatsHtml + '</div>';
    }

    root.innerHTML = '<div class="room-fs" style="background:' + roomBgTheme + ';">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#f59e0b;color:#0f172a;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;">ET</div>' +
          '<div><div style="font-weight:900;font-size:14px;">' + roomState.name + '</div><div style="font-size:10.5px;color:#cbd5e1;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button onclick="shareCurrentRoom()" title="Share Room" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;">↗️</button>' +
          '<button onclick="minimizeRoom()" title="Minimise Room" style="background:rgba(255,255,255,0.18);color:#fff;border:1px solid #fde047;border-radius:50%;width:32px;height:32px;font-size:15px;font-weight:900;">—</button>' +
          '<button onclick="exitRoom()" title="Exit Room" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:14px;font-weight:900;">✕</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:800;">' +
        '<span onclick="openRecharge()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#fde047;cursor:pointer;">🪙 ' + Number(user.coins).toLocaleString() + ' &gt;</span>' +
        '<span onclick="openGameCenter()" style="background:rgba(0,0,0,0.35);padding:4px 10px;border-radius:99px;color:#38bdf8;cursor:pointer;">🎮 ' + totalGifts.toLocaleString() + ' &gt;</span>' +
      '</div>' +
      seatsArea +
      '<div style="display:flex;gap:8px;flex:1;margin-top:8px;min-height:140px;">' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:10px;font-weight:800;">' +
          '<div onclick="roomFilterTab=\'all\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='all'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">All</div>' +
          '<div onclick="roomFilterTab=\'room\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='room'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Room</div>' +
          '<div onclick="roomFilterTab=\'chat\';render()" style="writing-mode:vertical-rl;padding:8px 4px;border-radius:8px;background:' + (roomFilterTab==='chat'?'#14b8a6':'rgba(255,255,255,0.12)') + ';cursor:pointer;">Chat</div>' +
        '</div>' +
        '<div id="r-chat" style="flex:1;background:rgba(0,0,0,0.32);border-radius:14px;padding:10px;font-size:11.5px;overflow-y:auto;">' +
          '<div style="color:#fde047;line-height:1.45;">🔔 <b>System:</b> Welcome to the voice chat room! Please follow rules: 1. Use respectful language. 2. Violators may be muted or banned.</div>' +
          '<div onclick="editRoomAnnouncement()" style="background:rgba(255,255,255,0.1);border-radius:10px;padding:7px 9px;margin-top:6px;cursor:pointer;"><b style="color:#fb923c;">Announcement:</b> ' + roomAnnouncement + '</div>' +
          '<div style="margin-top:6px;color:#38bdf8;">💎 <b>' + user.name + '</b> joined the room</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end;">' +
          '<div onclick="openTaskCenter(\'tasks\')" style="background:rgba(0,0,0,0.45);border:1px solid #fde047;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">📋<br>Task</div>' +
          '<div onclick="openGameCenter()" style="background:rgba(0,0,0,0.45);border:1px solid #f59e0b;border-radius:12px;padding:6px;text-align:center;font-size:9.5px;font-weight:800;cursor:pointer;">🎁<br>Chest</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;align-items:center;">' +
        '<input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello...">' +
        '<button onclick="sendChat()" class="btn" style="border-radius:20px;padding:9px 13px;">Send</button>' +
        '<button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button>' +
        '<button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button>' +
        '<button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button>' +
        '<button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.22);color:#fff;font-size:15px;flex-shrink:0;">⊞</button>' +
      '</div></div>';
    return;
  }

  var body = "";
  if (mode === "cashout") {
    body = '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Currency Type</div><select id="pt-cur" class="inp" onchange="selectedCurrency=this.value">' + curOpts + '</select>' +
      '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Payment Method</div><select id="pt-method" class="inp" onchange="selectedPayMethod=this.value">' + payOpts + '</select>' +
      '<input id="pt-acc" class="inp" placeholder="Account Number / Phone / Wallet Address">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Points amount for cashing out</span><span onclick="fillAllPoints(\'cashout\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Please enter the quantity (Min 100,000)">' +
      '<div style="color:#ef4444;font-size:11px;margin-bottom:10px;">Enter a multiple of 100,000 (3% platform service fee applies)</div>' +
      '<button onclick="submitPoints(\'cashout\')" class="btn-teal" style="width:100%;">Withdraw</button>';
  } else if (mode === "exchange") {
    body = '<div class="acc-box">Exchange rate: <b>100,000 Points = 9,000 Coins</b> (10,000 = 900 ratio)</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (x100,000)</span><span onclick="fillAllPoints(\'exchange\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'exchange\')" class="btn-teal" style="width:100%;">Exchange Points</button>';
  } else {
    body = '<div style="display:flex;gap:6px;"><input id="pt-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'pt-to\',\'pt-chk-res\')" class="btn-sub" style="flex-shrink:0;">Check</button></div>' +
      '<div id="pt-chk-res" style="font-size:11.5px;margin:4px 0 8px;">' + (checkedTargetName ? 'Verified: ' + checkedTargetName : '') + '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:12px;font-weight:800;">Amount (Fee: 3% | Min 100,000)</span><span onclick="fillAllPoints(\'transfer\')" style="color:#14b8a6;font-weight:900;font-size:12px;cursor:pointer;">All</span></div>' +
      '<input id="pt-amt" type="number" class="inp" placeholder="Enter Amount (Min 100,000)">' +
      '<button onclick="submitPoints(\'transfer\')" class="btn-teal" style="width:100%;">Transfer Points</button>';
  }

  openModal("Points",
    '<div style="background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#fff;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;">Points Balance</div>' +
      '<div style="font-size:24px;font-weight:900;margin:4px 0;">' + Number(user.points).toLocaleString() + '</div>' +
      '<div style="font-size:11.5px;display:flex;align-items:center;gap:6px;">Frozen Points: <b>' + frozenText + '</b> <span onclick="showFrozenEye=!showFrozenEye;openPointsHub(\' + mode + '\')" style="cursor:pointer;font-size:15px;">👁️</span></div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='cashout'?'act':'') + '" onclick="openPointsHub(\'cashout\')">Cash out</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openPointsHub(\'exchange\')">Exchange</div>' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openPointsHub(\'transfer\')">Transfer</div>' +
    '</div>' + body
  );
}
function fillAllPoints(mode) {
  var maxAll = Math.floor(Number(user.points) / 100000) * 100000;
  var el = document.getElementById("pt-amt");
  if (el) el.value = maxAll > 0 ? maxAll : Math.floor(Number(user.points));
}
function submitPoints(mode) {
  var points = Number((document.getElementById("pt-amt") && document.getElementById("pt-amt").value) || 0);
  var method = document.getElementById("pt-method") ? document.getElementById("pt-method").value : "";
  var account = document.getElementById("pt-acc") ? document.getElementById("pt-acc").value.trim() : "";
  var toUid = document.getElementById("pt-to") ? document.getElementById("pt-to").value.trim() : "";
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: mode, points: points, currency: selectedCurrency, method: method, account: account, toUid: toUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openCoinSeller(mode) {
  mode = mode || "transfer";
  var body = "";
  if (mode === "transfer") {
    body = '<div style="display:flex;gap:6px;"><input id="cs-to" class="inp" style="margin:0;" placeholder="Enter User ID"><button onclick="checkTargetUser(\'cs-to\',\'cs-chk\')" class="btn-sub" style="flex-shrink:0;">Check ID</button></div>' +
      '<div id="cs-chk" style="font-size:11.5px;margin:4px 0 8px;"></div>' +
      '<select id="cs-role" class="inp"><option value="user">Transfer to User</option><option value="seller">Transfer to Coin Seller</option></select>' +
      '<input id="cs-amt" type="number" class="inp" placeholder="Enter Coins Amount">' +
      '<button onclick="submitSellerTransfer()" class="btn-teal" style="width:100%;">Transfer</button>' +
      '<div onclick="alert(\'All coin transfers are recorded in your Seller Ledger.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Transfer Details &gt;</div>';
  } else if (mode === "recharge") {
    var minText = sellerPayCur === "USDT" ? "Minimum 10 USDT ($10)" : "Minimum 180 ETB";
    body = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
        '<button onclick="sellerPayCur=\'USDT\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='USDT'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in USDT ($)</button>' +
        '<button onclick="sellerPayCur=\'ETB\';openCoinSeller(\'recharge\')" class="' + (sellerPayCur==='ETB'?'btn-teal':'btn-sub') + '" style="flex:1;padding:7px;">Pay in ETB (Birr)</button>' +
      '</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="setSellerPkg(990000,100)"><b style="color:#f59e0b;">990,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$100 USDT':'18,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(1980000,200)"><b style="color:#f59e0b;">1,980,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$200 USDT':'36,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(9900000,1000)"><b style="color:#f59e0b;">9,900,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$1,000 USDT':'180,000 ETB') + '</div></div>' +
        '<div class="pkg-box" onclick="setSellerPkg(30000000,3000)"><b style="color:#f59e0b;">30,000,000</b><div style="font-size:11px;color:#64748b;">' + (sellerPayCur==='USDT'?'$3,000 Senior':'540,000 ETB') + '</div></div>' +
      '</div>' +
      '<input id="cs-custom-pay" type="number" class="inp" placeholder="Custom Amount (' + minText + ')" oninput="calcSellerCustom()">' +
      '<div id="cs-custom-out" style="font-size:12px;color:#0d9488;font-weight:800;margin-bottom:8px;">Selected: ' + sellerCustomCoins.toLocaleString() + ' Coins</div>' +
      '<input id="cs-tx" class="inp" placeholder="Enter Payment Transaction ID / Receipt">' +
      '<button onclick="submitSellerRecharge()" class="btn-teal" style="width:100%;">Recharge</button>' +
      '<div onclick="openRecharge()" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">View Official Bank / USDT / ShegerPay Accounts &gt;</div>';
  } else {
    body = '<div class="acc-box">My Points: <b>' + Number(user.points).toLocaleString() + '</b> (Rate: 1,000,000 Pts = 980,000 Coins)</div>' +
      '<div class="pkg-grid">' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=1000000"><b>980,000 Coins</b><div style="font-size:11px;color:#0d9488;">1,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=2000000"><b>1,960,000 Coins</b><div style="font-size:11px;color:#0d9488;">2,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=10000000"><b>9,800,000 Coins</b><div style="font-size:11px;color:#0d9488;">10,000,000 Pts</div></div>' +
        '<div class="pkg-box" onclick="document.getElementById(\'cs-ex-pts\').value=30000000"><b>30,000,000 Coins</b><div style="font-size:11px;color:#0d9488;">30,000,000 Pts</div></div>' +
      '</div>' +
      '<input id="cs-ex-pts" type="number" class="inp" placeholder="Custom Exchange Points (Min 100,000)">' +
      '<button onclick="submitSellerExchange()" class="btn-teal" style="width:100%;">Exchange</button>' +
      '<div onclick="alert(\'Exchange Details: Instant conversion with 3% platform fee.\')" style="text-align:center;color:#14b8a6;font-size:12px;font-weight:800;margin-top:10px;cursor:pointer;">Exchange Details &gt;</div>';
  }

  openModal("Coin Seller",
    '<div style="background:linear-gradient(135deg,#fef08a,#fde047);color:#78350f;padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-size:12px;font-weight:800;">My Balance • Current level: ' + (user.coins >= 10000000 ? 'Senior Seller' : 'Standard Seller') + '</div>' +
      '<div style="font-size:24px;font-weight:900;margin-top:4px;">' + Number(user.coins).toLocaleString() + '</div>' +
    '</div>' +
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (mode==='transfer'?'act':'') + '" onclick="openCoinSeller(\'transfer\')">Transfer</div>' +
      '<div class="tab-btn ' + (mode==='recharge'?'act':'') + '" onclick="openCoinSeller(\'recharge\')">Recharge</div>' +
      '<div class="tab-btn ' + (mode==='exchange'?'act':'') + '" onclick="openCoinSeller(\'exchange\')">Exchange</div>' +
    '</div>' + body
  );
}
function setSellerPkg(coins, usd) {
  sellerCustomCoins = coins;
  sellerCustomCost = sellerPayCur === "USDT" ? usd : usd * 180;
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "Selected: " + coins.toLocaleString() + " Coins (" + sellerCustomCost.toLocaleString() + " " + sellerPayCur + ")";
}
function calcSellerCustom() {
  var val = Number(document.getElementById("cs-custom-pay").value || 0);
  sellerCustomCost = val;
  sellerCustomCoins = sellerPayCur === "USDT" ? Math.floor(val * 9900) : Math.floor((val / 180) * 9900);
  var el = document.getElementById("cs-custom-out");
  if (el) el.innerText = "You receive: " + sellerCustomCoins.toLocaleString() + " Coins";
}
function submitSellerTransfer() {
  var toUid = (document.getElementById("cs-to").value || "").trim();
  var amt = Number(document.getElementById("cs-amt").value || 0);
  fetch("/api/coins/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, toUid: toUid, amount: amt }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user.coins = d.coins; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function submitSellerRecharge() {
  var minReq = sellerPayCur === "USDT" ? 10 : 180;
  if (sellerCustomCost < minReq) { alert("Minimum is " + minReq + " " + sellerPayCur); return; }
  var txRef = (document.getElementById("cs-tx").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, method: "Coin Seller (" + sellerPayCur + ")", coins: sellerCustomCoins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}
function submitSellerExchange() {
  var pts = Number(document.getElementById("cs-ex-pts").value || 0);
  fetch("/api/points/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, mode: "exchange", points: pts }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}

function openRecharge() {
  var agList = (agencies.length ? agencies : [{ uid: "1005167", name: "Mosabit Official Agency", whatsapp: "+251919108311", rate: "100,000 Coins / 10 USDT" }]).map(function(a) {
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;background:#fff;border:1px solid #fed7aa;border-radius:10px;margin-top:6px;"><div><b>' + a.name + '</b><div style="font-size:10.5px;color:#64748b;">ID: ' + a.uid + ' • ' + a.rate + '</div></div><a href="https://wa.me' + a.whatsapp.replace("+","") + '" target="_blank" class="btn" style="padding:5px 10px;font-size:11px;text-decoration:none;">Buy</a></div>';
  }).join("");

  openModal("Recharge",
    '<div style="display:flex;gap:6px;"><input id="rc-uid" class="inp" style="margin:0;" value="' + user.uid + '" placeholder="User ID"><button onclick="checkTargetUser(\'rc-uid\',\'rc-usr-chk\')" class="btn-sub" style="flex-shrink:0;">Confirm</button></div>' +
    '<div id="rc-usr-chk" style="font-size:11.5px;margin:4px 0 8px;color:#10b981;font-weight:800;">Account: ' + user.name + '</div>' +
    '<div style="font-size:12px;font-weight:800;margin-bottom:4px;">Country / Region</div><select class="inp"><option>Ethiopia (ETB / Telebirr / CBE)</option><option>Global (USDT TRC20 / Binance)</option><option>Kenya (M-Pesa)</option><option>USA / Europe (USD / PayPal)</option></select>' +
    '<div class="acc-box"><b>Official Agency Recharge</b>' + agList + '</div>' +
    '<div class="acc-box">' +
      '<div><b>1. ShegerPay Auto Gateway:</b> <a href="https://shegerpay.com" target="_blank" style="color:#ff6b00;font-weight:900;">Open ShegerPay.com -&gt;</a></div>' +
      '<div style="margin-top:5px;"><b>2. CBE Bank (MOHAMMEDSABIT):</b> <span class="code-pill">1000273060937</span></div>' +
      '<div style="margin-top:5px;"><b>3. Telebirr (MOHAMMEDSABIT):</b> <span class="code-pill">+251919108311</span></div>' +
      '<div style="margin-top:5px;word-break:break-all;"><b>4. Binance USDT (TRC20/BEP20):</b> <span class="code-pill">TYdr3JdbDzhxjfsGeU3yazNAmTbKHBuNcE</span></div>' +
    '</div>' +
    '<select id="rc-pkg" class="inp"><option value="10000">10,000 Coins (180 ETB / 1 USDT)</option><option value="100000">100,000 Coins (1,800 ETB / 10 USDT)</option><option value="500000">500,000 Coins (9,000 ETB / 50 USDT)</option></select>' +
    '<select id="rc-method" class="inp"><option value="ShegerPay Auto">ShegerPay.com</option><option value="Telebirr (+251919108311)">Telebirr (+251919108311)</option><option value="CBE Bank (1000273060937)">CBE Bank (1000273060937)</option><option value="Binance USDT TRC20">Binance USDT (TRC20)</option></select>' +
    '<input id="rc-ref" class="inp" placeholder="Enter Transaction ID / Receipt Reference">' +
    '<button onclick="submitRecharge()" class="btn" style="width:100%;">Recharge Now</button>'
  );
}
function submitRecharge() {
  var targetUid = (document.getElementById("rc-uid").value || user.uid).trim();
  var coins = Number(document.getElementById("rc-pkg").value || 0);
  var method = document.getElementById("rc-method").value;
  var txRef = (document.getElementById("rc-ref").value || "").trim();
  fetch("/api/recharge/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: targetUid, name: user.name, method: method, coins: coins, txRef: txRef }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { alert(d.msg); closeModal(); } else alert(d.msg); });
}

function openAgency() {
  var totPts = Number(user.commissionVault || 0) + Number(user.points || 0);
  var rate = totPts >= 2000000 ? 8 : 4;
  var pct = Math.min(100, Math.floor((totPts / 2000000) * 100));
  openModal("Agency Center",
    '<div style="background:linear-gradient(135deg,#ccfbf1,#99f6e4);padding:14px;border-radius:16px;margin-bottom:10px;">' +
      '<div style="font-weight:900;font-size:16px;">Mosabit Family</div><div style="font-size:11.5px;color:#0f766e;">ID: ' + user.uid + '</div>' +
      '<div style="display:flex;gap:8px;margin:10px 0;"><button onclick="inviteAgencyPrompt(\'Host\')" class="btn-teal" style="flex:1;padding:8px;">Invite Host</button><button onclick="inviteAgencyPrompt(\'Sub-Agency\')" class="btn" style="flex:1;padding:8px;background:#0284c7;">Invite Agency</button></div>' +
      '<div style="font-size:12.5px;">My Income Today: <b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Total Host Points (30d): <b>' + totPts.toLocaleString() + '</b></div>' +
      '<div style="font-size:12.5px;">Commission Rate: <b>' + rate + '%</b></div>' +
      '<div style="background:#fff;border-radius:10px;padding:8px;margin-top:8px;"><div style="font-size:11px;color:#0f766e;">Still need ' + Math.max(0, 2000000 - totPts).toLocaleString() + ' to reach next level 8%</div><div style="height:6px;background:#e2e8f0;border-radius:99px;margin-top:5px;"><div style="height:6px;background:#14b8a6;border-radius:99px;width:' + pct + '%;"></div></div></div>' +
    '</div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Points Today</div><b>' + Number(user.commissionVault || 0).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Host Number</div><b>0</b></div>' +
    '</div>' +
    '<div class="acc-box"><b>Contact Admin</b>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>WhatsApp: <b>+251919108311</b></span><a href="https://wa.me" target="_blank" class="btn-teal" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;"><span>Telegram: <b>@0919108311</b></span><a href="https://t.me" target="_blank" class="btn-sub" style="padding:5px 10px;text-decoration:none;font-size:11px;">Contact</a></div>' +
    '</div>'
  );
}
function inviteAgencyPrompt(kind) { vcAsk('Invite ' + kind, 'Enter ' + kind + ' User ID', function(id) { alert(kind + ' invitation sent to ID: ' + id + '!'); }); }
function openSocialModal(sub) {
  sub = sub || "following";
  var list = sub === "followers" ? (user.followers || []) : (user.following || []);
  var rows = list.length ? list.map(function(id) { return '<div style="padding:8px;border-bottom:1px solid #f1f5f9;">User ID: <b>' + id + '</b></div>'; }).join("") : '<p style="color:#64748b;font-size:12px;">No users yet. Follow hosts in Rooms or Moments!</p>';
  openModal("Social & Friends",
    '<div class="tab-row">' +
      '<div class="tab-btn ' + (sub==='following'?'act':'') + '" onclick="openSocialModal(\'following\')">Following (' + (user.following||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='followers'?'act':'') + '" onclick="openSocialModal(\'followers\')">Followed (' + (user.followers||[]).length + ')</div>' +
      '<div class="tab-btn ' + (sub==='friends'?'act':'') + '" onclick="openSocialModal(\'friends\')">Friends</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:10px;"><input id="flw-id" class="inp" style="margin:0;" placeholder="Enter User ID to Follow"><button onclick="doFollow()" class="btn" style="flex-shrink:0;">Follow</button></div>' + rows
  );
}
function doFollow() {
  var targetUid = (document.getElementById("flw-id").value || "").trim();
  if (!targetUid) return;
  fetch("/api/social/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, targetUid: targetUid }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; openSocialModal("following"); render(); } });
}
function openGiftPicker() {
  var gifts = [
    { name: "Ethiopian Jabanaa", icon: "🫖", anim: "roar", cost: 100 },
    { name: "Cute Walking Cat", icon: "🐱", anim: "drive", cost: 500 },
    { name: "Golden Crown", icon: "👑", anim: "roar", cost: 2000 },
    { name: "Roaring Lion King", icon: "🦁", anim: "roar", cost: 15000 },
    { name: "Royal Supercar", icon: "🏎️", anim: "drive", cost: 50000 },
    { name: "Dragon Kirin Gold", icon: "🐉", anim: "drive", cost: 100000 }
  ];
  openModal("Send Animated Gift", '<div class="pkg-grid">' + gifts.map(function(g) {
    return '<div onclick="sendGiftItem(\' + g.name + '\',\' + g.icon + '\',\' + g.anim + '\',' + g.cost + ')" class="pkg-box"><div style="font-size:28px;">' + g.icon + '</div><b>' + g.name + '</b><div style="font-size:11px;color:#ea580c;">' + g.cost.toLocaleString() + ' Coins</div></div>';
  }).join("") + '</div>');
}
function sendGiftItem(giftName, giftIcon, giftAnim, cost) {
  if (user.coins < cost) { alert("Insufficient Coins Balance!"); return; }
  closeModal();
  socket.emit("send_gift", { roomId: activeRoomId, fromUid: user.uid, fromName: user.name, seatNum: mySeat || 1, giftName: giftName, giftIcon: giftIcon, giftAnim: giftAnim, cost: cost });
}
async function openGameCenter() {
  openModal("Game Center (130+ Games)", '<div style="text-align:center;padding:18px;"><div class="mascot-walk">🐱🫖</div><div style="font-weight:800;font-size:13px;color:#ea580c;margin-top:6px;">Loading Your Purchased Games...</div></div>');
  var games = [];
  try { var r = await fetch("/games-list.json"); games = await r.json(); } catch (e) {}
  if (!Array.isArray(games) || !games.length) {
    games = [{ name: "Money Wheel VIP", url: "/games/CASINO_BUNDLE/Money-Wheel/Main/index.html" }, { name: "Balloon Crash", url: "https://mosabitshob.com" }, { name: "Chicken Road", url: "https://mosabitshob.com" }, { name: "Lucky Card", url: "https://mosabitshob.com" }];
  }
  openModal("Game Center (" + games.length + " Games)", '<div class="pkg-grid">' + games.map(function(g) {
    var title = (g.name || g.title || "VIP Game").replace(/'/g, "");
    var rawUrl = g.url || g.path || g.file || "";
    var finalUrl = rawUrl.indexOf("http") === 0 ? rawUrl : (rawUrl.indexOf("/") === 0 ? rawUrl : "/games/" + rawUrl);
    return '<div onclick="launchGame(\'\' + title + '\',\'\' + finalUrl + '\')" class="pkg-box"><div style="font-size:24px;">🎮</div><b>' + title + '</b></div>';
  }).join("") + '</div>');
}
function launchGame(title, url) { fetch('/api/task/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:user.uid,taskId:'gamesPlayed',action:'progress',reward:1})}).then(function(r){return r.json()}).then(function(d){if(d.ok)user=d.user}).catch(function(){});
  document.getElementById("modal-root").innerHTML = '<div style="position:fixed;inset:0;background:#0f172a;z-index:4000;display:flex;flex-direction:column;"><div style="background:#1e1b4b;color:#fff;padding:28px 14px 10px;display:flex;justify-content:space-between;align-items:center;"><b>🎮 ' + title + '</b><button onclick="closeModal()" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-weight:800;">Exit Game</button></div><iframe src="' + url + '" style="flex:1;width:100%;border:none;background:#000;" allow="autoplay; fullscreen"></iframe></div>';
}
function openTaskCenter(subTab) {
  subTab = subTab || "tasks";
  var tState = user.tasks || {};
  var st = user.stats || {};
  var wealthLv = 1;
  var todayEarn = 0, weekEarn = 0;
  Object.keys(tState).forEach(function(k) {
    if (tState[k] && tState[k].claimed) { todayEarn += Number(tState[k].val || 0); weekEarn += Number(tState[k].val || 0); }
  });

  var now = new Date();
  var remH = 23 - now.getHours(), remM = 59 - now.getMinutes(), remS = 59 - now.getSeconds();
  var timerStr = (remH < 10 ? "0" : "") + remH + ":" + (remM < 10 ? "0" : "") + remM + ":" + (remS < 10 ? "0" : "") + remS + " (GMT+3)";

  var dailyTasks = [
    { id: "t_room5", icon: "🎙️", title: "Stay in a Room for 5 Minutes", cur: st.roomMins || 0, req: 5, unit: "mins", reward: 500, label: "500 EXP", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_flw5", icon: "👤", title: "Follow 5 Hosts", cur: (user.following||[]).length, req: 5, unit: "hosts", reward: 500, label: "X7 Days Frame", type: "coins", go: "openSocialModal(\'following\')" },
    { id: "t_rc1", icon: "💳", title: "Recharge Once", cur: st.recharged || 0, req: 1, unit: "time", reward: 100, label: "100 Coins", type: "coins", go: "openRecharge()" },
    { id: "t_gift100", icon: "🫖", title: "Send 100 \"Jabanaa\" Lucky Gifts", cur: st.giftsSent || 0, req: 100, unit: "gifts", reward: 10, label: "10 Coins", type: "coins", go: "closeModal();setTab('room')" },
    { id: "t_game1", icon: "🎡", title: "Playing Money Wheel VIP", cur: st.gamesPlayed || 0, req: 1, unit: "game", reward: 300, label: "X10 Days Car", type: "coins", go: "openGameCenter()" },
    { id: "t_win500", icon: "🎮", title: "Win 500 Coins in [Casino Games]", cur: st.gamesPlayed || 0, req: 2, unit: "plays", reward: 10, label: "10 Points", type: "points", go: "openGameCenter()" },
    { id: "t_win10k", icon: "⚔️", title: "Win 10,000 Coins in [Royal Battle]", cur: st.gamesPlayed || 0, req: 5, unit: "plays", reward: 50, label: "50 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win100k", icon: "🦁", title: "Win 100,000 Coins in [Jungle Hunt]", cur: st.gamesPlayed || 0, req: 10, unit: "plays", reward: 100, label: "100 Coins", type: "coins", go: "openGameCenter()" },
    { id: "t_win200k", icon: "🌊", title: "Win 200,000 Coins in [Ocean Hunt]", cur: st.gamesPlayed || 0, req: 15, unit: "plays", reward: 300, label: "300 Coins", type: "coins", go: "openGameCenter()" }
  ];

  var hostTasks = [
    { id: "h_party1h", icon: "👑", title: "Join Party and Crowned for 1 hour", cur: st.micMins || 0, req: 60, unit: "mins", reward: 300, label: "300 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_jabanaa", icon: "🫖", title: "Receive an Ethiopian Jabanaa Gift", cur: st.giftsRecv || 0, req: 1, unit: "gift", reward: 10, label: "10 Points", type: "points", go: "closeModal();openPersonalRoom()" },
    { id: "h_kitty", icon: "🐱", title: "Receive a Cute Walking Cat Gift", cur: st.giftsRecv || 0, req: 2, unit: "gifts", reward: 20, label: "20 Points", type: "points", go: "closeModal();openPersonalRoom()" }
  ];

  var headerCard = '<div style="background:linear-gradient(135deg,#34d399,#0d9488);color:#fff;padding:13px;border-radius:16px;margin-bottom:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;"><span>🪙 Task Rewards (Wealth Lv.' + wealthLv + ')</span><span>⏱️ ' + timerStr + '</span></div>' +
    '<div style="background:rgba(255,255,255,0.95);color:#0f172a;border-radius:12px;padding:10px;margin-top:8px;display:flex;justify-content:space-around;">' +
      '<div><div style="font-size:10.5px;color:#64748b;">Today\'s Task Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + todayEarn + '</b></div>' +
      '<div style="width:1px;background:#e2e8f0;"></div>' +
      '<div><div style="font-size:10.5px;color:#64748b;">This Week\'s Earnings</div><b style="font-size:13px;color:#f59e0b;">🪙 ' + weekEarn + '</b></div>' +
    '</div></div>';

  var tabsHtml = '<div class="tab-row">' +
    '<div class="tab-btn ' + (subTab==='tasks'?'act':'') + '" onclick="openTaskCenter(\'tasks\')">Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='host'?'act':'') + '" onclick="openTaskCenter(\'host\')">Host Tasks</div>' +
    '<div class="tab-btn ' + (subTab==='events'?'act':'') + '" onclick="openTaskCenter(\'events\')">Events</div>' +
  '</div>';

  var bodyHtml = "";
  if (subTab === "tasks") {
    var c1Ok = (st.roomMins || 0) >= 5, c2Ok = (user.following || []).length >= 5, c3Ok = (st.giftsSent || 0) >= 10;
    var chestHtml = '<div style="background:linear-gradient(135deg,#fef3c7,#ffedd5);border:1px solid #fed7aa;border-radius:14px;padding:12px;margin-bottom:10px;">' +
      '<b style="color:#9a3412;font-size:14px;">Beginner Rewards</b>' +
      '<div style="font-size:11px;color:#78350f;margin-bottom:8px;">Complete live tasks to unlock treasure chests</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;">' +
        '<div onclick="' + (c1Ok ? "taskAct('chest1','claim',500,'coins')" : "alert('Stay 5 mins in Live Room first!')") + '" style="cursor:pointer;"><span style="background:' + (c1Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c1Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c2Ok ? "taskAct(\'chest2\',\'claim\',1000,\'coins\')" : "alert(\'Follow 5 Hosts first!\')") + '" style="cursor:pointer;"><span style="background:' + (c2Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c2Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
        '<div onclick="' + (c3Ok ? "taskAct(\'chest3\',\'claim\',2500,\'coins\')" : "alert(\'Send 10 Gifts in Room first!\')") + '" style="cursor:pointer;"><span style="background:' + (c3Ok?'#10b981':'#94a3b8') + ';color:#fff;font-size:9px;padding:2px 6px;border-radius:6px;font-weight:800;">' + (c3Ok?'Claim':'Locked') + '</span><div style="font-size:24px;">🎁</div></div>' +
      '</div></div>';

    var rows = dailyTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:1px solid #e2e8f0;border-radius:99px;padding:5px 14px;font-weight:800;font-size:12px;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;font-size:12px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;font-size:12px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#f59e0b;font-weight:800;">🪙 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = chestHtml + rows;
  } else if (subTab === "host") {
    var micCur = st.micMins || 0;
    var claimed2h = tState["h_mic2h"] && tState["h_mic2h"].claimed;
    var ready2h = micCur >= 120;
    var btn2h = claimed2h ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
      (ready2h ? '<button onclick="taskAct(\'h_mic2h\',\'claim\',500,\'points\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
      '<button onclick="closeModal();openPersonalRoom()" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');

    var hostOverview = '<div class="acc-box" style="background:#f0fdfa;border-color:#99f6e4;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div><b>🎙️ On mic for 2 hours</b><div style="font-size:11px;color:#64748b;">(' + Math.min(micCur, 120) + '/120 mins) • 💎 500</div></div>' + btn2h + '</div>' +
      '<div style="background:#fef9c3;border-radius:10px;padding:8px;margin-top:8px;display:flex;justify-content:space-between;font-size:11px;"><span>Already Claimed: <b>💎 ' + (claimed2h?500:0) + '</b></span><span>Upgrade Reward: <b>💎 1,200</b></span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-top:8px;"><span>Gift Income (7d): <b>💎 ' + Number(user.points).toLocaleString() + '</b></span><span>Hourly income: <b>💎 0/h</b></span></div>' +
      '<div style="font-size:10.5px;color:#0f766e;margin-top:6px;">Upgrade to: <b>600/h → 1200/h → 3000/h → 5000/h</b></div>' +
    '</div><div style="font-weight:900;font-size:13px;margin:8px 0;color:#0f766e;">| Daily Host Tasks</div>';

    var hRows = hostTasks.map(function(t) {
      var claimed = tState[t.id] && tState[t.id].claimed;
      var ready = t.cur >= t.req;
      var btn = claimed ? '<button disabled style="background:#f1f5f9;color:#94a3b8;border:none;border-radius:99px;padding:5px 14px;font-weight:800;">Done</button>' :
        (ready ? '<button onclick="taskAct(\'\' + t.id + '\',\'claim\',\' + t.reward + ',\'\' + t.type + '\')" class="btn-teal" style="border-radius:99px;padding:5px 14px;">Claim</button>' :
        '<button onclick="' + t.go + '" class="btn-teal" style="border-radius:99px;padding:5px 16px;">Go</button>');
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid #f1f5f9;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:24px;">' + t.icon + '</span>' +
          '<div><b style="font-size:12.5px;">' + t.title + '</b><div style="font-size:11px;color:#64748b;">(' + Math.min(t.cur, t.req) + '/' + t.req + ' ' + t.unit + ')</div><div style="font-size:11px;color:#0d9488;font-weight:800;">💎 ' + t.label + '</div></div>' +
        '</div>' + btn + '</div>';
    }).join("");
    bodyHtml = hostOverview + hRows;
  } else {
    var evClaimed = tState["ev_vip_daily"] && tState["ev_vip_daily"].claimed;
    var evReady = (user.vip || 0) >= 1;
    var evBtn = evClaimed ? '<button disabled style="background:#e2e8f0;color:#64748b;border:none;border-radius:99px;padding:6px 14px;font-weight:800;">Done</button>' :
      (evReady ? '<button onclick="taskAct(\'ev_vip_daily\',\'claim\',5000,\'coins\')" class="btn-teal" style="border-radius:99px;padding:6px 14px;">Claim</button>' :
      '<button onclick="openVipClub()" class="btn-teal" style="border-radius:99px;padding:6px 16px;">Go</button>');
    bodyHtml = '<div style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border:1px solid #6ee7b7;border-radius:16px;padding:14px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div style="display:flex;align-items:center;gap:10px;"><span style="font-size:32px;">💎</span><div><b style="color:#065f46;font-size:14px;">VIP Daily Rewards</b><div style="font-size:11.5px;color:#047857;">Unlock with VIP (Current: VIP ' + user.vip + ')</div><div style="font-size:12px;color:#f59e0b;font-weight:900;">🪙 185,000</div></div></div>' + evBtn + '</div>';
  }

  openModal("Task Center", headerCard + tabsHtml + bodyHtml);
}

function taskAct(taskId, action, reward, type) {
  fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: taskId, action: action, reward: reward, type: type }) })
    .then(function(r) { return r.json(); }).then(function(d) {
      if (d.ok) {
        user = d.user;
        if (d.msg) alert(d.msg);
        var nextTab = taskId.indexOf("h_") === 0 ? "host" : (taskId.indexOf("ev_") === 0 ? "events" : "tasks");
        openTaskCenter(nextTab);
        render();
      } else if (d.msg) alert(d.msg);
    });
}

// Live 1-minute Room & Mic heartbeat tracker (counts real live minutes!)
setInterval(function() {
  if (activeRoomId) {
    fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "roomMins", action: "progress", reward: 1 }) })
      .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    if (mySeat > 0 && !muted) {
      fetch("/api/task/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, taskId: "micMins", action: "progress", reward: 1 }) })
        .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) user = d.user; }).catch(function(){});
    }
  }
}, 60000);

function openVipClub() {
  var tiers = [
    { lv: 1, name: "VIP 1 Baron", cost: 10000, perks: "VIP1 Frame + 500 Daily Coins (30d)" },
    { lv: 3, name: "VIP 3 Earl", cost: 80000, perks: "Supercar Entry + 4,000 Daily Coins (30d)" },
    { lv: 5, name: "VIP 5 Emperor", cost: 250000, perks: "Dragon Kirin + Lion Frame (30d)" }
  ];
  openModal("VIP Club (30 Days)", tiers.map(function(t) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div><b>👑 ' + t.name + '</b><div style="font-size:11px;">' + t.perks + '</div><div style="font-size:11px;color:#ea580c;font-weight:900;">' + t.cost.toLocaleString() + ' Coins</div></div><button onclick="buyVip(\' + t.lv + ',\' + t.cost + ')" class="btn" style="padding:7px 12px;">Get VIP</button></div>';
  }).join(""));
}
function buyVip(level, cost) {
  fetch("/api/vip/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, level: level, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openStore() {
  var items = [
    { name: "Star of Fortune Frame", cat: "Frame", cost: 30000, icon: "🌟" },
    { name: "Shark Moto Entry", cat: "Entry", cost: 300000, icon: "🦈" },
    { name: "Dragon-Kirin Gold Car", cat: "Entry", cost: 450000, icon: "🏎️" },
    { name: "DreamyNest Theme", cat: "Theme", cost: 5000, icon: "🌅" }
  ];
  openModal("VIP Store (30 Days)", items.map(function(it) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;align-items:center;">' + media + '<div><b>' + it.name + '</b><div style="font-size:11px;color:#ea580c;">' + it.cost.toLocaleString() + ' Coins (30d)</div></div></div><button onclick="buyItem(\' + it.name.replace(/'/g,"") + '\',\' + it.cat + '\',' + it.cost + ')" class="btn" style="padding:7px 12px;">Buy</button></div>';
  }).join(""));
}
function buyItem(item, category, cost) {
  fetch("/api/store/buy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, item: item, category: category, cost: cost }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { user = d.user; alert(d.msg); closeModal(); render(); } else alert(d.msg); });
}
function openBackpack() {
  var bag = user.bag || [];
  openModal("Backpack", bag.length ? bag.map(function(b) {
    return '<div class="acc-box" style="display:flex;justify-content:space-between;"><b>✨ ' + (b.name || b) + '</b><span style="color:#10b981;font-weight:800;">Equipped</span></div>';
  }).join("") : '<p style="color:#64748b;font-size:13px;">Backpack is empty.</p>');
}

var roomFilterTab = "all";
var roomAnnouncement = "Welcome! Let\'s create a friendly and safe space together!";
var seat9Locked = true;
var roomBgTheme = "linear-gradient(180deg, #1e1b4b, #311042 50%, #0f172a)";

function shareCurrentRoom() {
  var link = "https://onrender.com" + (activeRoomId || "room_101");
  if (navigator.share) {
    navigator.share({ title: roomState ? roomState.name : "Voice Chat ET", text: "Join my Live Voice Room!", url: link }).catch(function(){});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(link);
    alert("Room invite link copied! Share with friends: " + link);
  } else {
    alert("Room Link: " + link);
  }
}

function editRoomAnnouncement() {
  vcAsk("Room Announcement", "Enter room announcement...", function(txt) {
    roomAnnouncement = txt;
    render();
  });
}

function toggleRoomSeatMode() {
  if (!roomState) return;
  roomState.isPersonal = !roomState.isPersonal;
  render();
}

function openRoomSettings() {
  var is9 = roomState && roomState.isPersonal;
  openModal("Room Settings",
    '<div class="pkg-grid">' +
      '<div onclick="closeModal();openCreateRoom()" class="pkg-box">✏️<br><b>Room Title</b></div>' +
      '<div onclick="closeModal();editRoomAnnouncement()" class="pkg-box">📢<br><b>Announcement</b></div>' +
      '<div onclick="toggleRoomSeatMode();closeModal()" class="pkg-box">🪑<br><b>' + (is9 ? 'Switch to 30 Seats' : 'Switch to 9 Seats') + '</b></div>' +
      '<div onclick="seat9Locked=!seat9Locked;closeModal();render()" class="pkg-box">' + (seat9Locked ? '🔓' : '🔒') + '<br><b>' + (seat9Locked ? 'Unlock Seat 9' : 'Lock Seat 9') + '</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#0f172a,#1e3a8a 55%,#090d16)\';closeModal();render()" class="pkg-box">🌌<br><b>Royal Blue BG</b></div>' +
      '<div onclick="roomBgTheme=\'linear-gradient(180deg,#451a03,#78350f 55%,#1c1917)\';closeModal();render()" class="pkg-box">☕<br><b>Coffee Gold BG</b></div>' +
      '<div onclick="toggleMute();closeModal()" class="pkg-box">🎙️<br><b>' + (muted ? 'Unmute Mic' : 'Mute Mic') + '</b></div>' +
      '<div onclick="closeModal();shareCurrentRoom()" class="pkg-box">↗️<br><b>Share Room</b></div>' +
    '</div>'
  );
}

function _oldRoomSettings() {
  openModal("Room Settings", '<button onclick="closeModal();openCreateRoom()" class="btn" style="width:100%;margin-bottom:8px;">Edit Room Title</button><button onclick="alert(\'Room Wallpaper Updated!\');closeModal()" class="btn-sub" style="width:100%;">Change Wallpaper</button>');
}
function openCreateRoom() {
  openModal("Create Your Room", '<input id="cr-name" class="inp" placeholder="Room Title"><select id="cr-tag" class="inp"><option value="PARTY">PARTY</option><option value="CHATTING">CHATTING</option></select><button onclick="submitCreateRoom()" class="btn" style="width:100%;">Start Room</button>');
}
function submitCreateRoom() {
  var roomName = (document.getElementById("cr-name").value || (user.name + "\'s Room")).trim();
  var tag = document.getElementById("cr-tag").value;
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: roomName, tag: tag }) })
    .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) { closeModal(); joinRoom(d.room.id); } });
}
function openPersonalRoom() {
  var myId = "room_" + user.uid;
  var rObj = { id: myId, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: (id === "room_" + user.uid), seats: {} };
  roomState = rObj;
  joinRoom(myId);
  fetch("/api/room/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, hostName: user.name, roomName: rObj.name, tag: "PARTY" }) }).catch(function(){});
}

function openAboutModal() {
  var policies = [
    { id: "priv", title: "Privacy Policy" },
    { id: "terms", title: "User Service Terms" },
    { id: "stream", title: "Streaming Protocol" },
    { id: "child", title: "Child Safety Policy" },
    { id: "rech", title: "User Recharge Agreement" }
  ];
  var rows = policies.map(function(p) {
    return '<div onclick="openPolicyDoc(\'\' + p.id + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:13px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;">' +
      '<b style="font-size:13.5px;color:#0f172a;">' + p.title + '</b><span style="color:#94a3b8;font-weight:900;">&gt;</span></div>';
  }).join("");
  openModal("About Us",
    '<div style="text-align:center;padding:10px 0 16px;">' +
      '<div style="width:62px;height:62px;border-radius:18px;background:linear-gradient(135deg,#ff6b00,#14b8a6);color:#fff;font-weight:900;font-size:18px;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(255,107,0,0.25);">ET</div>' +
      '<div style="font-weight:900;font-size:17px;margin-top:8px;">Voice Chat ET V4.7.0</div>' +
    '</div>' + rows
  );
}

function openPolicyDoc(id) {
  var docs = {
    priv: { t: "Privacy Policy", b: "Voice Chat ET collects only essential profile details (User ID, nickname, avatar, and room activity) to provide live voice chat, coin transfers, and community safety. We never sell your personal data to third parties." },
    terms: { t: "User Service Terms", b: "By using Voice Chat ET, you agree to treat all community members with respect, follow room host rules, and refrain from fraud, spam, or unauthorized coin trading outside official channels." },
    stream: { t: "Streaming Protocol", b: "All live voice rooms must maintain clean, respectful audio. Hate speech, harassment, illegal promotion, or copyrighted abuse on mic will result in immediate mute or room suspension." },
    child: { t: "Child Safety Policy", b: "Voice Chat ET strictly enforces zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and underage access (18+ only). Violators are permanently banned and reported to authorities." },
    rech: { t: "User Recharge Agreement", b: "Virtual Coins purchased via ShegerPay, CBE, Telebirr, or Binance USDT are digital entertainment items used for gifts, VIP Club, and store items. Please verify User ID before confirming payment." }
  };
  var d = docs[id] || docs.priv;
  openModal(d.t, '<div style="font-size:13px;line-height:1.6;color:#334155;padding:6px 2px;">' + d.b + '</div><button onclick="openAboutModal()" class="btn-teal" style="width:100%;margin-top:12px;">Back to About Us</button>');
}

function openSettingModal() {
  openModal("Settings",
    '<div class="acc-box"><b>Edit Nickname</b><div style="display:flex;gap:6px;margin-top:6px;"><input id="set-name" class="inp" style="margin:0;" value="' + user.name + '"><button onclick="saveProfileName()" class="btn" style="flex-shrink:0;">Save</button></div></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>HD Voice Noise Suppression</span><b style="color:#10b981;">ON</b></div>' +
    '<div style="padding:11px 6px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><span>App Version</span><b>V4.7.0 (Cloud)</b></div>' +
    '<button onclick="alert(\'Cache cleared successfully!\')" class="btn-sub" style="width:100%;margin-top:12px;">Clear App Cache</button>'
  );
}

function saveProfileName() {
  var nn = (document.getElementById("set-name").value || "").trim();
  if (!nn) return;
  user.name = nn;
  localStorage.setItem("vc_name", nn);
  fetch("/api/user/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: nn }) });
  alert("Profile name updated!");
  closeModal();
  render();
}

function openInvitationModal() {
  var link = "https://onrender.com" + user.uid;
  openModal("Invite Friends & Earn Rewards",
    '<div class="acc-box"><b>Your Invite Code: <span class="code-pill">' + user.uid + '</span></b><div style="margin-top:6px;font-size:11.5px;">Share your link and earn <b>5,000 Coins + 3% Commission</b> when friends join!</div></div>' +
    '<input class="inp" readonly value="' + link + '">' +
    '<button onclick="navigator.clipboard&&navigator.clipboard.writeText(\'\' + link + '\');alert(\'Invite link copied!\')" class="btn" style="width:100%;">Copy Invite Link</button>'
  );
}

function openLevelBadgeModal(kind) {
  var wealthLv = 1;
  openModal(kind === "badge" ? "My Achievement Badges" : "Wealth & Charm Level",
    '<div class="acc-box"><b>🎤 Mic Level: Lv.33 &nbsp;|&nbsp; 💎 Wealth: Lv.' + wealthLv + ' &nbsp;|&nbsp; 🔮 Charm: Lv.23</b></div>' +
    '<div class="pkg-grid">' +
      '<div class="pkg-box">🏅<br><b>Gold Agent</b></div>' +
      '<div class="pkg-box">🎂<br><b>1st Anniv.</b></div>' +
      '<div class="pkg-box">🌟<br><b>Rising Star</b></div>' +
      '<div class="pkg-box">🐎<br><b>Royal Gallop</b></div>' +
    '</div>'
  );
}

function openHostCenterModal() {
  openModal("Host Center",
    '<div class="pkg-grid">' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Today Live Duration</div><b>01h 45m</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Hourly Income</div><b>600/h</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Gift Income</div><b>' + Number(user.points).toLocaleString() + '</b></div>' +
      '<div class="pkg-box"><div style="font-size:11px;color:#64748b;">Agency</div><b>Mosabit Family</b></div>' +
    '</div>' +
    '<button onclick="closeModal();openTaskCenter(\'host\')" class="btn-teal" style="width:100%;">View Host Tasks</button>'
  );
}

function render() {
  var root = document.getElementById("app");
  if (activeRoomId && roomState && !isRoomMinimized) {
    var seatsHtml = "";
    for (var i = 1; i <= 30; i++) {
      var occ = roomState.seats[i];
      seatsHtml += '<div class="seat ' + (occ ? 'on' : '') + '" onclick="tapSeat(\' + i + ')"><div class="seat-c">' + (occ ? '🎙️' : i) + '</div><div class="seat-n" style="color:' + (occ ? '#fde047' : '#fff') + '">' + (occ ? occ.name : 'Seat ' + i) + '</div><div style="font-size:8.5px;color:#cbd5e1;">🔥 ' + (occ ? occ.gifts : 0) + '</div></div>';
    }
    root.innerHTML = '<div class="room-fs"><div style="display:flex;justify-content:space-between;align-items:center;"><div><div style="font-weight:900;font-size:15px;">' + roomState.name + '</div><div style="font-size:11px;color:#fde047;">ID: ' + roomState.id + ' • ' + zegoStatus + '</div></div><div style="display:flex;gap:8px;"><button onclick="minimizeRoom()" style="background:rgba(255,255,255,0.22);color:#fff;border:1px solid #fde047;border-radius:50%;width:34px;height:34px;font-size:16px;font-weight:900;">—</button><button onclick="exitRoom()" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-size:15px;font-weight:900;">X</button></div></div><div class="seats">' + seatsHtml + '</div><div id="r-chat" style="flex:1;margin-top:10px;background:rgba(0,0,0,0.3);border-radius:14px;padding:10px;font-size:12px;overflow-y:auto;"><div style="color:#fde047;">System: Welcome! Tap any seat (1-30) to speak live.</div></div><div style="display:flex;gap:6px;margin-top:10px;align-items:center;"><input id="c-inp" class="inp" style="margin:0;background:rgba(255,255,255,0.15);color:#fff;border:none;border-radius:20px;" placeholder="Say Hello..."><button onclick="sendChat()" class="btn" style="border-radius:20px;">Send</button><button onclick="toggleMute()" style="width:36px;height:36px;border-radius:50%;border:none;background:' + (muted?'#ef4444':'#10b981') + ';color:#fff;font-size:15px;flex-shrink:0;">' + (muted?'🔇':'🎙️') + '</button><button onclick="openGameCenter()" style="width:36px;height:36px;border-radius:50%;border:none;background:#8b5cf6;color:#fff;font-size:15px;flex-shrink:0;">🎮</button><button onclick="openGiftPicker()" style="width:36px;height:36px;border-radius:50%;border:none;background:#f59e0b;color:#fff;font-size:15px;flex-shrink:0;">🎁</button><button onclick="openRoomSettings()" style="width:36px;height:36px;border-radius:50%;border:none;background:rgba(255,255,255,0.2);color:#fff;font-size:15px;flex-shrink:0;">⊞</button></div></div>';
    return;
  }
  var body = "";
  if (tab === "room") {
    body = '<div class="hdr"><div><b style="font-size:19px;">Follow &nbsp;|&nbsp; Party</b><div style="font-size:11px;">ID: ' + user.uid + '</div></div><button onclick="openPersonalRoom()" style="background:rgba(255,255,255,0.25);color:#fff;border:1px solid #fff;padding:6px 12px;border-radius:20px;font-weight:800;font-size:11px;">🎙️ My Room</button></div>';
    roomList.forEach(function(r) {
      body += '<div class="card" onclick="joinRoom(\'\' + r.id + '\')" style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;"><div><div style="font-weight:900;font-size:15px;">' + r.name + '</div><div style="font-size:12px;color:#64748b;margin-top:4px;"><span style="background:#ff6b00;color:#fff;padding:2px 7px;border-radius:8px;font-size:10px;font-weight:800;">' + r.tag + '</span> Host: ' + r.host + '</div></div><div style="font-weight:900;color:#ff6b00;">🎙️ ' + (r.online || 'LIVE') + '</div></div>';
    });
    body += '<div class="card" onclick="openGameCenter()" style="background:linear-gradient(135deg,#1e1b4b,#311042);color:#fff;cursor:pointer;display:flex;justify-content:space-between;align-items:center;"><div><div style="font-weight:900;font-size:15px;">🎮 Game Center (130+ Games)</div><div style="font-size:11.5px;color:#cbd5e1;margin-top:3px;">Money Wheel, Balloon Crash, Chicken Road & More</div></div><span class="btn" style="padding:6px 12px;font-size:11px;">Play</span></div>';
  } else if (tab === "moment") {
    body = '<div class="hdr"><b style="font-size:18px;">Moments & Topics</b></div><div class="card"><input id="m-topic" class="inp" placeholder="Topic (#EthiopiaVIP)"><input id="m-img" class="inp" placeholder="Photo URL (Optional)"><textarea id="m-txt" class="inp" placeholder="Share a photo or update..."></textarea><button onclick="postMoment()" class="btn" style="width:100%;">Post Moment</button></div>';
    moments.forEach(function(m) {
      var likes = (m.likedBy || []).length;
      var cmts = (m.comments || []).map(function(c) { return '<div style="font-size:12px;background:#fff7ed;padding:5px 8px;border-radius:8px;margin-top:4px;"><b>' + c.name + ':</b> ' + c.text + '</div>'; }).join("");
      body += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;"><b>' + m.name + '</b><span style="font-size:10.5px;color:#94a3b8;">' + m.time + '</span></div>' + (m.topic ? '<div style="color:#ff6b00;font-size:11.5px;font-weight:800;margin-top:4px;">' + m.topic + '</div>' : '') + '<p style="margin:6px 0;font-size:13.5px;">' + m.text + '</p>' + (m.img ? '<img src="' + m.img + '" style="width:100%;border-radius:12px;margin-bottom:8px;">' : '') + '<div style="display:flex;gap:12px;border-top:1px solid #f1f5f9;padding-top:8px;font-size:12px;font-weight:800;"><span onclick="interactMoment(\' + m.id + ',\'like\')" style="color:#ef4444;cursor:pointer;">❤️ Like (' + likes + ')</span><span onclick="promptComment(\' + m.id + ')" style="color:#0284c7;cursor:pointer;">💬 Comment (' + (m.comments||[]).length + ')</span><span onclick="interactMoment(\' + m.id + ',\'share\')" style="color:#10b981;cursor:pointer;">🔁 Share (' + (m.shares||0) + ')</span></div>' + cmts + '</div>';
    });
  } else if (tab === "message") {
    body = '<div class="hdr"><b style="font-size:18px;">Messages</b></div><div class="card" style="padding:10px;"><div class="grid4"><div onclick="alert(\'System: Welcome to Voice Chat ET!\')"><div class="ico" style="background:#3b82f6;">🔔</div>System</div><div onclick="alert(\'Official: 3% Commission & Cashout Active!\')"><div class="ico" style="background:#f59e0b;">📢</div>Official</div><div onclick="alert(\'Orders: Check your Recharge & Seller receipts.\')"><div class="ico" style="background:#10b981;">🧾</div>Orders</div><div onclick="openAgency()"><div class="ico" style="background:#8b5cf6;">🎧</div>Service</div></div></div><div class="card"><div style="font-size:11.5px;color:#64748b;margin-bottom:6px;">Agency / Host Trade Chat • Official WhatsApp: <b>+251919108311</b></div><input id="dm-to" class="inp" placeholder="Recipient User ID..."><input id="dm-txt" class="inp" placeholder="Write message or Coin/Point trade note..."><div style="display:flex;gap:6px;"><button onclick="sendDm()" class="btn" style="flex:1;">Send</button><button onclick="openCoinSeller(\'transfer\')" class="btn-teal" style="flex:1;">Trade Coins</button></div></div>';
    dms.slice().reverse().forEach(function(m) {
      body += '<div class="card" style="padding:10px 14px;"><div style="display:flex;justify-content:space-between;font-size:11.5px;color:#64748b;"><b>' + m.fromName + ' (ID:' + m.fromUid + ') -> ID:' + m.toUid + '</b><span>' + m.time + '</span></div><div style="margin-top:5px;font-size:13.5px;">' + m.text + '</div></div>';
    });
  } else if (tab === "me") {
    var isOwner = (user.uid === "1005167" || user.uid === "1502782");
    var wLv = 1;
    body = '<div style="background:linear-gradient(180deg,#ccfbf1,#fffaf5);padding:34px 16px 12px;">' +
      '<div style="display:flex;align-items:center;gap:12px;" onclick="openSettingModal()">' +
        '<div style="width:58px;height:58px;border-radius:50%;background:linear-gradient(135deg,#f59e0b,#78350f);border:2.5px solid #fde047;color:#fde047;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;text-align:center;flex-shrink:0;">Mame<br>Family</div>' +
        '<div style="flex:1;">' +
          '<div style="font-weight:900;font-size:17px;color:#0f172a;">' + user.name + ' &gt;</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;font-size:10px;font-weight:800;">' +
            '<span style="background:#14b8a6;color:#fff;padding:2px 6px;border-radius:99px;">🎤 ' + wLv + '</span>' +
            '<span style="background:#3b82f6;color:#fff;padding:2px 6px;border-radius:99px;">💎 1</span>' +
            '<span style="background:#a855f7;color:#fff;padding:2px 6px;border-radius:99px;">🔮 1</span>' +
            '<span style="background:#f59e0b;color:#fff;padding:2px 6px;border-radius:99px;">🪙 Seller</span>' +
            '<span style="background:#0ea5e9;color:#fff;padding:2px 6px;border-radius:99px;">🅰️ AGENCY</span>' +
          '</div>' +
          '<div onclick="event.stopPropagation();navigator.clipboard&&navigator.clipboard.writeText(\'\' + user.uid + '\');alert(\'ID Copied: \' + user.uid + '\')" style="font-size:11.5px;color:#475569;margin-top:4px;cursor:pointer;">ID: <b>' + user.uid + '</b> 📋</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-around;text-align:center;margin-top:14px;padding-top:10px;border-top:1px solid rgba(0,0,0,0.06);">' +
        '<div onclick="openSocialModal(\'followers\')" style="cursor:pointer;"><b style="font-size:16px;">' + (user.followers||[]).length + '</b><div style="font-size:11px;color:#64748b;">Followed</div></div>' +
        '<div onclick="openSocialModal(\'following\')" style="cursor:pointer;"><b style="font-size:16px;">' + (user.following||[]).length + '</b><div style="font-size:11px;color:#64748b;">Following</div></div>' +
        '<div onclick="openSocialModal(\'friends\')" style="cursor:pointer;"><b style="font-size:16px;">' + (user.following||[]).length + '</b><div style="font-size:11px;color:#64748b;">Friends</div></div>' +
      '</div></div>';

    if (isOwner) {
      body += '<div class="card" style="background:linear-gradient(135deg,#1e1b4b,#311042);color:#fff;margin-top:4px;">' +
        '<div style="font-size:11px;color:#fde047;font-weight:800;">👑 OWNER 3% COMMISSION VAULT</div>' +
        '<div style="font-size:19px;font-weight:900;margin-top:2px;">' + Number(user.commissionVault || 0).toLocaleString() + ' Coins / Pts</div>' +
        '<div style="font-size:10px;color:#cbd5e1;margin-top:2px;">CBE: 1000273060937 • Telebirr: +251919108311 • ShegerPay • USDT TRC20</div></div>';
    }

    body += '<div class="card" onclick="openVipClub()" style="background:linear-gradient(90deg,#78350f,#92400e);color:#fff;display:flex;justify-content:space-between;align-items:center;cursor:pointer;">' +
        '<div><b style="color:#fde047;">👑 VIP Club</b><div style="font-size:11px;color:#fef3c7;">Upgrade to VIP and get free coins daily</div></div>' +
        '<span style="background:#fde047;color:#78350f;padding:5px 12px;border-radius:99px;font-weight:900;font-size:11px;">Get VIP</span>' +
      '</div>' +
      '<div class="card" style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div onclick="openRecharge()" style="cursor:pointer;flex:1;"><div style="font-size:11.5px;color:#64748b;">Coins</div><b style="font-size:17px;color:#f59e0b;">🪙 ' + Number(user.coins).toLocaleString() + '</b></div>' +
        '<div style="width:1px;height:28px;background:#e2e8f0;"></div>' +
        '<div onclick="openPointsHub(\'cashout\')" style="cursor:pointer;flex:1;padding-left:16px;"><div style="font-size:11.5px;color:#64748b;">Points</div><b style="font-size:17px;color:#14b8a6;">💎 ' + Number(user.points).toLocaleString() + '</b></div>' +
      '</div>' +
      '<div class="card"><div class="grid4">' +
        '<div onclick="openRecharge()"><div class="ico" style="background:#f59e0b;">💳</div>Recharge</div>' +
        '<div onclick="openStore()"><div class="ico" style="background:#ec4899;">🏪</div>Store</div>' +
        '<div onclick="openInvitationModal()"><div class="ico" style="background:#f43f5e;">💌</div>Invitation</div>' +
        '<div onclick="openBackpack()"><div class="ico" style="background:#3b82f6;">🎒</div>Backpack</div>' +
        '<div onclick="openGameCenter()"><div class="ico" style="background:#10b981;">🏝️</div>Lucky Island</div>' +
        '<div onclick="openLevelBadgeModal(\'level\')"><div class="ico" style="background:#8b5cf6;">⭐</div>Level</div>' +
        '<div onclick="openTaskCenter()"><div class="ico" style="background:#14b8a6;">📅</div>Task</div>' +
        '<div onclick="openLevelBadgeModal(\'badge\')"><div class="ico" style="background:#f97316;">🏅</div>Badge</div>' +
      '</div></div>' +
      '<div onclick="openInvitationModal()" style="margin:11px 14px;background:linear-gradient(135deg,#ef4444,#f59e0b);color:#fff;border-radius:16px;padding:14px;text-align:center;cursor:pointer;box-shadow:0 4px 14px rgba(239,68,68,0.25);">' +
        '<div style="font-size:10.5px;font-weight:800;letter-spacing:1px;">INVITE FRIENDS</div>' +
        '<div style="font-size:17px;font-weight:900;margin-top:2px;">Generous Game Reward 🎁</div>' +
      '</div>' +
      '<div class="card"><div class="grid4">' +
        '<div onclick="openHostCenterModal()"><div class="ico" style="background:#06b6d4;">🎙️</div>Host Center</div>' +
        '<div onclick="openAgency()"><div class="ico" style="background:#0d9488;">💼</div>Agency</div>' +
        '<div onclick="openCoinSeller(\'transfer\')"><div class="ico" style="background:#10b981;">💵</div>Coin Seller</div>' +
        '<div onclick="openAgency()"><div class="ico" style="background:#3b82f6;">🎧</div>Support</div>' +
        '<div onclick="openAboutModal()"><div class="ico" style="background:#22c55e;">ET</div>About</div>' +
        '<div onclick="openSettingModal()"><div class="ico" style="background:#64748b;">⚙️</div>Setting</div>' +
      '</div></div>';
  }
  var miniPill = (activeRoomId && roomState && isRoomMinimized) ? '<div class="mini-room-pill" onclick="restoreRoom()"><div class="spin-disc">🎙️</div><div style="font-size:11px;font-weight:800;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + roomState.name + '</div><span onclick="event.stopPropagation();exitRoom()" style="background:rgba(0,0,0,0.4);border-radius:50%;width:20px;height:20px;display:flex;align-items:center;justify-content:center;font-size:11px;">X</span></div>' : '<div class="mini-room-pill" onclick="openPersonalRoom()" style="padding:10px 13px;"><span style="font-size:18px;">🎙️</span></div>';
  root.innerHTML = body + miniPill + '<div class="nav"><div class="nav-i ' + (tab==='room'?'act':'') + '" onclick="setTab(\'room\')"><span style="font-size:18px;">🎙️</span><br>Room</div><div class="nav-i ' + (tab==='moment'?'act':'') + '" onclick="setTab(\'moment\')"><span style="font-size:18px;">🪐</span><br>Moment</div><div class="nav-i ' + (tab==='message'?'act':'') + '" onclick="setTab(\'message\')"><span style="font-size:18px;">🔔</span><br>Message</div><div class="nav-i ' + (tab==='me'?'act':'') + '" onclick="setTab(\'me\')"><span style="font-size:18px;">👤</span><br>Me</div></div>';
}
function setTab(t) { tab = t; navHistory.push(t); render(); }
function joinRoom(id) {
  activeRoomId = id;
  isRoomMinimized = false;
  mySeat = 1;
  var found = roomList.find(function(x) { return x.id === id; });
  if (!roomState || roomState.id !== id) {
    var isPers = (id === "room_" + user.uid); roomState = found ? { id: found.id, name: found.name, host: found.host, tag: found.tag, isPersonal: isPers, seats: {} } : { id: id, name: user.name + "\'s Live Room", host: user.name, tag: "PARTY", isPersonal: isPers, seats: {} };
  }
  roomState.seats[1] = { uid: user.uid, name: user.name, gifts: 0 };
  render();
  socket.emit("join_room", { roomId: id, user: user });
  socket.emit("take_seat", { roomId: id, seatNum: 1, user: user });
  startZego(id);
}
function minimizeRoom() { isRoomMinimized = true; render(); }
function restoreRoom() { isRoomMinimized = false; render(); }
function exitRoom() { stopMic(); if (activeRoomId) socket.emit("take_seat", { roomId: activeRoomId, seatNum: 0, user: user }); activeRoomId = null; isRoomMinimized = false; roomState = null; mySeat = 0; render(); }
function tapSeat(num) { if (mySeat === num) { mySeat = 0; stopMic(); } else { mySeat = num; pubMic(); } socket.emit("take_seat", { roomId: activeRoomId, seatNum: mySeat, user: user }); }
function toggleMute() { muted = !muted; if (zego) zego.muteMicrophone(muted); if (zegoStream) zegoStream.getAudioTracks().forEach(function(t) { t.enabled = !muted; }); render(); }
function sendChat() { var inp = document.getElementById("c-inp"); var text = (inp.value || "").trim(); if (!text) return; inp.value = ""; socket.emit("room_chat", { roomId: activeRoomId, name: user.name, text: text }); }
function sendDm() { var toUid = (document.getElementById("dm-to").value || "").trim(); var text = (document.getElementById("dm-txt").value || "").trim(); fetch("/api/dm/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromUid: user.uid, fromName: user.name, toUid: toUid, text: text }) }).then(function(r) { return r.json(); }).then(function(d) { if (d.ok) document.getElementById("dm-txt").value = ""; else alert(d.msg); }); }
function postMoment() { var txt = (document.getElementById("m-txt").value || "").trim(); var topic = (document.getElementById("m-topic").value || "").trim(); var img = (document.getElementById("m-img").value || "").trim(); if (!txt && !img) return; fetch("/api/moment/post", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: user.uid, name: user.name, text: txt, topic: topic, img: img }) }).then(function() { document.getElementById("m-txt").value = ""; document.getElementById("m-img").value = ""; }); }
function interactMoment(momentId, action, commentText) { fetch("/api/moment/interact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ momentId: momentId, uid: user.uid, name: user.name, action: action, commentText: commentText || "" }) }).then(function(r) { return r.json(); }).then(function(d) { if (!d.ok && d.msg) alert(d.msg); }); }
function promptComment(momentId) { var txt = prompt("Write your comment:"); if (txt && txt.trim()) interactMoment(momentId, "comment", txt.trim()); }
render();
