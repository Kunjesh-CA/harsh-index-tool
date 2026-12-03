// @ts-nocheck
// TAB 1: Rolling returns. main.ts current lines 550-789.
import { Chart } from 'chart.js'
import { DB, state, colorOf } from '../../state/store'
import { charts, destroyChart } from '../../charts/chart-registry'
import { escapeHtml, pct, pctClass, num, inr } from '../../engine/format'
import { fmtDateShort, cagrYears, isoDate } from '../../engine/dates'
import { allSeriesNames, getSeries } from '../../engine/series'
import { statSummary } from '../../engine/stats-engine'
import { pickDefaultComparator } from '../../engine/series'
import { axisScalesAndLegend } from '../../charts/generic-line-chart'
import { renderTableHTML } from '../../tables/generic-table'
import { themeColors } from '../shared/theme'

let rollingReturnMode = 'cagr';
let bracketBounds = [0, 8, 12, 15];
let bracketCompName = null;
let growthCompName = null;
let growthMode = 'best'; // 'best', 'worst', or 'custom'

// Peak date of an index's worst (deepest) drawdown episode — the default for Custom date mode.
function maxDrawdownPeakDate(name){
  const dd = state.results.drawdowns[name];
  if(!dd || !dd.episodes.length) return null;
  const worst = dd.episodes.reduce((w,e)=> e.troughDD < w.troughDD ? e : w);
  return worst.peakDate;
}

// Chart.js plugin (ad-hoc, unregistered — same pattern as glide-tab.ts's phaseShadePlugin):
// writes the final ₹ value next to where each line ends, so it's readable without hovering.
function endOfLineCalloutPlugin(){
  return {
    id: 'growthEndCallout',
    afterDatasetsDraw(chart){
      const {ctx, scales} = chart;
      if(!scales.x || !scales.y) return;
      ctx.save();
      ctx.font = '11px IBM Plex Mono';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      chart.data.datasets.forEach((ds, dsIdx) => {
        if(!chart.isDatasetVisible(dsIdx)) return;
        const vals = ds.data;
        let lastIdx = -1;
        for(let k=vals.length-1; k>=0; k--){ if(vals[k]!=null){ lastIdx=k; break; } }
        if(lastIdx<0) return;
        const x = scales.x.getPixelForValue(lastIdx);
        const y = scales.y.getPixelForValue(vals[lastIdx]);
        ctx.fillStyle = ds.borderColor || themeColors().text;
        ctx.fillText(inr(vals[lastIdx]), x+6, y);
      });
      ctx.restore();
    }
  };
}

