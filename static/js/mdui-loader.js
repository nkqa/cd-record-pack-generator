// MDUI 是界面的基础依赖（自定义元素 + 主题样式），但只能从第三方 CDN 取。
// 页面之前把它写成 head 里阻塞解析的 <link>/<script>，于是 CDN 的两种抖动各自造成一种故障：
//   1. 卡住不回数据 → 解析被堵在 head，整页白屏（直到浏览器放弃）；
//   2. 直接失败 → 紧随其后的 mdui.setColorScheme 抛 ReferenceError，后面的脚本（含
//      type="module" 的入口）跟着停摆，界面永远停在半成品状态。
// 这里改成异步加载 + 多镜像兜底：
//   - CSS / JS 都不再阻塞 HTML 解析与首屏渲染，页面先按本站样式画出来；
//   - 每个镜像单独计时，超时或报错就换下一个；
//   - window.__mduiReady 在脚本成功（或全部镜像失败）后兑现，页面里读写 MDUI 组件的
//     初始化等它再跑，这样最坏情况是「组件没样式但页面照常可用」，而不是白屏。
(function () {
  'use strict';
  var VERSION = '2.1.4';
  // 第一个是国内镜像（最快），其余三个是同版本的国际镜像，只在前一个失败/超时时才用。
  var MIRRORS = [
    'https://cdn.jsdmirror.com/npm/mdui@' + VERSION + '/',
    'https://fastly.jsdelivr.net/npm/mdui@' + VERSION + '/',
    'https://cdn.jsdelivr.net/npm/mdui@' + VERSION + '/',
    'https://unpkg.com/mdui@' + VERSION + '/'
  ];
  // 单个镜像最多等这么久：CDN 卡死（连上了却迟迟不回数据）比直接 404 更常见，
  // 只监听 onerror 会一直等下去，必须自己掐表。
  var MIRROR_TIMEOUT = 6000;
  // 全部镜像加起来的时间上限：超过就把界面资源判为失败，交给调用方按「没有 MDUI」处理。
  var TOTAL_TIMEOUT = 13000;
  var deadline = 0;

  var settle;
  // 页面脚本会等它：true = MDUI 脚本就绪，false = 所有镜像都没成功。
  window.__mduiReady = new Promise(function (resolve) { settle = resolve; });

  // 依次尝试各镜像，成功一次就停；全部失败（或用完总时限）才调用 done(false)。
  function tryMirrors(file, create, done) {
    var index = 0;
    if (!deadline) deadline = Date.now() + TOTAL_TIMEOUT;
    (function next() {
      var left = deadline - Date.now();
      if (index >= MIRRORS.length || left <= 0) { done(false, null); return; }
      var node = create(MIRRORS[index++] + file);
      var finished = false;
      var timer = setTimeout(function () {
        // 超时的节点要撤掉：它晚到时会带上旧状态，覆盖已经生效的镜像。
        giveUp();
      }, Math.min(MIRROR_TIMEOUT, left));
      function stop() {
        finished = true;
        clearTimeout(timer);
        node.onload = null;
        node.onerror = null;
      }
      function giveUp() {
        if (finished) return;
        stop();
        if (node.parentNode) node.parentNode.removeChild(node);
        next();
      }
      node.onload = function () {
        if (finished) return;
        stop();
        done(true, node);
      };
      node.onerror = giveUp;
      document.head.appendChild(node);
    })();
  }

  // 样式：先按 print 加载（不阻塞渲染），到位后再切回 all，避免 CDN 卡住时整页空白。
  tryMirrors('mdui.css', function (url) {
    var link = document.createElement('link');
    link.id = 'mduiStyles';           // 页面脚本与自检用这个 id 判断样式是否就绪
    link.rel = 'stylesheet';
    link.media = 'print';
    link.href = url;
    link.setAttribute('data-mdui', ''); // 标记为本脚本自己管兜底的资源
    return link;
  }, function loaded(ok, node) {
    if (ok && node) node.media = 'all';
  });

  // 脚本：异步插入，成功即兑现 __mduiReady。
  tryMirrors('mdui.global.js', function (url) {
    var script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.setAttribute('data-mdui', '');
    return script;
  }, function loaded(ok) {
    // 脚本执行完才会触发 load，此时 window.mdui 已经就位；个别情况下标签定义了但全局没挂上，
    // 这里以 window.mdui 为准，免得调用方拿着 false 去做无效等待。
    if (ok && window.mdui && typeof window.mdui.setColorScheme === 'function') {
      // 主题色统一为橙色 #ff9800：这句原来跟在阻塞脚本后面无脑执行，现在必须等脚本真正就位，
      // 否则就是我们要消除的那个 ReferenceError。页面可用 window.MDUI_COLOR 覆盖。
      window.mdui.setColorScheme(window.MDUI_COLOR || '#ff9800');
    }
    settle(ok && typeof window.mdui !== 'undefined');
  });
})();
