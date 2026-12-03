// @ts-nocheck
// Cross-tab orchestration: data-reload refresh, the Run Analysis pipeline,
// tab switching, and the compute-everything pass. main.ts current lines
// 81-98, 131-242 — the top of the UI dependency graph, extracted last
// since it's the one module that legitimately needs every tab.
import { state, dataSourceLabel, getCommonPeriods } from '../../state/store'
import { escapeHtml } from '../../engine/format'
import { findNearestIndex } from '../../engine/dates'
import { computeIndexCagrOverRange } from '../../engine/series'
import { computeRollingWindows } from '../../engine/rolling-engine'
import { computeDrawdown } from '../../engine/drawdown-engine'
import { buildResultEntry } from '../../engine/stats-engine'
import { renderSelectedChips, renderIdxGrid, renderPeriodBlocks, updateRangeAvailability, renderCompNegSelectors } from '../setup/setup-wizard'
import { resetEpisodeRollingCache } from '../tabs/drawdown-tab'
import { renderRollingTab } from '../tabs/rolling-tab'
import { renderDrawdownTab } from '../tabs/drawdown-tab'
import { renderSummaryTab } from '../tabs/summary-tab'
import { renderSourceInfoTab } from '../tabs/source-info-tab'

export function afterNewDataLoaded(){
  renderDataSourceStatus();
  renderSelectedChips();
  renderIdxGrid();
  renderPeriodBlocks();
  renderCompNegSelectors();
  updateRangeAvailability();
}
export function renderDataSourceStatus(){
  document.getElementById('datasource-status').innerHTML =
    `<span>● ${escapeHtml(dataSourceLabel)}</span>`;
  document.getElementById('datasource-note').textContent = '';
}

export function runAnalysis(){
  const errEl = document.getElementById('setup-error');
  errEl.textContent='';
  if(state.selectedIndices.size===0){ errEl.textContent='Select at least one index.'; return; }
  if(getCommonPeriods().length===0){ errEl.textContent='Add at least one rolling-return period.'; return; }
  const fromTs = Date.parse(document.getElementById('range-from').value);
  const toTs = Date.parse(document.getElementById('range-to').value);
  if(!(fromTs<toTs)){ errEl.textContent='"From" date must be before "To" date.'; return; }
  state.rangeFromIdx = findNearestIndex(fromTs);
  state.rangeToIdx = findNearestIndex(toTs);
  state.compIndex = document.getElementById('comp-index').value;
  state.negIndex = document.getElementById('neg-index').value;

  const fdIndexName = document.getElementById('fd-rate-index').value;
  if(fdIndexName){
    const result = computeIndexCagrOverRange(fdIndexName, state.rangeFromIdx, state.rangeToIdx);
    if(!result){ errEl.textContent = `"${fdIndexName}" has no usable data in your selected date range — pick another index or switch back to manual entry for Client FD return.`; return; }
    state.fdRate = result.cagr; // fallback only — computeAnalysisStats resolves the real, period-matched value per column
    state.fdIndexName = fdIndexName;
    state.fdSourceLabel = `${fdIndexName}'s own rolling CAGR, matched to each column's period`;
  } else {
    state.fdRate = +document.getElementById('fd-rate').value/100;
    state.fdIndexName = '';
    state.fdSourceLabel = 'entered manually';
  }
  state.expRate = +document.getElementById('exp-rate').value/100;
  state.investmentAmount = +document.getElementById('investment-amount').value || 100000;

  computeAllResults();
  document.getElementById('setup-modal').style.display='none';
  document.getElementById('dashboard').classList.add('active');
  renderAllTabs();
}

/* =========================================================================
   COMPUTE
   ========================================================================= */
export function computeAllResults(){
  resetEpisodeRollingCache();
  const res = { byIndexPeriod: [], drawdowns:{} };
  state.selectedIndices.forEach(name=>{
    state.periods[name].forEach(p=>{
      const windows = computeRollingWindows(name, p.n, p.unit, state.rangeFromIdx, state.rangeToIdx);
      res.byIndexPeriod.push(buildResultEntry(name, p.n, p.unit, windows));
    });
    if(!res.drawdowns[name]) res.drawdowns[name] = computeDrawdown(name, state.rangeFromIdx, state.rangeToIdx);
  });
  state.results = res;
}

// Tabs render lazily: the Rolling and Drawdown tabs build thousands of table rows and large
// charts, so rendering all of them up front made the first screen slow on phones. A tab is
// (re)rendered the first time it is shown after each analysis run or theme change.
const TAB_RENDERERS = {
  summary: renderSummaryTab,
  drawdown: renderDrawdownTab,
  rolling: renderRollingTab,
  sourceinfo: renderSourceInfoTab,
};
const staleTabs = new Set();

function renderTabIfStale(tab){
  if(!staleTabs.has(tab)) return;
  staleTabs.delete(tab);
  const el = document.getElementById('tab-'+tab);
  if(tab==='summary' || tab==='sourceinfo'){ TAB_RENDERERS[tab](); return; } // fast: render now
  // Slow tabs: show a message first so the tap gets instant feedback, then render.
  el.innerHTML = '<div class="card"><div class="sub" style="margin:0;">Loading…</div></div>';
  requestAnimationFrame(()=>setTimeout(()=>{
    if(staleTabs.has(tab)) return; // invalidated again meanwhile; the next switch renders it
    TAB_RENDERERS[tab]();
  }, 0));
}

export function switchTab(tab){
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('active', b.dataset.tab===tab));
  document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('tab-'+tab).classList.add('active');
  renderTabIfStale(tab);
}

/** Marks every tab for re-render and renders the one currently shown. */
export function renderAllTabs(){
  Object.keys(TAB_RENDERERS).forEach(t=>staleTabs.add(t));
  const active = document.querySelector('.tab-btn.active')?.dataset.tab || 'summary';
  renderTabIfStale(active);
}
