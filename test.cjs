'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse,calc,compare}=require('./docs/gear.js');
const enh={dex:3,quick:2,base:0,casts:1};
const caster={dex:0,quick:0,base:0,casts:1};
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
const ok=input=>{const p=parse(input);assert.equal(p.ok,true,input+' '+p.errors.join(' '));return p;};

test('繁中、英文、全形、次序及空格',()=>{
  for(const v of ['5智 10法數','智力 +5 法術能量 +10','5int 10spell power','５智、１０法術','5 智 10 法傷','+5智力+10法強','智力：5 法術傷害：10']){
    const s=ok(v).st;assert.equal(s.int,5);assert.equal(s.sp,10);
  }
  const s=ok('法術命中 1% 2%暴擊 1法爆 3%物理命中 1%近戰暴擊 5秒回魔 8').st;
  assert.deepEqual([s.spellhit,s.crit,s.spellcrit,s.meleehit,s.meleecrit,s.mp5],[1,2,1,3,1,8]);
});
test('比較範例與排序切換',()=>{
  const items=['5智 10法數','10智'];
  const r=compare(items,enh,'mix');
  assert.equal(r.best[0].i,0);assert.deepEqual(r.ranked.map(r.score),[11.78,9.28]);
  assert.equal(compare(items,enh,'mana').best[0].i,1);
  assert.equal(compare(items,enh,'white').best[0].i,1);
  assert.equal(compare(items,caster,'bolt').score(compare(items,caster,'bolt').best[0]),7.14);
  const v=compare(['甲：10力','乙：10智'],enh,'ap').all;
  assert.deepEqual(v.map(x=>[x.name,x.values.ap,x.values.sp,x.values.mana]),[['甲',20,0,0],['乙',10,3,150]]);
});
test('天賦等級與閃電箭發數',()=>{
  for(const [dex,ap] of [0,33,66,100].entries()){
    const v=calc(ok('100智 5自然傷害 15治療'),{...enh,dex,quick:1,casts:2});
    approx(v.ap,ap);approx(v.sp,15);approx(v.bolt,20*.714);approx(v.mix,ap/14*10+2*.714*20);
    approx(v.wave,30*.857);approx(v.chain,30*.714);
  }
});
test('三枚戒指與四件武器',()=>{
  const rings=compare(['12智 5法傷','7智 7精神 8法傷','7智 18法傷 2法穿'],caster,'bolt');
  assert.equal(rings.best[0].i,2);approx(rings.best[0].values.bolt,12.852);
  const list=['80-120傷害 速度3.5 10力','88-132/3.8 12智','32DPS 速度3.3 6力','70-98傷害 速度3.0 20法傷'];
  const a=compare(list,enh,'white');assert.deepEqual(a.ranked.map(x=>x.i),[2,0,1,3]);
  const b=compare(list,{...enh,base:400},'swing');assert.equal(b.best[0].i,1);
  approx(b.best[0].values.swing,110+412/14*3.8);
  for(const v of ['80 – 120 傷害 速度 3.5 秒','80-120 3.5','80~120/3.5','速度3.5 80-120傷害 (每秒傷害28.6)']){
    approx(ok(v).st.dps,100/3.5);
  }
});
test('八件同時比較、平手、空格及防誤判',()=>{
  const eight=compare(['8力','1力','2力','3力','4力','5力','6力','8力'],enh,'mix');
  assert.equal(eight.ranked.length,8);assert.deepEqual(eight.best.map(x=>x.i),[0,7]);
  assert.equal(compare(['','1智','2力'],enh,'mix').ranked.length,2);
  for(const v of ['10智力 5未知','10智 20智','1%力量','80-120','30-10 速度2','速度3.5','0dps','80-120/3.5 33dps','1法穿 105%命中']){
    assert.equal(parse(v).ok,false,v);assert.equal(compare(['5智','8智',v],enh,'mix').ranked.length,0);
  }
  for(const k of ['white','swing','mix','dps'])assert.ok(compare(['30dps','5智'],enh,k).issue);
  assert.ok(compare(['30dps','29dps'],enh,'swing').issue);
  assert.ok(compare(['5智','10智'],enh,'dps').issue);
});
