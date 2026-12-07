(() => {
  "use strict";
  const d = window.GUIDE;
  const el = id => document.getElementById(id);
  const escape = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const idFor = (type, x) => type + "/" + x.id;
  const paths = {
    home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
    booths:'<path d="M4 10v10h16V10M3 9l2-6h14l2 6M3 9c0 4 5 4 6 1 1 3 5 3 6 0 1 3 6 3 6-1M8 20v-5h5v5"/>',
    schedule:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18m-12 4h5"/>',
    map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
    mine:'<path d="M6 3h12v18l-6-4-6 4z"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    stamp:'<path d="M5 16h14l2 4H3zm3-1c0-4 2-4 2-6a3 3 0 1 1 4 0c0 2 2 2 2 6"/>'
  };
  const icon = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[k]+'</svg>';
  const tabs = {home:"总览",booths:"找摊",schedule:"节目",map:"地图",mine:"我的"};
  const storageKey = "fes-guide:" + d.id;
  let personal = {saved:[], visited:[]}, persistent = true;
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
    for (const k of Object.keys(personal)) if (Array.isArray(stored?.[k])) personal[k] = stored[k];
  } catch { persistent = false; }
  const ui = {boothQuery:"", tag:"", show:"", programQuery:"", mine:"saved"};
  let current = "", focusFirst = false, toastTimer;
  const date = new Date(d.date + "T12:00:00");
  const pad = v => String(v).padStart(2,"0");
  const dateMark = pad(date.getMonth()+1)+"."+pad(date.getDate());
  const week = "星期"+"日一二三四五六"[date.getDay()];
  const fullDate = date.getFullYear()+" 年 "+(date.getMonth()+1)+" 月 "+date.getDate()+" 日";
  const listen = (txt) => {
    clearTimeout(toastTimer); el("notice").textContent=txt; el("notice").classList.add("active");
    toastTimer=setTimeout(()=>el("notice").classList.remove("active"),2300);
  };
  const matches = (query, parts) => parts.flat().join(" ").normalize("NFKC").toLowerCase().includes(query.trim().normalize("NFKC").toLowerCase());
  const has = (group,key) => personal[group].includes(key);
  const validPin = p => Array.isArray(p) && p.length===2 && p.every(v=>Number.isFinite(v) && v>=0 && v<=100);
  const pins = b => (Array.isArray(b.pins)?b.pins:[b.pin]).filter(validPin);
  const pinOK = b => pins(b).length>0;
  const pic = (src,alt,cls="") => src?'<img class="'+cls+'" loading="lazy" decoding="async" src="'+escape(src)+'" alt="'+escape(alt)+'">':"";
  const fixed = (cls,title,body,id="")=>'<section class="paper '+cls+'"'+(id?' id="'+id+'"':'')+'><h2>'+escape(title)+'</h2>'+body+'</section>';
  /* 报名 CTA：有 url 才渲染按钮，没有就只显示文案。 */
  function featureSignup() {
    const sg=d.feature?.signup;
    if(!sg?.text) return "";
    return '<div class="fd-signup"><p>'+escape(sg.text)+'</p>'+
      (sg.url?'<a class="fd-signup-btn" href="'+escape(sg.url)+'" target="_blank" rel="noopener noreferrer">'+escape(sg.label||"填写报名表")+'<span aria-hidden="true">↗</span></a>':'')+
      '</div>';
  }
  /* 赛事「赛程与规则」区块。
     三个层级：block（h3）→ group（h4）→ items（li）/ table（计分卡）。全部判空，缺字段不报错。
     内容过长时收进 <details> 折叠，首页同样允许折叠。 */
  function featureDetails() {
    const dt=d.feature?.details;
    if(!dt?.blocks?.length) return "";
    const list=(items,tag)=>items?.length?'<'+tag+' class="fd-list">'+items.map(t=>'<li>'+escape(t)+'</li>').join("")+'</'+tag+'>':"";
    const blocks=dt.blocks.map(b=>{
      const table=b.table?'<div class="fd-tablewrap"><table class="fd-table"><thead><tr>'+b.table.head.map(h=>'<th>'+escape(h)+'</th>').join("")+'</tr></thead><tbody>'+b.table.rows.map(r=>'<tr>'+r.map(c=>'<td>'+escape(c)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>':"";
      const groups=(b.groups||[]).map(g=>'<h4>'+escape(g.title)+'</h4>'+list(g.items,"ol")).join("");
      return '<section class="fd-block"><h3>'+escape(b.title)+'</h3>'+(b.intro?'<p class="fd-intro">'+escape(b.intro)+'</p>':'')+list(b.items,"ul")+groups+table+'</section>';
    }).join("");
    const body='<div class="fd">'+blocks+'</div>';
    const title=escape(dt.title||"赛程与规则");
    if(dt.collapsible===false) return '<div class="fd-wrap"><h3 class="fd-title">'+title+'</h3>'+body+'</div>';
    return '<details class="fd-wrap fd-details"><summary><span class="fd-sum-text">'+title+'</span><span class="fd-sum-hint" aria-hidden="true"></span></summary>'+body+'</details>';
  }
  function publicInfo(){
    const bs=d.bigscreen?fixed("bigscreen",d.bigscreen.title,
      '<p class="bs-intro">'+escape(d.bigscreen.intro)+'</p>'+
      '<div class="bs-mail"><code id="bs-address">'+escape(d.bigscreen.email)+'</code>'+
      '<button type="button" id="copy-mail" data-mail="'+escape(d.bigscreen.email)+'">复制邮箱</button>'+
      '<a class="bs-send" href="mailto:'+escape(d.bigscreen.email)+'?subject='+encodeURIComponent(d.bigscreen.subject||"大屏投稿")+'">打开发件</a>'+
      '<button type="button" id="bs-upload">从本地上传</button></div>'+
      '<ol class="bs-rules">'+d.bigscreen.rules.map(r=>'<li>'+escape(r)+'</li>').join("")+'</ol>','bigscreen'):"";
    const shop=d.shop?fixed("shop",d.shop.title,'<div class="salegrid">'+d.shop.items.map(x=>'<article>'+(x.image?pic(x.image,x.imageAlt||x.name,"sale-photo"):'')+'<strong>'+escape(x.price)+'</strong><h3>'+escape(x.name)+'</h3><p>'+escape(x.desc)+'</p>'+(x.where?'<p class="sale-where">'+icon("pin")+escape(x.where)+'</p>':'')+'</article>').join("")+'</div>','sale'):"";
    const featureBody = d.feature ? (d.feature.subtitle?'<b>'+escape(d.feature.subtitle)+'</b>':'')+pic(d.feature.image,d.feature.imageAlt||d.feature.title,"feature-photo")+d.feature.paragraphs.map(t=>'<p>'+escape(t)+'</p>').join("")+featureSignup()+featureDetails() : "";
    const feature=d.feature?fixed("feature",d.feature.title,featureBody,'feature'):"";
    return '<div class="public-info">'+bs+shop+feature+'</div>';
  }
  const head = (en,title,extra="") => '<div class="sectionhead"><div><div class="kicker">'+en+'</div><h1>'+escape(title)+'</h1></div>'+extra+'</div>';
  const count = n => '<span class="count">'+n+'</span>';
  const toggle = (group,key) => {
    const on = has(group,key), visit=group==="visited", name=visit?(on?"已逛过":"记为逛过"):(on?"已收藏":"收藏");
    return '<button type="button" class="toggle'+(on?' on':'')+'" data-toggle="'+group+'" data-key="'+escape(key)+'" aria-pressed="'+on+'">'+icon(visit?"check":"mine")+name+'</button>';
  };
  const search = (name, label, value) => '<label class="search">'+icon("search")+'<input type="search" autocomplete="off" id="'+name+'" placeholder="'+label+'" aria-label="'+label+'" value="'+escape(value)+'"></label>';
  const filter = (group,value,label,on) => '<button class="chip'+(on?' chosen':'')+'" data-filter="'+group+'" data-value="'+escape(value)+'" aria-pressed="'+on+'">'+escape(label)+'</button>';
  const empty = msg => '<div class="empty">'+escape(msg)+'</div>';
  const gemList = b => Array.isArray(b.gems) ? b.gems : [];
  const stampBooths = d.booths.filter(b=>gemList(b).length);
  const stampCount = stampBooths.reduce((n,b)=>n+gemList(b).length,0);
  function stampLink(cls="") {
    return stampCount?'<a class="'+cls+'" href="#booths/stamps">查看集章摊位</a>':"";
  }
  function homeStamp(){
    const rules=Array.isArray(d.stamp?.steps)&&d.stamp.steps.length?'<ol class="home-stamp-steps">'+d.stamp.steps.map(step=>'<li>'+escape(step)+'</li>').join("")+'</ol>':d.stamp?.rule?'<p class="home-stamp-steps">'+escape(d.stamp.rule)+'</p>':"";
    return stampCount?'<section class="home-stamp" aria-labelledby="home-stamp-title"><div class="stamp-shortcut"><div class="tileicon">'+icon("stamp")+'</div><div><strong id="home-stamp-title">游场集章</strong><span>'+stampBooths.length+' 个摊位 · '+stampCount+' 枚宝石章</span></div>'+stampLink("stamp-cta")+'</div>'+rules+'</section>':"";
  }
  function stampInfo() {
    if(!d.stamp) return "";
    return '<aside class="paper stamp"><div class="tileicon">'+icon("stamp")+'</div><div><h3>'+escape(d.stamp.title)+'</h3><p>'+escape(d.stamp.rule)+'</p><p>'+escape(d.stamp.gift)+'</p>'+stampLink('stamp-cta')+'</div></aside>';
  }
  /* 首页节目单：SVG 矢量＋文字，不嵌位图。文字全部走 SVG <text>，随容器等比缩放。
     ★ 不画页眉——外层 .home-program-link 已有时段＋标题，重复会出现两个页眉。 */
  const sheetText = (x,y,t,o={}) => '<text x="'+x+'" y="'+y+'" font-size="'+(o.size||12)+'" fill="'+(o.fill||"#292346")+'"'+(o.weight?' font-weight="'+o.weight+'"':'')+(o.anchor?' text-anchor="'+o.anchor+'"':'')+(o.italic?' font-style="italic"':'')+'>'+escape(t)+'</text>';
  function programSheet(s,label){
    const W=400,P=24,top=20;
    const progs=s.programs||[];
    const bands=progs.filter(p=>Array.isArray(p.tracks)&&p.tracks.length);
    const parts=[];
    let y, H;
    if(bands.length){
      y=top+6;
      bands.forEach((p,i)=>{
        parts.push(sheetText(P,y,p.name,{size:17,weight:700}));
        parts.push(sheetText(W-P,y,String(i+1).padStart(2,"0"),{size:21,weight:700,fill:"#cfc4e8",anchor:"end",italic:true}));
        parts.push('<path d="M'+P+','+(y+9)+'h'+(W-2*P)+'" stroke="#e3ddf0" stroke-width="1"/>');
        y+=28;
        p.tracks.forEach((t,j)=>{
          parts.push(sheetText(P+2,y,String(j+1).padStart(2,"0"),{size:10.5,fill:"#9a91b5"}));
          parts.push(sheetText(P+26,y,t,{size:12.5,fill:"#3b3552"}));
          y+=19;
        });
        y+=16;
      });
      H=Math.round(y+2);
    } else {
      y=top; let n=0;
      progs.forEach(p=>{
        if(p.breakRow){
          parts.push('<rect x="14" y="'+y+'" width="'+(W-28)+'" height="30" rx="5" fill="#3a2d63"/>');
          parts.push(sheetText(P,y+20,(p.kind?p.kind+"　":"")+p.name,{size:13,weight:700,fill:"#ffffff"}));
          if(p.artist) parts.push(sheetText(W-P,y+20,p.artist,{size:10.5,fill:"#d6cfee",anchor:"end"}));
          y+=38;
        } else {
          n++;
          parts.push('<rect x="14" y="'+y+'" width="'+(W-28)+'" height="42" rx="5" fill="'+(n%2?"#f3effb":"#ffffff")+'"/>');
          parts.push(sheetText(P,y+18,String(n).padStart(2,"0"),{size:12,weight:700,fill:"#9a91b5",italic:true}));
          parts.push(sheetText(P+26,y+18,p.name,{size:13.5,weight:700}));
          if(p.artist) parts.push(sheetText(P+26,y+34,p.artist,{size:10.5,fill:"#625c76"}));
          y+=48;
        }
      });
      H=Math.round(y+4);
    }
    const count=bands.length?bands.length+" 支乐队 · "+bands.reduce((n,p)=>n+p.tracks.length,0)+" 首曲目":progs.filter(p=>!p.breakRow).length+" 项正式节目";
    return '<svg class="program-sheet" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+escape(label+"："+count)+'">'+
      '<rect width="'+W+'" height="'+H+'" rx="12" fill="#fcfaf5"/>'+parts.join("")+'</svg>';
  }
  function homePrograms() {
    const cards = (d.homePrograms || []).map(x => {
      const s=d.sessions.find(s=>s.id===x.session);
      if(!s?.programs?.length) return "";
      const tracks=s.programs.reduce((n,p)=>n+(p.tracks?.length||0),0);
      const total=s.programs.filter(p=>!p.breakRow).length;
      const meta=tracks?total+" 支乐队 · "+tracks+" 首曲目":total+" 项正式节目";
      return '<section class="home-program"><a class="home-program-link" href="#schedule/'+encodeURIComponent(s.id)+'"><span class="home-program-time">'+escape(s.time)+'</span><strong>'+escape(x.label)+'</strong><small>'+escape(meta)+'</small><span class="home-program-arrow" aria-hidden="true">↗</span></a>'+
        '<details class="home-program-preview"><summary aria-label="展开'+escape(x.label)+'">展开</summary>'+programSheet(s,x.label)+'</details></section>';
    }).join("");
    /* 首页不显示「两份节目单」小标题，aria-labelledby 一并去掉，
       避免引用不存在的 id；下方两张节目单卡片保持原样。 */
    return cards?'<section class="home-program-list"><div class="home-program-grid">'+cards+'</div></section>':"";
  }
  function home() {
    const quick = [["booths","摊位名录",d.booths.length+" 个摊位"],["schedule","节目时间表",d.sessions.length+" 个活动时段"],["mine","打卡手帐","收藏与逛摊足迹"]];
    return '<section class="hero"><div class="rays"></div><div class="orbit"></div><span class="spark s1" aria-hidden="true">✦</span><span class="spark s2" aria-hidden="true">✧</span>'+
      '<img class="character" src="'+escape(d.art)+'" alt="'+escape(d.artAlt)+'"><div class="hero-copy"><div class="hero-label">观众电子场刊</div><h1>'+escape(d.name)+'<span>'+escape(d.edition)+'</span></h1><p>'+escape(d.kind)+'</p></div>'+
      '<div class="hero-ticket"><b>'+dateMark+'</b><span>'+week+'<br>'+escape(d.hours)+'</span></div></section>'+
      '<div class="venue-strip"><span>'+icon("pin")+escape(d.city)+' · '+escape(d.place)+'</span><strong>'+escape(d.admission)+'</strong></div>'+
      (d.alertNote?'<p class="venue-alert">'+icon("clock")+'<b>休息通知</b><span>'+escape(d.alertNote)+'</span></p>':'')+
      (d.hoursNote?'<p class="venue-hours">'+icon("clock")+escape(d.hoursNote)+'</p>':'')+
      homePrograms()+homeStamp()+
      '<div class="quickgrid">'+quick.map(([id,title,n])=>'<a class="quick" href="#'+id+'"><span class="tileicon">'+icon(id)+'</span><span><b>'+title+'</b><small>'+n+'</small></span></a>').join("")+'</div>'+
      '<div class="homegrid"><section class="paper"><div class="cardhead"><h2>当日日程</h2><a href="#schedule">看节目单</a></div><div class="timeline">'+d.sessions.map(s=>'<a class="moment" href="#schedule/'+encodeURIComponent(s.id)+'"><time>'+escape(s.time)+'</time><b>'+escape(s.name)+'</b></a>').join("")+'</div></section>'+
      '<section class="paper mapteaser"><div class="cardhead"><h2>场地导览</h2><a href="#map">看大图</a></div><a href="#map" class="mapthumb"><img src="'+escape(d.map.image)+'" alt="'+escape(d.map.name)+'"></a><p>'+icon("pin")+escape(d.floor)+' · '+escape(d.map.halls)+'</p></section></div>'+publicInfo();
  }
  function boothCard(b) {
    const key = idFor("booth",b);
    return '<article class="entry"><div class="entrybody"><h3>'+escape(b.name)+'</h3><p>'+escape(b.items)+'</p>'+
      (pinOK(b)?'<a class="locator" href="#map/'+encodeURIComponent(b.id)+'">'+icon("pin")+escape(b.code?b.code+' 号摊 · 地图定位':'地图定位')+'</a>':b.code?'<small>摊号 '+escape(b.code)+'</small>':'')+
      (gemList(b).length?'<p class="stamp-gems"><b>可集章</b><span>'+gemList(b).map(escape).join(' · ')+'</span></p>':'')+
      (b.bio?'<div class="club-intro"><p>'+escape(b.bio)+'</p>'+pic(b.photo,b.photoAlt,"club-photo"+(b.photoTall?" tall":""))+'</div>':'')+
      '</div><div class="actions">'+toggle("saved",key)+toggle("visited",key)+'</div></article>';
  }
  function booths() {
    const tags = [...new Set(d.booths.flatMap(b=>b.tags))];
    return head("BOOTH DIRECTORY","摊位名录",count(d.booths.length))+
      search("boothQuery","搜社团、玩法或摊号",ui.boothQuery)+'<div class="filters">'+
      filter("tag","","全部",ui.tag==="")+(stampCount?filter("tag","__stamps","可集章 · "+stampBooths.length,ui.tag==="__stamps"):"")+tags.map(t=>filter("tag",t,t,ui.tag===t)).join("")+'</div><div id="results"></div>';
  }
  function boothResults() {
    const numeric=ui.boothQuery.normalize("NFKC").trim().match(/^([0-9]{1,2})(?:\s*号(?:\s*摊(?:\s*位)?)?)?$/);
    const list=d.booths.filter(b=>(!ui.tag||(ui.tag==="__stamps"?gemList(b).length:b.tags.includes(ui.tag)))&&(numeric?Number(b.code)===Number(numeric[1]):matches(ui.boothQuery,[b.name,b.aliases,b.items,b.tags,b.code,b.bio,gemList(b)])));
    const stampHeader=ui.tag==="__stamps"?'<p class="stamp-directory-note">'+stampBooths.length+' 个摊位 · '+stampCount+' 枚宝石章。带上纸质集章卡，到对应摊位盖章。</p>':"";
    return stampHeader+'<p class="resultline" role="status">共 '+list.length+' 个摊位</p><div class="entries">'+list.map(boothCard).join("")+'</div>'+(list.length?'':empty("没有匹配的摊位，试试其他关键词或分类。"));
  }
  function programCard(p,s,withTime=false) {
    const tracks = p.tracks?'<div class="tracks">'+p.tracks.map(t=>'<span>'+escape(t)+'</span>').join("")+'</div>':'';
    return '<article class="program"><div><small>'+escape(withTime?s.time+" · "+s.name+" · "+p.kind:p.kind)+'</small><h3>'+escape(p.name)+'</h3>'+
      (p.artist?'<p>'+escape(p.artist)+'</p>':'')+
      (p.bio?'<p class="program-intro">'+escape(p.bio)+'</p>':'')+tracks+pic(p.photo,p.photoAlt,"band-photo")+'</div>'+toggle("saved",idFor("program",p))+'</article>';
  }
  function schedule() {
    return head("STAGE PROGRAM","节目时间表")+search("programQuery","搜节目、乐队、曲目或表演者",ui.programQuery)+
      '<div class="filters">'+filter("show","","全天",!ui.show)+d.sessions.filter(s=>s.programs?.length||s.id===ui.show).map(s=>filter("show",s.id,s.name,ui.show===s.id)).join("")+'</div>'+
      '<p class="caption">晚会按定稿顺序列出；时刻为活动时段，不是单个节目的开演时间。</p><div id="results"></div>';
  }
  function scheduleResults() {
    let html="";
    const query=ui.programQuery.trim();
    for(const s of d.sessions) {
      if(ui.show && ui.show!==s.id) continue;
      const posterMatch = Boolean(query && s.poster && s.posterTitle && matches(query,[s.posterTitle]));
      const all = !query || (!posterMatch && matches(query,[s.time,s.name,s.note]));
      const programs=(s.programs||[]).filter(p=>all||matches(ui.programQuery,[p.name,p.artist,p.kind,...(p.tracks||[])]));
      if(!all&&!programs.length&&!posterMatch) continue;
      html+='<section class="paper slot"><div class="slothead"><div><time>'+escape(s.time)+'</time><h2>'+escape(s.name)+'</h2></div>'+toggle("saved",idFor("session",s))+'</div>';
      if(s.note) html+='<p class="caption">'+escape(s.note)+'</p>';
      if(programs.length) html+='<div class="slot-programs">'+programs.map(p=>programCard(p,s)).join("")+'</div>';
      if(s.poster && (!query || posterMatch)) html+='<div class="session-poster">'+pic(s.poster,s.posterAlt)+'</div>';
      html+='</section>';
    }
    return html||empty("没有找到节目，试试曲目名、表演者或切换至全天。");
  }
  function zonePins(selected) {
    return (d.map.zones||[]).flatMap(z=>(z.pins||[]).map(([x,y])=>'<a style="left:'+x+'%;top:'+y+'%" class="map-pin map-overlay zone'+(selected===z.id?' active':'')+'" href="#map/'+encodeURIComponent(z.id)+'" aria-label="分区 '+escape(z.name)+'">'+icon("pin")+'</a>'));
  }
  function floorImage(selected) {
    return '<div class="floorimage"><img src="'+escape(d.map.image)+'" alt="'+escape(d.map.name)+'">'+d.booths.flatMap(b=>pins(b).map(([x,y])=>'<a style="left:'+x+'%;top:'+y+'%" class="map-pin map-overlay'+(selected===b.id?' active':'')+'" href="#map/'+encodeURIComponent(b.id)+'" aria-label="'+escape(b.code+'号 '+b.name)+'"></a>')).join("")+zonePins(selected)+'</div>';
  }
  function zoneCard(z) {
    const pics=(z.photos&&z.photos.length)?z.photos:(z.photo?[z.photo]:[]);
    return '<article class="entry zone-card"><div class="entrybody"><h3>'+escape(z.name)+'</h3><p>'+escape(z.desc||"")+'</p>'+
      (z.pins?.length?'<a class="locator" href="#map/'+encodeURIComponent(z.id)+'">'+icon("pin")+'地图定位</a>':'')+'</div>'+
      (pics.length>1?'<div class="zone-photos">'+pics.map(p=>pic(p,z.photoAlt||z.name,"club-photo")).join("")+'</div>':(pics.length?pic(pics[0],z.photoAlt||z.name,"club-photo"):'<div class="zone-pending">（公开版未包含现场照片）</div>'))+'</article>';
  }
  function map(selected) {
    const booth=d.booths.find(b=>b.id===selected&&pinOK(b));
    const zone=(d.map.zones||[]).find(z=>z.id===selected);
    return head("VENUE GUIDE","场地与交通")+'<div class="mapgrid"><section class="paper"><div class="cardhead"><div><h2>'+escape(d.map.name)+'</h2><small>'+escape(d.map.halls)+'</small></div><button class="secondary" id="open-zoom">放大地图</button></div>'+
      (booth?'<div class="map-selection" aria-live="polite">'+boothCard(booth)+'</div>':'')+
      (zone?'<div class="map-selection" aria-live="polite">'+zoneCard(zone)+'</div>':'')+
      floorImage(selected)+
      '<p class="caption">'+escape(d.map.note)+'</p>'+
      (d.map.overview?'<div class="session-poster">'+pic(d.map.overview,"五楼总览与展区位置")+'</div>':'')+
      '<p class="mapnote"><a href="#booths">按名称或编号查摊位</a></p>'+
      '</section><section class="paper"><div class="cardhead"><h2>怎样到场</h2></div><h3>'+escape(d.place)+'</h3><p>'+escape(d.address)+'<br>'+escape(d.floor)+'</p><ol class="route">'+d.route.map(step=>'<li>'+escape(step)+'</li>').join("")+'</ol></section></div>'+
      ((d.map.zones||[]).length?'<section class="paper zones"><div class="cardhead"><h2>功能分区导引</h2></div><p class="caption">各功能分区的位置与实景，照片由现场工作人员实地采集。</p><div class="zonegrid">'+d.map.zones.map(z=>zoneCard(z)).join("")+'</div></section>':'');
  }
  function mine() {
    const visits=d.booths.filter(b=>has("visited",idFor("booth",b)));
    const savedBooths=d.booths.filter(b=>has("saved",idFor("booth",b)));
    let programs="", num=0;
    for(const s of d.sessions) {
      if(has("saved",idFor("session",s))) {num++; programs+='<article class="program"><div><small>'+escape(s.time)+'</small><h3>'+escape(s.name)+'</h3></div>'+toggle("saved",idFor("session",s))+'</article>';}
      for(const p of s.programs||[]) if(has("saved",idFor("program",p))) {num++; programs+=programCard(p,s,true);}
    }
    const saved=ui.mine==="saved";
    return head("MY FIELD NOTES","我的逛展手帐")+'<div class="personal"><div><b>'+visits.length+'<small> / '+d.booths.length+'</small></b><span>已逛摊位</span></div><p>到访后，在摊位卡上点「记为逛过」。'+(persistent?'记录保存在当前浏览器。':'当前环境仅支持本次浏览记录。')+'</p></div>'+
      '<div class="filters">'+filter("mine","saved","我的收藏 · "+(savedBooths.length+num),saved)+filter("mine","visited","逛摊足迹 · "+visits.length,!saved)+'</div>'+
      (saved?'<div class="entries">'+savedBooths.map(boothCard).join("")+'</div>'+(programs?'<section class="paper savedprograms"><h2>收藏的节目与时段</h2>'+programs+'</section>':'')+(savedBooths.length+num?'':empty("还没有收藏。到摊位名录或节目时间表，点「收藏」加入这里。")):
        visits.length?'<div class="entries">'+visits.map(boothCard).join("")+'</div>':empty("还没有逛摊足迹。到摊位名录记下第一站吧。"))+
      '<div class="textnav"><a href="#booths">浏览摊位</a><a href="#schedule">浏览节目</a></div>'+stampInfo();
  }
  function fillResults() {
    if(current==="booths"||current==="schedule") el("results").innerHTML=current==="booths"?boothResults():scheduleResults();
  }
  function render(navigate=false) {
    const [tab,detail]=location.hash.slice(1).split("/");
    current=Object.hasOwn(tabs,tab)?tab:"home";
    if(navigate && current==="booths") {ui.tag=detail==="stamps"?"__stamps":"";ui.boothQuery="";}
    if(navigate && current==="schedule" && detail && d.sessions.some(s=>s.id===detail)) {ui.show=detail;ui.programQuery="";}
    if(el("zoom").open) el("zoom").close();
    el("nav").innerHTML=Object.entries(tabs).map(([k,v])=>'<a href="#'+k+'"'+(current===k?' aria-current="page"':'')+'>'+icon(k)+'<span>'+v+'</span></a>').join("");
    el("main").innerHTML=({home,booths,schedule,map:()=>map(detail),mine})[current](); fillResults();
    document.title=tabs[current]+" · "+d.name+" "+d.edition+" 观众场刊";
    if(navigate) {window.scrollTo(0,0); if(focusFirst) el("main").focus({preventScroll:true}); focusFirst=true;}
  }
  document.addEventListener("input",e=>{if(["boothQuery","programQuery"].includes(e.target.id)){ui[e.target.id]=e.target.value;fillResults();}});
  document.addEventListener("click",e=>{
    const t=e.target.closest("button,a"); if(!t) return;
    if(t.dataset.toggle) {
      const group=t.dataset.toggle,key=t.dataset.key, was=has(group,key);
      personal[group]=was?personal[group].filter(v=>v!==key):[...personal[group],key];
      try {localStorage.setItem(storageKey,JSON.stringify(personal));} catch { persistent=false; }
      const replacement=toggle(group,key);
      if(current==="mine") {
        render();
        const again=Array.from(el("main").querySelectorAll("[data-key]")).find(b=>b.dataset.toggle===group&&b.dataset.key===key);
        (again||el("main").querySelector(".chosen"))?.focus({preventScroll:true});
      } else {t.insertAdjacentHTML("afterend",replacement);t.nextElementSibling.focus({preventScroll:true});t.remove();}
      listen((group==="visited"?(was?"已撤销到访记录":"已记入逛摊足迹"):(was?"已移出收藏":"已加入我的收藏"))+(persistent?"":" · 仅本次浏览有效")); return;
    }
    if(t.dataset.filter) {const {filter,value}=t.dataset;ui[filter]=value;render();Array.from(el("main").querySelectorAll("[data-filter]")).find(b=>b.dataset.filter===filter&&b.dataset.value===value)?.focus({preventScroll:true});}
    if(t.id==="copy-mail") {
      const mail=t.dataset.mail;
      const done=()=>{t.textContent="已复制 ✓";setTimeout(()=>{t.textContent="复制邮箱";},1600);listen("投稿邮箱已复制："+mail);};
      const fallback=()=>{const ta=document.createElement("textarea");ta.value=mail;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch{listen("复制失败，请手动长按选中邮箱复制");}ta.remove();};
      if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(mail).then(done,fallback); else fallback();
      return;
    }
    if(t.id==="bs-upload") {
      if(window.WBUpload&&window.WBUpload.ready) window.WBUpload.open();
      else listen("网页上传组件没有加载成功，请改用邮箱投稿");
      return;
    }
    if(t.id==="open-zoom"){el("zoom-content").innerHTML=floorImage(location.hash.split("/")[1]);el("zoom").showModal();}
    if(t.id==="close-zoom"||t.closest("#zoom-content")) el("zoom").close();
    if(t.closest("#nav") && t.hash==="#schedule") {ui.show="";ui.programQuery="";if(location.hash===t.hash)render();}
  });
  el("foot").textContent=d.name+" "+d.edition+"　·　"+fullDate+(d.group?"　·　活动群 "+d.group:"");
  window.addEventListener("hashchange",()=>render(true)); render(true);
})();
