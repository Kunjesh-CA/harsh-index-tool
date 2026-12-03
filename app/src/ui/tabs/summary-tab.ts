// @ts-nocheck
// TAB 5: Summary. main.ts current lines 559-811.
import { DB, state, colorOf } from '../../state/store'
import { escapeHtml, pct, pctClass, inr, num } from '../../engine/format'
import { fmtDateShort, periodYears, cagrYears } from '../../engine/dates'
import { toggleSort, sortArrow } from '../../tables/generic-table'
import { downloadSummaryExcel } from '../shared/summary-excel'

export const ANALYSIS_ROWS = [
  {group:'Rolling return profile', key:'worstCagr', label:'Worst window (CAGR)', fmt:'pctdaterange', fromKey:'worstFromTs', toKey:'worstToTs', absKey:'worstAbs',
    help:'The single worst-performing rolling window in the range, shown as CAGR (annualised) — the most unfavourable timing outcome an investor could actually have experienced. The dates shown are the exact window (start to end). The ₹ figure is your configured investment amount\'s real, actual value at the end of that exact window.'},
  {group:'Rolling return profile', key:'avgCagr', label:'Average return (CAGR)', fmt:'pct',
    help:'Average annualised return across every rolling window for this index/period. Higher is generally better, but check the spread above and below before judging on this alone. The ₹ figure is a hypothetical — your configured investment amount if it had earned this average rate every year for the period\'s length — not a real historical outcome the way the Worst/Best window figures are.'},
  {group:'Rolling return profile', key:'bestCagr', label:'Best window (CAGR)', fmt:'pctdaterange', fromKey:'bestFromTs', toKey:'bestToTs', absKey:'bestAbs',
    help:'The single best-performing rolling window in the range, shown as CAGR (annualised) — the most favourable timing outcome available historically. The dates shown are the exact window (start to end). The ₹ figure is your configured investment amount\'s real, actual value at the end of that exact window.'},
  {group:'Rolling return profile', key:'maxDD', label:'Max drawdown (full date range)', fmt:'pct',
    help:'The single worst peak-to-trough decline for this index over your selected date range — see the Drawdown tab for the full daily path and episode list. The ₹ figure is what your configured investment amount would be worth at the trough.'},

  {group:'Downside risk (vs comparative)', key:'downsideDevVsCompActual', label:'Downside deviation vs comparative (excess returns)', fmt:'pct',
    help:'Each window\'s index return is compared against the comparative index\'s ACTUAL return in that SAME window (its excess return) — not its average across the whole period. Only windows where the index fell short of the comparative that window count. A high number means the index has occasionally landed well below the comparative in the same period.'},
  {group:'Downside risk (vs comparative)', key:'sortinoVsCompActual', label:'Sortino ratio on excess returns', fmt:'ratio',
    help:'(Average of each window\'s excess return over the comparative\'s SAME-window return) ÷ downside deviation vs comparative (excess returns), above. Above 0 means the index beats the comparative window-for-window on average; the higher it is, the more consistently it does so without relying on occasional large wins to offset frequent, sizeable shortfalls.'},
  {group:'Downside risk (vs comparative)', key:'correlVsComp', label:'Correlation vs comparative (CAGR)', fmt:'ratio',
    help:'Pearson correlation (Excel CORREL) between this index\'s rolling-window CAGR returns and the comparative index\'s CAGR return in that SAME window, across every window in this period/row. Ranges from −1 (always moves opposite the comparative) to +1 (always moves in lockstep); near 0 means little linear relationship.'},

  {group:'Client benchmark hit-rates', key:'fd', label:'Beat FD rate — count (%)', fmt:'countpct', countKey:'fdHitCount', pctKey:'fdHitPct', dynamicFdLabel:true,
    help:'How many rolling windows (and what share) returned at or above the effective FD rate for this period — a typed % is used as-is; an index instead uses that index\'s own period-matched average rolling CAGR.'},
  {group:'Client benchmark hit-rates', key:'exp', label:'Beat Client Expected return — count (%)', fmt:'countpct', countKey:'expHitCount', pctKey:'expHitPct',
    help:'How many rolling windows (and what share of all windows) returned at or above the Client Expected return you set in Step 6.'},

  {group:'Downside risk (vs FD & vs comparative avg)', key:'downsideDevVsFd', label:'Downside deviation vs FD', fmt:'pct', dynamicFdLabel:true,
    help:'Each window\'s index CAGR compared against the effective FD rate for THIS period (a typed % is used as-is; an index instead uses that index\'s own average rolling CAGR at this same period). Only windows where the index fell below that rate count. A high number means the index has occasionally landed well below the FD benchmark.'},
  {group:'Downside risk (vs FD & vs comparative avg)', key:'sortinoVsFd', label:'Sortino ratio vs FD', fmt:'ratio', dynamicFdLabel:true,
    help:'(Average index CAGR − effective FD rate for this period) ÷ downside deviation vs FD, above. Above 0 means the index beats the FD benchmark on average; the higher it is, the more consistently it does so without relying on rare large wins to offset frequent shortfalls.'},
  {group:'Downside risk (vs FD & vs comparative avg)', key:'downsideDevVsComp', label:'Downside deviation vs comparative avg', fmt:'pct',
    help:'One measure of the index relative to its comparative index. Each window\'s index return is compared against the comparative index\'s AVERAGE return over the whole period (a fixed target) — not the comparative\'s return in that same specific window. Only shortfall windows (below that average) count. A high number means the index has occasionally landed well below the comparative\'s typical return.'},
  {group:'Downside risk (vs FD & vs comparative avg)', key:'sortinoVsComp', label:'Sortino ratio vs comparative avg', fmt:'ratio',
    help:'(Average index return − Average comparative return) ÷ downside deviation vs comparative avg, above. Above 0 means the index beats the comparative\'s average return; the higher it is, the more consistently it does so without relying on occasional large wins to offset frequent, sizeable shortfalls below that average.'},

  {group:'Comparative index performance (all windows)', key:'out', label:'Outperformed comparative — count (%)', fmt:'countpct', countKey:'outCount', pctKey:'outPct',
    help:'Across every rolling window, how often (and how many times) this index beat the comparative index over the identical window.'},
  {group:'Comparative index performance (all windows)', key:'outAvgMag', label:'Avg magnitude of outperformance', fmt:'pct',
    help:'Averaged only over the windows where the index won — by how much did it typically win?'},
  {group:'Comparative index performance (all windows)', key:'under', label:'Underperformed comparative — count (%)', fmt:'countpct', countKey:'underCount', pctKey:'underPct',
    help:'How often (and how many times) this index trailed the comparative index over the identical window.'},
  {group:'Comparative index performance (all windows)', key:'underAvgMag', label:'Avg magnitude of underperformance', fmt:'pct',
    help:'Averaged only over the windows where the index lost — by how much did it typically lose (shown as a negative number)?'},

  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressSampleSize', label:'Stress sample size (Negative-Return Comparator negative)', fmt:'count', dynamicLabel:true,
    help:'How many rolling windows the Negative-Return Comparator (Step 5) itself posted a negative absolute return in. This is the sample every row below is restricted to.'},
  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressAvgIdxReturn', label:'Avg index return — stress sample (Absolute)', fmt:'pct',
    help:'Average absolute rolling return of the index, restricted to only the windows where the Negative-Return Comparator was negative — how the index behaved specifically during the comparator\'s worst windows.'},
  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressAvgNegCompReturn', label:'Avg Negative-Return Comparator return — stress sample (Absolute)', fmt:'pct', dynamicLabel:true,
    help:'Average absolute return of the Negative-Return Comparator itself, over the identical stress-sample windows — how deep its typical negative window ran.'},
  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressOut', label:'Stress sample — index outperformed Negative-Return Comparator — count (%)', fmt:'countpct', countKey:'stressOutCount', pctKey:'stressOutPct', dynamicLabel:true,
    help:'Within the stress sample only (Negative-Return Comparator negative): how often the index still beat the Negative-Return Comparator despite the rough conditions.'},
  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressOutAvgMag', label:'Stress sample — avg outperformance magnitude', fmt:'pct',
    help:'Within the stress sample, averaged only over the windows where the index won — its typical margin of resilience.'},
  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressUnder', label:'Stress sample — index underperformed Negative-Return Comparator — count (%)', fmt:'countpct', countKey:'stressUnderCount', pctKey:'stressUnderPct', dynamicLabel:true,
    help:'Within the stress sample only (Negative-Return Comparator negative): how often the index lagged the Negative-Return Comparator during rough conditions.'},
  {group:'Stress sample (Negative-Return Comparator negative)', key:'stressUnderAvgMag', label:'Stress sample — avg underperformance magnitude', fmt:'pct',
    help:'Within the stress sample, averaged only over the windows where the index lost — its typical shortfall during rough conditions.'},

  {group:'Outcome & classical risk statistics', key:'stdCagr', label:'Outcome Std deviation (CAGR)', fmt:'pct',
    help:'How much returns swing from window to window (annualised basis, so comparable across different period lengths). A high average with a high std deviation means the outcome depends heavily on when you started investing.'},
  {group:'Outcome & classical risk statistics', key:'riskAdjReturn', label:'Outcome Risk-adjusted return (Sharpe vs FD)', fmt:'ratio',
    help:'(Average return − Client FD rate) ÷ Outcome Std deviation, both on an annualised (CAGR) basis. Extra return earned per unit of volatility, above what a fixed deposit pays with no risk. Above 0 means the average cleared the FD rate; higher is more efficient.'},
  {group:'Outcome & classical risk statistics', key:'classicalStdDev', label:'Classical Std deviation', fmt:'pct',
    help:'The index\'s own day-to-day return volatility over your selected date range, annualised (× √252) — the standard textbook measure, independent of which rolling period this row belongs to (same value in every period-group row for this index).'}
];

