// The captive portal of a Hommik screen. Plain JavaScript, inlined into one page by scripts/build-portal.mjs; the
// device agent serves it on the screen's own Wi-Fi with the CSP hashes from the build. No cookies or storage.
(function () {
  'use strict';

  var TEXT = {
    et: {
      screen: 'ekraan',
      screenNamed: function (id) { return 'ekraan ' + id; },
      step: '1/2',
      listTitle: 'Vali oma WiFi-võrk',
      listLead: 'Ekraan ühendub selle võrgu kaudu internetti.',
      searching: 'Otsin võrke…',
      none: 'Võrke ei leitud. Värskenda või sisesta peidetud võrgu nimi.',
      unreachable: 'Ekraan ei vasta. Kontrolli, et telefon on ekraani WiFi-võrgus, ja värskenda.',
      refresh: 'Värskenda',
      hidden: 'Peidetud võrk',
      secured: 'parooliga',
      open: 'avatud',
      unsupported: 'ei toetata',
      lastAttempt: 'Eelmine katse ei õnnestunud:',
      signal: function (bars) { return 'signaal ' + bars + '/4'; },
      back: '← Tagasi',
      ssidLabel: 'Võrgu nimi',
      passwordLabel: 'WiFi parool',
      passwordHint: 'Vähemalt 8 märki',
      show: 'Näita',
      hide: 'Peida',
      connect: 'Ühenda',
      connectingTitle: function (ssid) { return 'Ühendan võrguga ' + ssid + '…'; },
      connectingLead: 'Telefon kaotab nüüd ekraani WiFi-ühenduse. Tulemus ilmub ekraanile.',
      stage1: 'Ühendan võrguga',
      stage2: 'Saan aadressi',
      stage3: 'Kontrollin internetti',
      doneTitle: 'Valmis!',
      doneLead: 'Vaata ekraani ja skanni teine QR-kood.',
      doneNote: 'Kui ekraanil on jälle WiFi kood, ühenda telefon uuesti ekraani võrguga ja proovi uuesti.',
      passwordLength: 'Parool peab olema 8–63 märki.',
      ssidRequired: 'Sisesta võrgu nimi.',
      errors: {
        WRONG_PASSWORD: 'Vale parool. Kontrolli parooli ja proovi uuesti.',
        NO_DHCP: 'Võrk ei andnud ekraanile aadressi. Proovi uuesti või vali teine võrk.',
        NO_INTERNET: 'Selles võrgus pole internetti või see nõuab sisselogimist (nt hotelli võrk). Vali teine võrk.',
        UNSUPPORTED_SECURITY: 'Selle võrgu turvarežiimi ei toetata (nt ettevõtte võrk). Vali kodune WPA2 või WPA3 võrk.',
        CONNECTION_FAILED: 'Ühendamine ei õnnestunud. Proovi uuesti.',
        INVALID_WIFI_CREDENTIALS: 'Kontrolli võrgu nime ja parooli.',
        CONNECTION_IN_PROGRESS: 'Ekraan juba ühendub. Oota hetk.',
        RATE_LIMITED: 'Liiga palju katseid. Oota minut ja proovi uuesti.',
        FOREIGN_ORIGIN: 'Ava see leht ekraani WiFi-võrgus.',
      },
    },
    en: {
      screen: 'screen',
      screenNamed: function (id) { return 'screen ' + id; },
      step: '1/2',
      listTitle: 'Choose your Wi-Fi network',
      listLead: 'The screen reaches the internet through this network.',
      searching: 'Looking for networks…',
      none: 'No networks found. Refresh, or enter the name of a hidden network.',
      unreachable: "The screen is not answering. Check that your phone is on the screen's Wi-Fi, then refresh.",
      refresh: 'Refresh',
      hidden: 'Hidden network',
      secured: 'secured',
      open: 'open',
      unsupported: 'not supported',
      lastAttempt: 'The last attempt failed:',
      signal: function (bars) { return 'signal ' + bars + ' of 4'; },
      back: '← Back',
      ssidLabel: 'Network name',
      passwordLabel: 'Wi-Fi password',
      passwordHint: 'At least 8 characters',
      show: 'Show',
      hide: 'Hide',
      connect: 'Connect',
      connectingTitle: function (ssid) { return 'Connecting to ' + ssid + '…'; },
      connectingLead: "Your phone now loses the screen's Wi-Fi. The result appears on the screen.",
      stage1: 'Connecting to the network',
      stage2: 'Getting an address',
      stage3: 'Checking the internet',
      doneTitle: 'Done!',
      doneLead: 'Look at the screen and scan the second QR code.',
      doneNote: "If the screen shows the Wi-Fi code again, join the screen's network with your phone and try again.",
      passwordLength: 'The password has 8–63 characters.',
      ssidRequired: 'Enter the network name.',
      errors: {
        WRONG_PASSWORD: 'Wrong password. Check it and try again.',
        NO_DHCP: 'The network gave the screen no address. Try again or choose another network.',
        NO_INTERNET: 'This network has no internet, or it needs a login (e.g. a hotel network). Choose another network.',
        UNSUPPORTED_SECURITY: "This network's security is not supported (e.g. a company network). Choose a home WPA2 or WPA3 network.",
        CONNECTION_FAILED: 'Could not connect. Try again.',
        INVALID_WIFI_CREDENTIALS: 'Check the network name and password.',
        CONNECTION_IN_PROGRESS: 'The screen is already connecting. Wait a moment.',
        RATE_LIMITED: 'Too many attempts. Wait a minute and try again.',
        FOREIGN_ORIGIN: "Open this page on the screen's Wi-Fi.",
      },
    },
  };

  var POLL_MS = 2000;
  var GONE_AFTER = 3;
  var WATCH_MS = 120000;
  var lang = 'et';
  var networks = [];
  var listState = 'loading';
  var lastError = null;
  var selected = null;
  var joinError = null;
  var connectingTo = null;
  var view = 'list';

  function $(id) { return document.getElementById(id); }
  function t(key, arg) {
    var value = TEXT[lang][key];
    return typeof value === 'function' ? value(arg) : value;
  }
  function errorText(code) { return TEXT[lang].errors[code] || TEXT[lang].errors.CONNECTION_FAILED; }
  function bytes(value) { return new TextEncoder().encode(value).length; }
  function bars(signal) { return signal >= 75 ? 4 : signal >= 50 ? 3 : signal >= 25 ? 2 : 1; }
  function svg(markup) {
    var holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    holder.setAttribute('viewBox', '0 0 22 22');
    holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML = markup;
    return holder;
  }

  function show(next) {
    view = next;
    ['list', 'join', 'progress', 'done'].forEach(function (name) { $('view-' + name).hidden = name !== next; });
    var heading = document.querySelector('#view-' + next + ' h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  function renderTexts() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (element) { element.textContent = t(element.getAttribute('data-i18n')); });
    var id = document.documentElement.getAttribute('data-screen') || '';
    $('screen-name').textContent = /^[A-Za-z0-9-]{1,16}$/.test(id) ? t('screenNamed', id) : t('screen');
    $('lang').textContent = lang === 'et' ? 'English' : 'Eesti';
    $('lang').lang = lang === 'et' ? 'en' : 'et';
    renderList();
    renderJoin();
    renderProgress();
  }

  function renderList() {
    var list = $('networks');
    list.textContent = '';
    networks.forEach(function (network) {
      var item = document.createElement('li');
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'net';
      var level = bars(network.signal);
      var secured = network.security !== 'open';
      var unsupported = network.security === 'unsupported';
      button.disabled = unsupported;
      button.setAttribute('aria-label', [network.ssid, t('signal', level), unsupported ? t('unsupported') : secured ? t('secured') : t('open')].join(', '));
      var signal = svg([4, 8, 12, 16].map(function (height, index) {
        return '<rect x="' + (1 + index * 5.5) + '" y="' + (19 - height) + '" width="3.5" height="' + height + '" rx="1"' + (index < level ? ' class="on"' : '') + '/>';
      }).join(''));
      signal.setAttribute('class', 'bars');
      button.appendChild(signal);
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = network.ssid;
      button.appendChild(name);
      if (unsupported) {
        var note = document.createElement('span');
        note.className = 'note';
        note.textContent = t('unsupported');
        button.appendChild(note);
      } else if (secured) {
        var lock = svg('<rect x="5" y="10" width="12" height="9" rx="1.5"/><path d="M8 10V7a3 3 0 0 1 6 0v3"/>');
        lock.setAttribute('class', 'lock');
        button.appendChild(lock);
      }
      button.addEventListener('click', function () { choose({ ssid: network.ssid, security: network.security, hidden: false }); });
      item.appendChild(button);
      list.appendChild(item);
    });
    $('list-error').hidden = !lastError;
    $('list-error').textContent = lastError ? t('lastAttempt') + ' ' + errorText(lastError) : '';
    $('list-status').textContent =
      listState === 'loading' ? t('searching') : listState === 'failed' ? t('unreachable') : networks.length === 0 ? t('none') : '';
  }

  function renderJoin() {
    if (!selected) return;
    $('join-title').textContent = selected.hidden ? t('hidden') : selected.ssid;
    $('ssid-field').hidden = !selected.hidden;
    $('password-field').hidden = selected.security === 'open';
    $('join-error').hidden = !joinError;
    $('join-error').textContent = joinError ? joinError : '';
    var showing = $('password').type === 'text';
    $('show').textContent = showing ? t('hide') : t('show');
  }

  function renderProgress() {
    if (!connectingTo) return;
    $('progress-title').textContent = t('connectingTitle', connectingTo);
    $('progress-lead').textContent = t('connectingLead');
  }

  /** Strongest entry per name, strongest first; nameless entries are left out. */
  function tidy(list) {
    var best = {};
    list.forEach(function (network) {
      if (!network.ssid) return;
      if (!best[network.ssid] || best[network.ssid].signal < network.signal) best[network.ssid] = network;
    });
    return Object.keys(best).map(function (key) { return best[key]; }).sort(function (a, b) { return b.signal - a.signal; });
  }

  function fetchNetworks(refresh) {
    return fetch('/portal/networks' + (refresh ? '?refresh=1' : ''), { cache: 'no-store', credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    });
  }

  function load(refresh, attempt) {
    listState = 'loading';
    renderList();
    fetchNetworks(refresh)
      .then(function (result) {
        networks = tidy(result.networks || []);
        // A phone that rejoins after a failed attempt opens a fresh page: say why the last attempt failed.
        lastError = result.error || null;
        listState = 'ready';
        renderList();
        if (result.refreshing && (attempt || 0) < 15) setTimeout(function () { load(false, (attempt || 0) + 1); }, 1500);
      })
      .catch(function () {
        listState = 'failed';
        renderList();
      });
  }

  function choose(network) {
    selected = network;
    joinError = null;
    lastError = null;
    $('password').value = '';
    $('password').type = 'password';
    $('show').setAttribute('aria-pressed', 'false');
    $('ssid').value = '';
    show('join');
    renderJoin();
    (network.hidden ? $('ssid') : network.security === 'open' ? $('connect') : $('password')).focus();
  }

  function fail(message) {
    joinError = message;
    renderJoin();
    show('join');
    $('join-error').focus();
  }

  function submit(event) {
    event.preventDefault();
    var ssid = selected.hidden ? $('ssid').value.trim() : selected.ssid;
    var password = selected.security === 'open' ? '' : $('password').value;
    if (!ssid || bytes(ssid) > 32) return fail(t('ssidRequired'));
    var size = bytes(password);
    var validPassword = (selected.hidden && size === 0) || /^[0-9a-fA-F]{64}$/.test(password) || (size >= 8 && size < 64);
    if (selected.security !== 'open' && !validPassword) return fail(t('passwordLength'));
    $('connect').disabled = true;
    fetch('/portal/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ssid: ssid, password: password, hidden: selected.hidden }),
      cache: 'no-store',
      credentials: 'omit',
    })
      .then(function (response) {
        if (response.status === 202) return started(ssid);
        return response.json().then(
          function (body) { fail(errorText(body && body.error && body.error.code)); },
          function () { fail(errorText('CONNECTION_FAILED')); },
        );
      })
      .catch(function () { fail(t('unreachable')); })
      .then(function () {
        $('connect').disabled = false;
        // The password never stays in the page after an attempt.
        $('password').value = '';
      });
  }

  /**
   * The agent answered 202 and switches its radio to the chosen network, so this phone loses the hotspot. A failed
   * attempt brings the hotspot back with the error; success turns it off for good, and the screen shows the next code.
   */
  function started(ssid) {
    connectingTo = ssid;
    renderProgress();
    show('progress');
    var misses = 0;
    var until = Date.now() + WATCH_MS;
    function poll() {
      if (Date.now() > until) return;
      fetchNetworks(false)
        .then(function (result) {
          misses = 0;
          if (result.error) {
            networks = tidy(result.networks || []);
            renderList();
            return fail(errorText(result.error));
          }
          setTimeout(poll, POLL_MS);
        })
        .catch(function () {
          misses += 1;
          if (misses === GONE_AFTER && view === 'progress') show('done');
          setTimeout(poll, POLL_MS);
        });
    }
    setTimeout(poll, POLL_MS);
  }

  $('lang').addEventListener('click', function () {
    lang = lang === 'et' ? 'en' : 'et';
    renderTexts();
  });
  $('refresh').addEventListener('click', function () { load(true, 0); });
  $('hidden').addEventListener('click', function () { choose({ ssid: '', security: 'wpa2-personal', hidden: true }); });
  $('back').addEventListener('click', function () {
    show('list');
  });
  $('show').addEventListener('click', function () {
    var field = $('password');
    var showing = field.type === 'password';
    field.type = showing ? 'text' : 'password';
    $('show').setAttribute('aria-pressed', String(showing));
    $('show').textContent = showing ? t('hide') : t('show');
  });
  $('join').addEventListener('submit', submit);

  renderTexts();
  load(false, 0);
})();
