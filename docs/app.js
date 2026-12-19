'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const el=(tag,cls='',text='')=>{
    const n=document.createElement(tag); n.className=cls; n.textContent=text; return n;
  };
  const eg={
    simple:['5智 10法數','10智'],
    strength:['10力','10智'],
    rings:['淨化戒指：12智 5法傷','拉格雷的徽記之戒：7智 7精神 8法傷','奧格瑪之眼：7智 18法傷 2法穿'],
    weapons:['戰斧：80-120傷害 速度3.5 10力','重錘：88-132傷害 速度3.8 12智','長柄斧：32DPS 速度3.3 6力','戰杖：70-98傷害 速度3.0 20法傷']
  };
  const specs={enh:'增強',ele:'元素',res:'恢復'};
  const letters='ABCDEFGH';
  const name=x=>x.name||'裝備 '+letters[x.i];
  const defaultOptions=s=>({dex:s==='enh'?3:0,quick:s==='enh'?2:0,base:0,casts:1});
  const skill=Object.fromEntries(Object.keys(specs).map(k=>[k,defaultOptions(k)]));
  const chosen={};
  const storeKey='shaman-equipment-v1';
  const hint=$('pasteNote').textContent;
  const sign=(v,k)=>v+(Gear.percent.includes(k)?'%':'');
  const fmt=n=>Number(n.toFixed(2)).toLocaleString('zh-TW',{maximumFractionDigits:2});
  let items=eg.simple.slice(),spec='enh',backup=null,composing=false;
  const optionRanges={dex:3,quick:2,casts:10,base:99999};
  try{
    const prev=JSON.parse(localStorage.getItem(storeKey));
    if(prev && Object.hasOwn(specs,prev.spec)){
      if(Array.isArray(prev.items)&&prev.items.length>=2&&prev.items.length<=8&&
        prev.items.every(x=>typeof x==='string'&&x.length<=350))items=prev.items;
      spec=prev.spec;
      for(const s of Object.keys(specs)){
        for(const [k,max] of Object.entries(optionRanges)){
          const n=prev.skill?.[s]?.[k];
          if(Number.isInteger(n)&&n>=0&&n<=max)skill[s][k]=n;
        }
        if(Object.hasOwn(Gear.metrics,prev.chosen?.[s]) && (s==='enh'||prev.chosen[s]!=='mix')) chosen[s]=prev.chosen[s];
      }
    }
  }catch{}
  function save(){
    try {localStorage.setItem(storeKey, JSON.stringify({items,spec,skill,chosen}));}
    catch{$('saved').textContent='本次輸入只保留到關閉頁面';}
  }
  const mode=()=>chosen[spec]||Gear.modes[spec][0];
  const metricLabel=k=>k==='mix'?'10 秒普攻＋'+skill.enh.casts+' 發閃電箭':Gear.metrics[k];
  function menu(){
    for(const b of document.querySelectorAll('[data-spec]'))b.setAttribute('aria-pressed',b.dataset.spec===spec);
    $('mode').replaceChildren();
    for(const [list,text] of [[Gear.modes[spec],'常用指標'],[Object.keys(Gear.metrics).filter(k=>k!=='mix'&&!Gear.modes[spec].includes(k)),'其他屬性']]){
      const group=el('optgroup'); group.label=text;
      for(const k of list)group.append(new Option(metricLabel(k),k));
      $('mode').append(group);
    }
    $('mode').value=mode();
  }
  function remember(){
    backup={items:items.slice(),spec,chosen:{...chosen}};
    $('back').hidden=false;
  }
  function loadExample(key,preview=false){
    remember();
    items=eg[key].slice();
    if(key==='weapons'){spec='enh'; chosen.enh='white';}
    else delete chosen[spec];
    menu(); fields(); update(preview);
  }
  function paste(e,i){
    const data=e.clipboardData.getData('text/plain');
    if(!/[\r\n\t]/.test(data)&&data.length<=350)return;
    e.preventDefault();
    const lines=data.split(/\r?\n|\r/).map(x=>x.trim().replace(/\t+/g,' ')).filter(Boolean);
    if(lines.length>8-i||lines.some(x=>x.length>350)){
      $('pasteNote').textContent='這次沒有貼上。從這格起可貼 '+(8-i)+' 行，每行限 350 字。';return;
    }
    if(!lines.length)return;
    remember();items.splice(i,lines.length,...lines);
    fields();update();$('entry'+(i+lines.length-1)).focus();
  }
  function fields(){
    $('rows').replaceChildren();
    items.forEach((val,i)=>{
      const row=$('item').content.firstElementChild.cloneNode(true);
      const field=row.querySelector('input'),badge=row.querySelector('label'),remove=row.querySelector('button');
      badge.textContent=letters[i];
      field.id=badge.htmlFor='entry'+i; field.value=val;
      field.placeholder=i%2?'例如 10智':'例如 5智 10法傷';
      field.setAttribute('aria-label','裝備 '+letters[i]);
      row.querySelector('.tags').id='tags'+i;field.setAttribute('aria-describedby','tags'+i);
      field.addEventListener('compositionstart',()=>{composing=true;});
      const refresh=()=>{items[i]=field.value;update();};
      field.addEventListener('compositionend',()=>{composing=false;refresh();});
      field.addEventListener('input',()=>{if(!composing)refresh();});
      field.addEventListener('paste',e=>paste(e,i));
      field.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&!composing&&!e.isComposing){
          if(i===items.length-1 && items.length<8)add();else $('entry'+((i+1)%items.length)).select();
        }
      });
      remove.title=(items.length===2?'清空':'移除')+'裝備 '+letters[i];
      remove.setAttribute('aria-label',remove.title);
      remove.addEventListener('click',()=>{
        remember();if(items.length>2)items.splice(i,1);else items[i]='';
        fields();update();$('entry'+Math.min(i,items.length-1)).focus();
      });
      $('rows').append(row);
    });
    $('add').disabled=items.length>=8;
    $('count').textContent=items.length+' / 8';
  }
  function add(){
    if(items.length===8)return;
    items.push('');fields();update();$('entry'+(items.length-1)).focus();
  }
  function icon(id){
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'),u=document.createElementNS(ns,'use');
    u.setAttribute('href','#'+id);svg.setAttribute('aria-hidden','true');svg.append(u);return svg;
  }
  const applied={
    mix:['dps','ap','str','int','sp','nat'],white:['dps','ap','str','int'],swing:['dps','ap','str','int'],
    bolt:['sp','int','nat'],sp:['sp','int'],ap:['ap','str','int'],mana:['int','mana'],
    heal:['sp','hp','int'],wave:['sp','hp','int'],chain:['sp','hp','int']
  };
  function ranking(r){
    const out=$('conclusion'),ranks=$('ranks'),notes=$('notes'),k=mode(),opt=skill[spec];
    ranks.replaceChildren();out.replaceChildren();notes.replaceChildren();
    out.className=r.issue?'empty':'';
    if(r.issue){out.textContent=r.issue;return;}
    const [top,next]=r.ranked, best=r.score(top),tie=r.best.length>1;
    const title=el('strong','',tie?(r.best.length===r.ranked.length?'全部平手':r.best.map(x=>letters[x.i]).join('、')+' 並列第一'):name(top)+' 領先');
    const delta=best-r.score(next);
    const gain=el('span','gain',tie?'此項數值相同':'比 '+letters[next.i]+' 多 '+sign(fmt(delta),k));
    out.append(icon('crown'),title,gain);
    for(const x of r.ranked){
      const leading=r.best.includes(x),row=el('div','rank'+(leading?' winning':''));
      const val=r.score(x),bar=el('div','track'),fill=el('div','fill');
      fill.style.width=(best>0?val/best*100:0)+'%';
      bar.append(fill);
      const label=el('span','rname',x.name||'裝備 '+letters[x.i]);
      label.title=x.name||x.raw;
      const right=el('strong','score',sign(val.toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2}),k));
      row.append(el('span','letter',letters[x.i]),label,right,bar);
      ranks.append(row);
    }
    const details={
      mix:'10 秒普攻加 '+opt.casts+' 發瞬發閃電箭，只計裝備增加的傷害。',
      white:'每秒普攻傷害只計武器與裝備攻強，不含風怒。',
      swing:opt.base?'已計入卸下武器後的 '+opt.base+' 攻強。':'目前只算武器本身，請在天賦設定補上卸下武器後的攻強。',
      dps:'只比較武器白字秒傷，不含攻強。',bolt:'每發閃電箭增加的傷害，不含法術基礎值。',
      wave:'每次治療波增加的治療量。',chain:'只比較治療鏈第一跳增加的治療量。',
      heal:'合計法術能量和額外治療量。',ap:'含力量、攻強和天賦帶來的攻強。',sp:'含智力天賦加成。',mana:'每點智力增加 15 魔力，另計額外魔力。'
    };
    notes.append(el('p','',details[k]||'只比較這一項屬性，未套用上限。'));
    if(applied[k]||k==='dps'){
      let used=applied[k]||[k];
      if(!opt.casts&&k==='mix')used=applied.white;
      if(k==='swing')used=[...used,'speed'];
      const ignored=Object.keys(Gear.labels).filter(id=>!['low','high','speed'].includes(id)&&!used.includes(id)&&r.valid.some(v=>v.st[id]));
      if(ignored.length)notes.append(el('p','', '本項未計入 '+ignored.map(id=>Gear.labels[id]).join('、')+'。'));
      if(used.includes('int')&&k!=='mana'&&r.valid.some(x=>x.st.int)){
        const conv=[];
        if(used.includes('ap'))conv.push([0,33,66,100][opt.dex]+'% 轉攻強');
        if(used.includes('sp'))conv.push(opt.quick*15+'% 轉法傷');
        if(conv.length)notes.append(el('p','', '智力換算　'+conv.join('、')+'。'));
      }
    }
    if(k!=='mana'&&!tie){
      const alt=r.valid.slice().sort((a,b)=>b.values.mana-a.values.mana)[0];
      const more=alt.values.mana-top.values.mana;
      if(more>0)notes.append(el('p','trade', '若重視續航，'+letters[alt.i]+' 比 '+letters[top.i]+' 多 '+fmt(more)+' 魔力。'));
    }
  }
  function table(r){
    const detail=$('detail');detail.replaceChildren();
    if(!r.valid.length){detail.append(el('p','empty','填入裝備後，這裡會列出每件的屬性與加成。'));return;}
    const cols=r.valid, w=cols.some(x=>x.st.dps>0);
    const t=el('table');t.setAttribute('aria-label','裝備數值比較');
    const head=t.createTHead().insertRow();head.append(el('th','','屬性與加成'));
    for(const x of cols){
      const th=el('th');th.append(el('b','',letters[x.i]),document.createTextNode(x.name||'裝備 '+letters[x.i]));
      th.scope='col';head.append(th);
    }
    const body=t.createTBody();
    const main=[mode(),...(w?['dps','speed','white','swing']:[]),...(spec==='enh'?['ap','sp','bolt','mana','white']:spec==='ele'?['sp','mana']:['heal','mana','wave','chain'])];
    const present=Object.keys(Gear.metrics).filter(k=>cols.some(x=>x.st[k]||(['ap','sp'].includes(k)&&x.values[k])));
    for(const k of new Set([...main,...present])){
      const line=body.insertRow(),th=el('th','',k==='speed'?'武器速度（秒）':metricLabel(k));
      th.scope='row';line.append(th);
      if(k===mode())line.classList.add('current');
      const values=cols.map(x=>(['speed','swing','dps'].includes(k)&&!x.values[k])?null:x.values[k]);
      const rounded=values.map(v=>v==null?null:Math.round(v*100)/100);
      const max=Math.max(...rounded),min=Math.min(...rounded);
      for(const val of rounded){
        const highlight=val!=null&&k!=='speed'&&max>min&&val===max&&cols.length>1&&!r.issue;
        line.append(el('td',highlight?'gold':'',val==null?'—':sign(fmt(val),k)));
      }
    }
    detail.append(t);
  }
  function update(preview=false){
    $('pasteNote').textContent=hint;
    const r=Gear.compare(items,skill[spec],mode());
    for(const x of r.all){
      const warning=x.errors.length>0, input=$('entry'+x.i);
      input.setAttribute('aria-invalid',warning?'true':'false');
      input.closest('.entry').classList.toggle('invalid',warning);
      $('tags'+x.i).textContent=warning?x.errors.join('、'):x.tokens.join('　·　');
    }
    for(const b of document.querySelectorAll('[data-eg]'))b.setAttribute('aria-pressed',JSON.stringify(eg[b.dataset.eg])===JSON.stringify(items));
    ranking(r);table(r);
    if(preview)$('saved').textContent='範例預覽，編輯後才會儲存';
    else{$('saved').textContent='只在這台裝置保存輸入';save();}
  }
  for(const b of document.querySelectorAll('[data-spec]'))b.addEventListener('click',()=>{
    spec=b.dataset.spec;menu();update();
  });
  for(const b of document.querySelectorAll('[data-eg]'))b.addEventListener('click',()=>loadExample(b.dataset.eg));
  $('mode').addEventListener('change',()=>{chosen[spec]=$('mode').value;update();});
  $('add').addEventListener('click',add);
  $('back').addEventListener('click',()=>{
    if(!backup)return;
    items=backup.items;spec=backup.spec;
    for(const k in specs)chosen[k]=backup.chosen[k];
    $('back').hidden=true;backup=null;menu();fields();update();
  });
  $('reset').addEventListener('click',()=>{
    if(items.some(x=>x))remember();
    items=['',''];fields();update();$('entry0').focus();
  });
  const populate=opt=>{for(const key in opt)$(key).value=opt[key];};
  $('settings').addEventListener('click',()=>{
    $('optTitle').textContent=specs[spec]+'薩滿 · 天賦設定';
    $('castSetting').hidden=spec!=='enh';
    populate(skill[spec]);$('preferences').showModal();
  });
  $('defaults').addEventListener('click',()=>populate(defaultOptions(spec)));
  $('options').addEventListener('submit',e=>{
    e.preventDefault();
    for(const key in optionRanges)skill[spec][key]=Number($(key).value);
    $('preferences').close();menu();update();
  });
  for(const id of ['help','method'])$(id).addEventListener('click',()=>{
    $('guide').showModal();$('guide').scrollTop=id==='help'?0:$('guide').scrollHeight;
  });
  for(const b of document.querySelectorAll('.close'))b.addEventListener('click',()=>b.closest('dialog').close());
  for(const a of document.querySelectorAll('.sources a')){a.target='_blank';a.rel='noopener noreferrer';}
  function presetFromURL(){
    const preset=location.hash.slice(1);
    if(!Object.hasOwn(eg,preset))return false;
    loadExample(preset,true);
    try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    return true;
  }
  window.addEventListener('hashchange',presetFromURL);
  if(!presetFromURL()){menu();fields();update();}
})();
