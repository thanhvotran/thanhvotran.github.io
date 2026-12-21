'use strict';

// Draws the "where my work is cited" world map on the Publications tab.
(function () {
  const BINS = [
    { min: 15, label: '15+', fill: 'hsl(45, 100%, 72%)' },
    { min: 5, label: '5–14', fill: 'hsl(45, 80%, 55%)' },
    { min: 2, label: '2–4', fill: 'hsl(45, 55%, 38%)' },
    { min: 1, label: '1', fill: 'hsl(45, 35%, 26%)' }
  ];
  const EMPTY = 'hsl(240, 1%, 22%)';
  const NS = 'http://www.w3.org/2000/svg';
  const names = typeof Intl !== 'undefined' && Intl.DisplayNames
    ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const nameOf = (code, fallback) => {
    try { return (names && names.of(code)) || fallback || code; } catch (e) { return fallback || code; }
  };
  const binFor = (n) => BINS.find((b) => n >= b.min);
  const plural = (n) => `${n} citing paper${n === 1 ? '' : 's'}`;

  const render = async (root) => {
    root.dataset.ready = '1';
    const [world, data] = await Promise.all([
      fetch('./assets/data/world.json').then((r) => r.json()),
      fetch(root.dataset.src, { cache: 'no-cache' }).then((r) => r.json())
    ]);
    const counts = data.countries || {};
    const codes = Object.keys(counts);

    const head = document.createElement('p');
    head.className = 'vcard-map-head';
    head.innerHTML = `<strong>${data.citing_papers}</strong> papers from <strong>${codes.length}</strong> countries cite my journal articles`;

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${world.w} ${world.h}`);
    svg.setAttribute('class', 'vcard-map-svg');
    svg.setAttribute('role', 'img');
    const top = codes.slice(0, 3).map((c) => `${nameOf(c)} ${counts[c]}`).join(', ');
    svg.setAttribute('aria-label', `World map of citing papers by country. Top countries: ${top}. Full list follows.`);

    const tip = document.createElement('div');
    tip.className = 'vcard-map-tip';
    tip.hidden = true;

    const show = (el, evt) => {
      const n = counts[el.dataset.id] || 0;
      tip.textContent = `${el.dataset.name}: ${n ? plural(n) : 'no citations yet'}`;
      tip.hidden = false;
      const box = root.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const x = evt && evt.clientX ? evt.clientX : r.left + r.width / 2;
      const y = evt && evt.clientY ? evt.clientY : r.top + r.height / 2;
      tip.style.left = `${Math.min(Math.max(x - box.left, 70), box.width - 70)}px`;
      tip.style.top = `${y - box.top - 12}px`;
    };

    for (const c of world.c) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', c.d);
      const n = counts[c.id] || 0;
      p.setAttribute('fill', n ? binFor(n).fill : EMPTY);
      p.dataset.id = c.id;
      p.dataset.name = c.id ? nameOf(c.id, c.n) : c.n;
      if (n) {
        p.setAttribute('class', 'is-cited');
        p.setAttribute('tabindex', '0');
        p.setAttribute('aria-label', `${p.dataset.name}: ${plural(n)}`);
      }
      p.addEventListener('mousemove', (e) => show(p, e));
      p.addEventListener('click', (e) => show(p, e));
      p.addEventListener('focus', () => show(p));
      p.addEventListener('mouseleave', () => { tip.hidden = true; });
      p.addEventListener('blur', () => { tip.hidden = true; });
      svg.appendChild(p);
    }

    const legend = document.createElement('div');
    legend.className = 'vcard-map-legend';
    legend.innerHTML = '<span>Citing papers</span>' + BINS.slice().reverse()
      .map((b) => `<span class="vcard-map-key"><i style="background:${b.fill}"></i>${b.label}</span>`).join('');

    const list = document.createElement('ol');
    list.className = 'vcard-map-list';
    list.innerHTML = codes.map((c) => `<li><span>${nameOf(c)}</span><b>${counts[c]}</b></li>`).join('');

    const listWrap = document.createElement('details');
    listWrap.className = 'vcard-map-details';
    listWrap.innerHTML = `<summary>All ${codes.length} countries</summary>`;
    listWrap.appendChild(list);

    const note = document.createElement('p');
    note.className = 'vcard-map-note';
    const works = (data.works || []).join(' and ');
    note.textContent = `Source: ${data.source}, updated ${data.updated}. Counts papers citing ${works}, by the country of each citing author's institution; a paper with authors in two countries counts for both. Self-citations are excluded. OpenAlex indexes fewer sources than Google Scholar, so totals are lower.`;

    const frame = document.createElement('div');
    frame.className = 'vcard-map-frame';
    frame.append(svg, tip);
    root.replaceChildren(head, frame, legend, listWrap, note);
  };

  const tryRender = () => {
    const root = document.querySelector('[data-citation-map]:not([data-ready])');
    if (root) render(root).catch(() => { root.textContent = 'Citation map could not be loaded.'; });
  };

  new MutationObserver(tryRender).observe(document.body, { childList: true, subtree: true });
  tryRender();
})();
