/* 長頁章節目錄（風格 A）：在 .tabs 下面放一條「本頁章節」，列出目前分頁裡看得到的各大段標題，點了跳過去。
 * 只讀畫面上已經有的標題，不改內容、不打 API。分頁切換或內容重畫後自動更新。段落少於 3 個就不顯示。
 * 用法：<link rel="stylesheet" href="hy-ui/hy-toc.css"><script src="hy-ui/hy-toc.js" defer></script> */
(function () {
  var SEL = '.ko-card > h2, .fit-card-title, .section-title, .col-title, .research-axis-head, .tab-content h2, .tab-content h3';
  var tabs = document.querySelector('.tabs');
  if (!tabs) return;
  var nav = document.createElement('nav');
  nav.className = 'hy-toc'; nav.setAttribute('aria-label', '本頁章節'); nav.hidden = true;
  // 分頁列在 header 裡時（例如 Sam 看板），目錄改放在 header 後面，位置仍是「分頁列下方」。
  var host = tabs.closest('header');
  if (host && host.parentNode) host.parentNode.insertBefore(nav, host.nextSibling);
  else tabs.parentNode.insertBefore(nav, tabs.nextSibling);
  var seq = 0, timer = null, lastSig = '';
  function visible(el) { return !!(el.offsetWidth || el.offsetHeight) && !el.closest('dialog,[hidden],.modal,.modal-overlay'); }
  function build() {
    var active = document.querySelector('.tab-content.active');
    var heads = active ? Array.prototype.filter.call(active.querySelectorAll(SEL), function (h) { return visible(h) && (h.textContent || '').trim(); }) : [];
    var seen = {}; heads = heads.filter(function (h) { var t = h.textContent.trim().slice(0, 18); if (seen[t]) return false; seen[t] = 1; return true; });
    // 內容沒變就不重建：重建本身會改 class／子節點，再觸發 MutationObserver，原本會每 250ms 無限重建，連結一直被換掉、點不到。
    var sig = heads.slice(0, 12).map(function (h) { return (h.classList.contains('hy-toc-target') ? '1' : '0') + (h.id || '') + '|' + h.textContent.trim().replace(/\s+/g, ' ').slice(0, 18); }).join('\n') + '#' + (heads.length < 3);
    if (sig === lastSig) return;
    nav.innerHTML = '';
    if (heads.length < 3) { nav.hidden = true; lastSig = sig; return; }
    var label = document.createElement('span'); label.className = 'hy-toc-label'; label.textContent = '本頁章節'; nav.appendChild(label);
    heads.slice(0, 12).forEach(function (h) {
      if (!h.id) h.id = 'hy-toc-' + (++seq);
      if (!h.classList.contains('hy-toc-target')) h.classList.add('hy-toc-target');
      var a = document.createElement('a'); a.href = '#' + h.id; a.className = 'hy-toc-link';
      a.textContent = h.textContent.trim().replace(/\s+/g, ' ').slice(0, 18);
      a.addEventListener('click', function (e) { e.preventDefault(); h.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      nav.appendChild(a);
    });
    nav.hidden = false;
    lastSig = heads.slice(0, 12).map(function (h) { return '1' + h.id + '|' + h.textContent.trim().replace(/\s+/g, ' ').slice(0, 18); }).join('\n') + '#' + (heads.length < 3);
  }
  function later() { clearTimeout(timer); timer = setTimeout(build, 250); }
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  tabs.addEventListener('click', later);
  window.addEventListener('load', later); later();
})();
