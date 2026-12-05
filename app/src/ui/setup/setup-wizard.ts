// @ts-nocheck
// Setup wizard: index selection, combo builder, period blocks, date range,
// FD-rate/comparator selectors.
import { DB, INDEX_NAMES, colorOf, combos, reassignAllColors, state, getCommonPeriods, applyCommonPeriods } from '../../state/store'
import { escapeHtml, pct } from '../../engine/format'
import { isoDate, fmtDateShort, periodLabel, defaultPeriods, findNearestIndex } from '../../engine/dates'
import { allSeriesNames, seriesValidBounds, buildComboSeries, computeIndexCagrOverRange } from '../../engine/series'

function selectForAnalysis(name){
  if(state.selectedIndices.has(name)) return;
  const common = getCommonPeriods();
  state.selectedIndices.add(name);
  state.periods[name] = (common.length ? common : defaultPeriods()).map(p=>({...p}));
}

export function renderSelectedChips(){
  const wrap = document.getElementById('idx-selected-chips');
  if(!wrap) return;
  const deselectAll = document.getElementById('idx-deselect-all');
  if(deselectAll) deselectAll.disabled = state.selectedIndices.size===0;
  const navDumpBtn = document.getElementById('nav-dump-btn');
  if(navDumpBtn) navDumpBtn.disabled = state.selectedIndices.size===0;
  if(state.selectedIndices.size===0){ wrap.innerHTML = '<span class="range-note">No indices selected yet — tick some below.</span>'; return; }
  wrap.innerHTML = [...state.selectedIndices].map(name=>
    `<span class="chip"><span style="color:${colorOf[name]}">●</span> ${escapeHtml(name)} <button data-name="${escapeHtml(name)}" class="rm-selected-idx">✕</button></span>`
  ).join('');
  wrap.querySelectorAll('.rm-selected-idx').forEach(b=>b.onclick=()=>{
    const nm = b.dataset.name;
    state.selectedIndices.delete(nm); delete state.periods[nm];
    renderSelectedChips(); renderIdxGrid(); renderPeriodBlocks(); renderCompNegSelectors(); updateRangeAvailability();
    if(combos[nm]) renderSavedCombos(); // keep its Analyse tick in step
  });
}

export function renderIdxGrid(){
  const grid = document.getElementById('idx-grid');
  grid.innerHTML='';
  allSeriesNames().forEach(name=>{
    const div = document.createElement('label');
    div.className = 'idx-check' + (state.selectedIndices.has(name)?' checked':'');
    const color = colorOf[name] || '#999';
    const kind = combos[name] ? '<span class="cat-badge">Combo</span>' : '';
    div.innerHTML = `<input type="checkbox" ${state.selectedIndices.has(name)?'checked':''}> <span class="swatch" style="background:${color}"></span> ${escapeHtml(name)} ${kind}`;
    div.querySelector('input').onchange = ()=>{
      if(state.selectedIndices.has(name)){ state.selectedIndices.delete(name); delete state.periods[name]; }
      else selectForAnalysis(name);
      renderSelectedChips(); renderIdxGrid(); renderPeriodBlocks(); renderCompNegSelectors(); updateRangeAvailability();
      if(combos[name]) renderSavedCombos();
    };
    grid.appendChild(div);
  });
}

