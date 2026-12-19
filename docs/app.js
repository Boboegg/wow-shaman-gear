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
  const {index,roster,labels,weaponKeys,focus,talents,fromText,compare}=Builds;
  const ABC='ABCDEFGH',storeKey='gear60-v2';
  const fmt=n=>Number(n.toFixed(2)).toLocaleString('zh-TW',{maximumFractionDigits:2});
  const sign=(v,k)=>v+(Gear.percent.includes(k)?'%':'');
  const name=x=>x.name||'裝備 '+ABC[x.i];
  const inputs=Object.keys(Gear.labels);
  const utility=inputs.filter(k=>!weaponKeys.includes(k));
  const rawLabels={ap:'額外攻強',sp:'法術能量',hp:'額外治療',low:'傷害下限',high:'傷害上限',speed:'攻速（秒）',dps:'武器 DPS'};
  let rows=[{},{}],id='enh',weapon=false,extra=false,backup=null,custom='',base=0,casts=1,keys=[],preview=false;
  const role=()=>index[id];
  const mode=()=>custom||(id==='enh'?(weapon?'white':'mix'):id==='ele'?'bolt':id==='res'?'wave':'rating');
  const title=k=>k==='mix'?'10 秒普攻＋'+casts+' 發閃電箭':labels[k];
  const save=()=>{
    if(preview){$('saved').textContent='範例預覽，修改後才會儲存';return;}
    try{
      localStorage.setItem(storeKey,JSON.stringify({rows,id,weapon,base,casts,custom}));
      $('saved').textContent='輸入只存於此瀏覽器';
    }catch{$('saved').textContent='這次變更只保留到關閉頁面';}
  };
  function remember(){
    backup={rows:rows.map(r=>({...r})),id,weapon,custom,base,casts,extra,preview};
    $('back').hidden=false;
  }
  function readStored(){
    try{
      const v=JSON.parse(localStorage.getItem(storeKey));
      const v1=JSON.parse(localStorage.getItem('shaman-equipment-v1'));
      if(v&&Object.hasOwn(index,v.id)&&Array.isArray(v.rows)&&v.rows.length>=2&&v.rows.length<=8){
        rows=v.rows.map(x=>Object.fromEntries(Object.entries(x).filter(([k])=>inputs.includes(k)||k==='name')));
        id=v.id;weapon=!!v.weapon;custom=v.custom||'';
        if(Number.isInteger(v.base)&&v.base>=0&&v.base<=99999)base=v.base;
        if(Number.isInteger(v.casts)&&v.casts>=0&&v.casts<=10)casts=v.casts;
      }else if(v1?.items?.length>=2&&v1.items.length<=8){
        if(Object.hasOwn(talents,v1.spec))id=v1.spec;
        const old=v1.skill?.enh;
        if(Number.isInteger(old?.base))base=old.base;
        if(Number.isInteger(old?.casts))casts=old.casts;
        if(JSON.stringify(v1.items)!==JSON.stringify(eg.simple)){
          rows=v1.items.map(fromText);weapon=rows.some(r=>r.dps||r.high);
        }
      }
    }catch{$('notice').textContent='原始紀錄仍保留，未能自動帶入。';}
  }
  function menu(){
    const b=role(),modes=b.shaman?[...Gear.modes[id],'effectiveInt']:['rating',...focus(id),'dps'];
    const available=new Set([...modes,...utility]);
    if(!weapon)for(const k of ['dps','swing'])available.delete(k);
    if(!available.has(custom))custom='';
    $('mode').replaceChildren(...[...available].map(k=>new Option(title(k),k)));
    $('mode').value=mode();
    $('base').value=base||'';$('casts').value=casts;
    $('job').value=b.job;$('specs').replaceChildren();
    for(const [code,label] of roster[b.job].slice(1)){
      const btn=el('button','',label);
      if(b.shaman)btn.prepend(icon({enh:'axes',ele:'bolt',res:'drop'}[code]));
      btn.dataset.spec=code;btn.setAttribute('aria-pressed',id===code);
      btn.onclick=()=>switchSpec(code);
      $('specs').append(btn);
    }
    $('build').textContent='60 級配點　'+b.points+'　ⓘ';
    $('profileTitle').textContent=b.label+b.title+' · '+b.points;
    $('effect').textContent=b.shaman?talents[id].info:'依 Forever Tool 60 級參考配點與專精權重估分。未逐項模擬天賦，分數只適用於同部位比較。';
    $('sim').href=b.sim;
    $('normal').setAttribute('aria-pressed',!weapon);$('weapon').setAttribute('aria-pressed',weapon);
    $('hint').textContent=weapon?'填傷害上下限與攻速，或直接填 DPS。其他屬性可留白。':'每件裝備一欄，只填有的數值。按 Enter 往下，Tab 往右。';
    $('add').disabled=rows.length===8;
  }
  function switchSpec(code){id=code;custom='';extra=false;redraw();}
  function grid(){
    const visible=focus(id),others=utility.filter(k=>!visible.includes(k));
    keys=[...(weapon?weaponKeys:[]),...visible,...others.filter(k=>extra||rows.some(r=>r[k]))];
    $('more').textContent=extra?'－ 收合其他屬性':'＋ 其他屬性';
    $('more').setAttribute('aria-expanded',extra);
    const t=el('table','editor');
    t.style.minWidth='calc(var(--col-min, 135px) * '+rows.length+' + var(--label-min, 128px))';
    const head=t.createTHead().insertRow();head.append(el('th','','裝備名稱'));
    rows.forEach((row,i)=>{
      const th=el('th'),wrap=el('div','gearname'),n=el('input'),del=el('button','remove');
      n.value=row.name||'';n.placeholder='名稱';n.maxLength=40;
      n.setAttribute('aria-label',ABC[i]+' 名稱');
      n.oninput=()=>{row.name=n.value;update();};
      del.title=(rows.length===2?'清除':'移除')+' '+ABC[i];del.setAttribute('aria-label',del.title);del.append(icon('x'));
      del.onclick=()=>{remember();if(rows.length===2)rows[i]={};else rows.splice(i,1);redraw();};
      wrap.append(el('b','',ABC[i]),n,del);th.append(wrap);head.append(th);
    });
    const body=t.createTBody();
    for(const [j,k] of keys.entries()){
      const tr=body.insertRow(),caption=rawLabels[k]||Gear.labels[k];
      if(weaponKeys.includes(k))tr.className='weaponRow';
      const label=el('th','',caption+(Gear.percent.includes(k)?' %':''));
      label.scope='row';tr.append(label);
      rows.forEach((row,i)=>{
        const cell=tr.insertCell(),v=el('input');
        v.type='number';v.min=k==='speed'?'0.1':'0';v.step='any';v.inputMode='decimal';
        v.max=Gear.percent.includes(k)?'100':k==='speed'?'10':'99999';
        v.placeholder=k==='speed'?'秒':'—';v.value=row[k]||'';v.id=k+i;
        v.setAttribute('aria-label',ABC[i]+' '+caption);
        v.onfocus=()=>v.select();
        v.oninput=()=>{row[k]=v.validity.badInput?'?':v.value;update();};
        v.onkeydown=e=>{
          if(e.key==='Enter'&&!e.isComposing){
            e.preventDefault();
            const at=j+(e.shiftKey?-1:1);
            const idx=at<0?(i+rows.length-1)%rows.length:at===keys.length?(i+1)%rows.length:i;
            $(keys[(at+keys.length)%keys.length]+idx).focus();
          }
          if(e.key==='ArrowUp'||e.key==='ArrowDown')e.preventDefault();
        };
        v.onpaste=e=>pasteCells(e,j,i);
        cell.append(v);
      });
    }
    $('matrix').replaceChildren(t);
  }
  function pasteCells(e,j,i){
    const data=e.clipboardData.getData('text/plain').trim().normalize('NFKC');
    if(!/[\r\n\t]/.test(data)&&/^[0-9.]+$/.test(data))return;
    e.preventDefault();
    const block=data.split(/\r?\n|\r/).map(s=>s.split('\t').map(t=>t.trim()));
    if(block.some(line=>line.some(v=>v&&!/^(?:\d+\.?\d*|\.\d+)$/.test(v)))){
      $('raw').value=data;$('error').textContent='';$('paste').showModal();return;
    }
    if(block.length+j>keys.length||block.some(line=>line.length+i>8)){
      $('notice').textContent='超出可見欄位或八件上限，這次沒有貼上。';return;
    }
    remember();
    block.forEach((line,y)=>line.forEach((v,x)=>{
      if(!rows[x+i])rows[x+i]={};
      rows[x+i][keys[y+j]]=v;
    }));
    redraw();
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
    const out=$('conclusion'),ranks=$('ranks'),notes=$('notes'),k=mode(),b=role();
    ranks.replaceChildren();out.replaceChildren();notes.replaceChildren();
    out.className=r.issue?'empty':'';
    if(r.issue){
      out.textContent=r.issue;
      out.classList.toggle('bad',r.all.some(x=>x.errors.length));
      if(!r.valid.length&&!r.all.some(x=>x.errors.length)){
        const buttons=el('div','try');
        for(const [key,label] of [['simple','試填智力與法傷'],['weapons','比較四把武器']]){
          const btn=el('button','',label);btn.onclick=()=>setRows(eg[key]);buttons.append(btn);
        }
        out.append(buttons);
      }
      return;
    }
    const [top,next]=r.ranked, best=r.score(top),tie=r.best.length>1;
    const title=el('strong','',tie?(r.best.length===r.ranked.length?'全部平手':r.best.map(x=>ABC[x.i]).join('、')+' 並列第一'):name(top)+' 領先');
    const delta=best-r.score(next);
    const gain=el('span','gain',tie?'此項數值相同':'比 '+ABC[next.i]+' 多 '+sign(fmt(delta),k));
    if(!best){
      out.className='empty';
      out.textContent='此指標沒有可計算的加成，可切換指標或看下方屬性明細。';
    }else out.append(icon('crown'),title,gain);
    for(const x of best?r.ranked:[]){
      const leading=r.best.includes(x),row=el('div','rank'+(leading?' winning':''));
      const val=r.score(x),bar=el('div','track'),fill=el('div','fill');
      fill.style.width=(best>0?val/best*100:0)+'%';
      bar.append(fill);
      const label=el('span','rname',x.name||'裝備 '+ABC[x.i]);
      label.title=name(x);
      const right=el('strong','score',sign(val.toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2}),k));
      row.append(el('span','letter',ABC[x.i]),label,right,bar);
      ranks.append(row);
    }
    const notesByKey={
      rating:'依 '+b.label+' 的同部位屬性權重加總，分數越高越好。這不是實戰 DPS。',
      mix:'10 秒普攻加 '+casts+' 發閃電箭的傷害增量。未計風怒與氣漩武器層數。',
      bolt:'閃電箭每發增加的傷害，不含法術基礎值與暴擊。',
      wave:'治療波每次增加的治療量。',chain:'治療鏈首跳增加的治療量。',
      white:'只計武器秒傷和裝備攻強，不含風怒與技能。',dps:'武器原始秒傷，不含攻強。',
      swing:base?'已計入卸下武器後的 '+base+' 攻強。':'可在下方填寫卸下武器後的攻強，算出慢武器的每擊優勢。',
      mana:'每點天賦後智力提供 15 魔力。',sp:'包含智力天賦提供的額外法術能量。',heal:'合計法術能量和額外治療。'
    };
    notes.append(el('p','',notesByKey[k]||'只比較此項屬性，未計上限。'));
    const used=new Set(k==='rating'?Object.keys(b.weights):applied[k]||[k==='effectiveInt'?'int':k]);
    if(b.shaman&&applied[k]&&!talents[id].quick&&k!=='mana')used.delete('int');
    if(k==='mix'&&!casts){used.delete('sp');used.delete('nat');}
    const ignored=[...utility,'dps'].filter(stat=>!used.has(stat)&&r.valid.some(x=>x.st[stat]));
    if(ignored.length)notes.append(el('p','exclude', '本項未計入 '+ignored.map(v=>Gear.labels[v]).join('、')+'。'));
    if(b.shaman&&k!=='mana'&&!tie){
      const alt=r.valid.slice().sort((a,b)=>b.values.mana-a.values.mana)[0];
      const more=alt.values.mana-top.values.mana;
      if(more>.005)notes.append(el('p','trade', '若重視續航，'+ABC[alt.i]+' 比 '+ABC[top.i]+' 多 '+fmt(more)+' 魔力。'));
    }
  }
  function table(r){
    const detail=$('detail');detail.replaceChildren();
    if(!r.valid.length){detail.append(el('p','empty','填入裝備後，這裡會列出每件的屬性與加成。'));return;}
    const cols=r.valid, w=cols.some(x=>x.st.dps>0);
    const t=el('table');t.setAttribute('aria-label','裝備數值比較');
    const head=t.createTHead().insertRow();head.append(el('th','','屬性與加成'));
    for(const x of cols){
      const th=el('th');th.append(el('b','',ABC[x.i]),document.createTextNode(x.name||''));
      th.scope='col';head.append(th);
    }
    const body=t.createTBody();
    const main=[mode(),...(w?(role().shaman?['dps','speed','white','swing']:['dps','speed']):[]),...(id==='enh'?['ap','sp','bolt','mana','white','effectiveInt']:id==='ele'?['sp','mana','bolt']:id==='res'?['heal','mana','wave','chain']:['rating'])];
    const present=utility.filter(k=>cols.some(x=>x.st[k]||(['ap','sp'].includes(k)&&x.values[k])));
    for(const k of new Set([...main,...present])){
      const line=body.insertRow(),th=el('th','',k==='speed'?'武器速度（秒）':title(k));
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
  function update(asPreview=false){
    preview=asPreview;
    $('notice').textContent='';
    const r=compare(rows,id,weapon,mode(),base,casts);
    for(const item of r.all){
      for(const k of keys){
        const cell=$(k+item.i);
        cell.setAttribute('aria-invalid',item.bad.includes(k)?'true':'false');
        if(k==='dps')cell.placeholder=item.st.high&&item.st.dps?fmt(item.st.dps):'—';
      }
    }
    $('baseLine').hidden=!(weapon&&role().shaman);
    $('castLine').hidden=mode()!=='mix';
    ranking(r);table(r);save();
  }
  function redraw(asPreview=false){menu();grid();update(asPreview);}
  function setRows(list,isPreview=false){
    const newRows=list.map(fromText);
    remember();rows=newRows;
    if(rows.length===1)rows.push({});
    weapon=rows.some(v=>v.high||v.dps);
    extra=false;custom='';redraw(isPreview);
  }
  function info(){
    const b=role(),section=$('explain'),link=el('a','',b.shaman?'查看 WoWSims 預設配點 ↗':'查看 Forever Tool 專精指南 ↗');
    link.href=b.url;link.target='_blank';link.rel='noopener noreferrer';
    section.replaceChildren(el('h3','',b.label+b.title+' · 60 級 '+b.points),el('p','',$('effect').textContent),link);
    if(b.shaman){
      section.append(el('p','','配點順序為元素、增強、恢復。只計所列天賦對裝備的直接加成，保留小數。實際角色面板可能取整。'),
        el('p','','每點力量增加 2 攻強，每點智力增加 15 魔力。武器 DPS ＝（傷害下限＋上限）÷ 2 ÷ 速度。普攻秒傷再加裝備攻強 ÷ 14。平均每擊另加入卸下武器時的攻強換算，再乘武器速度。'),
        el('p','','法術能量與自然傷害之和乘以 0.714 是閃電箭的基礎加成。治療波和治療鏈首跳分別乘以 0.857、0.714。最後再套用震盪或淨化的倍率。10 秒比較假設閃電箭不占用普攻時間。'));
    }else{
      section.append(el('p','','本專精按下列每點權重加總。武器欄只計主手或雙手，獸王與射擊獵人計遠程武器。未對副手、魔杖或變形攻擊另外建模。治療專精的參考配點可能偏練等，分數使用治療權重。'),
        el('p','coeff',Object.entries(b.weights).map(([k,v])=>Gear.labels[k]+' × '+v).join('、')));
    }
    $('guide').showModal();$('guide').scrollTop=0;
  }
  for(const [k,[n]] of Object.entries(roster))$('job').add(new Option(n,k));
  for(let i=0;i<=10;i++)$('casts').add(new Option(i+' 發',i));
  $('job').onchange=()=>switchSpec(roster[$('job').value][1][0]);
  $('mode').onchange=()=>{custom=$('mode').value;update();};
  $('base').oninput=()=>{
    base=Math.min(99999,Math.max(0,Math.round(Number($('base').value)||0)));
    update();
  };
  $('base').onchange=()=>{$('base').value=base;};
  $('casts').onchange=()=>{casts=Number($('casts').value);menu();update();};
  for(const v of [false,true])$(v?'weapon':'normal').onclick=()=>{
    if(weapon===v)return;
    weapon=v;custom='';redraw();
  };
  $('more').onclick=()=>{extra=!extra;grid();update(preview);};
  $('add').onclick=()=>{
    if(rows.length>=8)return;
    rows.push({});redraw();$(keys[0]+(rows.length-1)).focus();
  };
  $('reset').onclick=()=>{
    if(rows.some(r=>Object.values(r).some(Boolean)))remember();
    rows=rows.map(()=>({}));redraw();$(keys[0]+'0').focus();
  };
  $('back').onclick=()=>{
    if(!backup)return;
    ({rows,id,weapon,base,casts,custom,extra,preview}=backup);
    backup=null;$('back').hidden=true;redraw(preview);
  };
  $('quick').onclick=()=>{$('raw').value='';$('error').textContent='';$('paste').showModal();$('raw').focus();};
  $('apply').onclick=()=>{
    const list=$('raw').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if(!list.length||list.length>8||list.some(s=>s.length>350)){$('error').textContent='請填 1 到 8 行，每行最多 350 字。';return;}
    try{setRows(list);$('paste').close();}catch(e){$('error').textContent=e.message;}
  };
  for(const k of ['help','method','build'])$(k).onclick=info;
  for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
  for(const a of document.querySelectorAll('.sources a')){a.target='_blank';a.rel='noopener noreferrer';}
  $('example').onchange=()=>{const v=$('example').value;if(eg[v])setRows(eg[v]);$('example').value='';};
  function hash(){
    const k=location.hash.slice(1);
    if(!Object.hasOwn(eg,k))return false;
    setRows(eg[k],true);
    try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    return true;
  }
  window.addEventListener('hashchange',hash);
  readStored();if(!hash())redraw();
})();
