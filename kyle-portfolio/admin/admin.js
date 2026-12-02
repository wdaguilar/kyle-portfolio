// Portfolio editor: loads content.json, lets Kyle edit every section,
// and saves everything (plus new images / CV) through /api/save.
(function () {
  'use strict';

  var token = sessionStorage.getItem('kv-token') || '';
  var content = null;
  var pending = {};      // path -> { data: base64, url: objectURL }
  var dirty = false;
  var openSections = { site: true };

  var $ = function (id) { return document.getElementById(id); };

  // ---------- Field definitions ----------
  var LISTS = {
    highlights: { label: 'Highlight cards', note: 'The three white cards under the green header.', title: 'title',
      fields: [['icon', 'icon', 'Icon'], ['title', 'text', 'Title'], ['text', 'text', 'Short line']],
      blank: { icon: 'bar', title: '', text: '' } },
    skills: { label: 'Skills', note: 'Each card is a group of skills. Put one skill per line.', title: 'title',
      fields: [['icon', 'icon', 'Icon'], ['title', 'text', 'Group name'], ['items', 'lines', 'Skills (one per line)']],
      blank: { icon: 'bar', title: 'New skill group', items: [] } },
    experience: { label: 'Experience', note: 'Newest job first. One bullet point per line.', title: 'role',
      fields: [['role', 'text', 'Job title'], ['company', 'text', 'Company'], ['dates', 'text', 'Dates', 'e.g. Feb 2024 – Present'], ['icon', 'icon', 'Icon'], ['points', 'lines', 'What you did (one per line)']],
      blank: { icon: 'briefcase', role: 'New role', company: '', dates: '', points: [] } },
    projects: { label: 'Projects', note: 'Add a screenshot for each dashboard or report. Images are resized automatically.', title: 'title',
      fields: [['title', 'text', 'Project name'], ['tools', 'text', 'Tools used', 'e.g. Power BI · Excel'], ['description', 'textarea', 'Short description'], ['link', 'text', 'Link (optional)', 'https://…'], ['image', 'image', 'Screenshot'], ['icon', 'icon', 'Icon (shown when there is no screenshot)']],
      blank: { icon: 'bar', title: 'New project', tools: '', description: '', image: '', link: '' } },
    education: { label: 'Education', title: 'degree',
      fields: [['degree', 'text', 'Degree'], ['school', 'text', 'School'], ['years', 'text', 'Years']],
      blank: { degree: '', school: '', years: '' } },
    training: { label: 'Seminars & training', title: 'title',
      fields: [['title', 'text', 'Title'], ['date', 'text', 'Date']],
      blank: { title: '', date: '' } }
  };
  var SITE_FIELDS = [
    ['headline', 'text', 'Big headline'], ['role', 'text', 'Job title line'],
    ['intro', 'textarea', 'Intro sentence', '', true], ['name', 'text', 'Short name (logo & tab)'],
    ['fullName', 'text', 'Full name (footer)'], ['email', 'text', 'Email'], ['phone', 'text', 'Phone'],
    ['contactTitle', 'text', 'Contact heading'], ['availability', 'text', 'Contact sub-line'],
    ['cvFile', 'cv', 'CV (PDF)', '', true]
  ];
  var ORDER = ['site', 'highlights', 'about', 'skills', 'experience', 'projects', 'education', 'training'];

  // ---------- API ----------
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (body) {
        if (r.status === 401 && path !== '/api/login') { signOut(); }
        if (!r.ok) throw new Error(body.error || ('Request failed (' + r.status + ')'));
        return body;
      });
    });
  }

  // ---------- Login ----------
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('login-error').textContent = '';
    api('/api/login', { method: 'POST', body: JSON.stringify({ password: $('password').value }) })
      .then(function (b) { token = b.token; sessionStorage.setItem('kv-token', token); $('password').value = ''; start(); })
      .catch(function (err) { $('login-error').textContent = err.message; });
  });
  $('logout').addEventListener('click', function () {
    if (dirty && !confirmLeave()) return;
    signOut();
  });
  function confirmLeave() { return window.confirm('You have unsaved changes. Leave without saving?'); }
  function signOut() {
    token = ''; sessionStorage.removeItem('kv-token');
    $('editor').hidden = true; $('top-actions').hidden = true; $('login').hidden = false;
  }
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function start() {
    $('login').hidden = true;
    setStatus('Loading…');
    api('/api/content').then(function (b) {
      content = b.content; pending = {}; setDirty(false);
      $('editor').hidden = false; $('top-actions').hidden = false;
      render(); setStatus('');
    }).catch(function (err) {
      if (token) { $('login').hidden = false; $('login-error').textContent = err.message; }
    });
  }
  if (token) start();

  // ---------- Save ----------
  $('save').addEventListener('click', function () {
    var files = [];
    var used = JSON.stringify(content);
    Object.keys(pending).forEach(function (p) {
      if (used.indexOf('/' + p) !== -1) files.push({ path: p, data: pending[p].data });
    });
    var body = JSON.stringify({ content: content, files: files });
    if (body.length > 4200000) {
      toast('Too many new images in one save. Save after every two or three uploads.');
      return;
    }
    $('save').disabled = true;
    setStatus('Saving…');
    api('/api/save', { method: 'POST', body: body }).then(function () {
      pending = {}; setDirty(false);
      setStatus('Saved ✓ Live in about a minute');
      toast('Saved! The live site will update in about a minute.');
    }).catch(function (err) {
      $('save').disabled = false;
      setStatus('');
      toast('Could not save: ' + err.message);
    });
  });

  function setDirty(v) { dirty = v; $('save').disabled = !v; if (v) setStatus('Unsaved changes'); }
  function setStatus(t) { $('status').textContent = t; }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 4500);
  }

  // ---------- Rendering ----------
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  var uid = 0;

  function render() {
    var box = $('sections');
    box.textContent = '';
    ORDER.forEach(function (key) {
      var d = el('details', 'sec card');
      d.open = !!openSections[key];
      d.addEventListener('toggle', function () { openSections[key] = d.open; });
      var label = key === 'site' ? 'Basics & contact' : key === 'about' ? 'About' : LISTS[key].label;
      d.appendChild(el('summary', null, label));
      var body = el('div', 'sec-body');
      if (key === 'site') renderSite(body);
      else if (key === 'about') renderAbout(body);
      else renderList(body, key);
      d.appendChild(body);
      box.appendChild(d);
    });
  }

  function renderSite(body) {
    var grid = el('div', 'fields');
    SITE_FIELDS.forEach(function (f) {
      grid.appendChild(field(content.site, f[0], f[1], f[2], f[3], f[4]));
    });
    body.appendChild(grid);
  }

  function renderAbout(body) {
    content.about = content.about || { title: '', paragraphs: [] };
    var grid = el('div', 'fields');
    grid.appendChild(field(content.about, 'title', 'text', 'Heading', '', true));
    grid.appendChild(field(content.about, 'paragraphs', 'paragraphs', 'Text', 'Leave an empty line between paragraphs', true));
    body.appendChild(grid);
  }

  function renderList(body, key) {
    var def = LISTS[key];
    var list = content[key] = content[key] || [];
    if (def.note) body.appendChild(el('p', 'sec-note', def.note));
    list.forEach(function (item, i) {
      var box = el('div', 'item');
      var head = el('div', 'item-head');
      head.appendChild(el('span', 'item-title', item[def.title] || '(untitled)'));
      var tools = el('div', 'item-tools');
      tools.appendChild(btn('↑', 'btn btn-light btn-sm', 'Move up', i === 0, function () { move(list, i, -1); }));
      tools.appendChild(btn('↓', 'btn btn-light btn-sm', 'Move down', i === list.length - 1, function () { move(list, i, 1); }));
      tools.appendChild(btn('Remove', 'btn btn-danger btn-sm', 'Remove', false, function () {
        if (window.confirm('Remove "' + (item[def.title] || 'this item') + '"?')) { list.splice(i, 1); changed(true); }
      }));
      head.appendChild(tools);
      box.appendChild(head);
      var grid = el('div', 'fields');
      def.fields.forEach(function (f) {
        var wide = f[1] === 'lines' || f[1] === 'textarea' || f[1] === 'icon' || f[1] === 'image';
        var fl = field(item, f[0], f[1], f[2], f[3], wide);
        if (f[0] === def.title) {
          fl.querySelector('input').addEventListener('input', function (e) { head.firstChild.textContent = e.target.value || '(untitled)'; });
        }
        grid.appendChild(fl);
      });
      box.appendChild(grid);
      body.appendChild(box);
    });
    var add = btn('+ Add ' + def.label.toLowerCase().replace(/s$/, '').replace('seminars & training', 'training'), 'btn btn-light', null, false, function () {
      list.push(JSON.parse(JSON.stringify(def.blank)));
      openSections[key] = true;
      changed(true);
    });
    add.style.alignSelf = 'flex-start';
    body.appendChild(add);
  }

  function move(list, i, d) {
    var j = i + d;
    if (j < 0 || j >= list.length) return;
    var t = list[i]; list[i] = list[j]; list[j] = t;
    changed(true);
  }
  function changed(rerender) { setDirty(true); if (rerender) render(); }

  function btn(text, cls, aria, disabled, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    if (aria) b.setAttribute('aria-label', aria);
    b.disabled = !!disabled;
    b.addEventListener('click', onClick);
    return b;
  }

  function field(obj, key, type, label, help, wide) {
    var id = 'f' + (++uid);
    var wrap = el('div', 'field' + (wide ? ' wide' : ''));
    var lab = el('label', null, label);
    lab.htmlFor = id;
    if (help) { lab.appendChild(document.createTextNode(' ')); lab.appendChild(el('span', 'help', help)); }
    wrap.appendChild(lab);

    if (type === 'text' || type === 'textarea') {
      var inp = el(type === 'text' ? 'input' : 'textarea');
      if (type === 'text') inp.type = 'text';
      inp.id = id; inp.value = obj[key] || '';
      inp.addEventListener('input', function () { obj[key] = inp.value; setDirty(true); });
      wrap.appendChild(inp);
    } else if (type === 'lines') {
      var ta = el('textarea');
      ta.id = id; ta.value = (obj[key] || []).join('\n');
      ta.addEventListener('input', function () {
        obj[key] = ta.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        setDirty(true);
      });
      wrap.appendChild(ta);
    } else if (type === 'paragraphs') {
      var tp = el('textarea');
      tp.id = id; tp.style.minHeight = '200px';
      tp.value = (obj[key] || []).join('\n\n');
      tp.addEventListener('input', function () {
        obj[key] = tp.value.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        setDirty(true);
      });
      wrap.appendChild(tp);
    } else if (type === 'icon') {
      lab.removeAttribute('for');
      var pick = el('div', 'icon-pick');
      pick.setAttribute('role', 'group');
      pick.setAttribute('aria-label', label);
      KV_ICON_NAMES.forEach(function (name) {
        var b = btn('', null, name + ' icon', false, function () {
          obj[key] = name; setDirty(true);
          pick.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        });
        b.setAttribute('aria-pressed', String(obj[key] === name));
        b.appendChild(kvIcon(name, 20));
        pick.appendChild(b);
      });
      wrap.appendChild(pick);
    } else if (type === 'image' || type === 'cv') {
      lab.removeAttribute('for');
      wrap.appendChild(uploader(obj, key, type));
    }
    return wrap;
  }

  function preview(path) {
    var p = String(path || '').replace(/^\//, '');
    return pending[p] ? pending[p].url : path;
  }

  function uploader(obj, key, type) {
    var row = el('div', 'upload');
    var thumb = el('div', 'thumb');
    function paint() {
      thumb.textContent = '';
      if (!obj[key]) { thumb.textContent = type === 'cv' ? 'No CV uploaded' : 'No screenshot yet'; return; }
      if (type === 'cv') { thumb.textContent = 'PDF: ' + obj[key].split('/').pop(); return; }
      var img = el('img'); img.alt = ''; img.src = preview(obj[key]);
      img.onerror = function () { thumb.textContent = 'Uploaded (shows after save)'; };
      thumb.appendChild(img);
    }
    paint();
    row.appendChild(thumb);

    var pickLabel = el('label', 'btn btn-light file-btn', type === 'cv' ? 'Upload PDF' : 'Upload image');
    var input = el('input');
    input.type = 'file';
    input.accept = type === 'cv' ? 'application/pdf' : 'image/png,image/jpeg,image/webp';
    input.setAttribute('aria-label', type === 'cv' ? 'Upload CV PDF' : 'Upload screenshot');
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var base = slug(type === 'cv' ? 'cv' : (obj.title || 'project'));
      var job = type === 'cv' ? readPdf(file) : shrinkImage(file);
      job.then(function (r) {
        var path = 'uploads/' + base + '-' + Date.now().toString(36) + '.' + r.ext;
        pending[path] = { data: r.data, url: r.url };
        obj[key] = '/' + path;
        setDirty(true); paint();
      }).catch(function (err) { toast(err.message); });
      input.value = '';
    });
    pickLabel.appendChild(input);
    row.appendChild(pickLabel);

    if (type === 'image') {
      row.appendChild(btn('Remove image', 'btn btn-danger btn-sm', null, false, function () { obj[key] = ''; setDirty(true); paint(); }));
    }
    return row;
  }

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'file';
  }

  function readPdf(file) {
    return new Promise(function (resolve, reject) {
      if (file.type !== 'application/pdf') return reject(new Error('Please choose a PDF file.'));
      if (file.size > 3 * 1024 * 1024) return reject(new Error('PDF is over 3 MB. Please export a smaller one.'));
      var fr = new FileReader();
      fr.onload = function () { resolve({ data: String(fr.result).split(',')[1], url: URL.createObjectURL(file), ext: 'pdf' }); };
      fr.onerror = function () { reject(new Error('Could not read the file.')); };
      fr.readAsDataURL(file);
    });
  }

  // Resize to max 1600px wide and compress, so uploads stay small and fast.
  function shrinkImage(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) return reject(new Error('Please choose an image file.'));
      var img = new Image();
      var src = URL.createObjectURL(file);
      img.onload = function () {
        var scale = Math.min(1, 1600 / img.width);
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var type = 'image/webp';
        var out = c.toDataURL(type, 0.85);
        if (out.indexOf('data:image/webp') !== 0) { type = 'image/jpeg'; out = c.toDataURL(type, 0.85); }
        URL.revokeObjectURL(src);
        var data = out.split(',')[1];
        if (data.length * 0.75 > 3 * 1024 * 1024) return reject(new Error('Image is still too large after resizing.'));
        resolve({ data: data, url: out, ext: type === 'image/webp' ? 'webp' : 'jpg' });
      };
      img.onerror = function () { reject(new Error('Could not open that image.')); };
      img.src = src;
    });
  }
})();
