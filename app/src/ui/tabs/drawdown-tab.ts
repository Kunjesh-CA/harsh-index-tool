// @ts-nocheck
// TAB 4: Drawdown. main.ts current lines 793-1001.
import { Chart } from 'chart.js'
import { DB, state } from '../../state/store'
import { charts, destroyChart } from '../../charts/chart-registry'
import { escapeHtml, pct, pctClass, num, inr } from '../../engine/format'
import { fmtDateShort, fmtYMD, addPeriodMinusDay, findNearestIndex } from '../../engine/dates'
import { allSeriesNames, getSeries, seriesValidBounds } from '../../engine/series'
import { computeRollingWindows, TOL } from '../../engine/rolling-engine'
import { computeDrawdown } from '../../engine/drawdown-engine'
import { meanOf } from '../../engine/stats-engine'
import { pickDefaultComparator } from '../../engine/series'
import { axisScalesAndLegend } from '../../charts/generic-line-chart'
import { renderTableHTML, toggleSort, sortArrow } from '../../tables/generic-table'
import { themeColors } from '../shared/theme'

export function renderDrawdownTab(){
  const el = document.getElementById('tab-drawdown');
  const names = [...state.selectedIndices];
  const options = names.map(n=>`<option value="${n}">${n}</option>`).join('');
  el.innerHTML = `
    <div class="card">
      <h3>Drawdown curve <span class="help-icon" tabindex="0" data-help="Shows how far the index sits below its own running all-time high on each day. An episode starts the day after a new peak and ends only once the index fully recovers back above that same peak.">ⓘ</span></h3>
      <div class="sub">Peak-to-trough decline from the running all-time high, recalculated daily over ${fmtDateShort(DB.dates[state.rangeFromIdx])} – ${fmtDateShort(DB.dates[state.rangeToIdx])}.</div>
      <div class="controls-row" style="flex-wrap:nowrap;overflow-x:auto;">
        <label style="font-size:12.5px;color:var(--dim);flex-shrink:0;">Index</label>
        <select id="dd-select" style="min-width:170px;flex-shrink:0;">${options}</select>
        <label style="font-size:12.5px;color:var(--dim);flex-shrink:0;">Comp 1</label>
        <select id="dd-comp1" style="min-width:170px;flex-shrink:0;"></select>
        <label style="font-size:12.5px;color:var(--dim);flex-shrink:0;">Comp 2</label>
        <select id="dd-comp2" style="min-width:170px;flex-shrink:0;"></select>
      </div>
      <div class="chart-box"><canvas id="dd-chart"></canvas></div>
      <div id="dd-stats" class="grid-stats"></div>
    </div>
    <div class="card">
      <h3>Drawdown episodes <span class="help-icon" tabindex="0" data-help="Each distinct decline from a new high to full recovery (or ongoing, if not yet recovered). Use the filter to hide shallow, everyday dips and focus only on the meaningful ones. The 5Y/10Y 'return from peak' columns show the forward rolling return starting AT each peak date — i.e. what an investor entering right at the peak would have earned over the following 5 or 10 years — shown alongside the index's average rolling return over the same horizon for context on whether that particular peak was a typically-timed entry or not.">ⓘ</span></h3>
      <div class="sub">Each distinct decline from a new high to full recovery (or ongoing, if not yet recovered). "Return from peak" = forward rolling return starting at the peak date.</div>
      <div class="controls-row">
        <label style="font-size:12.5px;color:var(--dim);">Show episodes with drawdown deeper than</label>
        <input type="number" id="dd-threshold" value="10" min="0" max="100" step="0.5" style="width:80px;">
        <span style="font-size:12.5px;color:var(--dim);">%</span>
        <span class="range-note" id="dd-threshold-note" style="margin-left:auto;"></span>
      </div>
      <div class="table-wrap"><table class="data" id="dd-episodes"></table></div>
    </div>
    <div class="card">
      <h3>Daily values</h3>
      <div class="table-wrap"><table class="data" id="dd-table"></table></div>
    </div>`;
  document.getElementById('dd-threshold').addEventListener('input', renderEpisodesTable);
  document.getElementById('dd-select').onchange = drawDrawdownSelection;
  const comp1Sel = document.getElementById('dd-comp1'), comp2Sel = document.getElementById('dd-comp2');
  const allOptsHtml = allSeriesNames().map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  comp1Sel.innerHTML = `<option value="">— none —</option>` + allOptsHtml;
  comp2Sel.innerHTML = `<option value="">— none —</option>` + allOptsHtml;
  comp1Sel.value = pickDefaultComparator('Nifty 50 TRI', null) || '';
  comp2Sel.value = pickDefaultComparator('Nasdaq 100 TRI', comp1Sel.value) || '';
  comp1Sel.onchange = renderDrawdownChart;
  comp2Sel.onchange = renderDrawdownChart;
  drawDrawdownSelection();
}
let currentDD = null;
let currentDDName = null;
export function renderDrawdownChart(){
  if(!currentDD || currentDD.rows.length===0) return;
  const dd = currentDD;
  destroyChart('dd');
  const labels = dd.rows.map(r=>fmtDateShort(r.date));
  const threshold = Math.max(0, +(document.getElementById('dd-threshold')?.value || 0)) / 100;
  const qualifying = dd.episodes.filter(e=>Math.abs(e.troughDD) >= threshold);
  const markerData = dd.rows.map(r=>{
    const match = qualifying.find(e=>e.troughIdx===r.idx);
    return match ? r.dd : null;
  });

  function comparatorSeries(name){
    if(!name) return null;
    const compDD = computeDrawdown(name, state.rangeFromIdx, state.rangeToIdx);
    if(compDD.rows.length===0) return null;
    const map = new Map(compDD.rows.map(r=>[r.idx, r.dd]));
    return dd.rows.map(r => map.has(r.idx) ? map.get(r.idx) : null);
  }
  const comp1Name = document.getElementById('dd-comp1')?.value || '';
  const comp2Name = document.getElementById('dd-comp2')?.value || '';
  const comp1Data = comparatorSeries(comp1Name);
  const comp2Data = comparatorSeries(comp2Name);

  const { neg, accent, blue, pos } = themeColors();
  const datasets = [
    { label:`Drawdown`, data:dd.rows.map(r=>r.dd), borderColor:neg, backgroundColor:neg+'33', fill:true, pointRadius:0, borderWidth:1.4 },
    { label:`Qualifying troughs (≥ ${(threshold*100).toFixed(1)}%)`, data:markerData, type:'line', backgroundColor:accent, borderColor:accent, pointRadius:5, pointHoverRadius:7, showLine:false, spanGaps:false }
  ];
  if(comp1Data) datasets.push({ label:comp1Name, data:comp1Data, borderColor:blue, backgroundColor:'transparent', fill:false, pointRadius:0, borderWidth:1.3, borderDash:[3,2] });
  if(comp2Data) datasets.push({ label:comp2Name, data:comp2Data, borderColor:pos, backgroundColor:'transparent', fill:false, pointRadius:0, borderWidth:1.3, borderDash:[3,2] });

  charts['dd'] = new Chart(document.getElementById('dd-chart'), {
    type:'line',
    data:{ labels, datasets },
    options:{ responsive:true, maintainAspectRatio:false, ...axisScalesAndLegend() }
  });
}