let summaryGroupVisible = {}; // groupName -> bool; default true (all visible)
let summarySort = {key:null, dir:1};

export function fmtMetricCell(row, ctx){
  const a = ctx.entry.analysis;
  if(row.fmt==='countpct'){
    const c=a[row.countKey], p=a[row.pctKey];
    if(isNaN(p)) return '—';
    return `${c} (${p.toFixed(1)}%)`;
  }
  if(row.key==='maxDD'){
    const dd=ctx.dd;
    if(!dd || !dd.rows.length) return '—'; // glide-cohort rows have no state.results.drawdowns entry — see maxDD's own doc
    const worst = Math.min(...dd.rows.map(x=>x.dd));
    return `<span class="neg-txt">${pct(worst)} (${inr(state.investmentAmount*(1+worst))})</span>`;
  }
  const v = a[row.key];
  if(row.fmt==='pctdate'){
    if(v===undefined || v===null || isNaN(v)) return '—';
    const d = a[row.dateKey];
    return `<span class="${pctClass(v)}">${pct(v)}</span><br><span style="color:var(--faint);font-size:10.5px;">${d?fmtDateShort(d):'—'}</span>`;
  }
  if(row.fmt==='pctdaterange'){
    if(v===undefined || v===null || isNaN(v)) return '—';
    const from = a[row.fromKey], to = a[row.toKey];
    const range = (from&&to) ? `${fmtDateShort(from)} to ${fmtDateShort(to)}` : '—';
    const amtStr = row.absKey && !isNaN(a[row.absKey]) ? ` (${inr(state.investmentAmount*(1+a[row.absKey]))})` : '';
    return `<span class="${pctClass(v)}">${pct(v)}${amtStr}</span><br><span style="color:var(--faint);font-size:10.5px;">${range}</span>`;
  }
  if(v===undefined || v===null || isNaN(v)) return '—';
  if(row.fmt==='pct'){
    const amtStr = row.key==='avgCagr' ? ` (${inr(state.investmentAmount*Math.pow(1+v, cagrYears(ctx.entry.n, ctx.entry.unit)))})` : '';
    return `<span class="${pctClass(v)}">${pct(v)}${amtStr}</span>`;
  }
  if(row.fmt==='ratio') return `<span class="${pctClass(v)}">${v.toFixed(2)}</span>`;
  if(row.fmt==='count') return String(v);
  return String(v);
}

