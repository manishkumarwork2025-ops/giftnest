/* GiftNest - home page script: build stamp + "Gifts you started". */
(function () {
  'use strict';

  var STORE_KEY = 'giftnest:mine';

  function readMine() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var ids = raw ? JSON.parse(raw) : [];
      return Array.isArray(ids) ? ids.filter(function (id) { return typeof id === 'string'; }) : [];
    } catch (err) {
      return [];
    }
  }

  var LABELS = {
    birthday: 'Happy birthday',
    'thank-you': 'Thank you',
    sorry: "I'm sorry",
    love: 'I love you'
  };

  async function showMine() {
    var ids = readMine();
    if (!ids.length) return;

    var section = document.getElementById('mine');
    var list = document.getElementById('mineList');
    if (!section || !list) return;

    try {
      var res = await fetch('/api/gifts?ids=' + encodeURIComponent(ids.join(',')));
      if (!res.ok) return;
      var data = await res.json();
      var gifts = data.gifts || [];
      if (!gifts.length) return;

      gifts.forEach(function (gift) {
        var item = document.createElement('a');
        item.className = 'mine-item';
        item.href = gift.published ? '/g/' + gift.id : '/create?gift=' + gift.gift + '&id=' + gift.id;

        var left = document.createElement('span');
        var title = document.createElement('strong');
        title.textContent = (LABELS[gift.gift] || 'Gift') + (gift.to ? ' for ' + gift.to : '');
        var sub = document.createElement('small');
        sub.textContent = gift.published ? 'Published · open the gift' : 'Draft · continue editing';
        left.appendChild(title);
        left.appendChild(sub);

        var arrow = document.createElement('span');
        arrow.textContent = '→';

        item.appendChild(left);
        item.appendChild(arrow);
        list.appendChild(item);
      });

      section.hidden = false;
    } catch (err) {
      /* the "your gifts" strip is optional - ignore network errors */
    }
  }

  async function showStamp() {
    try {
      var res = await fetch('/api/meta');
      if (!res.ok) return;
      var meta = await res.json();
      var stamp = document.getElementById('buildStamp');
      if (stamp) stamp.textContent = meta.name + ' v' + meta.version + ' · ' + meta.built;
    } catch (err) {
      /* keep the static stamp in the HTML */
    }
  }

  showStamp();
  showMine();
})();
