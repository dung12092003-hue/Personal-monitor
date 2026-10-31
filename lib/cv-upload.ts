import {MAX_CV_BYTES,type CV} from './cv';

export async function extractCV(file:File):Promise<{text:string;document:NonNullable<CV['document']>}> {
  if(file.size>MAX_CV_BYTES)throw new Error('Please choose a CV smaller than 1 MB.');
  if(!file.size)throw new Error('This file is empty. Please choose another CV.');
  const extension=file.name.split('.').pop()?.toLowerCase();
  if(!['pdf','docx','txt'].includes(extension||''))throw new Error('Choose a PDF, DOCX or TXT file.');
  const data=await file.arrayBuffer();let text='',type:NonNullable<CV['document']>['type']='text/plain';
  if(extension==='pdf'){
    type='application/pdf';
    const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs',import.meta.url).toString();
    const task=pdfjs.getDocument({data:new Uint8Array(data.slice(0))});
    try {
      const pdf=await task.promise;
      if(pdf.numPages>20)throw new Error('Please upload a CV with 20 pages or fewer.');
      for(let i=1;i<=pdf.numPages;i++){
        const page=await pdf.getPage(i),content=await page.getTextContent();
        text+=content.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join('')+'\n';
        if(text.length>60000)throw new Error('The extracted CV is too long. Please upload a shorter document.');
      }
    } finally {await task.destroy();}
  } else if(extension==='docx') {
    type='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const mammoth=await import('mammoth/mammoth.browser');
    text=(await mammoth.extractRawText({arrayBuffer:data})).value;
  } else text=new TextDecoder('utf-8',{fatal:true}).decode(data);
  text=text.trim();
  if(!text)throw new Error('No readable text was found. For a scanned CV, paste the text below or upload a document with selectable text.');
  if(text.length>60000)throw new Error('The CV exceeds 60,000 characters. Upload a shorter document.');
  const bytes=new Uint8Array(data);let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {text,document:{name:file.name,type,data:btoa(binary),uploaded:new Date().toISOString()}};
}
