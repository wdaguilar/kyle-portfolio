// Renders the portfolio from /content.json.
// All text is inserted with textContent, so nothing in the content file can inject HTML.
(function () {
  'use strict';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function tile(icon) {
    var t = el('div', 'tile');
    t.appendChild(kvIcon(icon, 22));
    return t;
  }
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function safeUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    return /^(https?:\/\/|\/)/i.test(u) ? u : '';
  }
  function fill(id, nodes) {
    var box = document.getElementById(id);
    box.textContent = '';
    nodes.forEach(function (n) { box.appendChild(n); });
  }

  // Wavy lines in the hero and contact panels
  document.querySelectorAll('svg.waves').forEach(function (svg) {
    var d = '';
    for (var y = 40; y < 720; y += 34) {
      d += '<path d="M-50 ' + y + ' C 300 ' + (y - 60) + ', 600 ' + (y + 70) + ', 900 ' + y + ' S 1500 ' + (y - 50) + ', 1900 ' + (y + 20) + '"/>';
    }
    svg.innerHTML = d;
  });

  // Static icons placed in the markup
  document.querySelectorAll('[data-icon]').forEach(function (n) {
    n.appendChild(kvIcon(n.getAttribute('data-icon'), Number(n.getAttribute('data-size')) || 20));
  });

  // Light / dark toggle (default follows the browser setting)
  var toggle = document.querySelector('.theme-toggle');
  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t) return t === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function paintToggle() {
    toggle.textContent = '';
    toggle.appendChild(kvIcon(isDark() ? 'sun' : 'moon', 20));
    toggle.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
  }
  toggle.addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('kv-theme', next); } catch (e) {}
    paintToggle();
  });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', paintToggle);
  }
  paintToggle();

  document.getElementById('year').textContent = new Date().getFullYear();

  fetch('/content.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('content.json ' + r.status); return r.json(); })
    .then(render)
    .catch(function (e) { console.error('Could not load content', e); });

  function render(c) {
    var s = c.site || {};

    document.querySelectorAll('[data-bind]').forEach(function (n) {
      var v = get(c, n.getAttribute('data-bind'));
      if (v != null) n.textContent = v;
    });
    if (s.fullName) document.title = s.name + ' · ' + (s.role || 'Portfolio').split('·')[0].trim();

    var mail = 'mailto:' + (s.email || '');
    document.getElementById('email-link').href = mail;
    document.getElementById('contact-email').href = mail;
    document.getElementById('contact-phone').href = 'tel:' + String(s.phone || '').replace(/[^\d+]/g, '');
    var cv = safeUrl(s.cvFile);
    var cvLink = document.getElementById('cv-link');
    if (cv) cvLink.href = cv; else cvLink.style.display = 'none';

    fill('highlights', (c.highlights || []).map(function (h) {
      var card = el('div', 'card highlight');
      card.appendChild(tile(h.icon));
      var t = el('div');
      t.appendChild(el('h3', null, h.title));
      t.appendChild(el('p', null, h.text));
      card.appendChild(t);
      return card;
    }));

    fill('about-body', ((c.about || {}).paragraphs || []).map(function (p) { return el('p', null, p); }));

    fill('skills-list', (c.skills || []).map(function (g) {
      var card = el('div', 'card skill');
      card.appendChild(tile(g.icon));
      card.appendChild(el('h3', null, g.title));
      var chips = el('div', 'chips');
      (g.items || []).forEach(function (i) { chips.appendChild(el('span', 'chip', i)); });
      card.appendChild(chips);
      return card;
    }));

    fill('exp-list', (c.experience || []).map(function (x) {
      var a = el('article', 'card exp');
      var meta = el('div', 'exp-meta');
      meta.appendChild(tile(x.icon));
      var m = el('div');
      m.appendChild(el('p', 'exp-dates', x.dates));
      m.appendChild(el('p', 'exp-company', x.company));
      meta.appendChild(m);
      var body = el('div', 'exp-body');
      body.appendChild(el('h3', null, x.role));
      var ul = el('ul');
      (x.points || []).forEach(function (p) { ul.appendChild(el('li', null, p)); });
      body.appendChild(ul);
      a.appendChild(meta);
      a.appendChild(body);
      return a;
    }));

    fill('work-list', (c.projects || []).map(function (p) {
      var a = el('article', 'card project');
      var media = el('div', 'project-media');
      var img = safeUrl(p.image);
      if (img) {
        var i = el('img');
        i.src = img; i.alt = p.title || 'Project screenshot'; i.loading = 'lazy';
        media.appendChild(i);
      } else {
        media.appendChild(kvIcon(p.icon || 'bar', 40));
      }
      a.appendChild(media);
      var b = el('div', 'project-body');
      if (p.tools) b.appendChild(el('p', 'project-tools', p.tools));
      b.appendChild(el('h3', null, p.title));
      if (p.description) b.appendChild(el('p', null, p.description));
      var link = safeUrl(p.link);
      if (link) {
        var l = el('a', 'project-link', 'View project →');
        l.href = link; l.target = '_blank'; l.rel = 'noopener';
        b.appendChild(l);
      }
      a.appendChild(b);
      return a;
    }));

    fill('edu-list', (c.education || []).map(function (e) {
      var d = el('div', 'edu-item');
      d.appendChild(tile('cap'));
      var t = el('div');
      t.appendChild(el('h3', null, e.degree));
      t.appendChild(el('p', null, [e.school, e.years].filter(Boolean).join(' · ')));
      d.appendChild(t);
      return d;
    }));

    fill('training-list', (c.training || []).map(function (t) {
      var d = el('div', 'train');
      d.appendChild(el('span', null, t.title));
      d.appendChild(el('span', null, t.date));
      return d;
    }));
  }
})();
