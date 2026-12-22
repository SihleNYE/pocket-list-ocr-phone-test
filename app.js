
(() => {
  const starter = [
    {name:'Milk',price:18.99,store:'',icon:'🥛'},
    {name:'Brown bread',price:16.50,store:'',icon:'🍞'},
    {name:'Apples',price:24.99,store:'',icon:'🍎'}
  ];
  let items = starter.map(item => ({...item}));
  const list = document.getElementById('items');
  const empty = document.getElementById('empty');
  const total = document.getElementById('total');
  const toast = document.getElementById('toast');
  let toastTimer;
  const money = value => new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(value).replace(/\s/g,'');
  function announce(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2400)}
  function makeField(value, placeholder, className, label, type='text'){
    const input=document.createElement('input');input.type=type;input.value=value;input.placeholder=placeholder;input.className=className;input.setAttribute('aria-label',label);input.autocomplete='off';
    if(type==='number'){input.min='0';input.step='0.01';input.inputMode='decimal'}
    return input;
  }
  function render(){
    list.replaceChildren();
    items.forEach((item,index)=>{
      const row=document.createElement('li');row.className='item';
      const icon=document.createElement('span');icon.className='item-icon';icon.setAttribute('aria-hidden','true');icon.textContent=item.icon;
      const name=makeField(item.name,'Product name','name-input','Product name');
      const price=makeField(Number.isFinite(item.price)?item.price:'','0.00','price-input','Price in rand','number');
      const store=makeField(item.store,'Store (optional)','store-input','Store name, optional');
      name.addEventListener('input',()=>{item.name=name.value});
      price.addEventListener('input',()=>{item.price=price.value===''?0:Math.max(0,Number(price.value)||0);updateTotal()});
      store.addEventListener('input',()=>{item.store=store.value});
      const remove=document.createElement('button');remove.type='button';remove.className='remove';remove.textContent='×';remove.setAttribute('aria-label',`Remove ${item.name || 'item'}`);
      remove.addEventListener('click',()=>{items.splice(index,1);render();announce('Item removed.')});
      row.append(icon,name,price,store,remove);list.append(row);
    });
    empty.hidden=items.length!==0;updateTotal();
  }
  function updateTotal(){const sum=items.reduce((acc,item)=>acc+(Number(item.price)||0),0);total.textContent=money(sum)}
  document.getElementById('addForm').addEventListener('submit',event=>{
    event.preventDefault();const form=event.currentTarget;const name=form.elements.name.value.trim();const price=Number(form.elements.price.value);
    if(!name||!Number.isFinite(price)||price<0){announce('Add a product name and a valid price.');return}
    items.push({name,price,store:form.elements.store.value.trim(),icon:document.getElementById('newIcon').value});form.reset();document.getElementById('newName').focus();render();announce('Added to your list.');
  });
  document.getElementById('resetBtn').addEventListener('click',()=>{items=[];clearPhoto();setOcrStatus('List and selected photo reset. Nothing was saved.','success');render();announce('List and photo reset. Nothing was saved.')});
  document.getElementById('printBtn').addEventListener('click',()=>window.print());
  const photoFile=document.getElementById('photoFile');
  const photoPreview=document.getElementById('photoPreview');
  const photoImage=document.getElementById('photoImage');
  const photoCaption=document.getElementById('photoCaption');
  const removePhotoBtn=document.getElementById('removePhotoBtn');
  const readPhotoBtn=document.getElementById('readPhotoBtn');
  const ocrStatus=document.getElementById('ocrStatus');
  const ocrReview=document.getElementById('ocrReview');
  const ocrText=document.getElementById('ocrText');
  const ocrRows=document.getElementById('ocrRows');
  const ocrUnmatched=document.getElementById('ocrUnmatched');
  const pasteTextBtn=document.getElementById('pasteTextBtn');
  const ocrReviewHelp=document.getElementById('ocrReviewHelp');
  let ocrCandidates=[];
  let photoObjectUrl=null;
  let activePhoto=null;
  let photoVersion=0;
  let worker=null;
  let busy=false;
  function setOcrStatus(message,kind='info'){ocrStatus.textContent=message;ocrStatus.dataset.kind=kind}
  function clearOcrReview(){ocrText.value='';ocrCandidates=[];ocrRows.replaceChildren();ocrUnmatched.hidden=true;ocrUnmatched.textContent='';ocrReview.hidden=true}
  function releasePhotoUrl(){if(photoObjectUrl){URL.revokeObjectURL(photoObjectUrl);photoObjectUrl=null}}
  function clearPhoto(){photoVersion++;activePhoto=null;releasePhotoUrl();photoFile.value='';photoImage.onload=null;photoImage.onerror=null;photoImage.removeAttribute('src');photoPreview.hidden=true;clearOcrReview();readPhotoBtn.disabled=true;terminateWorker()}
  async function terminateWorker(){const old=worker;worker=null;if(old){try{await old.terminate()}catch(_){}}}
  function selectPhoto(){
    const file=photoFile.files&&photoFile.files[0];if(!file)return;
    if(file.type&&!file.type.toLowerCase().startsWith('image/')){clearPhoto();setOcrStatus('Please choose an image file. No file was uploaded or saved.','error');return}
    photoVersion++;releasePhotoUrl();clearOcrReview();activePhoto={file};
    try{photoObjectUrl=URL.createObjectURL(file)}catch(_){photoFile.value='';activePhoto=null;photoPreview.hidden=true;setOcrStatus('This browser could not create a temporary local picture preview. No file was uploaded or saved.','error');return}
    photoImage.onload=()=>{if(activePhoto?.file===file)setOcrStatus('Photo ready. Tap “Read photo on this device” when you are ready.','info')};
    photoImage.onerror=()=>{if(activePhoto?.file!==file)return;clearPhoto();setOcrStatus('This image could not be displayed by the browser. It was not uploaded or saved.','error')};
    photoPreview.hidden=false;photoImage.src=photoObjectUrl;readPhotoBtn.disabled=false;setOcrStatus('Photo selected locally. It has not been uploaded or saved.','info');
  }
  async function readSelectedPhoto(){
    const selection=activePhoto;if(!selection||busy){if(!selection)setOcrStatus('Choose a photo from this device first.','error');return}
    const file=selection.file, requestVersion=photoVersion;
    if(file.size>12*1024*1024){setOcrStatus('This photo is larger than 12 MB for this preview. Choose a smaller image; nothing was uploaded.','error');return}
    if(file.type&&!file.type.toLowerCase().startsWith('image/')){setOcrStatus('Choose an image file. Your list is unchanged.','error');return}
    busy=true;readPhotoBtn.disabled=true;let raster=null,canvas=null;
    try{
      if(typeof window.Tesseract!=='object'||typeof window.Tesseract.createWorker!=='function')throw new Error('The bundled OCR engine did not load. Reload this page and try again.');
      const asset=(path)=>new URL(path,document.baseURI).href;
      const report=(message)=>{
        if(requestVersion!==photoVersion)return;
        const labels={loading_tesseract_core:'Loading OCR engine',initializing_tesseract:'Starting OCR engine',loading_language_model:'Loading English model',initializing_api:'Preparing recognizer',recognizing_text:'Reading printed text'};
        const label=labels[message.status]||String(message.status||'Preparing OCR');
        const pct=Number.isFinite(message.progress)?` ${Math.round(message.progress*100)}%`:'';
        setOcrStatus(`${label}${pct}. Files are loaded from this site only; photo stays on this device.`,'info');
      };
      worker=await window.Tesseract.createWorker('eng',1,{
        workerPath:asset('./assets/worker.min.js'),corePath:asset('./assets/'),langPath:asset('./assets/lang'),
        cacheMethod:'none',gzip:true,workerBlobURL:false,logger:report,errorHandler:()=>{}
      });
      if(requestVersion!==photoVersion)return;
      if(typeof createImageBitmap==='function')raster=await createImageBitmap(file);
      else raster=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('This image could not be decoded.'));img.src=photoObjectUrl});
      const width=raster.width||raster.naturalWidth,height=raster.height||raster.naturalHeight;
      if(!width||!height)throw new Error('The image has no readable dimensions.');
      const scale=Math.min(1,2200/Math.max(width,height));canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
      const context=canvas.getContext('2d');if(!context)throw new Error('This browser could not prepare the image.');context.drawImage(raster,0,0,canvas.width,canvas.height);
      const result=await worker.recognize(canvas,{}, {text:true});if(requestVersion!==photoVersion)return;
      const text=String(result?.data?.text||'').trim();ocrReview.hidden=false;
      if(!text){ocrText.value='';ocrCandidates=[];renderOcrRows();setOcrStatus('No readable printed text was found. Try a sharper, brighter photo or enter items manually. No results were invented.','error');return}
      ocrText.value=text;rebuildOcrRows();setOcrStatus('Real Tesseract OCR completed on this device. Review and correct every suggestion before adding.','success');
    }catch(error){if(requestVersion!==photoVersion)return;const detail=error&&typeof error.message==='string'?error.message:String(error||'');setOcrStatus('On-device OCR could not run. '+(detail||'Check the local OCR assets and try again.')+' Your photo was not uploaded.','error')}
    finally{if(canvas){canvas.width=0;canvas.height=0}if(raster&&typeof raster.close==='function'){try{raster.close()}catch(_){}}await terminateWorker();busy=false;if(requestVersion===photoVersion)readPhotoBtn.disabled=!activePhoto}
  }
  function removePhoto(){clearPhoto();setOcrStatus('Photo and suggestions cleared from this tab. You can still enter items manually.','success')}
  photoFile.addEventListener('change',selectPhoto);removePhotoBtn.addEventListener('click',removePhoto);readPhotoBtn.addEventListener('click',readSelectedPhoto);
  window.addEventListener('beforeunload',()=>{releasePhotoUrl();if(worker)worker.terminate()});
  function parsePriceToken(token){
    let value=token.replace(/^R\s*/i,'').replace(/\s/g,'');
    if(value.includes(',')&&value.includes('.'))value=value.replace(/,/g,'');else value=value.replace(',','.');
    const number=Number(value);return Number.isFinite(number)&&number>=0?number:null;
  }
  function parseOcrLines(text){
    const found=[],unmatched=[];let currentStore='';
    const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    for(const line of lines){
      const storeMatch=line.match(/^store\s*[:\-]\s*(.+)$/i);
      if(storeMatch){currentStore=storeMatch[1].trim();continue}
      const matches=[...line.matchAll(/(?:R\s*\d{1,6}(?:[.,]\d{2})?|\d{1,6}[.,]\d{2})/gi)];
      const match=matches[matches.length-1];
      if(!match){unmatched.push(line);continue}
      const amount=parsePriceToken(match[0]);
      let name=(line.slice(0,match.index)+' '+line.slice(match.index+match[0].length)).replace(/[|:;,\-–—]+/g,' ').replace(/\s+/g,' ').trim();
      name=name.replace(/^(?:item\s*[:\-]?\s*)/i,'').replace(/\s*(?:x|×)\s*\d+\s*$/i,'').trim();
      if(!name||amount===null||/^(?:sub\s*total|total|vat|change|cash|card|tender|balance|tax|discount|amount)$/i.test(name)){unmatched.push(line);continue}
      found.push({name,price:amount,store:currentStore,source:line,checked:true});
    }
    return {found,unmatched};
  }
  function renderOcrRows(){
    ocrRows.replaceChildren();
    ocrCandidates.forEach((candidate,index)=>{
      const row=document.createElement('div');row.className='ocr-row';
      const top=document.createElement('div');top.className='ocr-row-top';
      const tag=String.fromCharCode(65+(index%26));const check=document.createElement('input');check.type='checkbox';check.checked=!!candidate.checked;check.setAttribute('aria-label',`Include suggestion ${tag}`);check.addEventListener('change',()=>candidate.checked=check.checked);
      const label=document.createElement('strong');label.textContent=`Suggestion ${tag}`;top.append(check,label);
      const fields=document.createElement('div');fields.className='ocr-row-fields';
      const nameLabel=document.createElement('label');nameLabel.textContent='Product name';const nameInput=document.createElement('input');nameInput.type='text';nameInput.maxLength=70;nameInput.value=candidate.name;nameInput.autocomplete='off';nameInput.setAttribute('aria-label',`Product name for suggestion ${tag}`);nameInput.addEventListener('input',()=>candidate.name=nameInput.value);nameLabel.append(nameInput);
      const priceLabel=document.createElement('label');priceLabel.textContent='Price (R)';const priceInput=document.createElement('input');priceInput.type='number';priceInput.min='0';priceInput.step='0.01';priceInput.inputMode='decimal';priceInput.value=candidate.price===null?'':String(candidate.price);priceInput.setAttribute('aria-label',`Price in rand for suggestion ${tag}`);priceInput.addEventListener('input',()=>candidate.price=priceInput.value===''?null:Number(priceInput.value));priceLabel.append(priceInput);
      const storeLabel=document.createElement('label');storeLabel.textContent='Store (optional)';const storeInput=document.createElement('input');storeInput.type='text';storeInput.maxLength=40;storeInput.value=candidate.store||'';storeInput.autocomplete='off';storeInput.setAttribute('aria-label',`Store for suggestion ${tag}`);storeInput.addEventListener('input',()=>candidate.store=storeInput.value);storeLabel.append(storeInput);
      fields.append(nameLabel,priceLabel,storeLabel);row.append(top,fields);
      if(candidate.source){const source=document.createElement('p');source.className='ocr-source';source.textContent='Read from: '+candidate.source;row.append(source)}
      ocrRows.append(row);
    });
  }
  function rebuildOcrRows(){
    const result=parseOcrLines(ocrText.value);ocrCandidates=result.found;renderOcrRows();
    if(result.unmatched.length){ocrUnmatched.hidden=false;ocrUnmatched.textContent='Could not safely turn these lines into product-and-price suggestions. Review or edit the text above, or add a blank review row: '+result.unmatched.join(' · ')}else{ocrUnmatched.hidden=true;ocrUnmatched.textContent=''}
    if(!ocrCandidates.length&& !result.unmatched.length){ocrUnmatched.hidden=false;ocrUnmatched.textContent='No text lines to parse yet. Add a blank row or edit the recognised text above.'}
  }
  function addBlankOcrRow(){ocrCandidates.push({name:'',price:null,store:'',source:'Manual review row',checked:true});renderOcrRows();ocrCandidates.length&&ocrRows.lastElementChild?.querySelector('input[aria-label^="Product name"]')?.focus()}
  pasteTextBtn.addEventListener('click',()=>{ocrReview.hidden=false;ocrReviewHelp.textContent='Paste text manually or edit the OCR result. Recognition can confuse letters and prices. Rebuild suggestions, check and correct them, then add only what you want.';ocrText.value='';ocrCandidates=[];ocrRows.replaceChildren();ocrUnmatched.hidden=true;ocrUnmatched.textContent='';setOcrStatus('Paste or type text manually. No photo is uploaded or saved.','info');ocrText.focus()});
  document.getElementById('rebuildRowsBtn').addEventListener('click',()=>{rebuildOcrRows();setOcrStatus('Suggestions rebuilt from the editable text. Check and correct them before adding.','info')});
  document.getElementById('addBlankRowBtn').addEventListener('click',addBlankOcrRow);
  document.getElementById('clearOcrBtn').addEventListener('click',()=>{clearOcrReview();setOcrStatus(photoPreview.hidden?'OCR text and suggestions cleared from this tab.':'OCR text and suggestions cleared; the photo remains visible in this tab.','success')});
  document.getElementById('addCheckedBtn').addEventListener('click',()=>{
    const selected=ocrCandidates.filter(candidate=>candidate.checked);
    if(!selected.length){setOcrStatus('Check at least one suggestion before adding it.','error');return}
    if(selected.some(candidate=>!String(candidate.name||'').trim()||!Number.isFinite(Number(candidate.price))||Number(candidate.price)<0)){setOcrStatus('Complete a product name and valid non-negative rand price for every checked row, or uncheck that row. Nothing was added.','error');return}
    selected.forEach(candidate=>items.push({name:String(candidate.name).trim(),price:Number(candidate.price),store:String(candidate.store||'').trim(),icon:'🛒'}));render();setOcrStatus(`${selected.length} reviewed ${selected.length===1?'item was':'items were'} added. The list stays in this tab only.`,'success');announce('Reviewed items added to your list.');
  });
  setOcrStatus('Choose a photo from this device. Tesseract will process it locally when requested.','info');
  render();
})();
