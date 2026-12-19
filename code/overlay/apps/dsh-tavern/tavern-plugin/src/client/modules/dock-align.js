// dsh-tavern: dock-align
// 让 conversation.input.dock 注入行（.dsh-tavern-dock-actions）的左右边缘，
// 与同一输入区的 composer 卡片（[data-composer-card]）实时对齐。
// 宿主在窄态/居中态给 composer 外层的 padding、max-width 留白与 dock 槽不一致，
// 写死断点数值会随面板开合、滚动条和宿主改版失效；这里直接按真实 rect 计算 inset，
// 仅把结果作为 CSS 变量交给 tavern-overrides.css，不移动宿主节点、不引第二份 React。
(function () {
  "use strict";

  var DOCK_SEL = ".dsh-tavern-dock-actions";
  var CARD_SEL = "[data-composer-card]";
  var MAX_GAP = 260;      // card 在 dock 下方多远以内才算同一输入区
  var MAX_SIDE_NEG = -8;  // 允许亚像素/边框级负偏移，超出视为匹配错误并放弃

  function rectOf(el) { return el.getBoundingClientRect(); }

  function visible(r) { return r && r.width > 40 && r.height > 8; }

  // dock 与宿主 slot 之间可能隔着 display:contents 的槽包装（不生成盒），
  // 向上找到第一个真正生成布局盒的祖先，作为 dock 宽度百分比/padding 的基准。
  function containingBlock(el) {
    var node = el.parentElement;
    while (node) {
      var cs = window.getComputedStyle(node);
      if (cs.display !== "contents") {
        var r = rectOf(node);
        if (r.width > 0) return node;
      }
      node = node.parentElement;
    }
    return el.parentElement;
  }

  function contentBox(el) {
    var r = rectOf(el);
    var cs = window.getComputedStyle(el);
    var bl = parseFloat(cs.borderLeftWidth) || 0;
    var br = parseFloat(cs.borderRightWidth) || 0;
    var pl = parseFloat(cs.paddingLeft) || 0;
    var pr = parseFloat(cs.paddingRight) || 0;
    return { left: r.left + bl + pl, right: r.right - br - pr };
  }

  // 同一屏可能有主会话与底部面板等多个 composer，按几何邻近为 dock 配最近的卡片，
  // 不依赖会话 id 或宿主哈希类名。
  function matchCard(dockRect, cards) {
    var dcx = dockRect.left + dockRect.width / 2;
    var best = null;
    var bestScore = Infinity;
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      var r = rectOf(el);
      if (!visible(r)) continue;
      var cx = r.left + r.width / 2;
      var horizontal = Math.abs(cx - dcx);
      var gap = r.top - dockRect.bottom; // 正：卡片在下方；负：与 dock 重叠
      var verticalCost;
      if (gap > MAX_GAP) verticalCost = gap * 3;
      else if (gap < -160) verticalCost = -gap * 3;
      else verticalCost = Math.max(gap, 0) * 0.15;
      var score = horizontal * 0.5 + verticalCost;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    return best;
  }

  function installTavernDockAlign() {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;
    if (!window.ResizeObserver || !window.requestAnimationFrame) return undefined;

    var raf = 0;
    var aligned = new Set();
    var resizeObserver = new ResizeObserver(function () { schedule(); });
    var mutationObserver = new MutationObserver(function () { schedule(); });

    function schedule() {
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        scan();
      });
    }

    function reset(dock) {
      if (!dock) return;
      dock.removeAttribute("data-dock-align");
      dock.style.removeProperty("--dsh-dock-ml");
      dock.style.removeProperty("--dsh-dock-mr");
      aligned.delete(dock);
    }

    function scan() {
      var docks = document.querySelectorAll(DOCK_SEL);
      if (!docks.length) return;
      var cardNodes = document.querySelectorAll(CARD_SEL);
      var cards = [];
      for (var i = 0; i < cardNodes.length; i++) {
        if (visible(rectOf(cardNodes[i]))) cards.push(cardNodes[i]);
      }

      var stillAligned = new Set();

      for (var d = 0; d < docks.length; d++) {
        var dock = docks[d];
        var dr = rectOf(dock);
        if (!visible(dr)) { reset(dock); continue; }

        var card = matchCard(dr, cards);
        var parent = card ? containingBlock(dock) : null;
        if (!card || !parent) { reset(dock); continue; }

        var cb = contentBox(parent);
        var cr = rectOf(card);
        var ml = cr.left - cb.left;
        var mr = cb.right - cr.right;

        if (!isFinite(ml) || !isFinite(mr) || ml < MAX_SIDE_NEG || mr < MAX_SIDE_NEG) {
          reset(dock);
          continue;
        }

        dock.style.setProperty("--dsh-dock-ml", ml.toFixed(1) + "px");
        dock.style.setProperty("--dsh-dock-mr", mr.toFixed(1) + "px");
        dock.setAttribute("data-dock-align", "on");
        aligned.add(dock);
        stillAligned.add(dock);

        try { resizeObserver.observe(card); } catch (_) {}
        try { resizeObserver.observe(parent); } catch (_) {}
      }

      aligned.forEach(function (dock) {
        if (!stillAligned.has(dock)) reset(dock);
      });
    }

    function onViewportChange() { schedule(); }

    mutationObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", onViewportChange, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", onViewportChange, { passive: true });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { schedule(); }).catch(function () {});
    }

    schedule();
    var t1 = window.setTimeout(schedule, 300);
    var t2 = window.setTimeout(schedule, 1000);

    return function cleanup() {
      if (raf) window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      try { mutationObserver.disconnect(); } catch (_) {}
      try { resizeObserver.disconnect(); } catch (_) {}
      window.removeEventListener("resize", onViewportChange);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", onViewportChange);
      }
      aligned.forEach(function (dock) { reset(dock); });
      aligned.clear();
    };
  }

  globalThis.installTavernDockAlign = installTavernDockAlign;
  if (typeof module !== "undefined" && module.exports) module.exports = installTavernDockAlign;
})();