export function drawDrawdownSelection(){
  const name = document.getElementById('dd-select')?.value || [...state.selectedIndices][0];
  const dd = state.results.drawdowns[name];
  if(!dd) return;
  destroyChart('dd');
  if(dd.rows.length===0){
    document.getElementById('dd-stats').innerHTML = '';
    document.getElementById('dd-episodes').innerHTML = '<tbody><tr><td class="empty-note">No data for this index within the selected date range.</td></tr></tbody>';
    document.getElementById('dd-table').innerHTML = '<tbody><tr><td class="empty-note">No data for this index within the selected date range.</td></tr></tbody>';
    return;
  }
  currentDD = dd;
  currentDDName = name;
  renderDrawdownChart();
  const maxDD = Math.min(...dd.rows.map(r=>r.dd));
  const curDD = dd.rows[dd.rows.length-1].dd;
  const ongoing = dd.episodes.find(e=>e.recoveryIdx===null);
  document.getElementById('dd-stats').innerHTML = `
    <div class="stat"><div class="label">Max drawdown</div><div class="value neg">${pct(maxDD)} (${inr(state.investmentAmount*(1+maxDD))})</div></div>
    <div class="stat"><div class="label">Current drawdown</div><div class="value ${curDD>=0?'pos':'neg'}">${pct(curDD)} (${inr(state.investmentAmount*(1+curDD))})</div></div>
    <div class="stat"><div class="label">Episodes</div><div class="value">${dd.episodes.length}</div></div>
    <div class="stat"><div class="label">Status</div><div class="value" style="font-size:14px;">${ongoing?'In drawdown':'At/near high'}</div></div>`;
  currentEpisodes = dd.episodes;
  renderEpisodesTable();
  document.getElementById('dd-table').innerHTML = renderTableHTML([
    { label: 'Date', renderCell: r => `<td>${fmtDateShort(r.date)}</td>` },
    { label: 'Value', renderCell: r => `<td class="mono">${num(r.value)}</td>` },
    { label: 'Running high', renderCell: r => `<td class="mono">${num(r.peak)}</td>` },
    { label: 'Drawdown', renderCell: r => `<td class="${pctClass(r.dd)}">${pct(r.dd)} (${inr(state.investmentAmount*(1+r.dd))})</td>` },
  ], dd.rows);
}

