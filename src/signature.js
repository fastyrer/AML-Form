// Keep the pad outside the dynamic rows so validation and navigation preserve the strokes.
const signRow=document.querySelector('.sign-table tr');
signRow.cells[0].insertAdjacentHTML('beforeend','<p class="sign-info">Changing answers clears the signature.</p>');
signRow.cells[1].innerHTML=`<div class="pad">
  <canvas id="signature" width="1200" height="360" aria-label="Client’s representative signature"></canvas>
  <span id="signHint">Sign here</span>
</div>
<button id="clearSignature" class="link" disabled>Clear signature</button>`;
const pad=document.getElementById('signature');
const pen=pad.getContext('2d');
let hasSignature=false, drawingPointer=null;
function setSigned(signed){
  hasSignature=signed;
  $('signHint').hidden=signed;
  $('clearSignature').disabled=!signed;
}
function clearSignature(){
  drawingPointer=null;
  pen.clearRect(0,0,pad.width,pad.height);
  setSigned(false);
}
function signatureData(){
  return hasSignature?pad.toDataURL('image/png'):'';
}
async function restoreSignature(data){
  if(!data){clearSignature();return;}
  const img=new Image();
  img.src=data;
  await img.decode();
  clearSignature();
  pen.drawImage(img,0,0,pad.width,pad.height);
  setSigned(true);
}
function printedSignature(){
  return hasSignature?'<img alt="Signature" src="'+signatureData()+'">':'<p>Signature</p>';
}
function penPosition(e){
  const r=pad.getBoundingClientRect();
  return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height];
}
pad.addEventListener('pointerdown',e=>{
  if(e.button!==0||drawingPointer!==null)return;
  pad.setPointerCapture(e.pointerId);
  drawingPointer=e.pointerId;
  pen.strokeStyle='#142943';
  pen.lineWidth=5;
  pen.lineCap=pen.lineJoin='round';
  pen.beginPath();
  pen.moveTo(...penPosition(e));
});
function stroke(e){
  if(e.pointerId!==drawingPointer)return;
  const [x,y]=penPosition(e);
  pen.lineTo(x,y);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(x,y);
  if(!hasSignature)setSigned(true);
  if(!dirty)changed();
}
pad.addEventListener('pointermove',stroke);
pad.addEventListener('pointerup',e=>{
  if(drawingPointer!==e.pointerId)return;
  stroke(e);
  drawingPointer=null;
});
pad.addEventListener('lostpointercapture',e=>{
  if(drawingPointer===e.pointerId)drawingPointer=null;
});
document.getElementById('clearSignature').onclick=()=>{clearSignature();changed();};