export function renderRollingTab(){
  const el = document.getElementById('tab-rolling');
  const R = state.results.byIndexPeriod;
  const options = R.map((r,i)=>`<option value="${i}">${r.name} · ${r.label}</option>`).join('');
  el.innerHTML = `
    <div class="card">
      <h3>Rolling returns <span class="help-icon" tabindex="0" data-help="Shows the return an investor would have earned starting on each trading day and holding for the selected period. Absolute = total return over the whole window; CAGR = that return annualised, so windows of different lengths become comparable.">ⓘ</span></h3>
      <div class="sub">Every trading day from ${fmtDateShort(DB.dates[state.rangeFromIdx])} to ${fmtDateShort(DB.dates[state.rangeToIdx])} used as a window start, rolled forward by the chosen period.</div>
      <div class="controls-row">
        <select id="rr-select">${options}</select>
        <div class="pill-toggle" id="rr-mode-toggle">
          <button data-m="abs" class="${rollingReturnMode==='abs'?'active':''}">Absolute</button>
          <button data-m="cagr" class="${rollingReturnMode==='cagr'?'active':''}">CAGR</button>
        </div>
      </div>
      <div class="chart-box"><canvas id="rr-chart"></canvas></div>
      <div id="rr-stats" class="grid-stats"></div>
    </div>

    <div class="card">
      <h3>Return distribution <span class="help-icon" tabindex="0" data-help="What share of rolling windows fell into each of your 5 return brackets, for the selected index and for a comparator of your choice (defaults to the Step 4 comparative index) over the identical windows — shown as % of windows, with the raw count in brackets. Set your own bracket boundaries below — 4 numbers create 5 ranges. Uses whichever basis (Absolute/CAGR) is selected above.">ⓘ</span></h3>
      <div class="sub">Set 4 boundaries (%) to create 5 brackets. Counts use the same index/period and basis selected above, matched window-for-window against the comparator picked below.</div>
      <div class="controls-row">
        <label style="font-size:12.5px;color:var(--dim);">Boundaries %</label>
        <input type="number" id="bracket-b1" value="${bracketBounds[0]}" step="0.5" style="width:80px;">
        <input type="number" id="bracket-b2" value="${bracketBounds[1]}" step="0.5" style="width:80px;">
        <input type="number" id="bracket-b3" value="${bracketBounds[2]}" step="0.5" style="width:80px;">
        <input type="number" id="bracket-b4" value="${bracketBounds[3]}" step="0.5" style="width:80px;">
        <label style="font-size:12.5px;color:var(--dim);">Comparator</label>
        <select id="bracket-comp-select" style="min-width:200px;"></select>
      </div>
      <div class="table-wrap"><table class="data" id="bracket-table"></table></div>
    </div>

    <div class="card">
      <h3>Growth of ${inr(state.investmentAmount)} from a chosen window <span class="help-icon" tabindex="0" data-help="Finds a rolling window for the selected index/period — the single best, single worst, or one starting on a date you pick — then charts how your configured investment amount invested at the start of that exact window would have grown through to its end — for the index and for a comparator of your choice, over the identical calendar dates. Custom date defaults to the day the index peaked right before its worst historical drawdown.">ⓘ</span></h3>
      <div class="sub">Uses the period length from the index/period selected above; finds that period's best/worst window, or the window starting nearest a date you pick, for the selected index, then plots both series over that same window, resampled to one point per month for a smoother line. The gap between the lines is shaded red wherever the index sits below the comparator. Scroll/pinch to zoom, drag to pan.</div>
      <div class="controls-row">
        <div class="pill-toggle" id="growth-mode-toggle">
          <button data-m="best" class="${growthMode==='best'?'active':''}">Best period</button>
          <button data-m="worst" class="${growthMode==='worst'?'active':''}">Worst period</button>
          <button data-m="custom" class="${growthMode==='custom'?'active':''}">Custom date</button>
        </div>
        <div class="field${growthMode!=='custom'?' hidden':''}" id="growth-custom-date-field" style="display:flex;align-items:center;gap:6px;">
          <label style="font-size:12.5px;color:var(--dim);">Start date</label>
          <input type="date" id="growth-custom-date-input">
        </div>
        <label style="font-size:12.5px;color:var(--dim);">Comparator</label>
        <select id="growth-comp-select" style="min-width:200px;"></select>
        <button class="btn ghost small" id="growth-reset-zoom">Reset zoom</button>
      </div>
      <div class="chart-box"><canvas id="growth-chart"></canvas></div>
      <div id="growth-stats" class="grid-stats"></div>
    </div>

    <div class="card">
      <h3>All windows</h3>
      <div class="sub">Full data table for the selected index/period combination.</div>
      <div class="table-wrap"><table class="data" id="rr-table"></table></div>
    </div>`;
  document.getElementById('rr-select').onchange = ()=>{ drawRollingSelection(); renderBracketTable(); drawGrowthChart(); };
  el.querySelectorAll('#rr-mode-toggle button').forEach(b=>b.onclick=()=>{ rollingReturnMode=b.dataset.m; renderRollingTab(); });
  ['bracket-b1','bracket-b2','bracket-b3','bracket-b4'].forEach((id,i)=>{
    document.getElementById(id).addEventListener('input', ()=>{
      bracketBounds[i] = +document.getElementById(id).value || 0;
      renderBracketTable();
    });
  });
  const bracketCompSel = document.getElementById('bracket-comp-select');
  bracketCompSel.innerHTML = allSeriesNames().map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  bracketCompSel.value = (bracketCompName && allSeriesNames().includes(bracketCompName)) ? bracketCompName : state.compIndex;
  bracketCompName = bracketCompSel.value;
  bracketCompSel.onchange = ()=>{ bracketCompName = bracketCompSel.value; renderBracketTable(); };
  const growthCompSel = document.getElementById('growth-comp-select');
  growthCompSel.innerHTML = allSeriesNames().map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  const currentEntryName = R[+(document.getElementById('rr-select')?.value || 0)]?.name;
  growthCompSel.value = (growthCompName && allSeriesNames().includes(growthCompName)) ? growthCompName : pickDefaultComparator('Nifty 50 TRI', currentEntryName);
  growthCompName = growthCompSel.value;
  growthCompSel.onchange = ()=>{ growthCompName = growthCompSel.value; drawGrowthChart(); };
  document.getElementById('growth-reset-zoom').onclick = ()=>{ if(charts['growth']?.resetZoom) charts['growth'].resetZoom(); };
  const customDateInput = document.getElementById('growth-custom-date-input');
  const customDateField = document.getElementById('growth-custom-date-field');
  const peakDate = maxDrawdownPeakDate(currentEntryName);
  if(peakDate) customDateInput.value = isoDate(peakDate);
  customDateInput.onchange = ()=> drawGrowthChart();
  el.querySelectorAll('#growth-mode-toggle button').forEach(b=>b.onclick=()=>{
    growthMode = b.dataset.m;
    el.querySelectorAll('#growth-mode-toggle button').forEach(x=>x.classList.toggle('active', x===b));
    customDateField.classList.toggle('hidden', growthMode!=='custom');
    if(growthMode==='custom' && !customDateInput.value){
      const idxName = R[+(document.getElementById('rr-select')?.value || 0)]?.name;
      const d = maxDrawdownPeakDate(idxName);
      if(d) customDateInput.value = isoDate(d);
    }
    drawGrowthChart();
  });
  drawRollingSelection();
  renderBracketTable();
  drawGrowthChart();
}

