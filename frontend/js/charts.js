/* Forecast and dashboard presentation. No provider access or persistent state. */
(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory;else root.SvasaCharts={init:factory};})(typeof window==='undefined'?globalThis:window,function({S,$,esc,legend,getState,viewportWidth}){
'use strict';
function drawChart(h, win) {
  if (!h.length) { $('chart').innerHTML = '<p class="muted">No hourly forecast available.</p>'; return; }
  const L = 34, W = Math.max(680, h.length * 26 + L + 8), H = 220, top = 18, base = H - 28;
  const max = Math.max(150, ...h.map(x => x.aqi || 0)), Y = v => base - v / max * (base - top);
  const grid = [50, 100, 150, 200, 300].filter(v => v <= max).map(v => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e8eb"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const bars = h.map((x, i) => {
    const known = S.band(x.aqi), v = known ? x.aqi : 0, bb = known || {color:'#a3afa8'}, inw = win && i >= win.index && i < win.index + 2, cx = L + i * 26 + 14, y = Y(v);
    return `<g data-i="${i}"><rect x="${L + i * 26 + 4}" y="${y}" width="20" height="${Math.max(2, base - y)}" rx="5" fill="${bb.color}"${inw ? ' stroke="#0f1f23" stroke-width="2.5"' : ''}/><text class="v" x="${cx}" y="${y - 4}" text-anchor="middle">${known ? Math.round(v) : '—'}</text>${i % 3 === 0 ? `<text x="${cx}" y="${H - 10}" text-anchor="middle">${esc(x.time.slice(11, 13))}h</text>` : ''}</g>`;
  }).join('');
  $('chart').innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Hourly AQI for the next 24 hours with values. Outlined bars mark the cleanest window.">${grid}${bars}</svg>` + legend();
}
function drawHistory(c,data) {
  const days = S.lastDays(S.dailyAvg(data), c.time.slice(0, 10), 7), ins = S.insights(days), vw = S.vsWeek(days, c.time.slice(0, 10));
  $('histtxt').textContent = ins ? `Best day ${ins.best.date} (AQI ${ins.best.avg}), worst ${ins.worst.date} (AQI ${ins.worst.avg}). ${ins.over} of ${days.length} days averaged above 100.` + (vw === null ? '' : ` Today is ${Math.abs(vw)}% ${vw >= 0 ? 'higher' : 'lower'} than the average of the previous days.`) : 'No history available.';
  const max = Math.max(150, ...days.map(x => x.avg));
  $('hist').innerHTML = `<svg width="${Math.max(480, days.length * 64)}" height="170" role="img" aria-label="Daily average AQI">` + days.map((d, i) => {
    const bh = Math.max(3, d.avg / max * 110), bb = S.band(d.avg);
    return `<g><title>${esc(d.date)} AQI ${d.avg}</title><rect x="${i * 64 + 8}" y="${130 - bh}" width="46" height="${bh}" rx="6" fill="${bb.color}"/><text x="${i * 64 + 31}" y="${124 - bh}" text-anchor="middle">${d.avg}</text><text x="${i * 64 + 31}" y="150" text-anchor="middle">${esc(d.date.slice(5))}</text></g>`;
  }).join('') + '</svg>' + legend();
}

function renderScale(b,fresh){
 $('scalecurrent').textContent=b?(fresh?b.label:'Reference only · '+b.label):'Waiting for a reading';
 for(const cell of $('scalebands').children){const selected=!!b&&fresh&&cell.dataset.band===b.key;cell.classList.toggle('scaleactive',selected);if(selected)cell.setAttribute('aria-current','true');else cell.removeAttribute('aria-current');}
}
function drawStrip(hrs,win){
 const hours=hrs.slice(0,12),max=Math.max(150,...hours.filter(x=>S.band(x.aqi)).map(x=>x.aqi)),fresh=!getState().demo&&!getState().stale;
 $('strip').innerHTML=hours.map((x,i)=>{const b=S.band(x.aqi),chosen=fresh&&win&&i>=win.index&&i<win.index+2;return `<div class="hr ${chosen?'hourchosen':''}" aria-label="${esc(x.time.slice(11,16))}, US AQI ${b?Math.round(x.aqi):'unavailable'}${chosen?', recommended lower-pollution window':''}"><span>${esc(x.time.slice(11,16))}</span><b>${b?Math.round(x.aqi):'—'}</b><div class="hourtrack" aria-hidden="true"><i style="height:${b?Math.max(3,x.aqi/max*100):0}%;background:${b?b.color:'#9ca3af'}"></i></div></div>`;}).join('')||'<p class="muted">No hourly data.</p>';
 $('stripnote').textContent=!fresh?'Reference only · fresh forecast required':win&&win.index<12?'Outlined hours mark the lower-pollution window.':win?'Best window appears later in the 24-hour forecast.':'No complete two-hour window available.';
}
function drawDisp() {
  const d = S.dispersion(getState().wx, getState().ctx.aqi);
  $('disp').innerHTML = d ? `<p class="lead" style="margin:0">${esc(d.text)}</p><div class="drv"><div><small>Dispersion</small><b>${esc(d.level)}</b></div><div><small>Wind</small><b>${getState().wx.w} km/h</b></div><div><small>Humidity</small><b>${getState().wx.h}%</b></div><div><small>Temperature</small><b>${getState().wx.t}°C</b></div></div>` : '<p class="muted">Weather data is unavailable right now.</p>';
}
function tip(e) {
  const g = e.target.closest && e.target.closest('g[data-i]'), t = $('tip');
  const x = g && getState().hrs && getState().hrs[+g.dataset.i]; if (!x) { t.hidden = true; return; }
  const b = S.band(x.aqi), v = b?Math.round(x.aqi):'Unavailable', h = +x.time.slice(11, 13);
  t.innerHTML = `<b>${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00</b><br>AQI ${v} · ${esc(b?b.label:'Missing data')}` + (typeof x.pm2_5 === 'number' ? `<br>PM2.5 ${x.pm2_5.toFixed(0)} µg/m³` : '');
  t.hidden = false; t.style.left = Math.max(8, Math.min(viewportWidth() - 240, e.clientX + 12)) + 'px'; t.style.top = Math.max(8, e.clientY - 70) + 'px';
}
['pointerover', 'pointermove', 'pointerdown'].forEach(ev => $('chart').addEventListener(ev, tip));
$('chart').addEventListener('pointerleave', () => { $('tip').hidden = true; });

return {drawChart,drawHistory,renderScale,drawStrip,drawDisp};
});