export let comboRowsState = [];
// Set by a combo's "Edit" button (see renderSavedCombos) to the combo's current name; cleared
// on save or on opening the builder fresh via "+ Add combo" — lets save-combo tell an in-place
// edit (same name, overwrite) from a rename (old name removed) from a genuinely new combo.
let editingComboName = null;
export function renderComboRows(){
  const wrap = document.getElementById('combo-rows');
  wrap.innerHTML='';
  comboRowsState.forEach((row,i)=>{
    const div = document.createElement('div');
    div.className='combo-row';
    const opts = INDEX_NAMES.map(n=>`<option value="${n}" ${row.name===n?'selected':''}>${n}</option>`).join('');
    div.innerHTML = `<select data-i="${i}" class="combo-idx-sel">${opts}</select>
      <input type="number" class="combo-w-input" data-i="${i}" value="${row.weight}" min="0" max="100" step="1">
      <button class="btn ghost small combo-del" data-i="${i}">✕</button>`;
    wrap.appendChild(div);
  });
  wrap.querySelectorAll('.combo-idx-sel').forEach(el=>el.onchange=(e)=>{ comboRowsState[+e.target.dataset.i].name=e.target.value; });
  wrap.querySelectorAll('.combo-w-input').forEach(el=>el.oninput=(e)=>{ comboRowsState[+e.target.dataset.i].weight=+e.target.value; updateComboWeightNote(); });
  wrap.querySelectorAll('.combo-del').forEach(el=>el.onclick=(e)=>{ comboRowsState.splice(+e.target.dataset.i,1); renderComboRows(); updateComboWeightNote(); });
  updateComboWeightNote();
}
export function updateComboWeightNote(){
  const total = comboRowsState.reduce((a,r)=>a+(r.weight||0),0);
  const note = document.getElementById('combo-weight-note');
  note.textContent = `Total weight: ${total}% ${total===100?'✓':'— must equal 100%'}`;
  note.className = 'weight-warn ' + (total===100?'ok':'bad');
}
document.addEventListener('DOMContentLoaded', ()=>{
  document.getElementById('toggle-combo-builder').onclick = ()=>{
    const el = document.getElementById('combo-builder');
    const wasHidden = el.classList.contains('hidden');
    el.classList.toggle('hidden');
    if(wasHidden){ // opening via this button = starting a fresh add, not continuing an Edit click
      editingComboName = null;
      document.getElementById('combo-name').value = '';
      comboRowsState=[{name:INDEX_NAMES[0],weight:60},{name:INDEX_NAMES[Math.min(1,INDEX_NAMES.length-1)],weight:40}];
      renderComboRows();
    }
  };
  document.getElementById('add-combo-row').onclick = ()=>{
    comboRowsState.push({name:INDEX_NAMES[0], weight:0});
    renderComboRows();
  };
  document.getElementById('save-combo').onclick = ()=>{
    const total = comboRowsState.reduce((a,r)=>a+(r.weight||0),0);
    if(total!==100){ alert('Weights must total exactly 100% before saving.'); return; }
    const name = document.getElementById('combo-name').value.trim() || `Combo ${Object.keys(combos).length+1}`;
    const weights = {};
    comboRowsState.forEach(r=>{ weights[r.name] = (weights[r.name]||0) + r.weight/100; });
    if(editingComboName && editingComboName!==name){
      // Renamed mid-edit: drop the old entry and carry its selection/periods over to the new name,
      // rather than leaving a dangling reference to a now-deleted combo in state.selectedIndices.
      delete combos[editingComboName];
      if(state.selectedIndices.has(editingComboName)){
        state.selectedIndices.delete(editingComboName);
        state.selectedIndices.add(name);
        if(state.periods[editingComboName]){ state.periods[name]=state.periods[editingComboName]; delete state.periods[editingComboName]; }
      }
    }
    const isNew = !editingComboName && !combos[name];
    combos[name] = { weights, series: buildComboSeries(weights) };
    if(isNew) selectForAnalysis(name); // a new combo goes straight into the analysis; its Analyse tick can take it out
    editingComboName = null;
    reassignAllColors(); // not a single assignColor() — an in-place edit reuses `name`'s existing color/position, a rename needs every color recomputed consistently
    document.getElementById('combo-name').value='';
    comboRowsState=[]; renderComboRows();
    document.getElementById('combo-builder').classList.add('hidden');
    renderSavedCombos(); renderSelectedChips(); renderIdxGrid(); renderPeriodBlocks(); renderCompNegSelectors();
  };
});
export function renderSavedCombos(){
  const wrap = document.getElementById('saved-combos');
  wrap.innerHTML='';
  Object.keys(combos).forEach(name=>{
    const parts = Object.entries(combos[name].weights).map(([n,w])=>`${n} ${(w*100).toFixed(0)}%`).join(' · ');
    const div = document.createElement('div');
    div.className='combo-saved';
    div.innerHTML = `<span><b style="color:${colorOf[name]}">●</b> ${escapeHtml(name)} <span class="parts">— ${parts}</span></span>
      <span class="combo-saved-actions">
        <label class="analyse-toggle"><input type="checkbox" class="combo-analyse" ${state.selectedIndices.has(name)?'checked':''}> Analyse</label>
        <button class="btn ghost small combo-edit-btn">Edit</button>
        <button class="btn ghost small combo-remove-btn">Remove</button>
      </span>`;
    div.querySelector('.combo-analyse').onchange=(e)=>{
      if(e.target.checked) selectForAnalysis(name);
      else { state.selectedIndices.delete(name); delete state.periods[name]; }
      renderSelectedChips(); renderIdxGrid(); renderPeriodBlocks(); renderCompNegSelectors(); updateRangeAvailability();
    };
    div.querySelector('.combo-remove-btn').onclick=()=>{
      delete combos[name]; state.selectedIndices.delete(name); delete state.periods[name];
      reassignAllColors();
      renderSavedCombos(); renderSelectedChips(); renderIdxGrid(); renderPeriodBlocks(); renderCompNegSelectors(); updateRangeAvailability();
    };
    div.querySelector('.combo-edit-btn').onclick=()=>{
      editingComboName = name;
      comboRowsState = Object.entries(combos[name].weights).map(([n,w])=>({name:n, weight:Math.round(w*100)}));
      document.getElementById('combo-name').value = name;
      document.getElementById('combo-builder').classList.remove('hidden');
      renderComboRows();
    };
    wrap.appendChild(div);
  });
}