export function renderBracketTable(){
  const idx = +(document.getElementById('rr-select')?.value || 0);
  const r = state.results.byIndexPeriod[idx];
  const tableEl = document.getElementById('bracket-table');
  if(!r || !tableEl) return;
  const compName = bracketCompName || state.compIndex;
  const compWindowsForBracket = (compName === state.compIndex) ? r.compWindows : (()=>{
    const series = getSeries(compName);
    const yrs = cagrYears(r.n, r.unit);
    return r.windows.map(w=>{
      const sv=series[w.i], ev=series[w.j];
      if(isNaN(sv)||isNaN(ev)) return {abs:NaN, cagr:NaN};
      return { abs: ev/sv-1, cagr: Math.pow(ev/sv,1/yrs)-1 };
    });
  })();
  const bounds = [...bracketBounds].sort((a,b)=>a-b).map(b=>b/100);
  const [b1,b2,b3,b4] = bounds;
  const labels = [`< ${pct(b1)}`, `${pct(b1)} to ${pct(b2)}`, `${pct(b2)} to ${pct(b3)}`, `${pct(b3)} to ${pct(b4)}`, `> ${pct(b4)}`];
  function bucketOf(v){
    if(v<=b1) return 0;
    if(v<=b2) return 1;
    if(v<=b3) return 2;
    if(v<=b4) return 3;
    return 4;
  }
  const idxCounts = [0,0,0,0,0];
  const compCounts = [0,0,0,0,0];
  r.windows.forEach((w,i)=>{
    const idxVal = rollingReturnMode==='abs' ? w.abs : w.cagr;
    const compW = compWindowsForBracket[i];
    const compVal = rollingReturnMode==='abs' ? compW.abs : compW.cagr;
    idxCounts[bucketOf(idxVal)]++;
    if(!isNaN(compVal)) compCounts[bucketOf(compVal)]++;
  });
  const total = r.windows.length;
  const cellText = c => `${(100*c/total).toFixed(1)}% (${c})`;
  const headHtml = labels.map(lab=>`<th>${lab}</th>`).join('');
  const idxRow = idxCounts.map(c=>`<td class="mono">${cellText(c)}</td>`).join('');
  const compRow = compCounts.map(c=>`<td class="mono">${cellText(c)}</td>`).join('');
  tableEl.innerHTML = `<thead><tr><th>${escapeHtml(r.name)} vs ${escapeHtml(compName)} (${rollingReturnMode==='abs'?'Absolute':'CAGR'})</th>${headHtml}</tr></thead>
    <tbody>
      <tr><td>${escapeHtml(r.name)}</td>${idxRow}</tr>
      <tr><td>${escapeHtml(compName)}</td>${compRow}</tr>
    </tbody>`;
}

