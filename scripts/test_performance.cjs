const assert=require("node:assert/strict");
const {autoRival,rows,summary,format}=require("../performance.js");
const p=(order,label,results)=>({order,label,km:order*10,results:results.map(([bib,elapsedSeconds,rank])=>({bib,elapsedSeconds,rank}))});
const entrants=[{bib:245},{bib:901},{bib:902}];
const special={entrants,points:[
 p(1,"CP 1",[[245,600,2],[901,580,1],[902,610,3]]),
 p(2,"CP 2",[[245,1150,1],[901,1180,3],[902,1150,1]]),
 p(3,"CP 3",[[245,1800,2],[902,1790,1]]),
 p(4,"CP 4",[[245,2400,2],[901,2370,1],[902,2410,3]])]};
const a=rows(special,901),b=rows(special,902);
assert.equal(autoRival(special),901);
assert.equal(a[0].gap,20);assert.equal(a[1].gap,-30);
assert.equal(a[1].segmentGap,-50);assert.equal(a[1].segmentRank,2);
assert.equal(a[2].gap,null);assert.equal(a[2].segmentGap,null);
assert.equal(a[3].segmentGap,null);assert.equal(b[3].segmentGap,-20);
assert.equal(b[1].gap,0);assert.equal(summary(a).best.segmentGap,-50);
assert.equal(summary(a).count,3);assert.equal(summary(b).count,4);
assert.equal(format(-50,true),"−00:00:50");
assert.equal(format(null),"—");
assert.equal(rows({entrants,points:[special.points[0],special.points[2]]},902)[1].segmentRank,null);
assert.equal(rows({entrants,points:[p(1,"CP 1",[[245,100],[901,100],[902,101]])]},901)[0].segmentRank,1);
assert.equal(rows({entrants,points:[p(1,"ASS",[[245,100],[901,110]])]},901)[0].segmentGap,-10);
assert.equal(rows({entrants,points:[p(1,"CP",[[245,100],[901,110]])]},null)[0].rank,null);
console.log("16 assertions: rival change, missing points, tie, segment gap, auto rival, independent specials, no invented positions");
