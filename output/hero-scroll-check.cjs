const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 for(const mode of [{lang:'en',width:1440},{lang:'ar',width:1440},{lang:'en',width:390},{lang:'en',width:1440,reduced:true}]){
 const p=await b.newPage({viewport:{width:mode.width,height:900},reducedMotion:mode.reduced?'reduce':'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:3000/'+mode.lang,{waitUntil:'load'});
 await p.waitForFunction(()=>document.documentElement.dataset.intro==='done');
 await p.evaluate(()=>document.fonts.ready);
 const check=async(progress)=>{
 await p.evaluate(progress=>{const h=document.querySelector('.folio-hero');window.scrollTo({top:h.offsetTop+(h.offsetHeight-innerHeight)*progress,behavior:'instant'});},progress);
 await p.waitForTimeout(150);
 return await p.evaluate(()=>{const h=document.querySelector('.folio-hero'),s=x=>getComputedStyle(document.querySelector(x));return {story:h.dataset.story,line:+s('.hero-story__line').opacity,action:+s('.hero-story__action').opacity,night:+s('.hero-night').opacity,translate:s('.hero-story__line').translate,overflow:document.documentElement.scrollWidth>innerWidth};});
 };
 if(mode.width>720){
 let start=await check(0);assert.equal(start.line,0);assert.equal(start.action,0);
 let middle=await check(.25);assert.ok(Math.abs(middle.line-.5)<.03);
 let end=await check(.85);assert.equal(end.line,1);assert.equal(end.action,1);assert.equal(end.story,'open');assert.equal(end.overflow,false);
 if(mode.reduced)assert.equal(end.translate,'none');
 await p.screenshot({path:'output/hero-verified-'+mode.lang+(mode.reduced?'-reduced':'')+'.png'});
 start=await check(0);assert.equal(start.line,0);assert.equal(start.story,'closed');
 }else{const state=await check(0);assert.equal(state.line,1);assert.equal(state.action,1);assert.equal(state.overflow,false);await p.screenshot({path:'output/hero-verified-mobile.png'});}
 assert.deepEqual(errors,[]);console.log('PASS',JSON.stringify(mode));await p.close();
 }
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
