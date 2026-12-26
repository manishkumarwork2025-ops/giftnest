/* GiftNest - builder page: live preview, autosave, photo upload, publish. */
(function () {
  'use strict';

  var GIFT_META = {
    birthday: { label: 'Happy birthday', maxPhotos: 6 },
    'thank-you': { label: 'Thank you', maxPhotos: 6 },
    sorry: { label: "I'm sorry", maxPhotos: 4 },
    love: { label: 'I love you', maxPhotos: 4 },
    portrait: { label: 'Love portrait', maxPhotos: 1 }
  };

  var HEADLINES = {
    birthday: 'Happy birthday, {to}!',
    'thank-you': 'Thank you, {to}',
    sorry: "I'm sorry, {to}",
    love: 'I love you, {to}',
    portrait: 'I love you, {to}'
  };

  var LETTERS = {
    birthday: {
      partner: 'Happy birthday, {to}. Another year of you, and I still get butterflies. I hope today is as warm, loud and lovely as you are. Make a wish, blow the candles, and know that I would do it all again for you.',
      'best friend': 'Happy birthday, {to}! Here is to every late night, every bad joke and every plan we almost cancelled. You make ordinary days feel like a celebration. Today is your turn.',
      family: 'Happy birthday, {to}. Thank you for every meal, every worry and every time you put us first. Today we celebrate you, and I hope you feel how much you are loved.',
      'someone special': 'Happy birthday, {to}. I am so glad the world has you in it. I hope this year brings you everything you have been quietly hoping for.'
    },
    'thank-you': {
      partner: 'Thank you for being my calm on the loud days and my favourite part of the quiet ones. You do so much that goes unnoticed, and I notice. I am grateful for you, every single day.',
      'best friend': 'Thank you, {to}. For listening, for showing up, for laughing at the same silly thing a hundred times. Life is lighter with you in it.',
      family: 'Thank you, {to}. For everything you do without being asked, and everything you never bring up. I do not say it enough. I am so lucky to be yours.',
      'someone special': 'Thank you, {to}. You did not have to be kind, patient or there, and you were anyway. It meant more than you know.'
    },
    sorry: {
      partner: 'I am sorry, {to}. Not just for what I said, but for how it made you feel. You deserved better from me, and I know it. I have thought about it, and I want to do better, starting now.',
      'best friend': 'I am sorry, {to}. I was wrong, and I hate that I hurt you. You have always shown up for me, and I should have done the same for you.',
      family: 'I am sorry, {to}. I should not have spoken to you that way. I love you more than I showed, and I am asking for another chance.',
      'someone special': 'I am sorry, {to}. I got it wrong and I know it. Whatever you decide, I want you to know that you did not deserve that.'
    },
    love: {
      partner: 'I love you, {to}. Not just on the easy days, on the ordinary ones too. Your laugh, your frown, your morning voice. Everything about you feels like home.',
      'best friend': 'I love you, {to}. Not in a big loud way, but in the way that matters. I always want to hear how your day went.',
      family: 'I love you, {to}. You are the reason I know what love looks like. Thank you for being my safe place.',
      'someone special': 'I love you, {to}. I have been wanting to say it, so here it is, written for you. Take your time, and know that it is true.'
    },
    portrait: {
      partner: 'I wrote “I love you” in 60 languages, and all of it turned into you. Look closely, {to} — every word in this picture is yours.',
      'best friend': 'I wrote “I love you” in 60 languages, {to} — because one word was not enough for a friend like you.',
      family: 'I wrote “I love you” in 60 languages, {to}. Every one of them is for you.',
      'someone special': 'I wrote “I love you” in 60 languages, {to}. Take a closer look — it is all you.'
    }
  };

  var params = new URLSearchParams(location.search);
  var giftType = GIFT_META[params.get('gift')] ? params.get('gift') : 'birthday';
  var meta = GIFT_META[giftType];
  var STORE_KEY = 'giftnest:mine';

  var state = null;
  var letterTouched = false;
  var headlineTouched = false;
  var saveTimer = null;
  var previewTimer = null;
  var saveChain = Promise.resolve();

  function $(id) { return document.getElementById(id); }

  function defaultLetter(relation, name) {
    var set = LETTERS[giftType] || LETTERS.birthday;
    var tpl = set[relation] || set.partner;
    return tpl.replace(/\{to\}/g, name || 'you');
  }

  function defaultHeadline(name) {
    return (HEADLINES[giftType] || HEADLINES.birthday).replace(/\{to\}/g, name || 'you');
  }

  async function api(path, options) {
    var res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {}));
    var data = null;
    try { data = await res.json(); } catch (err) { /* empty body */ }
    if (!res.ok) throw new Error((data && data.error) || 'Something went wrong. Please try again.');
    return data;
  }

  function toast(text) {
    var node = $('toast');
    node.textContent = text;
    node.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { node.hidden = true; }, 3200);
  }

  function setSaved(text, isError) {
    var node = $('savedNote');
    node.textContent = text;
    node.classList.toggle('error', !!isError);
  }

  function updateCount() {
    $('count').textContent = state.message.length + ' / 1500';
  }

  function renderPhotos() {
    var grid = $('photoGrid');
    grid.innerHTML = '';
    state.photos.forEach(function (url, index) {
      var item = document.createElement('div');
      item.className = 'photo-item';

      var img = document.createElement('img');
      img.src = url;
      img.alt = 'Photo ' + (index + 1);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'photo-remove';
      btn.setAttribute('aria-label', 'Remove photo ' + (index + 1));
      btn.textContent = '×';
      btn.addEventListener('click', function () {
        state.photos.splice(index, 1);
        renderPhotos();
        scheduleSave();
      });

      item.appendChild(img);
      item.appendChild(btn);
      grid.appendChild(item);
    });

    var full = state.photos.length >= meta.maxPhotos;
    $('uploadLabel').hidden = full;
    $('uploadLabel').style.opacity = full ? '.5' : '1';
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('Could not read that file.')); };
      reader.readAsDataURL(file);
    });
  }

  function shrinkImage(dataUrl, maxSide) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { reject(new Error('That file does not look like an image.')); };
      img.src = dataUrl;
    });
  }

  function loadPreview() {
    if (!state) return;
    $('previewFrame').src = '/g/' + state.id + '?preview=1&t=' + Date.now();
    $('openPreview').href = '/g/' + state.id + '?preview=1';
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(loadPreview, 1000);
  }

  function doSave() {
    if (!state || state.published) return Promise.resolve();
    var payload = {
      to: state.to,
      from: state.from,
      relation: state.relation,
      headline: state.headline,
      message: state.message,
      photos: state.photos,
      portrait: state.portrait
    };
    return api('/api/gifts/' + state.id, { method: 'PUT', body: JSON.stringify(payload) })
      .then(function () {
        setSaved('All changes saved.');
        schedulePreview();
      })
      .catch(function (err) {
        setSaved(err.message, true);
      });
  }

  function saveNow() {
    saveChain = saveChain.then(doSave);
    return saveChain;
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    setSaved('Saving…');
    saveTimer = setTimeout(saveNow, 450);
  }

  function rememberGift() {
    try {
      var ids = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      if (!Array.isArray(ids)) ids = [];
      ids = [state.id].concat(ids.filter(function (id) { return id !== state.id; })).slice(0, 20);
      localStorage.setItem(STORE_KEY, JSON.stringify(ids));
    } catch (err) { /* private mode - nothing to do */ }
  }

  function showShare() {
    $('publishBtn').hidden = true;
    var box = $('shareBox');
    box.hidden = false;
    var link = location.origin + '/g/' + state.id;
    $('shareLink').value = link;
    $('openLink').href = '/g/' + state.id;
    $('shareTo').textContent = state.to || 'them';
    setSaved('Published. Your link is ready.');
  }

  function bind() {
    $('to').addEventListener('input', function () {
      state.to = this.value;
      if (!letterTouched) {
        state.message = defaultLetter(state.relation, state.to);
        $('message').value = state.message;
        updateCount();
      }
      if (!headlineTouched) {
        state.headline = defaultHeadline(state.to);
        $('headline').value = state.headline;
      }
      scheduleSave();
    });

    $('from').addEventListener('input', function () {
      state.from = this.value;
      scheduleSave();
    });

    Array.prototype.forEach.call(document.querySelectorAll('input[name="relation"]'), function (input) {
      input.addEventListener('change', function () {
        if (!this.checked) return;
        state.relation = this.value;
        if (!letterTouched) {
          state.message = defaultLetter(state.relation, state.to);
          $('message').value = state.message;
          updateCount();
        }
        scheduleSave();
      });
    });

    $('headline').addEventListener('input', function () {
      state.headline = this.value;
      headlineTouched = true;
      scheduleSave();
    });

    $('message').addEventListener('input', function () {
      state.message = this.value;
      letterTouched = true;
      updateCount();
      scheduleSave();
    });

    $('resetLetter').addEventListener('click', function () {
      letterTouched = false;
      state.message = defaultLetter(state.relation, state.to);
      $('message').value = state.message;
      updateCount();
      scheduleSave();
    });

    $('photoInput').addEventListener('change', async function () {
      var files = Array.prototype.slice.call(this.files || []);
      var room = meta.maxPhotos - state.photos.length;
      if (room <= 0) { toast('You can add up to ' + meta.maxPhotos + ' photos.'); this.value = ''; return; }
      if (files.length > room) {
        toast('Only ' + room + ' more photo' + (room === 1 ? '' : 's') + ' can be added.');
        files = files.slice(0, room);
      }
      setSaved('Uploading photos…');
      for (var i = 0; i < files.length; i++) {
        try {
          var dataUrl = await shrinkImage(await readFile(files[i]), 1000);
          var data = await api('/api/upload', { method: 'POST', body: JSON.stringify({ dataUrl: dataUrl }) });
          state.photos.push(data.url);
          renderPhotos();
        } catch (err) {
          toast(err.message);
        }
      }
      this.value = '';
      scheduleSave();
    });

    if (giftType === 'portrait') {
      Array.prototype.forEach.call(document.querySelectorAll('input[name="pmode"]'), function (input) {
        input.addEventListener('change', function () {
          if (!this.checked) return;
          state.portrait.mode = this.value;
          $('phraseField').hidden = state.portrait.mode !== 'custom';
          scheduleSave();
        });
      });
      $('phrase').addEventListener('input', function () {
        state.portrait.phrase = this.value;
        scheduleSave();
      });
      $('clarity').addEventListener('input', function () {
        state.portrait.clarity = Number(this.value);
        $('clarityVal').textContent = this.value;
        scheduleSave();
      });
      $('glow').addEventListener('input', function () {
        state.portrait.glow = Number(this.value);
        $('glowVal').textContent = this.value;
        scheduleSave();
      });
    }

    $('publishBtn').addEventListener('click', async function () {
      var btn = this;
      btn.disabled = true;
      try {
        await saveNow();
        var data = await api('/api/gifts/' + state.id + '/publish', { method: 'POST' });
        state = data;
        rememberGift();
        showShare();
      } catch (err) {
        toast(err.message);
        setSaved(err.message, true);
      } finally {
        btn.disabled = false;
      }
    });

    $('copyBtn').addEventListener('click', async function () {
      var input = $('shareLink');
      try {
        await navigator.clipboard.writeText(input.value);
        this.textContent = 'Copied!';
      } catch (err) {
        input.select();
        document.execCommand('copy');
        this.textContent = 'Copied!';
      }
      var btn = this;
      setTimeout(function () { btn.textContent = 'Copy link'; }, 1800);
    });
  }

  async function init() {
    document.title = meta.label + ' gift — GiftNest';
    $('giftBadge').textContent = meta.label;
    $('giftTitle').textContent = 'Make your ' + meta.label + ' gift';
    $('maxPhotos').textContent = meta.maxPhotos;

    if (giftType === 'portrait') {
      $('portraitBlock').hidden = false;
      $('previewNum').textContent = '5';
      $('photoStepTitle').textContent = 'Their photo';
      $('photoStepHint').textContent = '(1 photo needed for the portrait)';
      $('uploadLabelText').textContent = 'Add their photo';
      $('photoInput').removeAttribute('multiple');
    }

    var id = params.get('id');
    if (id) {
      try { state = await api('/api/gifts/' + encodeURIComponent(id)); } catch (err) { state = null; }
    }

    if (!state) {
      state = await api('/api/gifts', { method: 'POST', body: JSON.stringify({ gift: giftType }) });
      params.set('id', state.id);
      history.replaceState(null, '', location.pathname + '?' + params.toString());
      state.relation = 'partner';
      state.headline = defaultHeadline('');
      state.message = defaultLetter('partner', '');
      await saveNow();
    }

    letterTouched = state.message !== '' && state.message !== defaultLetter(state.relation, state.to);
    headlineTouched = state.headline !== '' && state.headline !== defaultHeadline(state.to);

    if (!state.portrait) state.portrait = { mode: 'languages', phrase: '', clarity: 45, glow: 70 };

    if (giftType === 'portrait') {
      var modeRadio = document.querySelector('input[name="pmode"][value="' + state.portrait.mode + '"]');
      if (modeRadio) modeRadio.checked = true;
      $('phraseField').hidden = state.portrait.mode !== 'custom';
      $('phrase').value = state.portrait.phrase || '';
      $('clarity').value = state.portrait.clarity;
      $('clarityVal').textContent = state.portrait.clarity;
      $('glow').value = state.portrait.glow;
      $('glowVal').textContent = state.portrait.glow;
    }

    $('to').value = state.to;
    $('from').value = state.from;
    $('headline').value = state.headline;
    $('message').value = state.message;

    var radio = document.querySelector('input[name="relation"][value="' + state.relation + '"]');
    if (radio) radio.checked = true;

    updateCount();
    renderPhotos();
    bind();
    loadPreview();

    if (state.published) showShare();
  }

  init().catch(function (err) {
    setSaved(err.message, true);
    toast(err.message);
  });
})();
