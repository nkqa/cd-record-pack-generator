// 返回顶部按钮（原为 index.html 末尾内联脚本）
(function () {
  var backToTopBtn = document.getElementById('backToTop');
  if (!backToTopBtn) return;
  window.addEventListener('scroll', function () {
    if (window.pageYOffset > 300) {
      backToTopBtn.style.display = 'flex';
    } else {
      backToTopBtn.style.display = 'none';
    }
  });
  backToTopBtn.addEventListener('click', function () {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
})();