export function resolveColLabel(col){
  return col.dynamicFdLabel ? col.label.replace(/\bFD\b/g, state.fdIndexName || 'FD')
    : col.dynamicLabel ? col.label.replace(/Negative-Return Comparator/g, state.negIndex) : col.label;
}
export function getMetricGroups(){
  let groups = [];
  ANALYSIS_ROWS.forEach(row=>{
    let g = groups.find(x=>x.group===row.group);
    if(!g){ g={group:row.group, cols:[]}; groups.push(g); }
    g.cols.push(row);
  });
  return groups;
}
export function summarySortValue(entry, key){
  const col = ANALYSIS_ROWS.find(c=>c.key===key);
  if(!col) return entry.analysis[key];
  const a = entry.analysis;
  if(col.fmt==='countpct') return a[col.pctKey];
  if(col.key==='maxDD'){ const dd=state.results.drawdowns[entry.name]; return dd && dd.rows.length?Math.min(...dd.rows.map(x=>x.dd)):NaN; }
  return a[key];
}

/** The Summary table's shape, shared by the screen and the Excel export so they can't
 * drift: metric groups (only the visible ones when visibleOnly), and the rows grouped by
 * period (longest first: 10Y, 5Y, 3Y, 1Y), each group sorted by the current column sort (else by name). */