export function drawGrowthChart(){
  const idx = +(document.getElementById('rr-select')?.value || 0);
  const r = state.results.byIndexPeriod[idx];
  const compName = growthCompName;
  destroyChart('growth');
  if(!r || !r.windows.length || !compName) return;
  let target;
  if(growthMode==='custom'){
    const dateVal = document.getElementById('growth-custom-date-input')?.value;
    const customTs = dateVal ? Date.parse(dateVal) : NaN;
    target = isNaN(customTs) ? r.windows[0]
      : r.windows.reduce((closest,w)=> Math.abs(w.startTs-customTs) < Math.abs(closest.startTs-customTs) ? w : closest, r.windows[0]);
  } else {
    target = r.windows[0];
    r.windows.forEach(w=>{
      if(growthMode==='best'){ if(w.abs>target.abs) target=w; }
      else { if(w.abs<target.abs) target=w; }
    });
  }
  const idxSeries = getSeries(r.name);
  const compSeries = getSeries(compName);
  const i = target.i, j = target.j;
  // Resample to one point per month (last trading day seen in that month) so the line reads smoothly
  // instead of a jagged daily zig-zag; the window's exact start and end dates are always anchored.
  const monthlyIdxs = [];
  let lastKey = null;
  for(let t=i; t<=j; t++){
    const d = new Date(DB.dates[t]);
    const key = d.getUTCFullYear()*12 + d.getUTCMonth();
    if(key !== lastKey){ monthlyIdxs.push(t); lastKey = key; }
    else { monthlyIdxs[monthlyIdxs.length-1] = t; }
  }
  if(monthlyIdxs[0] !== i) monthlyIdxs.unshift(i);
  if(monthlyIdxs[monthlyIdxs.length-1] !== j) monthlyIdxs.push(j);

  const dates = [], idxVals = [], compVals = [];
  const compStartVal = compSeries[i];
  monthlyIdxs.forEach(t=>{
    dates.push(fmtDateShort(DB.dates[t]));
    idxVals.push(state.investmentAmount * (idxSeries[t]/idxSeries[i]));
    compVals.push(isNaN(compStartVal)||isNaN(compSeries[t]) ? null : state.investmentAmount * (compSeries[t]/compStartVal));
  });
  const idxColor = colorOf[r.name]||'#C9A54A';
  const underColor = themeColors().neg;
  const axis = axisScalesAndLegend({ yFormat:'currency-inr' });
  charts['growth'] = new Chart(document.getElementById('growth-chart'), {
    type:'line',
    data:{ labels:dates, datasets:[
      { label:r.name, data:idxVals, borderColor:idxColor, backgroundColor:'transparent', pointRadius:0, borderWidth:1.8,
        fill:{ target:1 },
        segment:{ backgroundColor: ctx => {
          const i0 = ctx.p0DataIndex;
          if(compVals[i0]==null || idxVals[i0]==null) return 'transparent';
          return idxVals[i0] < compVals[i0] ? underColor+'40' : 'transparent';
        } } },
      { label:compName, data:compVals, borderColor:themeColors().blue, backgroundColor:'transparent', pointRadius:0, borderWidth:1.5, borderDash:[3,2] }
    ]},
    options:{ responsive:true, maintainAspectRatio:false,
      layout:{ padding:{ right:76 } },
      scales: axis.scales,
      plugins:{ legend:{labels:{ ...axis.plugins.legend.labels,
        generateLabels: chart => {
          const base = Chart.defaults.plugins.legend.labels.generateLabels(chart);
          base.push({text:`${r.name} underperforming`, fillStyle:underColor, strokeStyle:underColor, hidden:false});
          return base;
        } } },
        zoom:{ pan:{enabled:true, mode:'x'}, zoom:{wheel:{enabled:true}, pinch:{enabled:true}, drag:{enabled:false}, mode:'x'} } } },
    plugins:[ endOfLineCalloutPlugin() ]
  });
  const idxEnd = idxVals[idxVals.length-1];
  const compEnd = compVals[compVals.length-1];
  const yrs = cagrYears(r.n, r.unit);
  const idxCagr = target.cagr;
  const compCagr = (isNaN(compStartVal)||isNaN(compSeries[j])) ? null : Math.pow(compSeries[j]/compStartVal, 1/yrs) - 1;
  document.getElementById('growth-stats').innerHTML = `
    <div class="stat"><div class="label">Window</div><div class="value" style="font-size:13px;">${fmtDateShort(DB.dates[i])} to ${fmtDateShort(DB.dates[j])}</div></div>
    <div class="stat"><div class="label">${escapeHtml(r.name)} final value</div><div class="value ${idxEnd>=state.investmentAmount?'pos':'neg'}">${inr(idxEnd)}</div></div>
    <div class="stat"><div class="label">${escapeHtml(compName)} final value</div><div class="value ${compEnd===null?'':(compEnd>=state.investmentAmount?'pos':'neg')}">${compEnd===null?'—':inr(compEnd)}</div></div>
    <div class="stat"><div class="label">${escapeHtml(r.name)} CAGR this window</div><div class="value ${pctClass(idxCagr)}">${pct(idxCagr)}</div></div>
    <div class="stat"><div class="label">${escapeHtml(compName)} CAGR this window</div><div class="value ${compCagr===null?'':pctClass(compCagr)}">${compCagr===null?'—':pct(compCagr)}</div></div>`;
}

