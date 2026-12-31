export function upload(save){
  return async({file,...input},report)=>{
    if(file?.size){
      if(file.size>2*1024*1024||file.type!=="application/pdf"||input.url){
        report("Choose one PDF up to 2 MB or enter a link.");
        return false;
      }
      try{
        const bytes=new Uint8Array(await file.arrayBuffer());
        input.pdf=btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
      }catch{report("Unable to read this file.");return false;}
    }
    return save(input,report);
  };
}