export function summaryLayout({ visibleOnly }){
  const R = state.results.byIndexPeriod;
  const groups = getMetricGroups().filter(g => !visibleOnly || summaryGroupVisible[g.group] !== false);
  const periodKeys = [...new Set(R.map(r=>`${r.n}|${r.unit}`))]
    .sort((a,b)=>{ const [an,au]=a.split('|'), [bn,bu]=b.split('|'); return periodYears(+bn,bu)-periodYears(+an,au); });
  const periods = periodKeys.map(pk=>{
    const rowsForPeriod = R.filter(r=>`${r.n}|${r.unit}`===pk);
    let sorted = [...rowsForPeriod];
    if(summarySort.key){
      sorted.sort((a,b)=>{
        const va=summarySortValue(a,summarySort.key), vb=summarySortValue(b,summarySort.key);
        if(va===null||va===undefined||isNaN(va)) return 1;
        if(vb===null||vb===undefined||isNaN(vb)) return -1;
        return va<vb ? -summarySort.dir : va>vb ? summarySort.dir : 0;
      });
    } else {
      sorted.sort((a,b)=>a.name.localeCompare(b.name));
    }
    const isDaysUnit = rowsForPeriod[0].unit === 'days';
    return {
      label: rowsForPeriod[0].label,
      nObs: rowsForPeriod[0].analysis.totalObservations,
      note: isDaysUnit ? ' — figures below are Absolute return, not annualized CAGR' : '',
      rows: sorted,
    };
  });
  return { groups, periods };
}

/** The sentence under the card's title (also the Excel sheet's second line). */
export function summarySubtitle(){
  return `Every metric below, for every index/period combination you selected, over ${fmtDateShort(DB.dates[state.rangeFromIdx])} – ${fmtDateShort(DB.dates[state.rangeToIdx])}. Comparative index: ${state.compIndex} · Client FD: ${state.fdIndexName ? `${state.fdIndexName}'s own rolling CAGR — varies by period, matching the same period-matched-average method as the comparative index` : pct(state.fdRate)+' (entered manually)'} · Client Expected: ${pct(state.expRate)}.`;
}

