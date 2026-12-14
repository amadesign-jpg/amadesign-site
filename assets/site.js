(function () {
  // Label table cells for the stacked phone layout
  document.querySelectorAll('table').forEach(function (tb) {
    var hs = [].map.call(tb.querySelectorAll('thead th'), function (th) { return th.textContent; });
    tb.querySelectorAll('tbody tr').forEach(function (tr) { [].forEach.call(tr.children, function (td, i) { if (hs[i]) td.setAttribute('data-l', hs[i]); }); });
  });

  // Copy email
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy');
      function done(m) { b.textContent = m; setTimeout(function () { b.textContent = 'Copy email'; }, 1800); }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done('Copied'); }, function () { done('Press Ctrl+C'); });
    });
  });

  // Work index: image follows the cursor (fine pointers only)
  var index = document.querySelector('.index');
  if (index && window.matchMedia('(hover: hover) and (min-width: 900px)').matches) {
    var peek = document.createElement('div'); peek.className = 'peek'; peek.setAttribute('aria-hidden', 'true');
    var img = document.createElement('img'); img.alt = ''; peek.appendChild(img); document.body.appendChild(peek);
    var x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function loop() { x += (tx - x) * (still ? 1 : 0.18); y += (ty - y) * (still ? 1 : 0.18); peek.style.left = x + 'px'; peek.style.top = y + 'px'; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0; }
    index.querySelectorAll('a[data-peek]').forEach(function (a) {
      a.addEventListener('pointerenter', function (e) { img.src = a.getAttribute('data-peek'); tx = x = e.clientX + 220; ty = y = e.clientY; peek.classList.add('show'); loop(); });
      a.addEventListener('pointermove', function (e) { tx = e.clientX + 220; ty = e.clientY; if (!raf) raf = requestAnimationFrame(loop); });
      a.addEventListener('pointerleave', function () { peek.classList.remove('show'); });
    });
  }

  // TurnBnB role switcher (tabs; arrow keys move between roles)
  document.querySelectorAll('[role="tablist"]').forEach(function (list) {
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    function select(t) {
      tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); var n = tabs[(i + d + tabs.length) % tabs.length]; select(n); n.focus(); }
      });
    });
  });

  // Lightbox for case-study screenshots
  var dlg = document.querySelector('dialog.lb');
  if (dlg) {
    var big = dlg.querySelector('img');
    document.querySelectorAll('button.mat, button.phone, button.browser').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.querySelector('img');
        big.src = b.getAttribute('data-full') || i.currentSrc || i.src; big.alt = i.alt;
        dlg.classList.toggle('tall', i.naturalHeight / Math.max(1, i.naturalWidth) > 1.6);
        dlg.showModal(); dlg.scrollTop = 0;
      });
    });
    dlg.querySelector('button').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }
})();
