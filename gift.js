/* GiftNest - the gift experience.
   Scenes: intro gift box -> letter (types itself) -> photos -> moment -> final. */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var pathParts = location.pathname.split('/').filter(Boolean);
  var giftId = pathParts[1] || '';
  var isPreview = new URLSearchParams(location.search).has('preview');

  var CAKE_SVG = [
    '<svg viewBox="0 0 240 230" role="img" aria-label="Birthday cake">',
    '<ellipse cx="120" cy="212" rx="98" ry="12" fill="rgba(0,0,0,.10)"/>',
    '<rect x="42" y="140" width="156" height="70" rx="16" fill="#f4a6c0"/>',
    '<rect x="42" y="140" width="156" height="20" rx="10" fill="#fff5f8"/>',
    '<rect x="62" y="118" width="116" height="40" rx="14" fill="#ffd166"/>',
    '<rect x="62" y="118" width="116" height="14" rx="7" fill="#fff5f8"/>',
    '<g class="candle" transform="translate(86,78)">',
    '<rect x="0" y="0" width="10" height="40" rx="3" fill="#e0457b"/>',
    '<line x1="5" y1="0" x2="5" y2="-8" stroke="#5b4636" stroke-width="2"/>',
    '<ellipse class="flame" cx="5" cy="-16" rx="6" ry="10" fill="#ffb347"/>',
    '</g>',
    '<g class="candle" transform="translate(115,74)">',
    '<rect x="0" y="0" width="10" height="44" rx="3" fill="#6d4fd8"/>',
    '<line x1="5" y1="0" x2="5" y2="-8" stroke="#5b4636" stroke-width="2"/>',
    '<ellipse class="flame" cx="5" cy="-16" rx="6" ry="10" fill="#ffb347"/>',
    '</g>',
    '<g class="candle" transform="translate(144,78)">',
    '<rect x="0" y="0" width="10" height="40" rx="3" fill="#e0457b"/>',
    '<line x1="5" y1="0" x2="5" y2="-8" stroke="#5b4636" stroke-width="2"/>',
    '<ellipse class="flame" cx="5" cy="-16" rx="6" ry="10" fill="#ffb347"/>',
    '</g>',
    '</svg>'
  ].join('');

  var LOVE_WORDS = [
    'I love you', 'Main tumse pyaar karta hoon', "Je t'aime", 'Te amo', 'Ti amo',
    'Ich liebe dich', 'Saranghae', 'Aishiteru', 'Te quiero', 'Eu te amo'
  ];

  // 60 ways to say "I love you" - used to paint the love portrait.
  var LOVE_LANGS = [
    'I love you', 'Main tumse pyaar karta hoon', "Je t'aime", 'Te amo', 'Ti amo',
    'Ich liebe dich', 'Te quiero', 'Eu te amo', 'Ik hou van je', 'Jeg elsker dig',
    'Jag älskar dig', 'Jeg elsker deg', 'Minä rakastan sinua', 'Kocham cię', 'Miluji tě',
    'Ľúbim ťa', 'Szeretlek', 'Volim te', 'Ljubim te', 'Te iubesc',
    'Obicham te', 'Ya tebya lyublyu', 'Ya tebe kokhayu', "S'agapo", 'Seni seviyorum',
    'Ana uhibbuka', 'Ani ohev otakh', 'Doostet daram', 'Main tumse mohabbat karta hoon', 'Ami tomake bhalobashi',
    'Main tenu pyaar karda haan', 'Naan unnai kaadhalippen', 'Nenu ninnu premistunnanu', 'Naanu ninnannu preetisuttene', 'Njan ninne snehikkunnu',
    'Mi tujhya var prem karto', 'Hun tamne prem karu chhu', 'Ma timilai maya garchu', 'Mama oyāṭa ādareyi', 'Phom rak khun',
    'Anh yêu em', 'Aku cinta kamu', 'Saya cintakan awak', 'Mahal kita', 'Wo ai ni',
    'Aishiteru', 'Saranghae', 'Nakupenda', 'Ngiyakuthanda', 'Ek het jou lief',
    'Mo ni ife re', 'Ina sonka', 'Ewedihalo', 'Waan ku jeclahay', 'Aroha ahau ki a koe',
    'Aloha wau ia oe', 'Ég elska þig', 'Tá grá agam duit', "Rwy'n dy garu di", 'Te amo'
  ];

  function hslToRgb(h, s, l) {
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }

  function portraitColor(lum, nx) {
    var hue;
    if (lum < 0.5) hue = 265 + (lum / 0.5) * 65;
    else hue = 330 + ((lum - 0.5) / 0.5) * 70;
    hue = ((hue + nx * 8) % 360 + 360) % 360;
    return hslToRgb(hue, 0.85, 0.16 + lum * 0.64);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function fail(title, text) {
    app.innerHTML = '';
    var stage = el('div', 'stage');
    var box = el('section', 'scene active scene-error');
    box.appendChild(el('h1', null, title));
    box.appendChild(el('p', null, text));
    var link = el('a', 'btn btn-primary', 'Make your own gift');
    link.href = '/';
    box.appendChild(link);
    stage.appendChild(box);
    app.appendChild(stage);
  }

  function burst(host, count) {
    var colors = ['#ff7a45', '#ffc93d', '#e14b7a', '#8b6cf0', '#4fc3a1', '#ff9ec4'];
    for (var i = 0; i < count; i++) {
      (function (index) {
        var bit = el('span', 'confetti-bit');
        bit.style.left = Math.random() * 100 + '%';
        bit.style.background = colors[index % colors.length];
        bit.style.animationDelay = (Math.random() * 0.6) + 's';
        bit.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
        bit.style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
        host.appendChild(bit);
        setTimeout(function () { if (bit.parentNode) bit.parentNode.removeChild(bit); }, 4200);
      })(i);
    }
  }

  function decorate(decor, gift) {
    var chars = { birthday: ['✦', '✧', '✿'], 'thank-you': ['✦', '❀', '✧'], sorry: ['✦', '☾', '✧'], love: ['♡', '♥', '✦'], portrait: ['♡', '✦', '♥'] }[gift.gift] || ['✦'];
    for (var i = 0; i < 14; i++) {
      var node = el('span', null, chars[i % chars.length]);
      node.style.left = Math.round(Math.random() * 100) + '%';
      node.style.animationDuration = (9 + Math.random() * 12) + 's';
      node.style.animationDelay = (-Math.random() * 15) + 's';
      node.style.fontSize = (0.8 + Math.random() * 1.1) + 'rem';
      decor.appendChild(node);
    }
  }

  function start(gift) {
    document.body.className = 'gift-body theme-' + gift.gift;
    document.title = (gift.headline || 'A gift for ' + (gift.to || 'you'));
    app.innerHTML = '';

    if (isPreview) {
      var bar = el('div', 'preview-bar');
      bar.appendChild(el('span', null, 'Preview — this is what they will see.'));
      var back = el('a', null, 'Back to the editor');
      back.href = '/create?gift=' + encodeURIComponent(gift.gift) + '&id=' + encodeURIComponent(gift.id);
      bar.appendChild(back);
      app.appendChild(bar);
    }

    var decor = el('div', 'decor');
    decor.setAttribute('aria-hidden', 'true');
    decorate(decor, gift);
    app.appendChild(decor);

    var stage = el('div', 'stage');
    app.appendChild(stage);

    var scenes = [];
    var currentIndex = -1;
    var current = null;

    function show(i) {
      if (i < 0 || i >= scenes.length) return;
      if (current && current.el.parentNode) current.el.parentNode.removeChild(current.el);
      currentIndex = i;
      current = scenes[i];
      current.el.classList.add('active');
      stage.appendChild(current.el);
      void current.el.offsetWidth;
      if (current.enter) current.enter();
      window.scrollTo(0, 0);
    }

    function next() { show(currentIndex + 1); }

    scenes.push(introScene(gift, next));
    scenes.push(letterScene(gift, next));
    if (gift.photos && gift.photos.length && gift.gift !== 'portrait') scenes.push(photosScene(gift, next));
    scenes.push(momentScene(gift, next));
    scenes.push(finalScene(gift, function () { show(0); }));

    show(0);
  }

  /* ---------- scenes ---------- */

  function introScene(gift, next) {
    var sec = el('section', 'scene scene-intro');

    var box = el('button', 'gift-box');
    box.type = 'button';
    box.setAttribute('aria-label', 'Open your gift');
    box.innerHTML = '<span class="gb-lid"></span><span class="gb-body"></span><span class="gb-ribbon"></span><span class="gb-bow"></span>';
    box.addEventListener('click', function () {
      if (box.classList.contains('opening')) return;
      box.classList.add('opening');
      burst(sec, 36);
      setTimeout(next, 650);
    });

    sec.appendChild(box);
    sec.appendChild(el('p', 'eyebrow', 'A little gift for'));
    sec.appendChild(el('h1', 'intro-name', gift.to || 'you'));
    if (gift.from) sec.appendChild(el('p', 'intro-from', 'from ' + gift.from));
    sec.appendChild(el('p', 'hint', 'Tap the gift to open'));
    return { el: sec };
  }

  function letterScene(gift, next) {
    var sec = el('section', 'scene scene-letter');
    sec.appendChild(el('p', 'eyebrow', 'For ' + (gift.to || 'you')));
    if (gift.headline) sec.appendChild(el('h2', 'letter-headline', gift.headline));

    var text = el('p', 'letter-text');
    sec.appendChild(text);

    var btn = el('button', 'btn btn-primary btn-next', 'Continue');
    btn.type = 'button';
    btn.addEventListener('click', next);
    sec.appendChild(btn);

    var timer = null;
    var typing = false;
    var full = gift.message || '';

    function finish() {
      clearInterval(timer);
      typing = false;
      text.textContent = full;
      text.classList.add('done');
      btn.style.visibility = 'visible';
    }

    sec.enter = function () {
      clearInterval(timer);
      text.textContent = '';
      text.classList.remove('done');
      btn.style.visibility = 'hidden';
      if (!full) { finish(); return; }
      var step = Math.max(8, Math.min(45, 3500 / full.length));
      var i = 0;
      typing = true;
      timer = setInterval(function () {
        i += 1;
        text.textContent = full.slice(0, i);
        if (i >= full.length) finish();
      }, step);
    };

    sec.addEventListener('click', function (event) {
      if (!typing) return;
      if (event.target === btn) return;
      finish();
    });

    return { el: sec, enter: function () { sec.enter(); } };
  }

  function photosScene(gift, next) {
    var sec = el('section', 'scene scene-photos');
    sec.appendChild(el('p', 'eyebrow', 'A few memories'));

    var frame = el('div', 'photo-frame');
    var slides = gift.photos.map(function (url, i) {
      var fig = el('figure', 'photo-slide' + (i === 0 ? ' active' : ''));
      var img = el('img');
      img.src = url;
      img.alt = 'Memory ' + (i + 1);
      fig.appendChild(img);
      frame.appendChild(fig);
      return fig;
    });
    sec.appendChild(frame);

    var dots = el('div', 'photo-dots');
    var at = 0;
    var timer = null;

    function go(index) {
      slides[at].classList.remove('active');
      dots.children[at].classList.remove('active');
      at = (index + slides.length) % slides.length;
      slides[at].classList.add('active');
      dots.children[at].classList.add('active');
    }

    slides.forEach(function (_, i) {
      var dot = el('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', 'Photo ' + (i + 1));
      if (i === 0) dot.className = 'active';
      dot.addEventListener('click', function () { go(i); restart(); });
      dots.appendChild(dot);
    });
    sec.appendChild(dots);

    var btn = el('button', 'btn btn-primary btn-next', 'Continue');
    btn.type = 'button';
    btn.addEventListener('click', next);
    sec.appendChild(btn);

    function restart() {
      clearInterval(timer);
      if (slides.length > 1) {
        timer = setInterval(function () { go(at + 1); }, 3200);
      }
    }

    return { el: sec, enter: function () { go(0); restart(); } };
  }

  function momentScene(gift, next) {
    var sec = el('section', 'scene scene-moment');
    var builders = { birthday: birthdayMoment, 'thank-you': thankyouMoment, sorry: sorryMoment, love: loveMoment, portrait: portraitMoment };
    var scene = (builders[gift.gift] || birthdayMoment)(sec, gift, next) || {};
    return { el: sec, enter: scene.enter };
  }

  function continueButton(sec, next) {
    var btn = el('button', 'btn btn-primary', 'Continue');
    btn.type = 'button';
    btn.addEventListener('click', next);
    sec.appendChild(btn);
    return btn;
  }

  function birthdayMoment(sec, gift, next) {
    sec.appendChild(el('p', 'eyebrow', 'Make a wish'));
    var cake = el('div', 'cake');
    cake.innerHTML = CAKE_SVG;
    sec.appendChild(cake);

    var blow = el('button', 'btn btn-primary', 'Blow the candles');
    blow.type = 'button';
    var done = el('p', 'moment-done', 'Wish made ♡');
    done.hidden = true;
    var go = continueButton(sec, next);
    go.hidden = true;

    blow.addEventListener('click', function () {
      cake.classList.add('blown');
      blow.hidden = true;
      burst(sec, 60);
      done.hidden = false;
      go.hidden = false;
    });

    sec.insertBefore(blow, go);
    sec.insertBefore(done, go);
  }

  function thankyouMoment(sec, gift, next) {
    var eyebrow = el('p', 'eyebrow', 'Sealed with a little wax');
    sec.appendChild(eyebrow);

    var env = el('div', 'envelope');
    env.innerHTML = '<div class="env-letter">Thank you,<br>truly.</div><div class="env-flap"></div><div class="env-seal" aria-hidden="true">♡</div>';
    sec.appendChild(env);

    var open = el('button', 'btn btn-primary', 'Break the seal');
    open.type = 'button';
    var go = continueButton(sec, next);
    go.hidden = true;

    open.addEventListener('click', function () {
      env.classList.add('open');
      eyebrow.hidden = true;
      open.hidden = true;
      go.hidden = false;
    });

    sec.insertBefore(open, go);
  }

  function sorryMoment(sec, gift, next) {
    sec.appendChild(el('p', 'eyebrow', 'One small question'));
    sec.appendChild(el('h2', 'moment-title', 'Will you forgive me?'));

    var row = el('div', 'forgive-row');
    var yes = el('button', 'btn btn-primary', 'Yes, I forgive you');
    yes.type = 'button';
    var no = el('button', 'btn btn-ghost', 'No');
    no.type = 'button';
    row.appendChild(yes);
    row.appendChild(no);
    sec.appendChild(row);

    var done = el('p', 'moment-done', 'Thank you for forgiving me ♡');
    done.hidden = true;
    sec.appendChild(done);

    var go = continueButton(sec, next);
    go.hidden = true;

    var escapes = 0;
    function runAway() {
      escapes += 1;
      if (escapes > 5) { no.hidden = true; return; }
      var dx = Math.round((Math.random() - 0.5) * 200);
      var dy = Math.round((Math.random() - 0.5) * 130);
      no.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + Math.round(Math.random() * 24 - 12) + 'deg)';
      no.textContent = escapes > 2 ? 'No?' : 'No';
    }

    no.addEventListener('mouseenter', runAway);
    no.addEventListener('click', function (event) { event.preventDefault(); runAway(); });
    no.addEventListener('touchstart', function (event) { event.preventDefault(); runAway(); }, { passive: false });

    yes.addEventListener('click', function () {
      row.hidden = true;
      var title = sec.querySelector('.moment-title');
      if (title) title.hidden = true;
      done.hidden = false;
      go.hidden = false;
      burst(sec, 40);
    });
  }

  function loveMoment(sec, gift, next) {
    sec.appendChild(el('p', 'eyebrow', 'In a few languages'));

    var heart = el('button', 'big-heart', '♡');
    heart.type = 'button';
    heart.setAttribute('aria-label', 'Tap the heart');
    sec.appendChild(heart);

    var word = el('p', 'love-word', 'I love you');
    sec.appendChild(word);

    var count = el('p', 'love-count', 'Tap the heart');
    sec.appendChild(count);

    var go = continueButton(sec, next);

    var n = 0;
    heart.addEventListener('click', function () {
      n += 1;
      word.textContent = LOVE_WORDS[n % LOVE_WORDS.length];
      count.textContent = 'I love you × ' + n;
      heart.classList.remove('pop');
      void heart.offsetWidth;
      heart.classList.add('pop');
      burst(sec, 8);
    });
  }

  function portraitMoment(sec, gift, next) {
    var opts = gift.portrait || {};
    var phrases = (opts.mode === 'custom' && opts.phrase) ? [opts.phrase] : LOVE_LANGS;

    sec.appendChild(el('p', 'eyebrow', 'Made of a thousand words'));

    var wrap = el('div', 'portrait-wrap');
    var canvas = document.createElement('canvas');
    canvas.className = 'portrait-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'A portrait of ' + (gift.to || 'you') + ' made of the words I love you in many languages');
    wrap.appendChild(canvas);
    sec.appendChild(wrap);

    var caption = el('p', 'portrait-caption', opts.mode === 'custom' && opts.phrase ? '“' + opts.phrase + '”' : 'I love you, in 60 languages');
    sec.appendChild(caption);

    var row = el('div', 'portrait-actions');
    var save = el('button', 'btn btn-ghost', 'Save image');
    save.type = 'button';
    save.hidden = true;
    save.addEventListener('click', function () {
      try {
        var link = document.createElement('a');
        link.download = 'love-portrait-' + (gift.to || 'you').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
      } catch (err) {
        caption.textContent = 'Long-press the picture to save it.';
      }
    });
    var go = el('button', 'btn btn-primary', 'Continue');
    go.type = 'button';
    go.addEventListener('click', next);
    row.appendChild(save);
    row.appendChild(go);
    sec.appendChild(row);

    var started = false;

    function enter() {
      if (started) return;
      started = true;

      if (!gift.photos || !gift.photos.length) {
        caption.textContent = 'This portrait needs a photo.';
        return;
      }

      var img = new Image();
      img.onload = function () {
        var out = buildPortrait(img, opts, phrases);
        paintPortrait(canvas, out, opts, function () { save.hidden = false; });
      };
      img.onerror = function () {
        caption.textContent = 'We could not load the photo.';
      };
      img.src = gift.photos[0];
    }

    return { enter: enter };
  }

  function buildPortrait(img, opts, phrases) {
    var W = 900;
    var aspect = img.height / img.width;
    var H = Math.round(W * Math.min(Math.max(aspect, 0.75), 1.45));

    var sample = document.createElement('canvas');
    sample.width = W;
    sample.height = H;
    var sctx = sample.getContext('2d');
    sctx.imageSmoothingQuality = 'high';
    var imgAspect = img.width / img.height;
    var boxAspect = W / H;
    var sx = 0, sy = 0, sw = img.width, sh = img.height;
    if (imgAspect > boxAspect) { sw = img.height * boxAspect; sx = (img.width - sw) / 2; }
    else { sh = img.width / boxAspect; sy = (img.height - sh) / 2; }
    sctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    var data = sctx.getImageData(0, 0, W, H).data;

    var out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#0a0612';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';

    var fontSize = 12.5;
    var lineHeight = fontSize * 1.18;
    ctx.font = '700 ' + fontSize + 'px system-ui, -apple-system, "Segoe UI", sans-serif';

    var phraseIdx = 0;

    for (var y = 0; y < H; y += lineHeight) {
      var x = 0;
      var sampleY = Math.min(H - 1, Math.floor(y + fontSize * 0.5));
      var ny = y / H;

      while (x < W) {
        var phrase = phrases[phraseIdx % phrases.length];
        phraseIdx++;
        var text = phrase + '   ';
        var chunk = Math.max(1, Math.min(4, Math.floor(text.length / 4)));

        for (var i = 0; i < text.length; i += chunk) {
          if (x >= W) break;
          var sub = text.slice(i, i + chunk);
          var subW = ctx.measureText(sub).width;
          var sampleX = Math.min(W - 1, Math.floor(x + subW * 0.5));
          var idx = (sampleY * W + sampleX) * 4;
          var r = data[idx], g = data[idx + 1], b = data[idx + 2];

          var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          lum = Math.pow(lum, 1 / 1.35);
          lum = Math.max(0.04, Math.min(1, lum));

          var rgb = portraitColor(lum, x / W);
          ctx.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
          ctx.globalAlpha = 0.3 + lum * 0.7;
          ctx.fillText(sub, x, y);
          x += subW;
        }
      }
    }
    ctx.globalAlpha = 1;

    var clarity = Math.max(0, Math.min(100, opts.clarity == null ? 45 : opts.clarity));
    if (clarity > 0) {
      ctx.globalAlpha = (clarity / 100) * 0.22;
      ctx.drawImage(sample, 0, 0);
      ctx.globalAlpha = 1;
    }

    return out;
  }

  function paintPortrait(display, out, opts, done) {
    display.width = out.width;
    display.height = out.height;
    var ctx = display.getContext('2d');

    var glow = document.createElement('canvas');
    glow.width = Math.round(out.width / 2);
    glow.height = Math.round(out.height / 2);
    var gctx = glow.getContext('2d');
    var glowLevel = Math.max(0, Math.min(100, opts.glow == null ? 70 : opts.glow));
    gctx.filter = 'blur(' + Math.max(4, Math.round(glowLevel * 0.12)) + 'px) brightness(1.3) saturate(1.3)';
    gctx.drawImage(out, 0, 0, glow.width, glow.height);
    gctx.filter = 'none';

    var start = null;
    var DURATION = 1400;

    function frame(now) {
      if (start === null) start = now;
      var t = Math.min(1, (now - start) / DURATION);
      var e = 1 - Math.pow(1 - t, 3);

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0a0612';
      ctx.fillRect(0, 0, display.width, display.height);

      if (glowLevel > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = e * Math.min(1, (glowLevel / 100) * 0.9);
        ctx.drawImage(glow, 0, 0, display.width, display.height);
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.globalAlpha = e;
      ctx.drawImage(out, 0, 0);
      ctx.globalAlpha = 1;

      if (t < 1) requestAnimationFrame(frame);
      else if (done) done();
    }

    requestAnimationFrame(frame);
  }

  function finalScene(gift, replay) {
    var sec = el('section', 'scene scene-final');
    sec.appendChild(el('p', 'eyebrow', 'With love'));
    if (gift.headline) sec.appendChild(el('h2', 'final-title', gift.headline));
    if (gift.from) sec.appendChild(el('p', 'sign', '— ' + gift.from));

    var again = el('button', 'btn btn-ghost', 'Replay');
    again.type = 'button';
    again.addEventListener('click', replay);
    sec.appendChild(again);

    sec.appendChild(el('p', 'made-with', 'Made with GiftNest'));
    return { el: sec };
  }

  /* ---------- boot ---------- */

  async function boot() {
    if (!giftId) return fail('This link looks incomplete', 'Ask them to send the full link again.');

    var res;
    try {
      res = await fetch('/api/gifts/' + encodeURIComponent(giftId));
    } catch (err) {
      return fail('We could not load this gift', 'Please check your internet connection and try again.');
    }

    if (res.status === 404) {
      return fail('We could not find this gift', 'The link may be wrong, or the gift was never published.');
    }
    if (!res.ok) {
      return fail('Something went wrong', 'Please try opening the link again in a moment.');
    }

    var gift = await res.json();
    if (!gift.published && !isPreview) {
      return fail('This gift is not ready yet', 'The person who made it has not sent it yet.');
    }

    start(gift);
  }

  boot();
})();