export function renderPeriodBlocks(){
  const wrap = document.getElementById('period-blocks');
  wrap.innerHTML='';
  if(state.selectedIndices.size===0){
    wrap.innerHTML = '<div class="empty-note" style="padding:8px 0;">Select at least one index above to configure periods.</div>';
    return;
  }
  const list = getCommonPeriods();
  const count = state.selectedIndices.size;
  const block = document.createElement('div');
  block.className='period-block';
  const chips = list.map((p,pi)=>
    `<span class="chip">${periodLabel(p.n,p.unit)} <button data-pi="${pi}" class="rm-period">✕</button></span>`
  ).join('');
  block.innerHTML = `<div class="pb-title">Applies to all ${count} selected index${count===1?'':'es'}</div>
    <div class="chip-row" id="chips-common">${chips || '<span class="empty-note" style="padding:0;">No periods yet</span>'}</div>
    <div class="add-period-row">
      <input type="number" min="1" value="1" style="width:70px" id="common-pn-input">
      <select class="unit-select" id="common-pu-select">
        <option value="years">Years</option><option value="months">Months</option><option value="days">Days</option>
      </select>
      <button class="btn ghost small" id="add-common-period-btn">+ Add period</button>
    </div>`;
  wrap.appendChild(block);
  wrap.querySelectorAll('.rm-period').forEach(b=>b.onclick=(e)=>{
    const pi=+e.target.dataset.pi;
    const next = getCommonPeriods().slice();
    next.splice(pi,1);
    applyCommonPeriods(next);
    renderPeriodBlocks(); updateRangeAvailability();
  });
  document.getElementById('add-common-period-btn').onclick = ()=>{
    const n = +(document.getElementById('common-pn-input') as HTMLInputElement).value;
    const unit = (document.getElementById('common-pu-select') as HTMLSelectElement).value;
    if(n<=0) return;
    const next = getCommonPeriods().slice();
    next.push({n,unit});
    applyCommonPeriods(next);
    renderPeriodBlocks(); updateRangeAvailability();
  };
}

export function renderFdIndexOptions(){
  const sel = document.getElementById('fd-rate-index');
  const prev = sel.value;
  const opts = allSeriesNames().map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  sel.innerHTML = `<option value="">— or use an index's CAGR instead —</option>` + opts;
  if(allSeriesNames().includes(prev)) sel.value = prev;
  updateFdRatePreview();
}
export function updateFdRatePreview(){
  const sel = document.getElementById('fd-rate-index');
  const manualInput = document.getElementById('fd-rate');
  const preview = document.getElementById('fd-rate-preview');
  if(!sel.value){
    manualInput.disabled = false;
    preview.textContent = '';
    return;
  }
  manualInput.disabled = true;
  const fromTs = Date.parse(document.getElementById('range-from').value);
  const toTs = Date.parse(document.getElementById('range-to').value);
  if(isNaN(fromTs) || isNaN(toTs)){ preview.textContent = 'Set your date range in Step 3 first.'; return; }
  const fromIdx = findNearestIndex(fromTs), toIdx = findNearestIndex(toTs);
  const result = computeIndexCagrOverRange(sel.value, fromIdx, toIdx);
  if(!result){ preview.textContent = `${sel.value} has no usable data in your selected date range.`; return; }
  preview.textContent = `Indicative whole-range CAGR for ${sel.value}: ${pct(result.cagr)} (${fmtDateShort(DB.dates[result.fromIdx])} to ${fmtDateShort(DB.dates[result.toIdx])})` + (result.clamped ? ' — adjusted to this index\'s own available data within your range.' : '') + ' The analysis itself uses this index\'s average rolling CAGR at each period\'s own length (matching the Step 4 comparator method), so the exact value used per column may differ slightly — see the "Effective FD rate used" row in the Summary tab.';
}

