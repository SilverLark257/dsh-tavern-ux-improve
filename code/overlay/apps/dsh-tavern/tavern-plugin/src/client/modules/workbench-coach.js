// Tavern 工作台原位顺序气泡（A 路线）。
//
// 为什么替代旧 onboarding-tour 的全屏 spotlight：
// - 旧方案挂在 body，靠全局选择器跨实例找锚点，并依赖宿主 ctx.effect 启动；真实页面出现过
//   install 已加载但 start API 未挂载、多工作台实例锚点隐藏、遮罩挖洞观感异常等问题。
// - 本组件由 Tavern 工作台 React 树直接渲染，气泡与局部描边都限制在工作台容器内；
//   不使用全屏暗色遮罩、不劫持页面点击、不依赖 registerHeaderTool / 控制台 API。
// - 完成状态独立存储；?dshGuide=1 可强制播放一次。
(function () {
  var STORAGE_KEY = "dsh-tavern:workbench-coach:v1";
  var VERSION = 1;
  var STYLE_ID = "dsh-wc-style";
  // 同一页面可能挂载桌面工作台与 StartPage 两个实例；只允许可见的一个播放。
  var activeRoot = null;

  var STEPS = [
    {
      target: ".dsh-tavern-wb-zonebar",
      title: "三个工作区",
      body: "游玩、卡片、设置在这里切换；当前分区打开的页签会保留在上方。"
    },
    {
      target: ".dsh-tavern-wb-homeview",
      fallback: ".dsh-tavern-wb-body",
      title: "首页是功能入口",
      body: "人物卡、世界书、预设、Skill 与导入导出都从首页卡片进入；打开后会变成上方页签。"
    },
    {
      target: ".dsh-tavern-wb-plus",
      title: "打开更多页面",
      body: "点 ＋ 可打开当前分区的功能列表；常用页面打开后会留在页签栏，不会被滚走。"
    }
  ];

  function readDone() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      return Boolean(parsed && (parsed.done || parsed.skipped) && parsed.v === VERSION);
    } catch (_) {
      return false;
    }
  }

  function writeDone(skipped) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        v: VERSION,
        done: !skipped,
        skipped: Boolean(skipped),
        at: new Date().toISOString()
      }));
    } catch (_) { /* 隐私模式 / 配额：仅本次关闭 */ }
  }

  function forcedByQuery() {
    try {
      return /[?&](?:dshGuide|tavernOnboarding|coach)=1(?:&|$)/.test(window.location.search || "");
    } catch (_) { return false; }
  }

  function clearForcedQuery() {
    try {
      var url = new URL(window.location.href);
      url.searchParams.delete("dshGuide");
      url.searchParams.delete("tavernOnboarding");
      url.searchParams.delete("coach");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) { /* 地址清理失败不影响播放 */ }
  }

  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    var doc = el.ownerDocument;
    var cs = doc && doc.defaultView ? doc.defaultView.getComputedStyle(el) : null;
    if (cs && (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0)) return false;
    return true;
  }

  function injectStyle(doc) {
    doc = doc || document;
    if (!doc || doc.getElementById(STYLE_ID)) return;
    var style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".dsh-wc-root{position:absolute;inset:0;z-index:2147483500;pointer-events:none;overflow:visible}",
      ".dsh-wc-hole{position:absolute;border-radius:10px;border:2px solid var(--dsh-tavern-accent,#82564f);",
      "box-shadow:0 0 0 4px rgba(130,86,79,.18);pointer-events:none;",
      "transition:left .16s ease,top .16s ease,width .16s ease,height .16s ease}",
      ".dsh-wc-pop{--dsw-alias-label-primary:#2b1e1c;--dsw-alias-label-secondary:#6a5854;--dsw-alias-label-tertiary:#9a8883;--dsw-alias-border-l2:#e3d6d3;--dsw-alias-bg-base:#fffaf6;color-scheme:light;position:absolute;width:292px;max-width:calc(100% - 16px);pointer-events:auto;",
      "background:#fffaf6;",
      "color:#2b1e1c;",
      "border:1px solid #e3d6d3;",
      "border-radius:14px;box-shadow:0 18px 48px rgba(54,32,28,.20);padding:15px 15px 12px;",
      "font:12.5px/1.6 var(--dsh-tavern-font-sans,\"PingFang SC\",\"Microsoft YaHei\",\"Segoe UI\",system-ui,sans-serif)}",
      ".dsh-wc-kicker{font-size:11px;font-weight:700;letter-spacing:.4px;color:#82564f;margin-bottom:4px}",
      ".dsh-wc-title{margin:0 0 5px;font-size:14px;font-weight:700;color:#2b1e1c}",
      ".dsh-wc-body{margin:0 0 13px;color:#6a5854;font-size:12.5px}",
      ".dsh-wc-foot{display:flex;align-items:center;gap:7px}",
      ".dsh-wc-dots{display:flex;gap:5px;margin-right:auto}",
      ".dsh-wc-dots i{width:6px;height:6px;border-radius:50%;background:var(--dsh-tavern-line-strong,#d2bfba)}",
      ".dsh-wc-dots i.cur{width:15px;border-radius:99px;background:var(--dsh-tavern-accent,#82564f)}",
      ".dsh-wc-btn{min-height:34px;border-radius:9px;padding:6px 13px;font-size:12.5px;cursor:pointer;border:1px solid transparent}",
      ".dsh-wc-skip{background:none;border-color:transparent;color:var(--dsw-alias-label-tertiary,var(--dsh-tavern-text-tertiary,#9a8883));padding-inline:5px}",
      ".dsh-wc-prev{background:var(--dsw-alias-bg-base,var(--dsh-tavern-surface,#fff));border-color:var(--dsw-alias-border-l2,var(--dsh-tavern-line-strong,#d2bfba));color:inherit}",
      ".dsh-wc-next{background:var(--dsh-tavern-accent,#82564f);border-color:var(--dsh-tavern-accent,#82564f);color:#fff;font-weight:600}",
      ".dsh-wc-next:hover{background:var(--dsh-tavern-accent-press,#6f4741)}",
      "@media (prefers-reduced-motion:reduce){.dsh-wc-hole{transition:none}}"
    ].join("");
    doc.head.appendChild(style);
  }

  function DshWorkbenchCoach() {
    var h = React.createElement;
    var layerRef = React.useRef(null);
    var bubbleRef = React.useRef(null);
    var rootRef = React.useRef(null);
    var startedRef = React.useRef(false);
    var [open, setOpen] = React.useState(false);
    var [stepIndex, setStepIndex] = React.useState(0);
    var [steps, setSteps] = React.useState(STEPS);
    var [layout, setLayout] = React.useState(null);

    function finish(skipped) {
      writeDone(skipped);
      setOpen(false);
      setLayout(null);
      if (activeRoot === rootRef.current) activeRoot = null;
    }

    function goNext() {
      if (stepIndex >= steps.length - 1) finish(false);
      else setStepIndex(stepIndex + 1);
    }

    function goPrev() {
      if (stepIndex > 0) setStepIndex(stepIndex - 1);
    }

    // 启动：等待工作台容器有真实尺寸；隐藏的多实例不抢播放。
    React.useEffect(function () {
      injectStyle(document);
      if (startedRef.current) return undefined;
      if (readDone() && !forcedByQuery()) return undefined;
      startedRef.current = true;

      var cancelled = false;
      var tries = 0;
      var timer = 0;
      var savedPosition = "";

      function resolveRoot() {
        var layer = layerRef.current;
        if (!layer || !layer.closest) return null;
        return layer.closest(".dsh-tavern-workbench") || layer.parentElement;
      }

      function tryStart() {
        if (cancelled) return;
        var root = resolveRoot();
        var rect = root && root.getBoundingClientRect ? root.getBoundingClientRect() : null;
        if (!root || !rect || rect.width < 200 || rect.height < 140 || !isVisible(root) || (activeRoot && activeRoot !== root)) {
          tries += 1;
          if (tries < 48) timer = window.setTimeout(tryStart, 250);
          return;
        }
        activeRoot = root;
        rootRef.current = root;
        savedPosition = root.style.position;
        if (window.getComputedStyle(root).position === "static") root.style.position = "relative";
        var available = STEPS.filter(function (step) {
          if (!step.target) return true;
          return Boolean(root.querySelector(step.target) ||
            (step.fallback && root.querySelector(step.fallback)));
        });
        setSteps(available.length ? available : STEPS);
        if (forcedByQuery()) clearForcedQuery();
        setOpen(true);
      }

      timer = window.setTimeout(tryStart, 650);
      return function () {
        cancelled = true;
        window.clearTimeout(timer);
        var root = rootRef.current;
        if (root && savedPosition !== undefined) {
          try { root.style.position = savedPosition; } catch (_) {}
        }
        if (activeRoot === root) activeRoot = null;
      };
    }, []);

    // 定位：气泡与局部描边都相对工作台容器计算；滚动/缩放/React 重渲染后跟随。
    React.useEffect(function () {
      if (!open) return undefined;
      var root = rootRef.current;
      if (!root) return undefined;
      var raf = 0;
      var throttle = 0;

      function place() {
        var step = steps[stepIndex];
        if (!step) return;
        var rr = root.getBoundingClientRect();
        var target = step.target ? root.querySelector(step.target) : null;
        if (target && !isVisible(target)) {
          var fallback = step.fallback ? root.querySelector(step.fallback) : null;
          target = fallback && isVisible(fallback) ? fallback : null;
        }

        var pad = 5;
        var hole = null;
        var anchorTop = rr.top + 64;
        var anchorBottom = rr.top + 96;
        var anchorLeft = rr.left + 12;

        if (target) {
          var tr = target.getBoundingClientRect();
          hole = {
            left: tr.left - rr.left - pad,
            top: tr.top - rr.top - pad,
            width: tr.width + pad * 2,
            height: tr.height + pad * 2
          };
          anchorTop = tr.top;
          anchorBottom = tr.bottom;
          anchorLeft = tr.left;
        }

        var bubbleEl = bubbleRef.current;
        var bubbleH = bubbleEl && bubbleEl.offsetHeight ? bubbleEl.offsetHeight : 158;
        var bubbleW = Math.min(292, Math.max(232, rr.width - 16));
        var left = Math.max(8, Math.min(anchorLeft - rr.left, rr.width - bubbleW - 8));
        var top = anchorBottom - rr.top + 11;
        if (top + bubbleH > rr.height - 8) {
          var above = anchorTop - rr.top - bubbleH - 11;
          if (above > 8) top = above;
          else top = Math.max(8, rr.height - bubbleH - 8);
        }
        setLayout({ hole: hole, bubble: { left: left, top: top, width: bubbleW } });
      }

      function schedule() {
        window.cancelAnimationFrame(raf);
        window.clearTimeout(throttle);
        raf = window.requestAnimationFrame(function () {
          throttle = window.setTimeout(place, 40);
        });
      }

      place();
      var delayed = window.setTimeout(place, 140);
      window.addEventListener("resize", schedule, true);
      window.addEventListener("scroll", schedule, true);
      var observer = null;
      if (typeof MutationObserver === "function") {
        observer = new MutationObserver(schedule);
        observer.observe(root, { childList: true, subtree: true, attributes: true });
      }
      function onKey(e) {
        if (e.key === "Escape") { e.preventDefault(); finish(true); }
      }
      window.addEventListener("keydown", onKey, true);

      return function () {
        window.clearTimeout(delayed);
        window.cancelAnimationFrame(raf);
        window.clearTimeout(throttle);
        window.removeEventListener("resize", schedule, true);
        window.removeEventListener("scroll", schedule, true);
        window.removeEventListener("keydown", onKey, true);
        if (observer) observer.disconnect();
      };
    }, [open, stepIndex, steps]);

    if (!open) {
      // 保留挂载节点用于反查工作台容器；absolute 且不占文档流。
      return h("div", { className: "dsh-wc-root", "aria-hidden": "true", style: { display: "none" } });
    }

    var step = steps[stepIndex] || STEPS[0];
    var isLast = stepIndex >= steps.length - 1;
    var dots = steps.map(function (_, i) {
      return h("i", { key: i, className: i === stepIndex ? "cur" : "" });
    });

    return h("div", { className: "dsh-wc-root" },
      layout && layout.hole ? h("div", { className: "dsh-wc-hole", style: layout.hole }) : null,
      h("div", {
        className: "dsh-wc-pop",
        ref: bubbleRef,
        role: "dialog",
        "aria-modal": "false",
        "aria-label": step.title,
        style: layout ? layout.bubble : { left: 12, top: 72, width: 292 }
      },
        h("div", { className: "dsh-wc-kicker" }, "工作台引导 · " + (stepIndex + 1) + " / " + steps.length),
        h("h3", { className: "dsh-wc-title" }, step.title),
        h("p", { className: "dsh-wc-body" }, step.body),
        h("div", { className: "dsh-wc-foot" },
          h("span", { className: "dsh-wc-dots", "aria-hidden": "true" }, dots),
          h("button", { type: "button", className: "dsh-wc-btn dsh-wc-skip", onClick: function () { finish(true); } }, "跳过"),
          stepIndex > 0
            ? h("button", { type: "button", className: "dsh-wc-btn dsh-wc-prev", onClick: goPrev }, "上一步")
            : null,
          h("button", { type: "button", className: "dsh-wc-btn dsh-wc-next", onClick: goNext }, isLast ? "知道了" : "下一步")
        )
      )
    );
  }

  globalThis.DshWorkbenchCoach = DshWorkbenchCoach;
})();
