// @ts-nocheck
// Full multi-sheet workbook export, trimmed to the 4 sheets that matter and
// rebuilt to mirror their on-screen tab exactly (including ₹ absolute-value
// columns, added as separate numeric columns so Excel can sum/average them).
import * as XLSX from 'xlsx-js-style'
import { DB, state, dataSourceLabel, combos, CATALOGUE } from '../../state/store'
import { fmtDateShort, fmtYMD } from '../../engine/dates'
import { buildSummarySheet } from './summary-excel'
import { navDump } from '../../engine/nav-dump'
import { getSeries, seriesValidBounds } from '../../engine/series'
import { computeForwardRollingReturn, avgRollingReturnForRange } from '../tabs/drawdown-tab'

const INR_FMT = '"₹"#,##0';

function applyInrFormat(ws, colIndexes, rowCount){
  for(let r=1;r<rowCount;r++){
    colIndexes.forEach(c=>{
      const ref = XLSX.utils.encode_cell({r,c});
      const cell = ws[ref];
      if(cell && cell.t==='n') cell.z = INR_FMT;
    });
  }
}

export function downloadAllData(){
  const wb = XLSX.utils.book_new();

  // 1. Drawdown episodes — one block per selected index, unfiltered (not limited to the
  // on-screen depth threshold), mirroring DD_EP_COLS from drawdown-tab.ts plus a ₹ column
  // right after each % column that shows one on screen.
  const ddEpAoa = [
    ['Index','Peak date','Trough date','Trough DD','Trough DD (₹)','Recovery date','Fall duration','Gain duration',
     '5Y return from peak','5Y return from peak (₹)','5Y avg rolling return','10Y return from peak','10Y return from peak (₹)','10Y avg rolling return','Duration (trading days)']
  ];
  const ddInrCols = [4, 9, 12];
  Object.keys(state.results.drawdowns).forEach(name=>{
    const avg5y = avgRollingReturnForRange(name, 5);
    const avg10y = avgRollingReturnForRange(name, 10);
    state.results.drawdowns[name].episodes.forEach(e=>{
      const fwd5y = computeForwardRollingReturn(name, e.peakIdx, 5);
      const fwd10y = computeForwardRollingReturn(name, e.peakIdx, 10);
      const okFwd5y = fwd5y!==null && fwd5y!==undefined && !isNaN(fwd5y);
      const okFwd10y = fwd10y!==null && fwd10y!==undefined && !isNaN(fwd10y);
      const okAvg5y = avg5y!==null && avg5y!==undefined && !isNaN(avg5y);
      const okAvg10y = avg10y!==null && avg10y!==undefined && !isNaN(avg10y);
      ddEpAoa.push([
        name,
        fmtDateShort(e.peakDate),
        fmtDateShort(e.troughDate),
        e.troughDD,
        state.investmentAmount*(1+e.troughDD),
        e.recoveryDate ? fmtDateShort(e.recoveryDate) : 'Ongoing',
        fmtYMD(e.peakDate, e.troughDate),
        e.recoveryDate ? fmtYMD(e.troughDate, e.recoveryDate) : '—',
        okFwd5y ? fwd5y : '',
        okFwd5y ? state.investmentAmount*Math.pow(1+fwd5y, 5) : '',
        okAvg5y ? avg5y : '',
        okFwd10y ? fwd10y : '',
        okFwd10y ? state.investmentAmount*Math.pow(1+fwd10y, 10) : '',
        okAvg10y ? avg10y : '',
        e.recoveryIdx ? e.recoveryIdx-e.peakIdx : ''
      ]);
    });
  });
  const wsDD = XLSX.utils.aoa_to_sheet(ddEpAoa);
  applyInrFormat(wsDD, ddInrCols, ddEpAoa.length);
  wsDD['!cols'] = [{wch:22},{wch:12},{wch:12},{wch:10},{wch:14},{wch:12},{wch:12},{wch:12},{wch:14},{wch:16},{wch:16},{wch:14},{wch:16},{wch:16},{wch:14}];
  XLSX.utils.book_append_sheet(wb, wsDD, 'Drawdown Episodes');

  // 2. Analysis summary — the Summary tab's table, styled like the screen, every metric group
  // (see summary-excel.ts; the card's own "⬇ Excel" exports just the visible groups).
  XLSX.utils.book_append_sheet(wb, buildSummarySheet({ visibleOnly: false }), 'Analysis Summary');

  // 3. Formulae notes — plain-English + step formulas, for your own reference
  const formulaeRows = [
    {Metric:'Absolute return', Formula:'(End value ÷ Start value) − 1', Notes:'Total return over the whole window, not annualised.'},
    {Metric:'CAGR', Formula:'(End value ÷ Start value) ^ (1 ÷ years in window) − 1', Notes:'Annualises the absolute return so windows of different lengths are comparable.'},
    {Metric:'Risk-adjusted return (Sharpe vs FD)', Formula:'(Average CAGR − Effective FD rate) ÷ Std deviation of CAGR', Notes:'Extra return earned per unit of volatility, above the FD benchmark. See "Effective FD rate" note below for how that rate is resolved.'},
    {Metric:'Effective FD rate (per column)', Formula:'Typed manually: the same fixed % everywhere. From an index: AVERAGE(that index\'s own rolling CAGR at THIS column\'s period)', Notes:'Matches the Step 4 Comparative Index\'s own method exactly — period-matched average, not a single whole-range number. This means the effective FD rate can differ across columns even when they share the same underlying FD index, if their periods differ.'},
    {Metric:'', Formula:'', Notes:''},
    {Metric:'--- Downside deviation vs comparative ---', Formula:'', Notes:'This is ONE number describing the index relative to its comparative index — not two separate numbers computed independently.'},
    {Metric:'Step 1 — Average comparative return (fixed target/MAR)', Formula:'AvgCompCAGR = (1/N) × Σ CAGR_comparative(i)  for i = 1..N', Notes:'One single number: the comparative index\'s own average CAGR across every rolling window in range. This is the fixed benchmark every window is measured against — NOT the comparative\'s return in that specific window.'},
    {Metric:'Step 2 — Excess return per window', Formula:'Excess(i) = CAGR_index(i) − AvgCompCAGR', Notes:'Each window\'s INDEX return, less the single AvgCompCAGR from Step 1 (the same number subtracted in every window).'},
    {Metric:'Step 3 — Downside deviation', Formula:'sqrt( (1/N) × Σ [ MIN(0, Excess(i)) ]² )  for i = 1..N', Notes:'Only windows where Excess(i) is negative (index fell below the comparative\'s average) contribute a non-zero term. Windows at or above that average contribute 0.'},
    {Metric:'Step 4 — Sortino ratio vs comparative', Formula:'Average(Excess(i)) ÷ Downside deviation (from Step 3)', Notes:'Average(Excess(i)) = Average(CAGR_index) − AvgCompCAGR, i.e. how far the index\'s own average return sits above/below the comparative\'s average return.'},
    {Metric:'How to read it', Formula:'', Notes:'Downside deviation: higher = the index has occasionally landed well below the comparative\'s typical (average) return. Sortino: above 0 means the index\'s average return beats the comparative\'s average return; higher = it does so consistently rather than relying on rare large wins to offset frequent shortfalls below that average.'},
    {Metric:'Worked example (3 windows)', Formula:'', Notes:'If comparative CAGR = [8%, 6%, 7%], AvgCompCAGR = 7%. If index CAGR = [10%, 2%, 9%], Excess = [10−7, 2−7, 9−7] = [+3%, −5%, +2%]. Downside deviation = sqrt[(0² + (−5)² + 0²)/3] = sqrt(25/3) = 2.89%. Average Excess = (3−5+2)/3 = 0%. Sortino = 0% ÷ 2.89% = 0.00 (index matches the comparative\'s average on net, with one meaningful shortfall window offset by two wins).'},
    {Metric:'', Formula:'', Notes:''},
    {Metric:'--- Downside deviation vs comparative (actual returns) ---', Formula:'', Notes:'A variant of the metric above: instead of a single fixed target (the comparative\'s average), each window is compared against the comparative\'s OWN return in that exact same window.'},
    {Metric:'Step 1 — Excess return per window (window-matched)', Formula:'Excess(i) = CAGR_index(i) − CAGR_comparative(i)', Notes:'Each window\'s INDEX return, less the comparative\'s return in that SAME window — a different number for every window, unlike Step 1/2 of the average-based version above.'},
    {Metric:'Step 2 — Downside deviation', Formula:'sqrt( (1/N) × Σ [ MIN(0, Excess(i)) ]² )  for i = 1..N', Notes:'Only windows where the index fell short of the comparative in that specific window contribute a non-zero term.'},
    {Metric:'How to read it', Formula:'', Notes:'Higher = the index has occasionally landed well below the comparative in the very same period, as opposed to below the comparative\'s long-run average.'},
    {Metric:'Worked example (3 windows)', Formula:'', Notes:'If comparative CAGR = [8%, 6%, 7%] and index CAGR = [10%, 2%, 9%], Excess = [10−8, 2−6, 9−7] = [+2%, −4%, +2%]. Downside deviation = sqrt[(0² + (−4)² + 0²)/3] = sqrt(16/3) = 2.31% — a different result from the average-based 2.89% above, because window 1\'s comparator (8%) here is above its own overall average (7%), shrinking that window\'s shortfall relative to the fixed-target version.'},
    {Metric:'', Formula:'', Notes:''},
    {Metric:'--- Correlation vs comparative ---', Formula:'', Notes:'Pearson correlation coefficient (matches Excel\'s CORREL function) between the index\'s rolling-window CAGR returns and the comparative\'s CAGR return in that same window.'},
    {Metric:'Correlation vs comparative', Formula:'CORREL(index CAGR per window, comparative CAGR per window) = Covariance(index, comparative) ÷ (StdDev(index) × StdDev(comparative))', Notes:'Uses population covariance/std dev (same convention as the other matrix stats in this sheet). Ranges −1 to +1. Near +1 means the two move together window-for-window; near −1 means they move oppositely; near 0 means little linear relationship.'},
    {Metric:'', Formula:'', Notes:''},
    {Metric:'--- Other matrix metrics ---', Formula:'', Notes:''},
    {Metric:'Downside deviation (general)', Formula:'sqrt( (1/N) × Σ [MIN(0, r(i) − target)]² )', Notes:'Standard definition, shown above for context — used here with the comparative index\'s AVERAGE return as the fixed "target".'},
    {Metric:'Diff (outperform/underperform) — count & %', Formula:'COUNT/COUNTIF over Excess(i) > 0 (or < 0), divided by N', Notes:'"Avg magnitude" = AVERAGEIF over just the positive (or just the negative) Excess(i) values.'},
    {Metric:'Stress sample', Formula:'Windows where Absolute return of the Negative-Return Comparator (Step 5) < 0', Notes:'Out/underperform counts and averages within this sample compare the INDEX against that same Negative-Return Comparator (not the Step-4 Comparative Index).'},
    {Metric:'Max drawdown', Formula:'MIN over all days of ( Value(t) ÷ RunningHigh(t) − 1 )', Notes:'RunningHigh(t) = running maximum of Value up to day t.'}
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formulaeRows), 'Formulae Notes');

  // 4. Setup used, for reference
  const setupRows = [
    {Setting:'Date range from', Value:fmtDateShort(DB.dates[state.rangeFromIdx])},
    {Setting:'Date range to', Value:fmtDateShort(DB.dates[state.rangeToIdx])},
    {Setting:'Comparative index', Value:state.compIndex},
    {Setting:'Negative-return comparator', Value:state.negIndex},
    {Setting:'Client FD rate', Value:state.fdRate},
    {Setting:'Client FD rate source', Value:state.fdSourceLabel||'entered manually'},
    {Setting:'Client Expected return', Value:state.expRate},
    {Setting:'Data source', Value:dataSourceLabel},
    {Setting:'Investment amount', Value:state.investmentAmount},
    {Setting:'Selected indices', Value:[...state.selectedIndices].join(', ')},
    ...[...state.selectedIndices].map(name=>({
      Setting:`Periods — ${name}`,
      Value:(state.periods[name]||[]).map(p=>`${p.n} ${p.unit}`).join(', ')
    }))
  ];
  const wsSetup = XLSX.utils.json_to_sheet(setupRows);
  const invAmtRowIdx = setupRows.findIndex(r=>r.Setting==='Investment amount');
  if(invAmtRowIdx>=0){
    const ref = XLSX.utils.encode_cell({r:invAmtRowIdx+1, c:1}); // +1 to skip the header row
    if(wsSetup[ref]) wsSetup[ref].z = INR_FMT;
  }
  XLSX.utils.book_append_sheet(wb, wsSetup, 'Setup Used');

  const stamp = new Date().toISOString().slice(0,10);
  XLSX.writeFile(wb, `HarshRoongta_IndexResearch_Analysis_${stamp}.xlsx`);
}