export function drawRollingSelection(){
  const idx = +(document.getElementById('rr-select')?.value || 0);
  const r = state.results.byIndexPeriod[idx];
  if(!r) return;
  const vals = r.windows.map(w=>rollingReturnMode==='abs'?w.abs:w.cagr);
  const labels = r.windows.map(w=>fmtDateShort(w.startTs));
  destroyChart('rr');
  const ctx = document.getElementById('rr-chart');
  charts['rr'] = new Chart(ctx, {
    type:'line',
    data:{ labels, datasets:[{ label:`${r.name} — ${r.label} (${rollingReturnMode==='abs'?'Absolute':'CAGR'})`,
      data:vals, borderColor:colorOf[r.name]||'#C9A54A', backgroundColor:(colorOf[r.name]||'#C9A54A')+'22', fill:true, pointRadius:0, borderWidth:1.6, tension:0.15 }]},
    options:{ responsive:true, maintainAspectRatio:false, ...axisScalesAndLegend({ xGridVisible:true }) }
  });
  const s = statSummary(vals);
  document.getElementById('rr-stats').innerHTML = s ? `
    <div class="stat"><div class="label">Windows</div><div class="value">${s.count}</div></div>
    <div class="stat"><div class="label">Average</div><div class="value ${s.mean>=0?'pos':'neg'}">${pct(s.mean)}</div></div>
    <div class="stat"><div class="label">Median</div><div class="value ${s.median>=0?'pos':'neg'}">${pct(s.median)}</div></div>
    <div class="stat"><div class="label">Min</div><div class="value neg">${pct(s.min)}</div></div>
    <div class="stat"><div class="label">Max</div><div class="value pos">${pct(s.max)}</div></div>
    <div class="stat"><div class="label">Std dev</div><div class="value">${pct(s.std)}</div></div>` : '';
  const table = document.getElementById('rr-table');
  table.innerHTML = renderTableHTML([
    { label: 'From', renderCell: w => `<td>${fmtDateShort(w.startTs)}</td>` },
    { label: 'To', renderCell: w => `<td>${fmtDateShort(w.endTs)}</td>` },
    { label: 'Start value', renderCell: w => `<td class="mono">${num(w.startVal)}</td>` },
    { label: 'End value', renderCell: w => `<td class="mono">${num(w.endVal)}</td>` },
    { label: 'Absolute', renderCell: w => `<td class="${pctClass(w.abs)}">${pct(w.abs)} (${inr(state.investmentAmount*(1+w.abs))})</td>` },
    { label: 'CAGR', renderCell: w => `<td class="${pctClass(w.cagr)}">${pct(w.cagr)}</td>` },
  ], r.windows);
}
