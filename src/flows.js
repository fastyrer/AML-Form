const numberFormat = new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
const fmt = n => Number.isFinite(n) ? numberFormat.format(n) : '—';
const ratio = (a,b) => !Number.isFinite(a)||!Number.isFinite(b)?'—':b===0?'N/A':fmt(100*a/b)+'%';
const numeric = s => /^\d+(?:[.,]\d+)?$/.test(s) ? Number(String(s).replace(',','.')) : NaN;
const sides=['Incoming','Outgoing'];