let currentEpisodes = [];
let episodeRollingCache = {}; // keyed by name -> {avg5:_, avg10:_}
// computeAllResults() (app-shell) invalidates this cache at the start of
// every analysis run, since it lives in a different module now.
export function resetEpisodeRollingCache(){ episodeRollingCache = {}; }
export function computeForwardRollingReturn(name, fromIdx, years){
  const series = getSeries(name);
  const dates = DB.dates;
  if(fromIdx>=dates.length || isNaN(series[fromIdx])) return null;
  const target = addPeriodMinusDay(dates[fromIdx], years, 'years');
  if(target > dates[dates.length-1]) return null;
  const j = findNearestIndex(target);
  if(j<=fromIdx) return null;
  if(Math.abs(dates[j]-target) > TOL) return null;
  if(isNaN(series[j])) return null;
  return Math.pow(series[j]/series[fromIdx], 1/years) - 1;
}
export function avgRollingReturnForRange(name, years){
  if(!episodeRollingCache[name]) episodeRollingCache[name] = {};
  if(episodeRollingCache[name][years] !== undefined) return episodeRollingCache[name][years];
  const bounds = seriesValidBounds(name);
  const rIdxStart = Math.max(bounds.first, state.rangeFromIdx);
  const rIdxEnd = Math.min(bounds.last, state.rangeToIdx);
  let result = NaN;
  if(rIdxStart < rIdxEnd){
    const windows = computeRollingWindows(name, years, 'years', rIdxStart, rIdxEnd);
    if(windows.length) result = meanOf(windows.map(w=>w.cagr));
  }
  episodeRollingCache[name][years] = result;
  return result;
}