export function renderSummaryTable(){
  const ddByName = state.results.drawdowns;
  // Only VISIBLE groups participate at all — no placeholder columns, so header and body
  // column counts are always structurally identical (this is what fixed the misalignment).
  const layout = summaryLayout({ visibleOnly: true });
  const visibleGroups = layout.groups;
  const flatCols = [];
  visibleGroups.forEach(g=>g.cols.forEach(c=>flatCols.push(c)));

  const groupHeaderHtml = visibleGroups.map(g=>
    `<th colspan="${g.cols.length}" class="summary-group-th">${escapeHtml(g.group)}</th>`
  ).join('');
  const metricHeaderHtml = visibleGroups.map(g=>
    g.cols.map((col,ci)=>{
      const label = resolveColLabel(col);
      const arrow = sortArrow(summarySort, col.key);
      const isLast = ci===g.cols.length-1;
      return `<th class="summary-metric-th sortable-th${isLast?' group-boundary':' metric-divider'}" data-key="${col.key}">${escapeHtml(label)}${arrow} <span class="help-icon" tabindex="0" data-help="${escapeHtml(col.help)}">ⓘ</span></th>`;
    }).join('')
  ).join('');

  const bodyHtml = layout.periods.map(({ label: periodLabelText, nObs, note: periodNote, rows: sorted })=>{
    const groupRow = `<tr class="summary-period-row"><td colspan="${flatCols.length+1}">${escapeHtml(periodLabelText)} — n = ${num(nObs,0)} observations${escapeHtml(periodNote)}</td></tr>`;
    const rows = sorted.map(r=>{
      const cells = visibleGroups.map(g=>g.cols.map((col,ci)=>{
        const isLast = ci===g.cols.length-1;
        return `<td class="${isLast?'group-boundary':'metric-divider'}">${fmtMetricCell(col, {entry:r, dd:ddByName[r.name]})}</td>`;
      }).join('')).join('');
      return `<tr><td class="summary-idx-label"><span style="color:${colorOf[r.name]}">●</span> ${escapeHtml(r.name)}</td>${cells}</tr>`;
    }).join('');
    return groupRow + rows;
  }).join('');

  return `<div class="table-wrap" id="summary-table-wrap" style="max-height:640px;">
    <table class="data summary-table">
      <thead>
        <tr><th class="summary-corner" rowspan="2">Index</th>${groupHeaderHtml}</tr>
        <tr>${metricHeaderHtml}</tr>
      </thead>
      <tbody>${bodyHtml}</tbody>
    </table>
  </div>`;
}
export function renderGroupCheckboxes(){
  const groups = getMetricGroups();
  return `<div class="columns-popover-list">` + groups.map(g=>{
    const checked = summaryGroupVisible[g.group] !== false;
    return `<label class="group-check-row"><input type="checkbox" class="summary-group-check" data-group="${escapeHtml(g.group)}" ${checked?'checked':''}> ${escapeHtml(g.group)}</label>`;
  }).join('') + `</div>`;
}
export function wireSummaryTableEvents(){
  document.querySelectorAll('.summary-group-check').forEach(cb=>{
    cb.onchange = ()=>{
      summaryGroupVisible[cb.dataset.group] = cb.checked;
      summaryColumnsPanelOpen = true;
      renderSummaryTab();
    };
  });
  document.querySelectorAll('.summary-metric-th.sortable-th').forEach(th=>{
    th.onclick = (e)=>{
      if(e.target.closest('.help-icon')) return;
      summarySort = toggleSort(summarySort, th.dataset.key);
      renderSummaryTab();
    };
  });
}

let summaryColumnsPanelOpen = false;

