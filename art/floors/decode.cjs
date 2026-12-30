// Decode the CC0 impact library into mono intermediates with the game's test runtime.
const {launch,testPage}=require('../../test-browser.cjs');
const fs=require('node:fs');
(async()=>{
 const browser=await launch();
 try{
  const p=await testPage(browser);
  const dir=__dirname+'/originals/';
  for(const name of fs.readdirSync(dir).filter(v=>v.endsWith('.ogg')&&!v.includes('snow'))){
   const data=await p.evaluate(async input=>{
    const audio=new OfflineAudioContext(1,1,32000);
    const raw=await audio.decodeAudioData(Uint8Array.from(atob(input),c=>c.charCodeAt(0)).buffer);
    const mono=new Float32Array(raw.length);
    for(let i=0;i<raw.numberOfChannels;i++){
     const samples=raw.getChannelData(i);
     for(let j=0;j<mono.length;j++)mono[j]+=samples[j]/raw.numberOfChannels;
    }
    return Array.from(mono);
   },fs.readFileSync(dir+name).toString('base64'));
   fs.writeFileSync(dir+name+'.f32',Buffer.from(Float32Array.from(data).buffer));
   if(name.endsWith('000.ogg'))console.log(name,data.length/32000);
  }
 }finally{await browser.close()}
})();
