/*
  Phomifood — AJAX add-to-cart for product-card buttons.
  Intercepts the ".pf-card-actions__form" submit so clicking "Thêm vào giỏ"
  adds the item in the background (no redirect to the cart page), refreshes
  the header cart bubble and plays a fly-to-cart animation (10/11: the cart drawer
  no longer opens on add; customers open it from the cart icon / sticky bar). Vanilla JS, single delegated listener.
*/
(function () {
  if (window.__pfCartAjax) return;
  window.__pfCartAjax = true;

  function root() {
    return (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
  }
  function addUrl() {
    return (window.routes && window.routes.cart_add_url) || root() + 'cart/add';
  }
  function cartUrl() {
    return (window.routes && window.routes.cart_url) || root() + 'cart';
  }

  // Cập nhật icon giỏ hàng (và giỏ trượt) ngay sau khi thêm, không cần tải lại trang.
  function setCount(n) {
    var link = document.getElementById('cart-icon-bubble');
    if (!link) return;
    var b = link.querySelector('.cart-count-bubble');
    if (!n) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div');
      b.className = 'cart-count-bubble';
      b.innerHTML = '<span aria-hidden="true"></span><span class="visually-hidden"></span>';
      link.appendChild(b);
    }
    var vis = b.querySelector('[aria-hidden]');
    if (vis) vis.textContent = n < 100 ? n : '';
    var hid = b.querySelector('.visually-hidden');
    if (hid) hid.textContent = n + ' sản phẩm';
  }

  function isCartPage() { return !!document.querySelector('main[data-template="cart"]'); }

  function refreshBubble(openDrawer) {
    var bust = '&_=' + Date.now();
    // 1) Số lượng chắc chắn đúng từ cart.js
    fetch(root() + 'cart.js?' + bust.slice(1), { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (c) { setCount(c.item_count); })
      .catch(function () {});
    // 2) Vẽ lại icon + giỏ trượt bằng HTML mới của Shopify
    fetch(cartUrl() + '?sections=cart-icon-bubble,cart-drawer' + bust, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (data) { applySections(data, openDrawer); })
      .catch(function () {});
  }

  // Vẽ lại icon + giỏ trượt từ HTML các section Shopify trả về (từ /cart/add.js hoặc ?sections=).
  function applySections(data, openDrawer) {
        var html = data && data['cart-icon-bubble'];
        var target = document.getElementById('cart-icon-bubble');
        if (html && target) {
          var tmp = document.createElement('div');
          tmp.innerHTML = html;
          var source = tmp.querySelector('#cart-icon-bubble') || tmp.querySelector('.shopify-section') || tmp;
          target.innerHTML = source.innerHTML;
        }
        var dh = data && data['cart-drawer'];
        var drawer = document.querySelector('cart-drawer');
        if (dh && drawer) {
          var t2 = document.createElement('div');
          t2.innerHTML = dh;
          var fresh = t2.querySelector('cart-drawer');
          var inner = drawer.querySelector('#CartDrawer'), freshInner = fresh && fresh.querySelector('#CartDrawer');
          if (inner && freshInner) inner.innerHTML = freshInner.innerHTML;
          if (fresh) drawer.classList.toggle('is-empty', fresh.classList.contains('is-empty'));
          // Vừa thêm SP → mở giỏ trượt (như phomifood.com). Nội dung vừa thay nên gắn lại sự kiện bấm nền để đóng.
          if (openDrawer && !isCartPage() && typeof drawer.open === 'function') {
            var ov = drawer.querySelector('#CartDrawer-Overlay');
            if (ov && !ov.__pfBound) { ov.__pfBound = true; ov.addEventListener('click', function () { drawer.close(); }); }
            drawer.open();
          }
        }
  }
  window.pfRefreshCartIcon = refreshBubble;

  // 10/11: thêm giỏ KHÔNG mở giỏ trượt nữa (khó chịu khi thêm nhiều món).
  // Thay bằng hiệu ứng: icon giỏ bay từ nút vừa bấm lên icon giỏ trên thanh menu, rồi icon đó nhún lên.
  var lastAddBtn = null;
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button[type="submit"], button[name="add"], .pf-fs__add, .pf-btn-cart, [data-pf-add], [data-pf-fbt-add]');
    if (b) lastAddBtn = b;
  }, true);
  var CART_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
  function injectCss() {
    if (document.getElementById('pf-fly-css')) return;
    var st = document.createElement('style');
    st.id = 'pf-fly-css';
    st.textContent =
      '.pf-fly{position:fixed;left:0;top:0;z-index:2147483000;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;display:grid;place-items:center;' +
      'background:#ffc61a;color:#14672f;box-shadow:0 4px 12px rgba(0,0,0,.22);pointer-events:none;will-change:transform,opacity;backface-visibility:hidden}' +
      '@keyframes pf-cart-bump{0%{transform:translateY(0) scale(1)}30%{transform:translateY(-7px) scale(1.18)}55%{transform:translateY(0) scale(.94)}75%{transform:translateY(-3px) scale(1.05)}100%{transform:translateY(0) scale(1)}}' +
      '#cart-icon-bubble.pf-cart-bump{animation:pf-cart-bump .6s cubic-bezier(.3,.7,.4,1.4)}' +
      '@media (prefers-reduced-motion:reduce){#cart-icon-bubble.pf-cart-bump{animation:none}}';
    document.head.appendChild(st);
  }
  // 21/12: điện thoại dùng giỏ ở thanh menu dưới (icon giỏ trên đầu bị ẩn).
  function bottomCart() {
    var b = document.querySelector('#pf-bn-cart .pf-bn__ic');
    return b && b.getBoundingClientRect().width > 0 ? b : null;
  }
  function bump() {
    var t = bottomCart() || document.getElementById('cart-icon-bubble');
    if (!t) return;
    injectCss();
    t.classList.remove('pf-cart-bump');
    void t.offsetWidth;
    t.classList.add('pf-cart-bump');
    setTimeout(function () { t.classList.remove('pf-cart-bump'); }, 700);
  }
  var lastFly = 0;
  // Icon giỏ trên menu: header "hiện khi cuộn lên" có thể đang ẩn (nhất là điện thoại) → cho header hiện ra rồi bay tới.
  function cartTarget() {
    var bc = bottomCart(); if (bc) return bc;
    var t = document.getElementById('cart-icon-bubble');
    var hdr = document.querySelector('.section-header.shopify-section-header-hidden');
    var sticky = document.querySelector('sticky-header');
    if (hdr && sticky && typeof sticky.reveal === 'function') { try { sticky.reveal(); } catch (e) {} }
    return t;
  }
  // 10/11 v2: chạy bằng requestAnimationFrame + translate3d (mượt, ~60fps), bắt đầu NGAY khi bấm (không đợi mạng),
  // đường bay cong, đích được tính lại mỗi khung hình (header trượt xuống / trang cuộn vẫn bay trúng icon).
  function flyToCart(fromEl) {
    if (Date.now() - lastFly < 2000) return; // tránh bay 2 lần cho cùng 1 lần thêm
    lastFly = Date.now();
    var src = fromEl && document.body.contains(fromEl) ? fromEl : lastAddBtn;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var target = cartTarget();
    if (!target || !src || reduce || !src.getBoundingClientRect) { bump(); return; }
    injectCss();
    var a = src.getBoundingClientRect();
    var x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
    var el = document.createElement('div');
    el.className = 'pf-fly';
    el.innerHTML = CART_SVG;
    el.style.transform = 'translate3d(' + x0 + 'px,' + y0 + 'px,0)';
    document.body.appendChild(el);
    var DUR = window.innerWidth < 750 ? 620 : 720;
    // 17/12 v3: đo vị trí 1 lần, tính sẵn đường bay rồi giao cho trình duyệt chạy (Web Animations API, chạy trên GPU)
    // → không đo lại layout mỗi khung hình, không giật khi trang đang tải.
    var b = target.getBoundingClientRect(), x1, y1;
    if (b.width === 0) { x1 = window.innerWidth - 36; y1 = 28; }
    else {
      x1 = b.left + b.width / 2; y1 = b.top + b.height / 2;
      if (b.bottom <= 0) { var h = document.querySelector('sticky-header, .header-wrapper'); y1 += h ? h.offsetHeight : 64; }
    }
    function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    var lift = Math.min(140, Math.abs(y1 - y0) * .35 + 40), kf = [], N = 14;
    for (var i = 0; i <= N; i++) {
      var t = i / N, e = easeInOut(t);
      var x = x0 + (x1 - x0) * e;
      var y = y0 + (y1 - y0) * (t * t) - Math.sin(Math.PI * t) * lift;
      kf.push({ transform: 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + (1 - .6 * e).toFixed(3) + ')', opacity: t > .85 ? 1 - (t - .85) / .15 * .6 : 1, offset: t });
    }
    function done() { if (el.parentNode) el.remove(); bump(); }
    if (el.animate) {
      var an = el.animate(kf, { duration: DUR, easing: 'linear', fill: 'forwards' });
      an.onfinish = done; an.oncancel = done;
    } else {
      el.style.transition = 'transform ' + DUR + 'ms ease-in-out, opacity ' + DUR + 'ms';
      requestAnimationFrame(function () { el.style.transform = kf[N].transform; el.style.opacity = '.4'; });
      setTimeout(done, DUR + 30);
    }
  }
  // Trang sản phẩm: bay ngay khi bấm "Thêm vào giỏ" (không đợi Shopify trả lời)
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || !f.closest || !f.closest('product-form')) return;
    if (e.submitter && e.submitter.hasAttribute && e.submitter.hasAttribute('data-pf-buy-now')) return;
    flyToCart(e.submitter || f.querySelector('[name="add"]'));
  }, true);
  window.pfFlyToCart = flyToCart;

  // 17/12: sau khi thêm giỏ hiện thông báo nhỏ có nút "Xem giỏ" / "Thanh toán" (giỏ trượt vẫn không tự mở).
  var toastTmr;
  function money(c) { return '€' + (c / 100).toFixed(2).replace('.', ','); }
  function addedToast() {
    if (isCartPage()) return;
    var el = document.getElementById('pf-added-toast');
    if (!el) {
      var st = document.createElement('style');
      st.textContent =
        '#pf-added-toast{position:fixed;z-index:2147482000;right:16px;top:88px;width:340px;max-width:calc(100vw - 24px);background:#fff;border:1px solid #cfe7d6;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:12px 14px;font-family:inherit;transform:translateY(-12px);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}' +
        '#pf-added-toast.is-on{opacity:1;transform:none;pointer-events:auto}' +
        '#pf-added-toast .pf-at__row{display:flex;align-items:center;gap:8px;font-size:1.45rem;font-weight:700;color:#14672f}' +
        '#pf-added-toast .pf-at__sub{margin:2px 0 10px 28px;font-size:1.3rem;color:#5d5a52}' +
        '#pf-added-toast .pf-at__x{margin-left:auto;background:none;border:0;font-size:2rem;line-height:1;color:#888;cursor:pointer;padding:0 4px}' +
        '#pf-added-toast .pf-at__btns{display:flex;gap:8px}' +
        '#pf-added-toast .pf-at__btns a{flex:1;text-align:center;padding:10px 8px;border-radius:999px;font-weight:800;font-size:1.35rem;text-decoration:none}' +
        '#pf-added-toast .pf-at__view{border:1.5px solid #1e8541;color:#1e8541}' +
        '#pf-added-toast .pf-at__pay{background:#1e8541;color:#fff}' +
        '@media (max-width:749px){#pf-added-toast{left:12px;right:12px;top:auto;width:auto;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateY(12px)}}';
      document.head.appendChild(st);
      el = document.createElement('div');
      el.id = 'pf-added-toast';
      el.setAttribute('role', 'status');
      el.innerHTML = '<div class="pf-at__row"><span aria-hidden="true">✓</span><span>Đã thêm vào giỏ</span><button type="button" class="pf-at__x" aria-label="Đóng">×</button></div>' +
        '<div class="pf-at__sub"></div>' +
        '<div class="pf-at__btns"><a class="pf-at__view" href="' + cartUrl() + '">Xem giỏ</a><a class="pf-at__pay" href="/checkout">Thanh toán ngay</a></div>';
      document.body.appendChild(el);
      el.querySelector('.pf-at__x').addEventListener('click', function () { el.classList.remove('is-on'); });
      el.querySelector('.pf-at__view').addEventListener('click', function (e) {
        var d = document.querySelector('cart-drawer');
        if (d && typeof d.open === 'function') { e.preventDefault(); el.classList.remove('is-on'); d.open(); }
      });
    }
    var sub = el.querySelector('.pf-at__sub');
    sub.textContent = '';
    fetch(cartUrl() + '.js', { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); }).then(function (c) {
      sub.textContent = c.item_count + ' sản phẩm · Tạm tính ' + money(c.total_price);
    }).catch(function () {});
    el.classList.add('is-on');
    clearTimeout(toastTmr);
    toastTmr = setTimeout(function () { el.classList.remove('is-on'); }, 6000);
  }

  // Mọi nút thêm giỏ khác trên trang (gợi ý, mua kèm, quà tặng…) cũng cập nhật icon giỏ.
  var tmr, wantOpen = false;
  function later(open) {
    if (open === true) wantOpen = true;
    clearTimeout(tmr);
    tmr = setTimeout(function () { var o = wantOpen; wantOpen = false; refreshBubble(false); if (o) { flyToCart(lastAddBtn); addedToast(); } }, 250);
  }
  var origFetch = window.fetch;
  if (origFetch && !origFetch.__pfIcon) {
    var wrapped = function (input) {
      var p = origFetch.apply(this, arguments);
      try {
        var u = (typeof input === 'string') ? input : (input && input.url) || '';
        var isAdd = u.indexOf('/cart/add') > -1;
        if (isAdd || u.indexOf('/cart/change') > -1 || u.indexOf('/cart/update') > -1 || u.indexOf('/cart/clear') > -1) {
          p.then(function (res) { later(isAdd && !!(res && res.ok)); }, function () {});
        }
      } catch (e) {}
      return p;
    };
    wrapped.__pfIcon = true;
    window.fetch = wrapped;
  }

  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target && e.target.closest ? e.target.closest('.pf-card-actions__form') : null;
      if (!form) return;
      e.preventDefault();

      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? btn.innerHTML : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Đang thêm…'; }

      flyToCart(btn);
      var fd = new FormData(form);
      fd.append('sections', 'cart-drawer,cart-icon-bubble');
      fd.append('sections_url', window.location.pathname);
      (origFetch || fetch).call(window, root() + 'cart/add.js', {
        method: 'POST',
        body: fd,
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok) throw res.data;
          // 10/11: giỏ trượt + icon lấy thẳng từ phản hồi thêm giỏ → hiện đúng ngay, không bị trống
          if (res.data && res.data.sections) applySections(res.data.sections, false); else refreshBubble(false);
          (origFetch || fetch).call(window, root() + 'cart.js?_=' + Date.now(), { headers: { Accept: 'application/json' }, cache: 'no-store' })
            .then(function (r) { return r.json(); }).then(function (c) { setCount(c.item_count); }).catch(function () {});
          try { document.dispatchEvent(new CustomEvent('pf:cart:added', { detail: res.data })); } catch (_) {}
          if (btn) { btn.textContent = 'Đã thêm ✓'; }
          setTimeout(function () { if (btn) { btn.innerHTML = label; btn.disabled = false; } }, 1600);
        })
        .catch(function () {
          if (btn) {
            btn.textContent = 'Thử lại';
            setTimeout(function () { btn.innerHTML = label; btn.disabled = false; }, 1600);
          }
        });
    },
    false
  );
})();
