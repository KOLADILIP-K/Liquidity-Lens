// Squarified treemap layout + performance color scale for the heatmap.

export const colorFor = (value, scale) => {
  const t = Math.max(-1, Math.min(1, value / (scale || 3.5)));
  const stops = [
    [-1, [185, 28, 28]], // strong loss — bright red
    [-0.45, [120, 30, 34]], // moderate loss — dark red
    [0, [42, 48, 60]], // neutral — muted dark grey
    [0.45, [18, 68, 44]], // moderate gain — dark green
    [1, [22, 163, 74]], // strong gain — bright green
  ];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      const f = (t - t0) / (t1 - t0);
      const c = c0.map((v, j) => Math.round(v + (c1[j] - v) * f));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
  }
  return "rgb(22,163,74)";
};

// Classic squarified treemap — expects items sorted by weight descending.
export const squarify = (items, x, y, w, h) => {
  if (!items.length || w <= 0 || h <= 0) return [];
  const total = items.reduce((s, i) => s + i.weight, 0);
  if (total <= 0) return [];
  const scale = (w * h) / total;

  let remaining = items.map((i) => ({ ...i, area: i.weight * scale }));
  const rects = [];
  let cx = x;
  let cy = y;
  let cw = w;
  let ch = h;

  while (remaining.length) {
    const short = Math.min(cw, ch);
    let row = [remaining[0]];
    let rest = remaining.slice(1);

    const worst = (r) => {
      const sum = r.reduce((s, i) => s + i.area, 0);
      const max = Math.max(...r.map((i) => i.area));
      const min = Math.min(...r.map((i) => i.area));
      return Math.max((short * short * max) / (sum * sum), (sum * sum) / (short * short * min));
    };

    while (rest.length && worst([...row, rest[0]]) <= worst(row)) {
      row.push(rest[0]);
      rest = rest.slice(1);
    }

    const rowSum = row.reduce((s, i) => s + i.area, 0);
    if (cw >= ch) {
      const rowW = rowSum / ch;
      let ry = cy;
      row.forEach((i) => {
        const rh = i.area / rowW;
        rects.push({ ...i, x: cx, y: ry, w: rowW, h: rh });
        ry += rh;
      });
      cx += rowW;
      cw -= rowW;
    } else {
      const rowH = rowSum / cw;
      let rx = cx;
      row.forEach((i) => {
        const rw = i.area / rowH;
        rects.push({ ...i, x: rx, y: cy, w: rw, h: rowH });
        rx += rw;
      });
      cy += rowH;
      ch -= rowH;
    }
    remaining = rest;
  }
  return rects;
};