let ddEpisodeSort = {key:'peakDate', dir:1};
const DD_EP_COLS = [
  {key:'peakDate', label:'Peak date'},
  {key:'troughDate', label:'Trough date'},
  {key:'troughDD', label:'Trough DD'},
  {key:'recoveryDate', label:'Recovery date'},
  {key:'fallDuration', label:'Fall duration'},
  {key:'gainDuration', label:'Gain duration'},
  {key:'fwd5y', label:'5Y return from peak'},
  {key:'avg5y', label:'5Y avg rolling return'},
  {key:'fwd10y', label:'10Y return from peak'},
  {key:'avg10y', label:'10Y avg rolling return'}
];
export function episodeSortValue(e, key){
  if(key==='fallDuration') return e.troughDate - e.peakDate;
  if(key==='gainDuration') return e.recoveryDate!==null ? (e.recoveryDate - e.troughDate) : Infinity;
  if(key==='recoveryDate') return e.recoveryDate!==null ? e.recoveryDate : Infinity;
  if(key==='fwd5y' || key==='fwd10y'){ const v=e[key]; return (v===null||v===undefined||isNaN(v)) ? Infinity : v; }
  return e[key];
}
export function renderEpisodesTable(){
  const thresholdPct = Math.max(0, +(document.getElementById('dd-threshold')?.value || 0));
  const threshold = thresholdPct / 100;
  const name = currentDDName;
  const avg5y = name ? avgRollingReturnForRange(name, 5) : NaN;
  const avg10y = name ? avgRollingReturnForRange(name, 10) : NaN;
  const decorated = currentEpisodes.map(e => ({
    ...e,
    fwd5y: name ? computeForwardRollingReturn(name, e.peakIdx, 5) : null,
    fwd10y: name ? computeForwardRollingReturn(name, e.peakIdx, 10) : null,
    avg5y, avg10y
  }));
  const filtered = decorated.filter(e => Math.abs(e.troughDD) >= threshold);
  const sorted = [...filtered].sort((a,b)=>{
    const va=episodeSortValue(a,ddEpisodeSort.key), vb=episodeSortValue(b,ddEpisodeSort.key);
    return va<vb ? -ddEpisodeSort.dir : va>vb ? ddEpisodeSort.dir : 0;
  });
  const headHtml = DD_EP_COLS.map(c=>{
    const arrow = sortArrow(ddEpisodeSort, c.key);
    return `<th class="sortable-th" data-key="${c.key}" style="cursor:pointer;">${c.label}${arrow}</th>`;
  }).join('');
  const fmtOrDash = v => (v===null || v===undefined || isNaN(v)) ? '—' : pct(v);
  // fwd5y/fwd10y are each a real forward window's CAGR over an exact, known year count (5 or 10),
  // so compounding it back over that same year count recovers that window's exact absolute return —
  // no engine change needed, unlike a hypothetical average rate.
  const fmtFwdWithAmt = (v, years) => (v===null || v===undefined || isNaN(v)) ? '—' : `${pct(v)} (${inr(state.investmentAmount*Math.pow(1+v, years))})`;
  const epRows = sorted.map(e=>`<tr><td>${fmtDateShort(e.peakDate)}</td><td>${fmtDateShort(e.troughDate)}</td>
    <td class="neg-txt">${pct(e.troughDD)} (${inr(state.investmentAmount*(1+e.troughDD))})</td><td>${e.recoveryDate?fmtDateShort(e.recoveryDate):'Ongoing'}</td>
    <td>${fmtYMD(e.peakDate, e.troughDate)}</td>
    <td>${e.recoveryDate?fmtYMD(e.troughDate, e.recoveryDate):'—'}</td>
    <td class="${e.fwd5y==null||isNaN(e.fwd5y)?'':pctClass(e.fwd5y)}">${fmtFwdWithAmt(e.fwd5y, 5)}</td>
    <td>${fmtOrDash(e.avg5y)}</td>
    <td class="${e.fwd10y==null||isNaN(e.fwd10y)?'':pctClass(e.fwd10y)}">${fmtFwdWithAmt(e.fwd10y, 10)}</td>
    <td>${fmtOrDash(e.avg10y)}</td></tr>`).join('');
  document.getElementById('dd-episodes').innerHTML = `<thead><tr>${headHtml}</tr></thead><tbody>${epRows||'<tr><td colspan="10" class="empty-note">No episodes at or beyond this threshold</td></tr>'}</tbody>`;
  document.querySelectorAll('#dd-episodes .sortable-th').forEach(th=>{
    th.onclick = ()=>{
      ddEpisodeSort = toggleSort(ddEpisodeSort, th.dataset.key);
      renderEpisodesTable();
    };
  });
  const note = document.getElementById('dd-threshold-note');
  if(note) note.textContent = `${filtered.length} of ${currentEpisodes.length} episodes shown`;
  renderDrawdownChart();
}
