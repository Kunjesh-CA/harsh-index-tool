// Entry point: loads the embedded data, applies the default setup (the 4 series
// plus an equal-weight combo, 10/5/3/1-year periods, the default date window trimmed to the data,
// Nifty 50 TRI as comparator) and opens straight on the Summary tab.
import './style.css'
import { Chart, registerables } from 'chart.js'
import zoomPlugin from 'chartjs-plugin-zoom'

import { state, combos, INDEX_NAMES, reassignAllColors, setDataSourceLabel, applyCommonPeriods } from './state/store'
import { defaultPeriods } from './engine/dates'
import { buildComboSeries } from './engine/series'
import { parseCSVData } from './data/parse'

import './ui/shared/help-tooltip'
import { renderSelectedChips, renderIdxGrid, renderPeriodBlocks, updateRangeAvailability, renderCompNegSelectors, renderSavedCombos } from './ui/setup/setup-wizard'
import { renderDataSourceStatus, runAnalysis, switchTab, renderAllTabs } from './ui/shared/app-shell'
import { initTheme, toggleTheme, getTheme, setThemeChangeHandler } from './ui/shared/theme'
import { downloadAllData, downloadNavDump } from './ui/shared/export-data'
import { initRotateHint } from './ui/shared/rotate-hint'
import { scheduleReviewPopup } from './ui/shared/review-popup'
import { initHeaderShare } from './ui/shared/header-share'

Chart.register(...registerables, zoomPlugin)

/** Name of the default combination built from every embedded series at equal weight. */
export const DEFAULT_COMBO_NAME = 'Equal Weight Combo (4 × 25%)'

function applyDefaultSetup(){
  const weights: Record<string, number> = {}
  INDEX_NAMES.forEach(n => { weights[n] = 1 / INDEX_NAMES.length })
  combos[DEFAULT_COMBO_NAME] = { weights, series: buildComboSeries(weights) }
  reassignAllColors()
  state.selectedIndices = new Set([...INDEX_NAMES, DEFAULT_COMBO_NAME])
  state.periods = {}
  applyCommonPeriods(defaultPeriods().reverse()) // 10Y, 5Y, 3Y, 1Y: longest first, as the Summary shows them
}

function renderSetup(){
  renderDataSourceStatus()
  renderSavedCombos()
  renderSelectedChips()
  renderIdxGrid()
  renderPeriodBlocks()
  renderCompNegSelectors()
  updateRangeAvailability()
}

document.addEventListener('DOMContentLoaded', ()=>{
  initTheme();
  // Two toggles: the page header, and the setup screen (its overlay covers the header).
  const themeButtons = document.querySelectorAll<HTMLButtonElement>('.theme-toggle');
  const showThemeIcon = ()=>themeButtons.forEach(b=>{ b.textContent = getTheme()==='dark' ? '🌙' : '☀️'; });
  showThemeIcon();
  setThemeChangeHandler(()=>{
    if(!document.getElementById('dashboard')!.classList.contains('active')) return;
    renderAllTabs();
    const activeTab = document.querySelector<HTMLButtonElement>('.tab-btn.active')?.dataset.tab;
    if(activeTab) switchTab(activeTab);
  });
  themeButtons.forEach(b=>b.addEventListener('click', ()=>{ toggleTheme(); showThemeIcon(); }));

  parseCSVData(document.getElementById('csv-data')!.textContent!);
  setDataSourceLabel(`Embedded data: ${INDEX_NAMES.join(', ')}`);
  applyDefaultSetup();
  renderSetup();

  document.getElementById('run-analysis')!.addEventListener('click', runAnalysis);
  document.getElementById('reopen-setup')!.addEventListener('click', ()=>{
    document.getElementById('setup-modal')!.style.display='flex';
  });
  document.getElementById('cancel-setup')!.addEventListener('click', ()=>{
    document.getElementById('setup-error')!.textContent='';
    document.getElementById('setup-modal')!.style.display='none';
  });
  document.getElementById('download-data-btn')!.addEventListener('click', downloadAllData);
  document.getElementById('nav-dump-btn')!.addEventListener('click', downloadNavDump);
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab!));
  document.getElementById('idx-deselect-all')!.addEventListener('click', ()=>{
    if(state.selectedIndices.size===0) return;
    state.selectedIndices = new Set(); state.periods = {};
    renderSetup();
  });

  // Land directly on the Summary tab with the default analysis.
  runAnalysis();
  switchTab('summary');

  initRotateHint();
  initHeaderShare();
  scheduleReviewPopup();
});
