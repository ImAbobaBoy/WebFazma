// The headless browser can still confine the desktop cursor on Windows.
// Keep all pointer locks inside the test document, even in multiplayer runs.
const {chromium}=require('playwright');
const desktop={width:1920,height:1080};
function launch(args=[]){
 return chromium.launch({channel:'msedge',headless:true,args:[
  '--disable-background-networking','--enable-gpu',
  '--window-size='+desktop.width+','+desktop.height,...args
 ]});
}
async function testContext(browser,options={}){
 const context=await browser.newContext({viewport:desktop,...options});
 await context.addInitScript(()=>{
  let target=null;
  function change(next){
   if(next===target)return;
   target=next;
   queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));
  }
  Object.defineProperty(document,'pointerLockElement',{get:()=>target});
  Element.prototype.requestPointerLock=async function(){change(this)};
  document.exitPointerLock=()=>change(null);
 });
 return context;
}
async function testPage(browser,options){
 const context=await testContext(browser,options);
 return context.newPage();
}
module.exports={launch,testContext,testPage};
