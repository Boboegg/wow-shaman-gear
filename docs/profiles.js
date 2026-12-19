'use strict';
// Level 60 snapshots. Per-spec guide links are also shown in the calculator.
const Builds=(()=>{
  const g=typeof module==='undefined'?Gear:require('./gear.js');
  const melee={dps:8,str:1,hit:.9,crit:.7,agi:.6,exp:.6,ap:.5,haste:.5,sta:.3,bonusarmor:.02,armor:.01};
  const agile={...melee,str:.5,agi:1};
  const guard={dps:3,defense:1.2,sta:1,dodge:1,parry:.9,block:.6,agi:.6,str:.5,hit:.4,exp:.4,blockvalue:.3,ap:.2,crit:.2,armor:.05,bonusarmor:.05};
  const ranged={dps:10,agi:1,hit:.8,crit:.6,ap:.4,rap:.4,haste:.4,sta:.3,mp5:.3,int:.25,armor:.01,bonusarmor:.02};
  const magic={sp:1,hit:.8,crit:.6,haste:.5,mp5:.5,int:.4,sta:.2,pierce:.2,spi:.1};
  const heal={hp:1,sp:1,mp5:1,int:.6,crit:.4,haste:.4,sta:.2};
  const priest={...heal,spi:.4},lock={...magic,shadow:.9,fire:.5};
  const two={...melee,mp5:.3,int:.2};
  const roster={
    shaman:['薩滿',['enh','增強','enhancement','17/33/1'],['ele','元素','elemental','31/4/16'],['res','恢復','restoration','0/0/51']],
    warrior:['戰士',['arms','武器','arms','34/17/0',melee],['fury','狂怒','fury','17/34/0',melee],['prot','防護','protection','0/15/36',guard]],
    paladin:['聖騎士',['hpala','神聖','holy','35/8/8',{...heal,spi:.1}],['tank','防護','protection','10/33/8',{...guard,int:.3,sp:.3,holy:.3,mp5:.3}],['ret','懲戒','retribution','10/8/33',two]],
    hunter:['獵人',['bm','野獸控制','beast-mastery','33/18/0',ranged],['mm','射擊','marksmanship','5/46/0',ranged],['sv','生存','survival','7/12/32',{...agile,mp5:.3,rap:.2,int:.2}]],
    rogue:['盜賊',['sin','刺殺','assassination','31/18/2',agile],['combat','戰鬥','combat','20/31/0',agile],['sub','敏銳','subtlety','9/11/31',agile]],
    priest:['牧師',['disc','戒律','discipline','31/17/3',priest],['holy','神聖','holy','17/31/3',priest],['shadow','暗影','shadow','16/0/35',{...magic,shadow:.9,spi:.2}]],
    mage:['法師',['arcane','秘法','arcane','32/16/3',{...magic,arcane:.9}],['fire','火焰','fire','12/36/3',{...magic,fire:.9}],['frost','冰霜','frost','12/5/34',{...magic,frost:.9}]],
    warlock:['術士',['aff','痛苦','affliction','31/11/9',lock],['demo','惡魔學識','demonology','2/31/18',lock],['dest','毀滅','destruction','7/11/33',lock]],
    druid:['德魯伊',['boom','平衡','balance','35/0/16',{...magic,nat:.9,arcane:.5}],['cat','野性戰鬥','feral','9/31/11',{...agile,str:.9}],['tree','恢復','restoration','20/0/31',{...heal,spi:.4}]]
  };
  const talents={
    enh:{dex:3,quick:2,knowledge:5,concussion:5,purify:0,info:'先祖知識提高 10% 智力。心靈迅敏將智力的 100% 轉為攻強，思想迅捷另加 30% 法術能量。震盪讓閃電箭傷害提高 5%。'},
    ele:{dex:0,quick:0,knowledge:0,concussion:5,purify:0,info:'震盪提高 5% 閃電箭傷害。這套天賦的智力增加魔力和少量法術暴擊，沒有直接轉成法術能量。'},
    res:{dex:0,quick:0,knowledge:0,concussion:0,purify:5,info:'激流配點。淨化 5/5 提高 10% 治療效果，已套用到治療波和治療鏈首跳。未假設目標已經有激流。'}
  };
  const index={};
  for(const [job,[title,...rows]] of Object.entries(roster)){
    for(const [id,label,path,points,w] of rows){
      const shaman=job==='shaman',weights=w?{...w}:null;
      if(weights){
        const type=weights.sp===1?'spell':'melee';
        if(weights.crit)weights[type+'crit']=weights.crit;
        if(weights.hit)weights[type+'hit']=weights.hit;
      }
      const url=shaman?'https://github.com/wowsims/forever/blob/f65190a7a0bc9fed0749a91f5cb544fad15b9a15/ui/specs/shaman/'+path+(id==='res'?'/presets.ts':'/defaults.siml'):'https://forever-tool.com/zh-tw/classes/'+job+'/'+path+'/';
      const sim='https://www.wowsims.com/forever/'+(shaman?'shaman/'+path+'/':'');
      index[id]={id,job,title,label,path,points,weights,url,sim,shaman};
    }
  }
  const labels={...g.labels,...g.metrics,rating:'專精參考分',effectiveInt:'天賦後智力',mix:'10 秒普攻＋閃電箭'};
  const weaponKeys=['low','high','speed','dps'];
  const main={
    enh:['str','int','ap','sp','agi','hit','crit','sta'],
    ele:['int','sp','nat','hit','crit','haste','mp5','sta'],
    res:['int','sp','hp','mp5','crit','spi','sta','haste']
  };
  function focus(id){
    if(main[id])return main[id];
    return Object.keys(index[id].weights).filter(k=>!weaponKeys.includes(k)&&!['spellcrit','spellhit','meleecrit','meleehit'].includes(k)).sort((a,b)=>index[id].weights[b]-index[id].weights[a]).slice(0,8);
  }
  function fromCells(raw,weapon){
    const st=Object.fromEntries(Object.keys(g.labels).map(k=>[k,0]));
    const errors=[],bad=[],name=(raw.name||'').trim();
    const fail=(k,text)=>{bad.push(k);errors.push(text);};
    let any=false;
    for(const k of Object.keys(st)){
      if(!weapon&&weaponKeys.includes(k))continue;
      const value=String(raw[k]??'').trim().normalize('NFKC');
      if(!value)continue;
      any=true;
      const n=Number(value);
      if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)||n>99999||(g.percent.includes(k)&&n>100)||
        (k==='speed'&&(n<.1||n>10))||(k==='dps'&&n===0)){
        fail(k,'請檢查'+g.labels[k]);continue;
      }
      st[k]=n;
    }
    if(any&&weapon&&!errors.length){
      if(st.low||st.high){
        if(!st.low||st.low>st.high)fail(!st.low?'low':'high','請填傷害下限和上限，從小到大');
        else if(!st.speed)fail('speed','請補攻擊速度');
        else{
          const d=(st.low+st.high)/2/st.speed;
          if(st.dps&&Math.abs(st.dps-d)>.11)fail('dps','秒傷與傷害範圍不符，請擇一填寫');
          st.dps=d;
        }
      }else if(st.speed&&!st.dps)fail('dps','請填武器 DPS 或傷害範圍');
    }
    return {st,name,errors,bad,empty:!any,ok:any&&!errors.length};
  }
  function fromText(s){
    const parsed=g.parse(s);
    if(!parsed.ok&&!parsed.empty)throw new Error(parsed.errors.join('、'));
    const row={name:parsed.name};
    for(const [k,n] of Object.entries(parsed.st))if(n&&!(k==='dps'&&parsed.st.high))row[k]=String(n);
    return row;
  }
  function compare(rows,id,weapon,k,base=0,casts=1){
    const b=index[id];
    const options={base,casts,...talents[id]};
    if(b.weights){
      options.weaponWeight=b.weights.dps;
      options.evaluate=({st})=>({...st,rating:Object.entries(b.weights).reduce((sum,[a,w])=>sum+st[a]*w,0)});
    }
    return g.compare(rows.map(row=>fromCells(row,weapon)),options,k);
  }
  return {index,roster,labels,weaponKeys,focus,talents,fromCells,fromText,compare};
})();
if(typeof module!=='undefined')module.exports=Builds;
