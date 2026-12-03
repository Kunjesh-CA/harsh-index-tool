// @ts-nocheck
// Global hover/focus tooltip for .help-icon elements. main.ts current lines
// 2046-2079. The DOMContentLoaded wiring runs as an import side effect.
export function showHelpTooltip(iconEl){
  const tip = document.getElementById('global-tooltip');
  tip.textContent = iconEl.getAttribute('data-help') || '';
  tip.style.display = 'block';
  const rect = iconEl.getBoundingClientRect();
  const tipWidth = 260;
  let left = rect.left;
  if(left + tipWidth + 12 > window.innerWidth) left = Math.max(8, window.innerWidth - tipWidth - 12);
  let top = rect.bottom + 8;
  if(top + 90 > window.innerHeight) top = Math.max(8, rect.top - 90);
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}
export function hideHelpTooltip(){
  document.getElementById('global-tooltip').style.display = 'none';
}
document.addEventListener('DOMContentLoaded', ()=>{
  document.addEventListener('mouseover', e=>{
    const icon = e.target.closest && e.target.closest('.help-icon');
    if(icon) showHelpTooltip(icon);
  });
  document.addEventListener('mouseout', e=>{
    const icon = e.target.closest && e.target.closest('.help-icon');
    if(icon) hideHelpTooltip();
  });
  document.addEventListener('focusin', e=>{
    const icon = e.target.closest && e.target.closest('.help-icon');
    if(icon) showHelpTooltip(icon);
  });
  document.addEventListener('focusout', e=>{
    const icon = e.target.closest && e.target.closest('.help-icon');
    if(icon) hideHelpTooltip();
  });
});
