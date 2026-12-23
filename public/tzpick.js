// Time zone picker, loaded when the header clock is first pressed. Uses TZ (common.js) and TZ_DATA (tz-data.js).
(() => {
  const D = window.TZ_DATA, M = D.map;
  // [English, Japanese, zone, country, latitude, longitude]: large cities that share another city's zone.
  const EXTRA = [['Beijing','北京','Asia/Shanghai','CN',39.9,116.4],['Shenzhen','深圳','Asia/Shanghai','CN',22.5,114.1],['Guangzhou','広州','Asia/Shanghai','CN',23.1,113.3],['Osaka','大阪','Asia/Tokyo','JP',34.7,135.5],['Kyoto','京都','Asia/Tokyo','JP',35,135.8],['Nagoya','名古屋','Asia/Tokyo','JP',35.2,136.9],['Sapporo','札幌','Asia/Tokyo','JP',43.1,141.4],['Fukuoka','福岡','Asia/Tokyo','JP',33.6,130.4],['Naha','那覇','Asia/Tokyo','JP',26.2,127.7],['Busan','釜山','Asia/Seoul','KR',35.2,129],['Delhi','デリー','Asia/Kolkata','IN',28.6,77.2],['Mumbai','ムンバイ','Asia/Kolkata','IN',19.1,72.9],['Bengaluru','ベンガルール','Asia/Kolkata','IN',13,77.6],['Hanoi','ハノイ','Asia/Ho_Chi_Minh','VN',21,105.8],['Islamabad','イスラマバード','Asia/Karachi','PK',33.7,73],['Abu Dhabi','アブダビ','Asia/Dubai','AE',24.5,54.4],['San Francisco','サンフランシスコ','America/Los_Angeles','US',37.8,-122.4],['Seattle','シアトル','America/Los_Angeles','US',47.6,-122.3],['Las Vegas','ラスベガス','America/Los_Angeles','US',36.2,-115.1],['Houston','ヒューストン','America/Chicago','US',29.8,-95.4],['Washington, D.C.','ワシントンD.C.','America/New_York','US',38.9,-77],['Boston','ボストン','America/New_York','US',42.4,-71.1],['Atlanta','アトランタ','America/New_York','US',33.7,-84.4],['Miami','マイアミ','America/New_York','US',25.8,-80.2],['Montreal','モントリオール','America/Toronto','CA',45.5,-73.6],['Ottawa','オタワ','America/Toronto','CA',45.4,-75.7],['Rio de Janeiro','リオデジャネイロ','America/Sao_Paulo','BR',-22.9,-43.2],['Barcelona','バルセロナ','Europe/Madrid','ES',41.4,2.2],['Milan','ミラノ','Europe/Rome','IT',45.5,9.2],['Frankfurt','フランクフルト','Europe/Berlin','DE',50.1,8.7],['Munich','ミュンヘン','Europe/Berlin','DE',48.1,11.6],['Geneva','ジュネーブ','Europe/Zurich','CH',46.2,6.1],['Canberra','キャンベラ','Australia/Sydney','AU',-35.3,149.1],['Wellington','ウェリントン','Pacific/Auckland','NZ',-41.3,174.8],['Cape Town','ケープタウン','Africa/Johannesburg','ZA',-33.9,18.4]];
  const RENAME = { 'America/St_Johns': 'St. John’s', 'America/Sao_Paulo': 'São Paulo', 'America/Bogota': 'Bogotá', 'America/St_Barthelemy': 'St. Barthélemy', 'America/St_Thomas': 'St. Thomas', 'America/St_Lucia': 'St. Lucia', 'America/St_Kitts': 'St. Kitts', 'America/St_Vincent': 'St. Vincent', 'Atlantic/St_Helena': 'St. Helena' };
  const WORDS = { JP: 'にほん にっぽん', US: 'アメリカ 米国 usa america', GB: 'イギリス 英国 uk england britain', CN: 'ちゅうごく', KR: '韓国 かんこく korea', IN: 'インド', AE: 'uae', TW: '台湾', RU: 'ロシア' };
  // Readings for the names written in kanji, so typing kana finds them too.
  const READINGS = { Tokyo: 'とうきょう', Osaka: 'おおさか', Kyoto: 'きょうと', Nagoya: 'なごや', Sapporo: 'さっぽろ', Fukuoka: 'ふくおか', Naha: 'なは', Beijing: 'ぺきん', Shanghai: 'しゃんはい', Shenzhen: 'しんせん', Guangzhou: 'こうしゅう', 'Hong Kong': 'ほんこん', Taipei: 'たいぺい', Pyongyang: 'ぴょんやん', Busan: 'ぷさん' };
  // Shown before anything is typed, east of the date line first.
  const FEATURED = ['Pago Pago','Honolulu','Anchorage','Los Angeles','Denver','Chicago','New York','Halifax','St. John’s','São Paulo','Buenos Aires','Azores','London','Paris','Berlin','Cairo','Istanbul','Moscow','Tehran','Dubai','Karachi','Delhi','Kathmandu','Dhaka','Yangon','Bangkok','Singapore','Hong Kong','Beijing','Seoul','Tokyo','Adelaide','Sydney','Auckland','Kiritimati'];
  const regions = ['en', 'ja'].map((l) => { try { return new Intl.DisplayNames([l], { type: 'region' }); } catch { return null; } });
  // Case, width, accents and hiragana / katakana all match each other.
  const fold = (s) => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').normalize('NFC').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).toLowerCase().replace(/[’'.,]/g, '').replace(/[\s_\/-]+/g, ' ').replace(/−/g, '-').trim();
  const cities = D.zones.map(([en, ja, zone, cc, lat, lon]) => [RENAME[zone] || en, ja, zone, cc, lat, lon])
    .concat(EXTRA)
    .filter((c) => { try { TZ.offsetAt(c[2]); return true; } catch { return false; } })
    .map(([en, ja, zone, cc, lat, lon]) => {
      const [ce, cj] = regions.map((r) => (r && r.of(cc)) || cc);
      return { en, ja, zone, cc, lat, lon, ce, cj, names: [fold(en), fold(ja)], text: fold([en, ja, ce, cj, cc, zone, WORDS[cc] || '', READINGS[en] || ''].join(' ')) };
    });
  const byName = new Map(cities.map((c) => [c.en, c]));
  const ALIAS = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Europe/Kiev': 'Europe/Kyiv' };
  const cityOf = (zone, name) => cities.find((c) => c.zone === (ALIAS[zone] || zone) && (!name || c.en === name));
  // The browser may name the device zone in a way the list does not: an older alias, a fixed offset (Etc/GMT-9) or nothing.
  const canon = (z) => { try { return new Intl.DateTimeFormat('en-US', { timeZone: z }).resolvedOptions().timeZone; } catch { return z; } };
  const aliasOf = (zone) => { const k = canon(zone), off = TZ.offsetAt(''); return cities.find((c) => canon(c.zone) === k && TZ.offsetAt(c.zone) === off); };
  const home = cityOf(TZ.local) || (TZ.local ? aliasOf(TZ.local) : undefined);
  // With no city to go by, the offset still says where to draw: the best known city on the same clock nearest
  // the offset's own meridian, or a point on that meridian when no city keeps that time.
  const near = (off) => {
    const lon = ((off / 4 + 540) % 360) - 180, far = (c) => Math.abs(((c.lon - lon + 540) % 360) - 180);
    const same = cities.filter((c) => TZ.offsetAt(c.zone) === off), known = same.filter((c) => FEATURED.includes(c.en));
    return (known.length ? known : same).sort((a, b) => far(a) - far(b))[0] || { lat: 20, lon: Math.max(-177, Math.min(177, lon)) };
  };
  // Only a position for the marks: the header and the list keep showing a city only when the zone really names one.
  const here = home || near(TZ.offsetAt(''));
  const selected = () => (TZ.pick ? cityOf(TZ.pick.z, TZ.pick.n) || cityOf(TZ.pick.z) : home);
  const bits = atob(M.bits);
  // The 110m land mask has no small islands and misses some coasts, so the cell under every city is lit too:
  // the pin of any city then sits on a dot.
  const cell = (lat, lon) => Math.floor((M.top - lat) / M.step) * M.cols + (Math.floor((lon + 180) / M.step) % M.cols);
  const lit = new Set(cities.map((c) => cell(c.lat, c.lon)));
  const isLand = (c, r) => lit.has(r * M.cols + c) || (bits.charCodeAt((r * M.cols + c) >> 3) >> ((r * M.cols + c) & 7)) & 1;
  const X = (lon) => (lon + 180) / 360;
  // Antarctic stations lie south of the map; their marks stop just inside its edge.
  const Y = (lat) => Math.min(0.96, Math.max(0.04, (M.top - lat) / (M.rows * M.step)));
  const esc2 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hm = (off) => new Date(TZ.now() + off * 60000).toISOString().slice(11, 16);
  const dayNo = (off) => Math.floor((TZ.now() + off * 60000) / 864e5);
  const gap = (off) => {
    const d = off - TZ.offsetAt(''), a = Math.abs(d);
    if (!d) return 'Same as you';
    return (d > 0 ? '+' : '−') + Math.floor(a / 60) + 'h' + (a % 60 ? ' ' + (a % 60) + 'm' : '') + ' from you';
  };
  const dayWord = (off) => { const d = dayNo(off) - dayNo(TZ.offsetAt('')); return d > 0 ? 'Tomorrow' : d < 0 ? 'Yesterday' : ''; };
  const ICON = {
    Day: '<circle cx="8" cy="8" r="3.2"/><path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.3 1.3M11.7 11.7 13 13M13 3l-1.3 1.3M4.3 11.7 3 13"/>',
    Night: '<path d="M13.2 9.8A5.6 5.6 0 0 1 6.2 2.8a5.6 5.6 0 1 0 7 7Z"/>',
    Dawn: '<path d="M4.5 11a3.5 3.5 0 0 1 7 0M1.5 11h13M4 13.5h8M8 3v2.5M3 6l1.5 1.5M13 6l-1.5 1.5"/>',
  };
  const icon = (name) => `<svg class="tzp-ic" data-p="${name}" viewBox="0 0 16 16" aria-hidden="true">${ICON[name] || ICON.Dawn}</svg>`;
  // The same day curve as the sky, drawn once: each row only moves its "now" mark along it.
  const ribbon = `linear-gradient(90deg,${Array.from({ length: 25 }, (_, h) => `color-mix(in srgb,var(--tz-day) ${Math.round(TZ.phaseOf(h % 24).k * 100)}%,var(--tz-night)) ${Math.round(h / 24 * 1000) / 10}%`).join(',')})`;

  const dlg = document.createElement('dialog');
  dlg.id = 'tzp'; dlg.className = 'tzp'; dlg.setAttribute('aria-label', 'Choose a time zone');
  dlg.innerHTML = `<div class="tzp-in" tabindex="-1">
  <header class="tzp-head">
    <div class="tzp-now"><span class="tzp-place"></span><span class="tzp-time"><b></b><i></i></span><span class="tzp-meta"></span></div>
    <div class="tzp-acts"><button type="button" class="tzp-home">Back to local time</button><button type="button" class="tzp-x" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
  </header>
  <div class="tzp-map">
    <canvas aria-hidden="true"></canvas>
    <span class="tzp-band" aria-hidden="true"></span>
    <span class="tzp-you" aria-hidden="true"></span>
    <span class="tzp-pin" aria-hidden="true"><i></i></span>
    <span class="tzp-ring" aria-hidden="true"></span>
    <span class="tzp-tip" aria-hidden="true"><i class="tzp-stem"></i><span class="tzp-tip-c"><span class="tzp-tip-n"><span class="tzp-ph"></span><b></b></span><small></small></span><span class="tzp-tip-t"><b></b><small></small></span></span>
  </div>
  <div class="tzp-search"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="m10.5 10.5 3.5 3.5"/></svg><input type="text" inputmode="search" enterkeyhint="go" placeholder="City or country  ·  都市・国名" aria-label="Search city or country" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="tzp-list" aria-autocomplete="list"></div>
  <div class="tzp-list" id="tzp-list" role="listbox" aria-label="Cities"></div>
</div>`;
  document.body.append(dlg);
  const q = (s) => dlg.querySelector(s);
  const inner = q('.tzp-in'), map = q('.tzp-map'), canvas = q('canvas'), pin = q('.tzp-pin'), band = q('.tzp-band'), you = q('.tzp-you'), tip = q('.tzp-tip'), ring = q('.tzp-ring'), input = q('input'), list = q('.tzp-list');
  let shown = [], active = 0, unsub = null, opener = null, mapMinute = -1;

  const drawMap = () => {
    // A whole-pixel height keeps the search box and rows below from landing between pixels.
    const w = map.clientWidth, h = Math.round(w * M.rows / M.cols);
    if (w) map.style.height = h + 'px';
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), x = canvas.getContext('2d'), css = getComputedStyle(dlg);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rgb = (v) => css.getPropertyValue(v).trim().split(/[\s,]+/).map(Number);
    const day = rgb('--tz-day-rgb'), night = rgb('--tz-night-rgb'), sea = rgb('--tz-sea-rgb');
    const sx = w / M.cols, sy = h / M.rows, rad = Math.min(sx, sy) * 0.39;
    for (let c = 0; c < M.cols; c++) {
      // Daylight by longitude (mean solar time), on the same curve as the sky.
      const k = TZ.phaseOf(TZ.hourAt((-180 + (c + 0.5) * M.step) * 4)).k;
      const land = night.map((v, i) => Math.round(v + (day[i] - v) * k));
      for (let r = 0; r < M.rows; r++) {
        const on = isLand(c, r);
        x.fillStyle = on ? `rgb(${land})` : `rgba(${sea},${0.05 + k * 0.1})`;
        x.beginPath(); x.arc((c + 0.5) * sx, (r + 0.5) * sy, on ? rad : rad * 0.45, 0, 6.2832); x.fill();
      }
    }
  };
  const place = (el, c) => { el.hidden = !c; if (c) { el.style.left = X(c.lon) * 100 + '%'; el.style.top = Y(c.lat) * 100 + '%'; } };
  // The callout for the pointed city: it sits beside the dot, stays inside the map and glides between dots.
  let tipCity = null, tipTimer = 0;
  const fillTip = () => {
    const c = tipCity, off = TZ.offsetAt(c.zone), name = TZ.phaseOf(TZ.hourAt(off)).name;
    const ph = tip.querySelector('.tzp-ph');
    if (ph.dataset.p !== name) { ph.dataset.p = name; ph.innerHTML = icon(name); }
    tip.querySelector('.tzp-tip-n b').textContent = c.en;
    tip.querySelector('.tzp-tip-c small').textContent = c.ce;
    tip.querySelector('.tzp-tip-t b').textContent = hm(off);
    const g = gap(off).replace(' from you', '').replace('Same as you', 'Same time');
    tip.querySelector('.tzp-tip-t small').textContent = [dayWord(off), g].filter(Boolean).join(' · ');
  };
  const ringAt = (c) => {
    ring.classList.toggle('on', !!c);
    if (c) ring.style.transform = `translate(${Math.round(X(c.lon) * map.clientWidth)}px,${Math.round(Y(c.lat) * map.clientHeight)}px)`;
  };
  const placeTip = () => {
    const w = map.clientWidth, h = map.clientHeight, x = Math.round(X(tipCity.lon) * w), y = Math.round(Y(tipCity.lat) * h);
    const tw = tip.offsetWidth, th = tip.offsetHeight, lift = 14, edge = 6;
    const left = Math.round(Math.min(w - tw - edge, Math.max(edge, x - tw / 2)));
    // Above the dot when it fits, else below, else against whichever edge leaves the dot uncovered.
    const below = y - lift - th < edge;
    const top = below ? Math.min(h - th - edge, y + lift) : y - lift - th;
    tip.classList.toggle('below', below);
    tip.style.transform = `translate(${left}px,${top}px)`;
    tip.style.setProperty('--sx', Math.min(tw - 10, Math.max(10, x - left)) + 'px');
  };
  const showTip = (c) => {
    clearTimeout(tipTimer);
    map.classList.add('hit');
    if (c === tipCity && tip.classList.contains('on')) return;
    const glide = tip.classList.contains('on');
    tip.classList.toggle('glide', glide); ring.classList.toggle('glide', glide);
    tipCity = c; fillTip(); placeTip(); ringAt(c);
    tip.classList.add('on');
  };
  // A short hold keeps the gaps between dots from blinking the callout.
  const hideTip = (wait = 120) => {
    clearTimeout(tipTimer);
    map.classList.remove('hit');
    tipTimer = setTimeout(() => { tip.classList.remove('on'); ring.classList.remove('on'); tipCity = null; }, wait);
  };
  const marks = () => {
    const c = selected() || (TZ.pick ? near(TZ.target()) : here);
    place(pin, c); place(you, TZ.pick && c !== here ? here : null);
    // The glow marks the city's own longitude. A strip on the zone's standard meridian would sit beside places
    // whose clocks run far from the sun (Anchorage is 15° west of UTC−9); the offset is written out above.
    band.style.left = X(c.lon) * 100 + '%';
  };
  const header = () => {
    const c = selected(), p = TZ.pick, off = TZ.shown(), ph = TZ.phaseOf(TZ.hourAt(off));
    const d = new Date(TZ.now() + off * 60000);
    const set = (s, v) => { const el = q(s); if (el.textContent !== v) el.textContent = v; };
    set('.tzp-place', p ? (p.n || (c && c.en) || p.z) + (c && c.ja && (!p.n || c.en === p.n) ? '  ' + c.ja : '') : 'Your local time' + (c ? '  ·  ' + c.en : ''));
    set('.tzp-time b', d.toISOString().slice(11, 16));
    set('.tzp-time i', d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }));
    set('.tzp-meta', [TZ.utc(TZ.target()), ph.name, p ? gap(TZ.target()) : ''].filter(Boolean).join('  ·  '));
    q('.tzp-home').disabled = !p;
  };
  const isPicked = (c) => c === selected();
  const rows = () => {
    list.innerHTML = shown.length ? shown.map((c, i) => `<div class="tzp-row" role="option" id="tzp-o${i}" data-i="${i}" aria-selected="${i === active}"${isPicked(c) ? ' data-picked' : ''}>
<span class="tzp-ph"></span>
<span class="tzp-name"><span><b>${esc2(c.en)}</b> <em lang="ja">${esc2(c.ja)}</em></span><small>${esc2(c.ce)} · <span lang="ja">${esc2(c.cj)}</span></small></span>
<span class="tzp-ribbon" aria-hidden="true" style="background:${ribbon}"><i></i></span>
<span class="tzp-t"><b></b><small></small></span></div>`).join('') : '<div class="tzp-none">No matching city<br><span lang="ja">該当する都市がありません</span></div>';
    times();
    input.setAttribute('aria-activedescendant', shown.length ? 'tzp-o' + active : '');
  };
  const times = () => {
    list.querySelectorAll('.tzp-row').forEach((el) => {
      const c = shown[+el.dataset.i], off = TZ.offsetAt(c.zone), h = TZ.hourAt(off), name = TZ.phaseOf(h).name;
      const ph = el.querySelector('.tzp-ph');
      if (ph.dataset.p !== name) { ph.dataset.p = name; ph.innerHTML = icon(name) + `<span class="vh">${name}</span>`; }
      el.querySelector('.tzp-ribbon i').style.left = h / 24 * 100 + '%';
      el.querySelector('.tzp-t b').textContent = hm(off);
      el.querySelector('.tzp-t small').textContent = [TZ.utc(off), dayWord(off)].filter(Boolean).join(' · ');
    });
  };
  const search = (text) => {
    const t = fold(text);
    if (!t) return FEATURED.map((n) => byName.get(n)).filter(Boolean).sort((a, b) => TZ.offsetAt(a.zone) - TZ.offsetAt(b.zone));
    // "+9", "utc-5", "+5:45": every city on that offset right now.
    const m = /^(?:utc|gmt)?\s*([+−-])\s*(\d{1,2})(?::?(\d\d))?$/.exec(text.normalize('NFKC').trim().toLowerCase());
    if (m) {
      const want = (m[1] === '+' ? 1 : -1) * (+m[2] * 60 + +(m[3] || 0));
      return cities.filter((c) => TZ.offsetAt(c.zone) === want).sort((a, b) => FEATURED.includes(b.en) - FEATURED.includes(a.en) || a.en.localeCompare(b.en)).slice(0, 60);
    }
    const parts = t.split(' ');
    const score = (c) => (c.names.includes(t) ? 0 : c.names.some((n) => n.startsWith(t)) ? 1 : c.names.some((n) => n.includes(t)) ? 2 : parts.every((p) => c.text.includes(p)) ? 3 : -1);
    const weight = (c) => (FEATURED.includes(c.en) ? 0 : EXTRA.some((e) => e[0] === c.en) ? 1 : 2);
    return cities.map((c) => [score(c), weight(c), c]).filter((x) => x[0] >= 0).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].en.localeCompare(b[2].en)).map((x) => x[2]).slice(0, 60);
  };
  const show = (i, scroll) => {
    active = Math.max(0, Math.min(shown.length - 1, i));
    list.querySelectorAll('.tzp-row').forEach((el) => el.setAttribute('aria-selected', +el.dataset.i === active));
    input.setAttribute('aria-activedescendant', shown.length ? 'tzp-o' + active : '');
    const el = list.querySelector('#tzp-o' + active);
    if (el && scroll) { el.scrollIntoView({ block: scroll }); clearTimeout(tipTimer); tip.classList.remove('on'); tipCity = null; ring.classList.add('glide'); ringAt(shown[active]); }
  };
  const refresh = () => {
    shown = search(input.value);
    if (!tip.classList.contains('on')) ring.classList.remove('on');
    const at = input.value ? 0 : shown.indexOf(selected());
    active = Math.max(0, at);
    list.scrollTop = 0; rows();
    if (at > 0) { const el = list.querySelector('#tzp-o' + active); list.scrollTop = el.offsetTop - (list.clientHeight - el.offsetHeight) / 2; }
  };
  const choose = (c) => {
    if (!c) return;
    // Picking the city you are in is the same as following the device.
    if (c === home) TZ.set(null); else TZ.set(c.zone, c.en);
    list.querySelectorAll('.tzp-row').forEach((el) => el.toggleAttribute('data-picked', isPicked(shown[+el.dataset.i])));
    marks();
  };
  // Also follows a choice made in another tab.
  let marked = null;
  const onClock = () => {
    header();
    if (TZ.pick !== marked) { marked = TZ.pick; marks(); }
    const minute = Math.floor(TZ.now() / 60000);
    if (minute !== mapMinute) { mapMinute = minute; drawMap(); times(); if (tipCity) fillTip(); }
  };

  const nearest = (e) => {
    const b = map.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    let best = null, d = e.pointerType === 'touch' ? 24 : 14;
    for (const c of cities) {
      // The city already pointed at holds on a little, so the callout doesn't flip between neighbours.
      const n = Math.hypot(X(c.lon) * b.width - px, Y(c.lat) * b.height - py) - (FEATURED.includes(c.en) ? 3 : 0) - (c === tipCity ? 3 : 0);
      if (n < d) { d = n; best = c; }
    }
    return best;
  };
  map.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const c = nearest(e);
    if (c) showTip(c); else if (tipCity) hideTip();
  });
  map.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hideTip(); });
  map.addEventListener('pointercancel', () => hideTip(0));
  map.addEventListener('click', (e) => {
    const c = nearest(e);
    if (!c) return;
    choose(c); if (input.value) input.value = ''; refresh();
    // A finger covers the dot and there is no hover, so a tap names what it picked for a moment.
    if (e.pointerType === 'touch') { showTip(c); hideTip(2200); }
  });
  input.addEventListener('input', refresh);
  list.addEventListener('click', (e) => { const el = e.target.closest('.tzp-row'); if (el) { show(+el.dataset.i); choose(shown[active]); } });
  list.addEventListener('pointermove', (e) => { const el = e.target.closest('.tzp-row'); if (el && +el.dataset.i !== active) show(+el.dataset.i); });
  // Page shortcuts (command palette and the like) stay quiet while the picker is open.
  dlg.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const page = Math.max(1, Math.floor(list.clientHeight / 52) - 1);
    const move = { ArrowDown: active + 1, ArrowUp: active - 1, PageDown: active + page, PageUp: active - page }[e.key];
    if (move !== undefined) { e.preventDefault(); show(move, 'nearest'); }
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); choose(shown[active]); }
    else if (e.key.length === 1 && e.key !== ' ' && e.target !== input) input.focus();
  });
  q('.tzp-home').onclick = () => { TZ.set(null); input.value = ''; marks(); refresh(); inner.focus(); };
  const finish = () => {
    clearTimeout(finish.t);
    if (dlg.open) dlg.close();
  };
  function close() {
    if (!dlg.open || dlg.classList.contains('out')) return;
    dlg.classList.add('out');
    finish.t = setTimeout(finish, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
  }
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('close', () => {
    dlg.classList.remove('out');
    clearTimeout(tipTimer); tip.classList.remove('on'); ring.classList.remove('on'); tipCity = null;
    if (unsub) unsub(); unsub = null;
    if (opener) { opener.setAttribute('aria-expanded', 'false'); opener.focus({ preventScroll: true }); }
  });
  q('.tzp-x').onclick = close;
  dlg.addEventListener('pointerdown', (e) => { if (e.target === dlg) { e.preventDefault(); close(); } });
  addEventListener('popstate', finish);
  new ResizeObserver(() => { if (dlg.open) drawMap(); }).observe(map);
  // The palette follows the theme.
  new MutationObserver(() => { if (dlg.open) drawMap(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  window.tzPicker = (from) => {
    if (dlg.open) return;
    opener = from; input.value = ''; mapMinute = -1;
    dlg.showModal(); opener.setAttribute('aria-expanded', 'true');
    unsub = TZ.on(onClock);
    // Place the marks without the glide the first time they appear.
    dlg.classList.add('still');
    header(); marks(); refresh(); drawMap(); mapMinute = Math.floor(TZ.now() / 60000);
    void dlg.offsetWidth; dlg.classList.remove('still');
    // On touch screens the keyboard waits until the search field is tapped.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) input.focus(); else inner.focus();
  };
})();