export function updateRangeAvailability(){
  const namesInPlay = new Set(state.selectedIndices);
  const compSel = document.getElementById('comp-index'), negSel = document.getElementById('neg-index');
  if(compSel && compSel.value) namesInPlay.add(compSel.value);
  if(negSel && negSel.value) namesInPlay.add(negSel.value);

  let firstIdx = 0, lastIdx = DB.dates.length-1;
  const shortfalls = [];
  if(namesInPlay.size>0){
    let lo=-1, hi=Infinity;
    namesInPlay.forEach(nm=>{
      const b = seriesValidBounds(nm);
      if(b.first>lo){ lo=b.first; }
      if(b.last<hi){ hi=b.last; }
    });
    if(lo>=0 && isFinite(hi) && lo<=hi){ firstIdx=lo; lastIdx=hi; }
    // flag indices whose own history is narrower than the full dataset, for the note
    namesInPlay.forEach(nm=>{
      const b = seriesValidBounds(nm);
      if(b.first>0 || b.last<DB.dates.length-1) shortfalls.push(nm);
    });
  }
  const first = DB.dates[firstIdx], last = DB.dates[lastIdx];
  const availText = shortfalls.length
    ? `Data available for your current selection: ${fmtDateShort(first)} — ${fmtDateShort(last)} (restricted to the overlap; shorter history: ${shortfalls.slice(0,4).join(', ')}${shortfalls.length>4?'…':''}).`
    : `Data available: ${fmtDateShort(first)} — ${fmtDateShort(last)} (all selected indices share this history).`;
  const availEl = document.getElementById('range-avail');
  availEl.innerHTML = escapeHtml(availText)
    + (rangeUserEdited ? ' <button type="button" class="tag-clear" id="range-reset-auto">Reset to available dates</button>' : '');
  const resetBtn = document.getElementById('range-reset-auto');
  if(resetBtn) resetBtn.onclick = ()=>{ rangeUserEdited = false; updateRangeAvailability(); updateFdRatePreview(); };
  const fromEl=document.getElementById('range-from'), toEl=document.getElementById('range-to');
  fromEl.min=isoDate(first); fromEl.max=isoDate(last);
  toEl.min=isoDate(first); toEl.max=isoDate(last);
  // Until the user types a date, From/To follow the default window (DEFAULT_RANGE_FROM/TO),
  // trimmed to the data the current selection actually has; after that the user's dates are
  // kept, only pulled back inside the available range.
  const defFrom = Math.min(Math.max(first, Date.parse(DEFAULT_RANGE_FROM)), last);
  const defTo = Math.max(Math.min(last, Date.parse(DEFAULT_RANGE_TO)), defFrom);
  const outside = (v)=>!v || Date.parse(v)<first || Date.parse(v)>last;
  if(!rangeUserEdited || outside(fromEl.value)) fromEl.value=isoDate(defFrom);
  if(!rangeUserEdited || outside(toEl.value)) toEl.value=isoDate(defTo);
}
/** Default analysis window. Dates outside the embedded data are trimmed to what exists. */
export const DEFAULT_RANGE_FROM = '1999-06-30';
export const DEFAULT_RANGE_TO = '2026-11-25';
// True once the user has typed a From/To date (see updateRangeAvailability).
let rangeUserEdited = false;

export const DEFAULT_COMPARATOR = 'Nifty 50 TRI';
export function renderCompNegSelectors(){
  const compSel = document.getElementById('comp-index');
  const negSel = document.getElementById('neg-index');
  const names = allSeriesNames();
  const opts = names.map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  compSel.innerHTML=opts; negSel.innerHTML=opts;
  // state.compIndex / state.negIndex hold a choice the user made; without one both default to Nifty 50 TRI.
  const fallback = names.includes(DEFAULT_COMPARATOR) ? DEFAULT_COMPARATOR : (names[0] || '');
  compSel.value = state.compIndex && names.includes(state.compIndex) ? state.compIndex : fallback;
  negSel.value = state.negIndex && names.includes(state.negIndex) ? state.negIndex : fallback;
  compSel.onchange = ()=>{ state.compIndex = compSel.value; updateRangeAvailability(); };
  negSel.onchange = ()=>{ state.negIndex = negSel.value; updateRangeAvailability(); };
  renderFdIndexOptions();
}

document.addEventListener('DOMContentLoaded', ()=>{
  document.getElementById('fd-rate-index').addEventListener('change', updateFdRatePreview);
  // A 'change' event comes only from the user (code sets .value without one).
  const userSetRange = ()=>{ rangeUserEdited = true; updateRangeAvailability(); updateFdRatePreview(); };
  document.getElementById('range-from').addEventListener('change', userSetRange);
  document.getElementById('range-to').addEventListener('change', userSetRange);
});
