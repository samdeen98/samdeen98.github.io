// Interactive travel map. Click a country to zoom in, click again to zoom out.
{
  const { world, land, countries } = window.TRAVEL_MAP;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent?.append(node);
    return node;
  };
  const root = document.getElementById('travel-map');
  const status = document.getElementById('map-status');
  const back = document.getElementById('map-back');
  const tip = document.getElementById('map-tip');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const svg = el('svg', { role: 'group', 'aria-label': 'World map of places I’ve travelled' }, root);
  const shapes = el('g', {}, svg);
  el('path', { d: land, class: 'land' }, shapes);
  const pinLayer = el('g', {}, svg);
  const PIN = 'M0 0C-2-5-7-8-7-14a7 7 0 0 1 14 0C7-8 2-5 0 0z';

  countries.forEach((c, i) => {
    c.shape = el('path', { d: c.d, class: 'visited', tabindex: 0, role: 'button', 'aria-label': c.name }, shapes);
    c.shape.dataset.i = i;
    c.group = el('g', { 'aria-hidden': 'true' }, pinLayer);
    c.marks = c.pins.map(([name, x, y]) => {
      const g = el('g', { class: 'pin' }, c.group);
      g.dataset.i = i;
      const line = el('line', {}, g);
      const mark = el('g', {}, g);
      el('path', { d: PIN }, mark);
      el('circle', { cy: -14, r: 2.6 }, mark);
      const text = el('text', {}, g);
      text.textContent = name;
      return { x, y, g, line, mark, text };
    });
  });

  let width = 0, height = 0, view = null, active = null, frame = 0;

  // Fit a box of map units into the frame: scale k, then the box's centre.
  const fit = (box, pad) => ({
    k: Math.min((width - pad * 2) / (box[2] - box[0]), (height - pad * 2) / (box[3] - box[1])),
    x: (box[0] + box[2]) / 2,
    y: (box[1] + box[3]) / 2,
  });
  const target = () => (active ? fit(active.box, Math.min(width, height) * 0.12) : fit(world, 0));
  const sx = (x) => (x - view.x) * view.k + width / 2;
  const sy = (y) => (y - view.y) * view.k + height / 2;

  const draw = () => {
    shapes.setAttribute('transform', `translate(${width / 2 - view.x * view.k} ${height / 2 - view.y * view.k}) scale(${view.k})`);
    const size = active ? (width < 560 && active.pins.length > 8 ? 0.7 : 1.15) : Math.max(0.42, Math.min(0.6, width / 1900));
    for (const c of countries) {
      for (const m of c.marks) {
        m.g.setAttribute('transform', `translate(${sx(m.x)} ${sy(m.y)})`);
        m.mark.setAttribute('transform', `scale(${active && c !== active ? size * 0.8 : size})`);
      }
    }
  };

  // Give each city name the nearest free spot; farther spots get a thin line.
  const placeLabels = () => {
    const pins = active.marks.map((m) => ({ m, x: sx(m.x), y: sy(m.y) }));
    const taken = pins.map(({ x, y }) => width < 560 && active.pins.length > 8 ? [x - 5, y - 15, x + 5, y] : [x - 8, y - 25, x + 8, y + 1]);
    if (width) taken.push([width - back.offsetWidth - 20, height - back.offsetHeight - 20, width, height]);
    const free = (b) => b[0] > 4 && b[1] > 4 && b[2] < width - 4 && b[3] < height - 4 &&
      !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    // Crowded pins choose first.
    const near = (p) => Math.min(1e9, ...pins.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
    pins.sort((a, b) => near(b) - near(a)).reverse();
    // Small screens skip names that would need a long line; tapping the pin shows them.
    const reach = width < 560 ? [12, 20] : [12, 24, 38, 54, 72, 92];
    for (const { m, x, y } of pins) {
      const w = m.text.getComputedTextLength(), h = width < 560 ? 14 : 17;
      let spot = null;
      for (const r of reach) {
        for (const a of [0, 180, 90, 270, 30, 150, 330, 210, 60, 120, 300, 240]) {
          const dx = Math.cos((a * Math.PI) / 180) * r, dy = Math.sin((a * Math.PI) / 180) * r;
          const cx = x + dx, cy = y - 12 + dy + (a === 90 && r === 12 ? 10 : 0) - (a === 270 && r === 12 ? 10 : 0);
          const left = Math.abs(dx) < 1 ? cx - w / 2 : dx > 0 ? cx : cx - w;
          const box = [left - 2, cy - h / 2, left + w + 2, cy + h / 2];
          if (free(box)) { spot = { box, left, cx, cy, far: r > 12 }; break; }
        }
        if (spot) break;
      }
      if (!spot) continue;
      taken.push(spot.box);
      m.text.setAttribute('x', spot.left - x);
      m.text.setAttribute('y', spot.cy - y + 5);
      if (spot.far) {
        for (const [k, v] of Object.entries({ x1: 0, y1: -14, x2: spot.cx - x, y2: spot.cy - y })) m.line.setAttribute(k, v);
        m.line.classList.add('on');
      }
      m.text.classList.add('on');
    }
  };
  const clearLabels = () => svg.querySelectorAll('.on').forEach((n) => n.classList.remove('on'));

  const settle = () => { view = target(); draw(); clearLabels(); if (active) placeLabels(); };

  const go = (next) => {
    cancelAnimationFrame(frame);
    active = next;
    root.classList.toggle('zoomed', !!active);
    tip.hidden = true;
    for (const c of countries) {
      c.shape.classList.toggle('active', c === active);
      // Other countries' pins stay on the map, muted, when they fall inside the frame.
      c.group.classList.toggle('muted', !!active && c !== active);
    }
    if (active) pinLayer.append(active.group); // drawn on top
    back.hidden = !active;
    status.textContent = active
      ? `${active.name}: ${active.pins.map((p) => p[0]).join(active.pins.some((p) => p[0].includes(',')) ? '; ' : ', ')}`
      : 'World map';
    svg.style.cursor = '';
    clearLabels();
    if (!width) return;
    const from = view, to = target();
    if (calm.matches) return settle();
    const start = performance.now(), time = 800;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / time));
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      const k = from.k * (to.k / from.k) ** e;
      // Move the centre in step with the zoom so the country stays in view.
      const p = Math.abs(to.k / from.k - 1) < 0.01 ? e : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k);
      view = { k, x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p };
      if (t < 1) { draw(); frame = requestAnimationFrame(step); } else settle();
    };
    frame = requestAnimationFrame(step);
  };

  const countryAt = (e) => {
    // The country under the pointer wins over a neighbour's pin drawn on top of it.
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.classList.contains('visited')) ??
      e.target.closest?.('[data-i]');
    if (hit) return countries[hit.dataset.i];
    // Small countries are hard to hit, so a near miss counts for the closest pin.
    return nearest(e, countries, 20)?.c ?? null;
  };
  const nearest = (e, from, reach) => {
    const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null;
    for (const c of from) for (const m of c.marks) {
      const d = Math.hypot(sx(m.x) - x, sy(m.y) - 8 - y);
      if (d < (best?.d ?? reach)) best = { c, m, d };
    }
    return best;
  };
  const showTip = (text, x, y) => {
    tip.textContent = text;
    tip.hidden = false;
    tip.style.left = `${Math.max(6, Math.min(width - tip.offsetWidth - 6, x))}px`;
    tip.style.top = `${Math.max(6, Math.min(height - tip.offsetHeight - 6, y))}px`;
  };
  svg.addEventListener('click', (e) => {
    if (active) {
      const near = nearest(e, [active], 14);
      if (near && !near.m.text.classList.contains('on')) return showTip(near.m.text.textContent, sx(near.m.x) + 10, sy(near.m.y) - 46);
      return go(null);
    }
    const c = countryAt(e);
    if (c) go(c);
  });
  svg.addEventListener('pointermove', (e) => {
    if (active || e.pointerType !== 'mouse') return;
    const c = countryAt(e);
    svg.style.cursor = c ? 'pointer' : '';
    if (!c) { tip.hidden = true; return; }
    const r = root.getBoundingClientRect();
    showTip(c.name, e.clientX - r.left + 14, e.clientY - r.top + 14);
  });
  svg.addEventListener('pointerleave', () => { if (!active) tip.hidden = true; });
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const c = countries[e.target.dataset.i];
    if (c) go(c === active ? null : c);
  });
  back.addEventListener('click', () => { const c = active; go(null); c?.shape.focus({ preventScroll: true }); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && active) go(null); });

  new ResizeObserver(() => {
    if (!root.clientWidth || (root.clientWidth === width && root.clientHeight === height)) return;
    width = root.clientWidth;
    height = root.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    cancelAnimationFrame(frame);
    settle();
  }).observe(root);
  document.fonts?.ready.then(() => { if (width && active) settle(); });
}
