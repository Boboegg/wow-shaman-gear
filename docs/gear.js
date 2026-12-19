'use strict';
// Only stat contributions from the selected items, before buffs and target mitigation.
const Gear = (() => {
  const labels = {
    str:'力量', int:'智力', agi:'敏捷', sta:'耐力', spi:'精神', ap:'攻擊強度', sp:'法術能量',
    hp:'額外治療', nat:'自然傷害', fire:'火焰傷害', pierce:'法術穿透', mp5:'每 5 秒回魔',
    crit:'暴擊', hit:'命中', spellhit:'法術命中',spellcrit:'法術暴擊',meleecrit:'近戰暴擊',meleehit:'近戰命中',
    haste:'加速', exp:'降低閃躲招架', armor:'護甲', mana:'額外魔力',
    frost:'冰霜傷害',arcane:'秘法傷害',shadow:'暗影傷害',holy:'神聖傷害',rap:'遠程攻擊強度',
    defense:'防禦',dodge:'閃躲',parry:'招架',block:'格擋',blockvalue:'格擋值',bonusarmor:'護甲強化',
    dps:'武器 DPS', speed:'速度', low:'傷害下限', high:'傷害上限'
  };
  const percent = ['hit','crit','haste','exp','spellhit','spellcrit','meleecrit','meleehit','dodge','parry','block'];
  const aliases = {
    str:'力量|力|str|strength', int:'智力|智|int|intellect', agi:'敏捷|敏|agi|agility',
    sta:'耐力|耐|體力|sta|stam', spi:'精神|精|spi|spirit', ap:'近戰攻擊強度|攻擊強度|攻擊力|攻強|攻强|ap|attack power',
    sp:'法術傷害及治療效果|法術傷害和治療效果|法術傷害與治療效果|法術傷害|法術能量|法術強度|法術威力|法強|法能|法傷|法术|法伤|法數|法術|法力強度|sp|spell power|法',
    hp:'額外治療|治療效果|法術治療|治療量|治療|補量|補|heal|healing',
    nat:'自然法術傷害|自然傷害|自然傷|自然|nature',fire:'火焰法術傷害|火焰傷害|火傷|火焰|fire',
    pierce:'法術穿透|法穿|穿透|pen', mp5:'每5秒回魔|每5秒恢復法力|每5秒恢復|5秒回魔|回魔|mp5',
    crit:'致命一擊機率|致命一擊|致命|暴擊率|爆擊率|暴擊|爆擊|暴|爆|crit',
    spellhit:'法術命中率|法術命中|法命|spellhit', spellcrit:'法術暴擊率|法術暴擊|法術爆擊|法術致命一擊|法爆|法暴|spellcrit',
    meleehit:'物理命中|近戰命中|物命|meleehit',meleecrit:'近戰暴擊|近戰爆擊|物理暴擊|物理爆擊|物爆|meleecrit',
    hit:'命中機率|命中率|命中|hit', haste:'急速|加速|施法速度|haste', exp:'降低閃躲招架|熟練|精準|exp|expertise',
    frost:'冰霜傷害|冰傷',arcane:'秘法傷害|奧術傷害|秘法',shadow:'暗影傷害|暗傷',holy:'神聖傷害|神傷',
    rap:'遠程攻擊強度|遠程攻強|rap',defense:'防禦|防禦技能',dodge:'閃躲|躲閃',parry:'招架',block:'格擋|格擋率',
    blockvalue:'格擋值',bonusarmor:'護甲強化|額外護甲',
    armor:'護甲|護甲值|armor',mana:'魔力|法力|mana',dps:'每秒傷害|每秒傷害值|秒傷|武器dps|dps',
    speed:'攻擊速度|武器速度|攻速|速度|秒|速|speed'
  };
  const nameMap = new Map();
  for (const [id,names] of Object.entries(aliases)) {
    for(const a of names.split('|')) nameMap.set(a.replaceAll(' ',''),id);
  }
  const keys = Array.from(nameMap.keys()).sort((a,b)=>b.length-a.length).join('|');
  const num = '(?:\\d{1,6}(?:\\.\\d{1,4})?|\\.\\d{1,4})';
  const rangeRe = new RegExp('^(?:武器)?(?:傷害|傷|白字)?('+num+')(?:-|~|–|—|至|到|－)('+num+')(?:點)?(?:物理傷害|傷害|傷)?','i');
  const statRe = new RegExp('^(?:('+keys+')(?:[:=]?\\+?)('+num+')(%?)|('+num+')(%?)(?:點)?('+keys+')(%?))','i');
  const weaponCombo = new RegExp('^[/@]('+num+')(?:秒)?(?=$|[,;+])');
  function parse(input){
    const raw = String(input).normalize('NFKC').trim();
    let name = '', body = raw;
    const prefix = /^([^:\n]{1,40}):\s*(.*)$/s.exec(raw);
    if(prefix && !/\d.*\s/.test(prefix[1].trim()) && !nameMap.has(prefix[1].trim().replace(/\s/g,'').toLowerCase()) && !/^(?:武器)?傷害$/u.test(prefix[1].trim())){
      name=prefix[1].trim();body=prefix[2];
    }
    let st = Object.fromEntries(Object.keys(labels).map(k=>[k,0]));
    const errors=[],tokens=[],seen=new Set();
    const add = (id,n,pct=false)=>{
      if (!Number.isFinite(n)||n<0||n>99999||(percent.includes(id)&&n>100)||
          (id==='speed'&&(n<0.1||n>10))|| (pct&&!percent.includes(id))) {
        errors.push('請檢查'+labels[id]+'的數值或單位');return;
      }
      if(seen.has(id)){errors.push(labels[id]+'重複，請合計後輸入一次');return;}
      st[id]=n;seen.add(id);
      if(id!=='low' && id!=='high') tokens.push(labels[id]+' '+n+(percent.includes(id)?'%':(id==='speed'?' 秒':'')));
    };
    const chunks=body.toLowerCase()
      .replace(/(\d)\s*\/\s*(?=\d)/g,'$1/')
      .replace(/(^|\s)(?:武器)?傷害\s*[:=]\s*/g,'$1傷害')
      .replace(/(\d)\s*[-~–—至到]\s*(?=\d)/g,'$1-')
      .replace(/(?:每\s*5\s*秒|5\s*秒)\s*回魔/g,'回魔')
      .replace(/每秒傷害\s*[:=]?\s*(\d+(?:\.\d+)?)/g,'dps$1')
      .replace(/(\d+(?:\.\d+)?)\s*[-~]\s*(\d+(?:\.\d+)?)\s*(?:點)?\s*傷害/g,'$1-$2傷害')
      .replace(/(\d+(?:\.\d+)?[-~]\d+(?:\.\d+)?(?:傷害)?)\s+(\d+(?:\.\d+)?)(?=\s+[+\d]|$)/g,'$1/$2')
      .replace(/(速度|攻速|speed|速)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*秒/g,'$1$2')
      .replace(/(spell|melee)\s+(crit|hit)/g,'$1$2')
      .replace(/(\d)\s*%/g,'$1%').replace(/(spell|attack)\s*power/g,'$1power')
      .replace(/([a-z\u4e00-\u9fff])\s*([:=])\s*/g,'$1$2')
      .replace(/(?:[，、,;；()（）|。]|\s)+/gu,',')
      .replace(/([^\d])[,](?=[-~])/g,'$1')
      .split(',').filter(Boolean);
    const simpleNumber=new RegExp('^\\+?'+num+'%?$');
    for(let j=0;j<chunks.length;j++){
      let chunk=chunks[j], next=chunks[j+1];
      const attr=t=>nameMap.has(t.replace(/^\+|[:=]$/g,''));
      if(next && ((simpleNumber.test(chunk)&&attr(next)) || (attr(chunk)&&simpleNumber.test(next)))){
        chunk+=next; j++;
      }
      let s=chunk;
      while(s){
        s=s.replace(/^[+]+/,''); if(!s) break;
        let m=s.match(rangeRe);
        if(m){
          const a=+m[1],b=+m[2];
          if(a>b||b===0)errors.push('傷害範圍請由小到大填寫');
          add('low',a);add('high',b);tokens.push(a+'–'+b+' 傷害');s=s.slice(m[0].length);continue;
        }
        if((seen.has('low')||seen.has('dps'))&&(m=s.match(weaponCombo))){
          add('speed',+m[1]);s=s.slice(m[0].length);continue;
        }
        m=s.match(statRe);
        if(m){
          let id=nameMap.get(m[1]||m[6]);
          add(id,Number(m[2]||m[4]),!!(m[3]||m[5]||m[7]));
          s=s.slice(m[0].length);continue;
        }
        errors.push('看不懂「'+s.slice(0,24)+'」');break;
      }
    }
    if(seen.has('dps')&&st.dps===0) errors.push('武器 DPS 需要大於 0');
    if(seen.has('low')){
      if(!st.speed) errors.push('有傷害範圍，還要填速度，例如 速度3.5');
      else {
        const d=(st.low+st.high)/2/st.speed;
        if(seen.has('dps')&&Math.abs(d-st.dps)>.11)errors.push('DPS 與傷害範圍不一致，請擇一填寫');
        st.dps=d;
      }
    } else if(st.speed&&!seen.has('dps')) errors.push('有速度，請補傷害範圍或 DPS');
    if(!tokens.length && raw && !errors.length)errors.push('請輸入裝備屬性');
    return {raw,name,st,tokens,errors,empty:!raw,ok:!!raw&&!errors.length&&tokens.length>0};
  }

  const modes = {
    enh:['mix','white','swing','ap','dps','bolt','sp','int','mana','heal'],
    ele:['bolt','sp','mana','int','heal','white','swing','dps','ap'],
    res:['wave','chain','heal','mana','int','bolt','sp','white','swing','dps','ap']
  };
  const metrics = {
    mix:'10 秒普攻＋閃電箭',white:'普攻每秒傷害',swing:'普攻平均每擊',ap:'攻擊強度',dps:'武器原始 DPS',
    bolt:'單發閃電箭',sp:'法術能量',mana:'魔力上限',heal:'治療加成',wave:'單發治療波',chain:'治療鏈首跳',int:'智力',
    str:'力量',agi:'敏捷',sta:'耐力',spi:'精神',hit:'命中',crit:'暴擊',haste:'加速',exp:'降低閃躲招架',
    spellhit:'法術命中',spellcrit:'法術暴擊',meleecrit:'近戰暴擊',meleehit:'近戰命中',
    nat:'自然傷害',fire:'火焰傷害',pierce:'法術穿透',armor:'護甲',mp5:'每 5 秒回魔'
  };
  function calc(item,options){
    const s=item.st, int=s.int*(1+(options.knowledge||0)*.02);
    const ap=s.ap+2*s.str+int*[0,.33,.66,1][options.dex],
      sp=s.sp+int*options.quick*.15, heal=sp+s.hp, mana=s.mana+15*int;
    const healingFactor=1+(options.purify||0)*.02;
    const bolt=(sp+s.nat)*.714*(1+.01*(options.concussion||0)), white=s.dps+ap/14, swing=s.speed?(white+options.base/14)*s.speed:null;
    return {...s,effectiveInt:int,ap,sp,heal,mana,bolt,white,swing,mix:10*white+bolt*options.casts,wave:heal*.857*healingFactor,chain:heal*.714*healingFactor};
  }
  function compare(items,options,key){
    const all=items.map((val,i)=>{
      const input=typeof val==='string'?parse(val):val;
      return {...input,i,values:options.evaluate?options.evaluate(input):calc(input,options)};
    });
    const valid=all.filter(x=>x.ok);
    const issue = all.some(x=>x.errors.length)?all.filter(x=>x.errors.length).map(x=>'ABCDEFGH'[x.i]+' 欄 '+x.errors[0]).join('。'):
      valid.length<2?'至少填入兩件裝備，就會顯示排名。':
      key==='swing'&&valid.some(x=>!x.st.speed)?'要比較平均每擊，請幫每把武器填速度。':
      key==='dps'&&valid.every(x=>!x.st.dps)?'請輸入每把武器的 DPS 或傷害範圍與速度。':
      (['white','mix','dps'].includes(key)||(key==='rating'&&options.weaponWeight))&&valid.some(x=>x.st.dps)&&valid.some(x=>!x.st.dps)?
      '請補齊每把武器的 DPS 或傷害與速度，才能一起比較。':'';
    const score=x=>Math.round(x.values[key]*100)/100;
    const ranked=issue?[]:valid.slice().sort((a,b)=>score(b)-score(a));
    const best=ranked.filter(x=>score(x)===score(ranked[0]));
    return {all,valid,issue,ranked,best,score};
  }
  return {parse,calc,compare,modes,metrics,labels,percent};
})();
if(typeof module!=='undefined') module.exports=Gear;
