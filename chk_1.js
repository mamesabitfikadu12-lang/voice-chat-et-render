
window.alert = function(msg) {
  var el = document.getElementById("vc-toast");
  if (!el) return;
  el.innerHTML = '<div style="color:#fde047;font-size:10.5px;margin-bottom:2px;">Voice Chat ET</div>' + String(msg || "");
  el.style.display = "block";
  clearTimeout(window.__vcToastT);
  window.__vcToastT = setTimeout(function() { el.style.display = "none"; }, 3400);
};
function vcAsk(title, placeholder, cb) {
  var box = document.getElementById("vc-prompt-box");
  box.innerHTML = '<div class="modal" style="z-index:99998;" onclick="if(event.target===this)this.remove()"><div class="mbox" style="max-width:360px;">' +
    '<div style="font-size:11px;color:#ff6b00;font-weight:900;">Voice Chat ET</div>' +
    '<b style="font-size:15px;display:block;margin:4px 0 10px;">' + title + '</b>' +
    '<input id="vc-ask-inp" class="inp" placeholder="' + placeholder + '">' +
    '<div style="display:flex;gap:8px;"><button onclick="document.getElementById(\'vc-prompt-box\').innerHTML=\'\'" class="btn-sub" style="flex:1;">Cancel</button>' +
    '<button id="vc-ask-ok" class="btn-teal" style="flex:1;">Confirm</button></div></div></div>';
  document.getElementById("vc-ask-ok").onclick = function() {
    var v = (document.getElementById("vc-ask-inp").value || "").trim();
    box.innerHTML = "";
    if (v) cb(v);
  };
}