// Responsive column width: target ~7 metric columns fully visible before the table's existing
// overflow-x:auto scroll kicks in for the rest, filling whatever space is actually available
// rather than each column being a fixed narrow 150px. Recomputed on every render (initial load,
// sort click, group show/hide) and on window resize — a cheap DOM-read + one CSS-var write, not
// a re-render, so there's no render-loop risk.
const SUMMARY_TARGET_VISIBLE_COLS = 7;
const SUMMARY_PINNED_WIDTH = 190; // fallback; the real width is read from .summary-corner (narrower on phones, see style.css)
const SUMMARY_MIN_COL_WIDTH = 110; // floor so wrapped 2-line labels stay legible
const SUMMARY_MIN_COL_WIDTH_PHONE = 92;
function recomputeSummaryColWidth(){
  const wrap = document.getElementById('summary-table-wrap');
  if(!wrap) return; // not mounted / not the active tab — harmless no-op
  const metricColCount = wrap.querySelectorAll('.summary-metric-th').length;
  if(!metricColCount) return;
  const pinned = wrap.querySelector('.summary-corner')?.offsetWidth || SUMMARY_PINNED_WIDTH;
  const available = wrap.clientWidth - pinned;
  const divisor = Math.min(SUMMARY_TARGET_VISIBLE_COLS, metricColCount); // fewer than 7 columns stretch to fill, not squeeze
  const minW = window.innerWidth <= 560 ? SUMMARY_MIN_COL_WIDTH_PHONE : SUMMARY_MIN_COL_WIDTH;
  const colWidth = Math.max(minW, Math.floor(available/divisor));
  wrap.style.setProperty('--summary-col-w', colWidth+'px');
}
let summaryResizeTimer = null;
window.addEventListener('resize', ()=>{
  clearTimeout(summaryResizeTimer);
  summaryResizeTimer = setTimeout(recomputeSummaryColWidth, 120);
});

export function renderSummaryTab(){
  const el = document.getElementById('tab-summary');
  const groups = getMetricGroups();
  const visibleCount = groups.filter(g=>summaryGroupVisible[g.group]!==false).length;
  el.innerHTML = `
    <div class="card">
      <h3>Analysis table</h3>
      <div class="sub">${escapeHtml(summarySubtitle())} Rows are grouped by rolling period; click any column header to sort within each period group.</div>
      <div class="controls-row" style="position:relative;">
        <button class="btn ghost small" id="summary-columns-btn">☰ Columns (${visibleCount}/${groups.length}) ▾</button>
        <button class="btn ghost small" id="summary-excel-btn" title="Download this table as Excel: the column groups shown, in the current sort order">⬇ Excel</button>
        <div id="summary-columns-panel" class="columns-popover hidden">
          <div class="columns-popover-actions">
            <button class="btn ghost small" id="summary-show-all">Show all</button>
            <button class="btn ghost small" id="summary-hide-all">Hide all</button>
          </div>
          ${renderGroupCheckboxes()}
        </div>
      </div>
      ${renderSummaryTable()}
    </div>`;
  wireSummaryTableEvents();
  const panel = document.getElementById('summary-columns-panel');
  if(summaryColumnsPanelOpen) panel.classList.remove('hidden');
  document.getElementById('summary-columns-btn').onclick = (e)=>{
    e.stopPropagation();
    panel.classList.toggle('hidden');
    summaryColumnsPanelOpen = !panel.classList.contains('hidden');
  };
  panel.onclick = (e)=>e.stopPropagation();
  document.getElementById('summary-excel-btn').onclick = downloadSummaryExcel;
  document.addEventListener('click', function closePanel(){ panel.classList.add('hidden'); summaryColumnsPanelOpen=false; }, {once:false});
  document.getElementById('summary-show-all').onclick = ()=>{ summaryGroupVisible = {}; summaryColumnsPanelOpen=true; renderSummaryTab(); };
  document.getElementById('summary-hide-all').onclick = ()=>{
    getMetricGroups().forEach(g=>summaryGroupVisible[g.group]=false);
    summaryColumnsPanelOpen=true;
    renderSummaryTab();
  };
  recomputeSummaryColWidth();
}
