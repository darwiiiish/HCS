const { chromium } = require('playwright');
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const page = await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto('http://localhost:3000/en',{waitUntil:'load'});
 await page.waitForFunction(()=>document.documentElement.dataset.intro==='done');
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Performance.enable');
 for(let run=0;run<2;run++) {
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.waitForTimeout(300);
 const before=await cdp.send('Performance.getMetrics');
 const result=await page.evaluate(async()=>{
 let last=performance.now(),start=last,frames=[];
 await new Promise(done=>{function tick(now){frames.push(now-last);last=now;window.scrollTo({top:(now-start)*.65,behavior:'instant'});if(now-start<3500)requestAnimationFrame(tick);else done();}requestAnimationFrame(tick);});
 frames=frames.slice(1).sort((a,b)=>a-b);
 return {frames:frames.length,p95:frames[Math.floor(frames.length*.95)],max:Math.max(...frames),over33:frames.filter(x=>x>33).length,scrollY};
 });
 const after=await cdp.send('Performance.getMetrics');
 for(const key of ['RecalcStyleDuration','LayoutDuration','ScriptDuration','TaskDuration','RecalcStyleCount','LayoutCount']) result[key]=after.metrics.find(m=>m.name===key).value-before.metrics.find(m=>m.name===key).value;
 console.log(JSON.stringify({run,...result,verdict:result.over33>5?'STUTTER':'SMOOTH'}));
 }
 await page.screenshot({path:'output/hero-perf-end.png'});
 await browser.close();
})();
