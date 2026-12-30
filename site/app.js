'use strict';
const P=window.PrintDesk, $=id=>document.getElementById(id), key='printdesk-jobs-v1';
let records=[];
function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(saved))throw Error('Invalid storage');records=saved;}catch{message('Saved jobs could not be loaded.',true);}
function save(next){try{localStorage.setItem(key,JSON.stringify(next));records=next;return true;}catch{message('Could not save in this browser.',true);return false;}}
P.categories.forEach(category=>{const option=document.createElement('option');option.value=category;option.textContent=category;$('category').append(option);});
function cell(row,text,secondary){const td=document.createElement('td');td.textContent=text;if(secondary){const small=document.createElement('small');small.textContent=secondary;td.append(small);}row.append(td);return td;}
function updatePrice() {
  const pages = $('pages-input').value;
  const mode = $('print-mode').value;
  const preview = $('price-preview');

  if (!pages || !mode) {
    preview.textContent = 'Estimated Charge: INR 0';
    return;
  }

  try {
    const charge = P.calculateCharge(pages, mode);
    preview.textContent = 'Estimated Charge: INR ' + charge;
  } catch {
    preview.textContent = 'Enter valid pages and printing mode.';
  }
}
function render(){
  const totals=P.totals(records);
  for(const k of Object.keys(totals)) $(k).textContent=totals[k];
  const visible=P.filter(records,$('filter').value).slice().reverse();
  $('records').replaceChildren();$('empty').hidden=visible.length!==0;
  for(const r of visible){
    const row=document.createElement('tr');cell(row,r.job,r.category);cell(row,r.pages);cell(row,P.getPricing(r).printMode);cell(row,P.getPricing(r).display);
    const status=cell(row,'');const badge=document.createElement('span');badge.className='status '+r.status;badge.textContent=r.status==='pending'?'Pending':'Completed';status.append(badge);
    const action=cell(row,'');
    if(r.status==='pending'){
      const button=document.createElement('button');button.className='resolve';button.type='button';button.textContent='Mark completed';button.setAttribute('aria-label','Mark '+r.job+' completed');
      button.addEventListener('click',()=>{try{if(save(P.complete(records,r.id))){message('Print job marked completed.');render();}}catch(e){message(e.message,true);}});action.append(button);
    }else action.textContent='—';
    $('records').append(row);
  }
}
function uniqueId(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
$('job-form').addEventListener('submit',event=>{
  event.preventDefault();
  try{const next=P.register(records,{job:$('job').value,category:$('category').value,pages:$('pages-input').value,printMode:$('print-mode').value},uniqueId());
    if(save(next)){event.target.reset();message('Print job registered.');render();}
  }catch(e){message(e.message,true);}
});
$('filter').addEventListener('change',render);
fetch('version.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Version unavailable');return r.json();}).then(v=>{$('version').textContent=v.version+' / '+v.commit.slice(0,12);}).catch(()=>{$('version').textContent='Version unavailable';});
render();

$('pages-input').addEventListener('input',updatePrice);
$('print-mode').addEventListener('change',updatePrice);
updatePrice();
