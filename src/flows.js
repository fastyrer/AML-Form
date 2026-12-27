const numberFormat = new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
const fmt = n => Number.isFinite(n) ? numberFormat.format(n).replaceAll(',',' ') : '—';
const ratio = (a,b) => !Number.isFinite(a)||!Number.isFinite(b)?'—':b===0?'N/A':fmt(100*a/b)+'%';
const numeric = s => /^\d+(?:[.,]\d+)?$/.test(s) ? Number(String(s).replace(',','.')) : NaN;
const sides=['Incoming','Outgoing'];

// Store ungrouped digits. Display separators without rounding entered decimals or dropping trailing zeros.
const groupedField=f=>stage===1&&/^(current|future)\./.test(f.key)&&['integer','amount'].includes(f.type);
const groupDigits=value=>String(value).replace(/^\d+/,whole=>whole.replace(/\B(?=(\d{3})+(?!\d))/g,' '));
function displayValue(f){
  const raw=current()[f.key]??'';
  return groupedField(f)?groupDigits(raw):raw;
}

function readGroupedInput(el){
  const ungroup=text=>text.replace(/[ \u00a0\u202f]/g,'');
  const raw=ungroup(el.value);
  const formatted=groupDigits(raw);
  if(el.value!==formatted){
    let remaining=ungroup(el.value.slice(0,el.selectionStart)).length;
    let caret=0;
    while(remaining>0&&caret<formatted.length){
      if(formatted[caret++]!==' ')remaining--;
    }
    el.value=formatted;
    el.setSelectionRange(caret,caret);
  }
  return raw;
}