/** Setup screen's "⬇ NAV data": the full history of every series selected for analysis
 * (indices and combinations), one column each, plus a sheet describing them. */
export function downloadNavDump(){
  const names = [...state.selectedIndices];
  if(names.length===0) return;
  const dump = navDump(names, DB.dates, getSeries);
  const head = { font:{bold:true, color:{rgb:'1E1C16'}}, fill:{fgColor:{rgb:'E9E5DA'}}, alignment:{horizontal:'center', vertical:'center', wrapText:true} };
  const ws = XLSX.utils.aoa_to_sheet([dump.header, ...dump.rows]);
  dump.header.forEach((_,c)=>{ const cell = ws[XLSX.utils.encode_cell({r:0,c})]; if(cell) cell.s = head; });
  for(let r=1;r<=dump.rows.length;r++){
    for(let c=0;c<dump.header.length;c++){
      const cell = ws[XLSX.utils.encode_cell({r,c})];
      if(cell && cell.t==='n') cell.z = c===0 ? 'dd-mmm-yyyy' : '#,##0.0000';
    }
  }
  ws['!cols'] = [{wch:13}, ...names.map(n=>({wch:Math.min(40, Math.max(14, n.length+2))}))];
  ws['!rows'] = [{hpt:45}];

  const kind = (n)=>combos[n] ? 'Combination' : 'Index / fund';
  const info = [['Series','Kind','Category','First date','Last date','Values']];
  names.forEach(n=>{
    const b = seriesValidBounds(n);
    const has = b.first>=0;
    let count = 0; const s = getSeries(n); for(let i=0;i<s.length;i++) if(!isNaN(s[i])) count++;
    info.push([n, kind(n), CATALOGUE[n]?.category || '', has ? fmtDateShort(DB.dates[b.first]) : '—', has ? fmtDateShort(DB.dates[b.last]) : '—', count]);
  });
  info.push([], ['Data source', dataSourceLabel], ['Downloaded', new Date().toLocaleString()]);
  const wsInfo = XLSX.utils.aoa_to_sheet(info);
  for(let c=0;c<6;c++){ const cell = wsInfo[XLSX.utils.encode_cell({r:0,c})]; if(cell) cell.s = head; }
  wsInfo['!cols'] = [{wch:44},{wch:14},{wch:24},{wch:12},{wch:12},{wch:9}];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'NAV data');
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Series info');
  XLSX.writeFile(wb, `HarshRoongta_IndexResearch_NAV_${new Date().toISOString().slice(0,10)}.xlsx`);
}
