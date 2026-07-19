/*
  Подход 2 — карта движения артефакта через роли.
  Самостоятельный swimlane-движок; не заменяет движок первого подхода.

  Карта задаёт глобальные CONFIG, PHASES, STAGES, LANES, NODES, EDGES,
  опционально SWIMLANE_LAYOUT. Координат в данных нет.

  LANES[].profile — необязательный профиль роли для единой правой панели:
  источники истины, работа с информацией и файлами, память и навыки.
*/
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var MAPS = window.SWIMLANE_MAPS || CFG.nav || [];
  var PHASES = window.PHASES || [];
  var STAGES = window.STAGES || [];
  var LANES = window.LANES || [];
  var NODES = window.NODES || {};
  var EDGES = window.EDGES || [];
  EDGES.forEach(function(e){if(e.from&&!e.f)e.f=e.from;if(e.to&&!e.t)e.t=e.to;if(e.kind==='петля')e._legacyKind='петля';});
  var GRAPH_WARNINGS=[];
  EDGES.forEach(function(e){if(!NODES[e.f]||!NODES[e.t])GRAPH_WARNINGS.push((e.id||'связь')+': неизвестный узел');});
  Object.keys(NODES).forEach(function(id){var incoming=EDGES.filter(function(e){return e.t===id;});if(NODES[id].joinPolicy==='any'&&incoming.length>1&&incoming.some(function(e){return !e.condition;}))GRAPH_WARNINGS.push(id+': для joinPolicy any нужны условия входов');});
  var broadcastLabels={};EDGES.forEach(function(e){if(!e.broadcast)return;(broadcastLabels[e.broadcast]||(broadcastLabels[e.broadcast]=[])).push(e.label||'');});Object.keys(broadcastLabels).forEach(function(k){if(new Set(broadcastLabels[k]).size>1)GRAPH_WARNINGS.push('broadcast '+k+': разные контракты нельзя объединять');});
  var U = Object.assign({
    roleW: 250, colW: 220, headH: 104, laneH: 150, lanePad: 20,
    nodeW: 164, nodeH: 90, margin: 26, top: 152, cellGap: 32
  }, window.SWIMLANE_LAYOUT || {});
  var QUERY = new URLSearchParams(location.search);
  var ROUTING_LAB = !!CFG.routingLab;
  var FREEZE_HEADERS = CFG.freezeHeaders !== false;
  var SHOW_PHASES = CFG.showPhases !== false;
  var LOOP_MODE = ROUTING_LAB ? (QUERY.get('loop') || 'auto') : (CFG.loopMode || 'auto');
  var LABEL_MODE = ROUTING_LAB ? (QUERY.get('label') || 'longest') : (CFG.labelMode || 'longest');

  var ink = '#17211d', muted = '#68736c', line = '#c6c8bd';
  var human = '#c65b39', humanBg = '#fae6dc';
  var agent = '#147b72', agentBg = '#dcefeb';
  var gate = '#9b691f', gateBg = '#f5ead2';
  var accept = '#315f99', acceptBg = '#e2eaf5';
  var returnCol = '#b16d22';

  var CSS = [
    '*{box-sizing:border-box}',
    'html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#f3f1e9;color:'+ink+'}',
    'body{font-family:"Avenir Next","Gill Sans",sans-serif}',
    '#app{position:fixed;inset:0;background:linear-gradient(rgba(23,33,29,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(23,33,29,.045) 1px,transparent 1px),#f3f1e9;background-size:24px 24px}',
    '.header{position:fixed;z-index:20;left:26px;top:20px;max-width:52vw;pointer-events:none;opacity:1;transition:opacity .14s ease}',
    '#app.panes-frozen .header{opacity:0}',
    '.eyebrow{color:'+agent+';font:700 10px/1 "Courier New",monospace;letter-spacing:.14em;text-transform:uppercase;margin-bottom:7px}',
    'h1{margin:0;font:700 29px/1 Baskerville,Georgia,serif;letter-spacing:-.025em}',
    '.subtitle{margin-top:7px;color:'+muted+';font-size:11px;line-height:1.35}',
    '.bar{position:fixed;z-index:22;right:18px;top:18px;display:flex;gap:7px;align-items:center;padding:6px 8px;border:1px solid #b8bcb3;border-radius:8px;background:rgba(250,249,243,.94)}',
    '.bar button{border:0;border-radius:6px;background:#e6e7e0;color:#44534c;padding:7px 10px;font:700 11px "Courier New",monospace;cursor:pointer}',
    '.bar button:hover{background:#d9ded7}',
    '.mapnav{display:flex;align-items:center;gap:7px;padding-right:7px;border-right:1px solid #c8cbc2}',
    '.mapnav-label{color:#7a837d;font:700 9px "Courier New",monospace;letter-spacing:.1em;text-transform:uppercase}',
    '.mapnav select{max-width:270px;border:0;border-radius:6px;background:#e6e7e0;color:#33423b;padding:7px 30px 7px 10px;font:700 11px "Courier New",monospace;cursor:pointer;outline:none}',
    '.mapnav select:hover,.mapnav select:focus{background:#d9ded7;box-shadow:0 0 0 2px rgba(20,123,114,.15)}',
    '.route-lab{display:flex;align-items:center;gap:5px;padding-right:7px;border-right:1px solid #c8cbc2}',
    '.route-lab select{max-width:150px;border:0;border-radius:6px;background:#f4e8d5;color:#8a561b;padding:7px 26px 7px 9px;font:700 10px "Courier New",monospace;cursor:pointer;outline:none}',
    '.route-lab select:hover,.route-lab select:focus{box-shadow:0 0 0 2px rgba(177,109,34,.18)}',
    '.diag{padding:6px 8px;border-radius:6px;background:#f8dfd2;color:#96351f;font:700 10px "Courier New",monospace;cursor:help}',
    '#canvas{position:fixed;inset:0}',
    '#canvas svg{width:100%;height:100%;display:block;cursor:grab}',
    '#canvas svg.panning{cursor:grabbing}',
    'g.node,g.edge,g.lane-profile{cursor:pointer}',
    '.edge .edge-line{opacity:.5;transition:opacity .13s ease,stroke-width .13s ease}',
    '.edge.is-active .edge-line{opacity:1;stroke-width:2.4}',
    '.edge.loop.is-active .edge-line{stroke-width:2.8}',
    '.edge-label-group{cursor:pointer}',
    'g.node:hover .card{filter:brightness(1.03);stroke-width:2.5}',
    '.copyi{opacity:0;cursor:pointer;transition:opacity .12s ease}',
    'g.node:hover .copyi,g.edge:hover .copyi,.edge-label-group:hover .copyi{opacity:1}',
    'g.lane-profile{outline:none}',
    'g.lane-profile .lane-hit{fill-opacity:0;stroke-opacity:0;transition:fill-opacity .14s ease,stroke-opacity .14s ease}',
    'g.lane-profile:hover .lane-hit,g.lane-profile:focus .lane-hit,g.lane-profile.is-active .lane-hit{fill-opacity:.075}',
    'g.lane-profile:focus .lane-hit{stroke-opacity:.75;stroke-width:2}',
    '.lane-open-hint{opacity:.56;transition:opacity .14s ease}',
    'g.lane-profile:hover .lane-open-hint,g.lane-profile:focus .lane-open-hint,g.lane-profile.is-active .lane-open-hint{opacity:1}',
    '#drawer{position:fixed;z-index:40;right:0;top:0;width:520px;max-width:94vw;height:100%;display:flex;flex-direction:column;background:rgba(250,249,243,.985);border-left:1px solid #b8bcb3;box-shadow:-18px 0 45px rgba(23,33,29,.16);transform:translateX(100%);transition:transform .2s ease}',
    '#drawer.open{transform:translateX(0)}',
    '.dh{display:flex;gap:10px;align-items:flex-start;padding:17px 18px 12px;border-bottom:1px solid #d2d4cb}',
    '.dh h2{flex:1;margin:0;font:700 20px/1.1 Baskerville,Georgia,serif}',
    '.dh button{border:0;background:#e6e7e0;border-radius:6px;width:28px;height:28px;cursor:pointer}',
    '.dm{padding:10px 18px 0;color:'+muted+';font:10px "Courier New",monospace;text-transform:uppercase;letter-spacing:.08em}',
    '.db{padding:12px 18px 28px;overflow:auto;font-size:13px;line-height:1.55}',
    '.db h3{margin:17px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.06em}',
    '.db p{margin:7px 0}.db ul{margin:5px 0 10px 18px}.db strong{color:'+ink+'}',
    '.role-summary{margin:0 0 7px;padding:14px 16px;border-left:3px solid '+agent+';background:rgba(220,239,235,.48);color:'+ink+';font-size:14px;line-height:1.55}',
    '#drawer[data-role-kind="human"] .role-summary{border-left-color:'+human+';background:rgba(250,230,220,.52)}',
    '.profile-section{padding:17px 0 15px;border-top:1px solid #d2d4cb}',
    '.profile-section:first-of-type{border-top:0}',
    '.profile-section h3{display:flex;align-items:baseline;gap:8px;margin:0 0 8px}',
    '.profile-index{color:'+agent+';font:700 10px "Courier New",monospace;letter-spacing:.08em}',
    '#drawer[data-role-kind="human"] .profile-index{color:'+human+'}',
    '.profile-list{margin:0 0 0 18px!important;padding:0}',
    '.profile-list li{margin:0 0 8px;padding-left:2px}',
    '.profile-list strong{display:block;margin-bottom:1px}',
    '.profile-rule{margin:0 0 10px!important;color:'+muted+'}',
    '.skill-list{margin:0!important;padding:0;list-style:none;border-top:1px solid #d2d4cb}',
    '.skill-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;padding:11px 0;border-bottom:1px solid #d2d4cb}',
    '.skill-name{display:block;color:'+ink+';font-weight:700}',
    '.skill-desc{display:block;margin-top:2px;color:'+muted+';line-height:1.4}',
    '.skill-mode{align-self:start;padding:3px 6px;border-radius:4px;background:'+agentBg+';color:#075e57;font:700 9px "Courier New",monospace;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}',
    '.empty{color:'+muted+';font-style:italic}',
    '#toast{position:fixed;z-index:50;left:50%;bottom:24px;transform:translate(-50%,70px);padding:8px 14px;border:1px solid #8bb9b2;border-radius:7px;background:rgba(250,249,243,.97);color:#075e57;font:700 11px "Courier New",monospace;transition:transform .18s ease;pointer-events:none}',
    '#toast.show{transform:translate(-50%,0)}',
    '.stamp{position:fixed;z-index:21;left:26px;bottom:15px;color:#8a918b;font:10px "Courier New",monospace;pointer-events:none}'
  ].join('\n');
  var style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

  function mapNavHTML() {
    if (!MAPS.length) return '';
    var current=decodeURIComponent(location.pathname.split('/').pop()||'');
    var options=MAPS.map(function(m){var url=m.url||m.file||'',file=decodeURIComponent(String(url).split('/').pop().split('?')[0]),selected=m.current||file===current;return '<option value="'+esc(url)+'"'+(selected?' selected':'')+'>'+esc(m.label||file)+'</option>';}).join('');
    return '<label class="mapnav"><span class="mapnav-label">Карта</span><select id="mapnav" aria-label="Переключить карту">'+options+'</select></label>';
  }
  function routingLabHTML(){
    if(!ROUTING_LAB)return '';
    function opts(values,current){return values.map(function(v){return '<option value="'+v[0]+'"'+(v[0]===current?' selected':'')+'>'+v[1]+'</option>';}).join('');}
    return '<div class="route-lab"><span class="mapnav-label">Петля</span><select id="loopmode">'+opts([['current','Текущий'],['top','Верхний'],['bottom','Нижний'],['auto','Авто']],LOOP_MODE)+'</select><span class="mapnav-label">Подпись</span><select id="labelmode">'+opts([['source','После источника'],['target','Перед приёмником'],['longest','Свободный участок']],LABEL_MODE)+'</select></div>';
  }
  function diagnosticsHTML(){return GRAPH_WARNINGS.length?'<span class="diag" title="'+esc(GRAPH_WARNINGS.join('\n'))+'">⚠ '+GRAPH_WARNINGS.length+'</span>':'';}

  document.body.innerHTML =
    '<div id="app"><div class="header"><div class="eyebrow">' + esc(CFG.eyebrow || 'Синтетическая организация · swimlane') + '</div>' +
    '<h1>' + esc(CFG.title || 'Карта процесса') + '</h1><div class="subtitle">' + esc(CFG.subtitle || '') + '</div></div>' +
    '<div class="bar">' + mapNavHTML() + routingLabHTML() + diagnosticsHTML() + '<button id="fit">Вписать</button></div>' +
    '<div id="canvas"><svg aria-label="' + esc(CFG.title || 'Карта') + '"></svg></div>' +
    '<div id="drawer"><div class="dh"><h2 id="dt"></h2><button id="dx">×</button></div><div class="dm" id="dm"></div><div class="db" id="db"></div></div>' +
    '<div id="toast"></div>' +
    '<div class="stamp">Горизонталь = последовательность событий, не длительность</div></div>';

  var mapnav=document.getElementById('mapnav');
  if(mapnav)mapnav.onchange=function(){if(this.value)location.href=new URL(this.value,location.href).href;};
  function setQuery(key,value){var u=new URL(location.href);u.searchParams.set(key,value);location.href=u.href;}
  var loopmode=document.getElementById('loopmode'),labelmode=document.getElementById('labelmode');
  if(loopmode)loopmode.onchange=function(){setQuery('loop',this.value);};
  if(labelmode)labelmode.onchange=function(){setQuery('label',this.value);};

  var NS = 'http://www.w3.org/2000/svg';
  function S(tag, attrs, text) {
    var el = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (text != null) el.textContent = text;
    return el;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function wrap(text, max) {
    var words = String(text || '').split(/\s+/), rows = [], row = '';
    words.forEach(function (w) {
      var next = row ? row + ' ' + w : w;
      if (next.length > max && row) { rows.push(row); row = w; } else row = next;
    });
    if (row) rows.push(row);
    return rows.slice(0, 4);
  }
  function md(s) {
    if (!s) return '<p class="empty">Описание не заполнено.</p>';
    var out = [], list = false;
    String(s).split('\n').forEach(function (line) {
      if (/^###?\s+/.test(line)) { if (list) { out.push('</ul>'); list=false; } out.push('<h3>'+esc(line.replace(/^###?\s+/,''))+'</h3>'); }
      else if (/^-\s+/.test(line)) { if (!list) { out.push('<ul>'); list=true; } out.push('<li>'+inline(line.replace(/^-\s+/,''))+'</li>'); }
      else if (line.trim()) { if (list) { out.push('</ul>'); list=false; } out.push('<p>'+inline(line)+'</p>'); }
    });
    if (list) out.push('</ul>');
    return out.join('');
  }
  function inline(s) { return esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>'); }
  function profileItemHTML(item) {
    if (typeof item === 'string') return '<li>'+esc(item)+'</li>';
    item=item||{};
    var label=item.label||item.title||item.name||'';
    var text=item.text||item.desc||item.value||'';
    return '<li>'+(label?'<strong>'+esc(label)+'</strong>':'')+(text?'<span>'+esc(text)+'</span>':'')+'</li>';
  }
  function profileHTML(lane) {
    var profile=lane.profile||{},sections=profile.sections||[],out=[];
    var summary=profile.summary||lane.desc||'';
    if(summary)out.push('<div class="role-summary">'+esc(summary)+'</div>');
    sections.forEach(function(section,index){
      var items=section.items||[];
      out.push('<section class="profile-section"><h3><span class="profile-index">'+String(index+1).padStart(2,'0')+'</span>'+esc(section.title||'Раздел')+'</h3>'+
        (section.desc?'<p class="profile-rule">'+esc(section.desc)+'</p>':'')+
        (items.length?'<ul class="profile-list">'+items.map(profileItemHTML).join('')+'</ul>':'<p class="empty">Не заполнено.</p>')+'</section>');
    });
    var skills=profile.skills;
    if(skills){
      var skillItems=skills.items||[];
      out.push('<section class="profile-section"><h3><span class="profile-index">'+String(sections.length+1).padStart(2,'0')+'</span>'+esc(skills.title||'Навыки')+'</h3>'+
        (skills.rule?'<p class="profile-rule">'+esc(skills.rule)+'</p>':'')+
        (skillItems.length?'<ul class="skill-list">'+skillItems.map(function(skill){return '<li class="skill-row"><span><span class="skill-name">'+esc(skill.name||'Навык')+'</span><span class="skill-desc">'+esc(skill.desc||skill.when||'')+'</span></span><span class="skill-mode">'+esc(skill.mode||skill.status||'по задаче')+'</span></li>';}).join('')+'</ul>':'<p class="empty">Навыки не указаны.</p>')+'</section>');
    }
    return out.length?out.join(''):md(lane.desc||'');
  }
  function copyIcon(ref,color,x,y) {
    var g=S('g',{class:'copyi','data-copy':ref,transform:'translate('+x+' '+y+') scale(.55)'});
    g.appendChild(S('rect',{x:-6,y:-6,width:34,height:34,fill:'transparent'}));
    g.appendChild(S('rect',{x:8,y:8,width:14,height:14,rx:2,fill:'none',stroke:color,'stroke-width':2}));
    g.appendChild(S('path',{d:'M4 16C2.9 16 2 15.1 2 14V4C2 2.9 2.9 2 4 2H14C15.1 2 16 2.9 16 4',fill:'none',stroke:color,'stroke-width':2,'stroke-linecap':'round'}));
    g.appendChild(S('title',{},'Скопировать'));
    return g;
  }
  function legacyCopy(text) {
    var ta=document.createElement('textarea'); ta.value=text; document.body.appendChild(ta); ta.select();
    try{document.execCommand('copy');}catch(e){} ta.remove(); return Promise.resolve();
  }
  function copyText(text) {
    try{if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text).catch(function(){return legacyCopy(text);});}catch(e){}
    return legacyCopy(text);
  }
  var toastTimer;
  function showToast(text) {
    var toast=document.getElementById('toast'); toast.textContent=text; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer=setTimeout(function(){toast.classList.remove('show');},1300);
  }
  function executorIcon(isHuman,x,y,color) {
    var g=S('g',{transform:'translate('+x+' '+y+') scale(.72)',fill:'none',stroke:color,'stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'});
    if(isHuman){
      g.appendChild(S('circle',{cx:12,cy:7,r:4}));
      g.appendChild(S('path',{d:'M5 21V19A4 4 0 0 1 9 15H15A4 4 0 0 1 19 19V21'}));
    }else{
      g.appendChild(S('path',{d:'M12 7V3H8'}));
      g.appendChild(S('rect',{x:4,y:7,width:16,height:12,rx:2}));
      g.appendChild(S('path',{d:'M2 13H4M20 13H22M9 12V14M15 12V14'}));
    }
    return g;
  }

  var laneById = {}, laneIndex = {}, nodeRect = {}, sourceCount = {}, targetCount = {};
  LANES.forEach(function (l, i) { laneById[l.id] = l; laneIndex[l.id] = i; });
  EDGES.forEach(function (e) { sourceCount[e.f]=(sourceCount[e.f]||0)+1; targetCount[e.t]=(targetCount[e.t]||0)+1; });
  var sourceSeen = {}, targetSeen = {};

  var cellNodes={},nodeDims={};
  Object.keys(NODES).forEach(function(id){
    var n=NODES[id],li=laneIndex[n.lane],pi=n.phase;if(li==null||pi==null||!PHASES[pi])return;
    n._titleLines=wrap(n.t,20);n._outLines=wrap(n.out||'',24).slice(0,2);
    var contentH=79+Math.max(0,n._titleLines.length-1)*15+Math.max(0,n._outLines.length-1)*12;
    nodeDims[id]={w:n.w||U.nodeW,h:Math.max(n.h||U.nodeH,contentH),li:li,pi:pi};
    (cellNodes[li+'|'+pi]||(cellNodes[li+'|'+pi]=[])).push(id);
  });
  var laneHeights=LANES.map(function(l){return Math.max(U.laneH,l.height||0);});
  Object.keys(cellNodes).forEach(function(key){
    var ids=cellNodes[key],li=nodeDims[ids[0]].li;
    var content=ids.reduce(function(sum,id){return sum+nodeDims[id].h;},0)+U.cellGap*(ids.length-1);
    laneHeights[li]=Math.max(laneHeights[li],content+U.lanePad*2);
  });
  var laneOffsets=[],lanesTotalH=0;
  laneHeights.forEach(function(height,i){laneOffsets[i]=lanesTotalH;lanesTotalH+=height;});

  var returnEdgeCount=EDGES.filter(function(e){return e.kind==='return'||e.kind==='петля'||(NODES[e.f]&&NODES[e.t]&&NODES[e.t].phase<NODES[e.f].phase);}).length;
  var canvasW = U.margin*2 + U.roleW + U.colW*PHASES.length;
  var canvasH = U.top + U.headH + lanesTotalH + U.margin + Math.max(ROUTING_LAB?90:40,returnEdgeCount*30+40);
  var svg = document.querySelector('#canvas svg');
  svg.setAttribute('viewBox', '0 0 '+canvasW+' '+canvasH);
  svg.appendChild(S('defs',{}));
  var defs = svg.querySelector('defs');
  var marker = S('marker',{id:'arrow',markerWidth:5.4,markerHeight:5.4,refX:5,refY:2.7,orient:'auto'}); marker.appendChild(S('path',{d:'M0 0L5.4 2.7L0 5.4Z',fill:'#44534c'})); defs.appendChild(marker);
  var markerR = S('marker',{id:'arrow-return',markerWidth:5.4,markerHeight:5.4,refX:5,refY:2.7,orient:'auto'}); markerR.appendChild(S('path',{d:'M0 0L5.4 2.7L0 5.4Z',fill:returnCol})); defs.appendChild(markerR);
  var pattern = S('pattern',{id:'grid',width:40,height:40,patternUnits:'userSpaceOnUse'}); pattern.appendChild(S('path',{d:'M40 0L0 0 0 40',fill:'none',stroke:'#d7d8d0','stroke-width':.6})); defs.appendChild(pattern);
  svg.appendChild(S('rect',{x:0,y:0,width:canvasW,height:canvasH,fill:'url(#grid)'}));

  var baseY = U.top;
  var board = S('g',{id:'board'}); svg.appendChild(board);
  board.appendChild(S('rect',{x:U.margin,y:baseY,width:canvasW-U.margin*2,height:U.headH+lanesTotalH,rx:9,fill:'rgba(250,249,243,.88)',stroke:'#8d948b'}));
  board.appendChild(S('line',{x1:U.margin+U.roleW,y1:baseY,x2:U.margin+U.roleW,y2:baseY+U.headH+lanesTotalH,stroke:'#8d948b'}));

  var frozenTop=S('g',{id:'frozen-top','pointer-events':'none'}),frozenLeft=S('g',{id:'frozen-left','pointer-events':'none'}),frozenCorner=S('g',{id:'frozen-corner','pointer-events':'none'});
  frozenTop.appendChild(S('rect',{x:U.margin+U.roleW,y:baseY,width:canvasW-U.margin*2-U.roleW,height:U.headH,fill:'#faf9f3',stroke:'#8d948b'}));
  frozenLeft.appendChild(S('rect',{x:U.margin,y:baseY+U.headH,width:U.roleW,height:lanesTotalH,fill:'#faf9f3',stroke:'#8d948b'}));
  frozenCorner.appendChild(S('rect',{x:U.margin,y:baseY,width:U.roleW,height:U.headH,fill:'#faf9f3',stroke:'#8d948b'}));
  var axis = S('text',{x:U.margin+18,y:baseY+48,fill:ink,'font-family':'Courier New','font-size':11,'font-weight':700,'letter-spacing':1},'РОЛИ ↓   ХОД ПРОЦЕССА →'); frozenCorner.appendChild(axis);
  if (STAGES.length) {
    STAGES.forEach(function (stage, i) {
      var from=Math.max(0,stage.from||0),to=Math.min(PHASES.length-1,stage.to==null?from:stage.to),x=U.margin+U.roleW+from*U.colW,w=(to-from+1)*U.colW,fill=i%2?'#edf2ee':'#f5f0e7';
      board.appendChild(S('rect',{x:x,y:baseY+U.headH,width:w,height:lanesTotalH,fill:fill,'fill-opacity':.42}));
      frozenTop.appendChild(S('rect',{x:x,y:baseY,width:w,height:U.headH,fill:fill}));
      if(i){board.appendChild(S('line',{x1:x,y1:baseY,x2:x,y2:baseY+U.headH+lanesTotalH,stroke:'#9fa69e','stroke-width':1.4}));frozenTop.appendChild(S('line',{x1:x,y1:baseY,x2:x,y2:baseY+U.headH,stroke:'#9fa69e','stroke-width':1.4}));}
      var rows=wrap(stage.title||'',Math.max(14,Math.floor(w/8))).slice(0,2),startY=baseY+U.headH/2-(rows.length-1)*8;
      rows.forEach(function(row,j){frozenTop.appendChild(S('text',{x:x+w/2,y:startY+j*16,fill:ink,'font-family':'Avenir Next','font-size':13,'font-weight':700,'text-anchor':'middle','dominant-baseline':'middle'},row));});
    });
    board.appendChild(S('line',{x1:U.margin+U.roleW,y1:baseY,x2:U.margin+U.roleW,y2:baseY+U.headH+lanesTotalH,stroke:'#8d948b'}));
  }
  if (SHOW_PHASES) {
    PHASES.forEach(function (p, i) {
      var x = U.margin+U.roleW+i*U.colW;
      board.appendChild(S('line',{x1:x,y1:baseY,x2:x,y2:baseY+U.headH+lanesTotalH,stroke:line,'stroke-dasharray':'4 5'}));
      frozenTop.appendChild(S('line',{x1:x,y1:baseY,x2:x,y2:baseY+U.headH,stroke:line,'stroke-dasharray':'4 5'}));
      frozenTop.appendChild(S('text',{x:x+14,y:baseY+30,fill:muted,'font-family':'Courier New','font-size':10,'font-weight':700},'T·'+i));
      wrap(p.title,20).forEach(function (row,j) { frozenTop.appendChild(S('text',{x:x+14,y:baseY+55+j*16,fill:ink,'font-family':'Avenir Next','font-size':13,'font-weight':700},row)); });
    });
  }
  board.appendChild(S('line',{x1:U.margin,y1:baseY+U.headH,x2:canvasW-U.margin,y2:baseY+U.headH,stroke:'#8d948b'}));

  LANES.forEach(function (l, i) {
    var y = baseY+U.headH+laneOffsets[i];
    if (i){board.appendChild(S('line',{x1:U.margin,y1:y,x2:canvasW-U.margin,y2:y,stroke:line}));frozenLeft.appendChild(S('line',{x1:U.margin,y1:y,x2:U.margin+U.roleW,y2:y,stroke:line}));}
    var kindHuman = l.kind === 'human';
    var laneColor=kindHuman?human:agent;
    var laneGroup=S('g',{class:'lane-profile','data-kind':'lane','data-lane':l.id,'data-role-kind':l.kind,role:'button',tabindex:0,'aria-label':'Открыть профиль роли «'+l.title+'»','pointer-events':'all'});
    laneGroup.appendChild(S('rect',{class:'lane-hit',x:U.margin,y:y,width:U.roleW,height:laneHeights[i],fill:laneColor,stroke:laneColor}));
    laneGroup.appendChild(S('rect',{x:U.margin+12,y:y+18,width:kindHuman?118:106,height:22,rx:4,fill:kindHuman?humanBg:agentBg,'pointer-events':'none'}));
    laneGroup.appendChild(S('text',{x:U.margin+20,y:y+33,fill:kindHuman?'#8f321b':'#075e57','font-family':'Courier New','font-size':9,'font-weight':700,'letter-spacing':.7,'pointer-events':'none'},(l.badge || (kindHuman?'ЧЕЛОВЕК':'DREAM TEAM')).toUpperCase()));
    laneGroup.appendChild(executorIcon(kindHuman,U.margin+17,y+48,kindHuman?'#8f321b':'#075e57'));
    wrap(l.title,20).forEach(function (row,j) { laneGroup.appendChild(S('text',{x:U.margin+45,y:y+63+j*19,fill:ink,'font-family':'Baskerville, Georgia','font-size':19,'font-weight':700,'pointer-events':'none'},row)); });
    wrap(l.desc || '',31).slice(0,3).forEach(function (row,j) { laneGroup.appendChild(S('text',{x:U.margin+18,y:y+105+j*14,fill:muted,'font-family':'Avenir Next','font-size':10,'pointer-events':'none'},row)); });
    laneGroup.appendChild(S('text',{class:'lane-open-hint',x:U.margin+18,y:y+laneHeights[i]-17,fill:laneColor,'font-family':'Courier New','font-size':9,'font-weight':700,'letter-spacing':.7,'pointer-events':'none'},'ПРОФИЛЬ РОЛИ →'));
    frozenLeft.appendChild(laneGroup);
  });

  Object.keys(cellNodes).forEach(function(key){
    var ids=cellNodes[key],gap=U.cellGap,total=ids.reduce(function(sum,id){return sum+nodeDims[id].h;},0)+gap*(ids.length-1);
    var li=nodeDims[ids[0]].li,cursor=baseY+U.headH+laneOffsets[li]+(laneHeights[li]-total)/2;
    ids.forEach(function(id){var d=nodeDims[id],cx=U.margin+U.roleW+d.pi*U.colW+U.colW/2,cy=cursor+d.h/2;nodeRect[id]={l:cx-d.w/2,r:cx+d.w/2,t:cy-d.h/2,b:cy+d.h/2,cx:cx,cy:cy,lane:d.li,phase:d.pi};cursor+=d.h+gap;});
  });

  function spread(id, total, seen) {
    if (total <= 1) return 0;
    var i=seen[id]||0; seen[id]=i+1;
    return (i-(total-1)/2)*18;
  }
  function roundedPath(points,radius) {
    if(!points.length)return '';
    var d='M '+points[0][0]+' '+points[0][1];
    for(var i=1;i<points.length-1;i++){
      var prev=points[i-1],p=points[i],next=points[i+1];
      var d1=Math.abs(p[0]-prev[0])+Math.abs(p[1]-prev[1]);
      var d2=Math.abs(next[0]-p[0])+Math.abs(next[1]-p[1]);
      var r=Math.min(radius,d1/2,d2/2);
      var before=[p[0]+Math.sign(prev[0]-p[0])*r,p[1]+Math.sign(prev[1]-p[1])*r];
      var after=[p[0]+Math.sign(next[0]-p[0])*r,p[1]+Math.sign(next[1]-p[1])*r];
      d+=' L '+before[0]+' '+before[1]+' Q '+p[0]+' '+p[1]+' '+after[0]+' '+after[1];
    }
    var last=points[points.length-1];
    return d+' L '+last[0]+' '+last[1];
  }
  var ROUTE_CLEAR=16,TRACK_STEP=12,RETURN_CLEAR=40,RETURN_STEP=26,routedSegments=[];
  function edgeClass(e){var a=nodeRect[e.f],b=nodeRect[e.t];if(e.kind==='return'||e.kind==='петля'||(a&&b&&b.phase<a.phase))return 'return';if(a&&b&&a.phase===b.phase)return 'local';return 'forward';}
  function edgeOrder(e){var a=nodeRect[e.f]||{phase:99,lane:99},b=nodeRect[e.t]||{phase:99,lane:99},k=edgeClass(e),priority=k==='forward'?0:k==='local'?1:2;return [priority,a.phase,b.phase,a.lane,b.lane,String(e.id)].join('|');}
  var ROUTED_EDGES=EDGES.slice().sort(function(a,b){return edgeOrder(a).localeCompare(edgeOrder(b),undefined,{numeric:true});});
  var forkGroups={};ROUTED_EDGES.forEach(function(e){if(edgeClass(e)!=='forward'||!e.broadcast)return;var key=e.f+'|'+e.broadcast;(forkGroups[key]||(forkGroups[key]=[])).push(e);});
  Object.keys(forkGroups).forEach(function(k){if(forkGroups[k].length<2)delete forkGroups[k];else forkGroups[k].sort(function(a,b){return String(a.id).localeCompare(String(b.id));});});
  function portSide(e,a,b,source){
    var explicit=source?e.fs:e.ts;if(explicit)return explicit;
    if(a.phase===b.phase){if(source)return b.cy>=a.cy?'bottom':'top';return b.cy>=a.cy?'top':'bottom';}
    if(source)return b.phase>=a.phase?'right':'left';
    return b.phase>=a.phase?'left':'right';
  }
  function portPoint(r,side,offset){
    if(side==='top')return [r.cx+offset,r.t];
    if(side==='bottom')return [r.cx+offset,r.b];
    if(side==='left')return [r.l,r.cy+offset];
    return [r.r,r.cy+offset];
  }
  function outsidePoint(p,side){
    if(side==='top')return [p[0],p[1]-ROUTE_CLEAR];
    if(side==='bottom')return [p[0],p[1]+ROUTE_CLEAR];
    if(side==='left')return [p[0]-ROUTE_CLEAR,p[1]];
    return [p[0]+ROUTE_CLEAR,p[1]];
  }
  function paddedRects(){return Object.keys(nodeRect).map(function(id){var r=nodeRect[id];return {l:r.l-ROUTE_CLEAR,r:r.r+ROUTE_CLEAR,t:r.t-ROUTE_CLEAR,b:r.b+ROUTE_CLEAR};});}
  function insideObstacle(p,rects){return rects.some(function(r){return p[0]>r.l&&p[0]<r.r&&p[1]>r.t&&p[1]<r.b;});}
  function segmentClear(a,b,rects){
    if(a[0]===b[0]){var y1=Math.min(a[1],b[1]),y2=Math.max(a[1],b[1]);return !rects.some(function(r){return a[0]>r.l&&a[0]<r.r&&y2>r.t&&y1<r.b;});}
    var x1=Math.min(a[0],b[0]),x2=Math.max(a[0],b[0]);return !rects.some(function(r){return a[1]>r.t&&a[1]<r.b&&x2>r.l&&x1<r.r;});
  }
  function crossedNodes(points,e,pad){
    return Object.keys(nodeRect).filter(function(id){
      if(id===e.f||id===e.t)return false;
      var r=nodeRect[id],rect={l:r.l-pad,r:r.r+pad,t:r.t-pad,b:r.b+pad};
      for(var i=0;i<points.length-1;i++)if(!segmentClear(points[i],points[i+1],[rect]))return true;
      return false;
    });
  }
  function relationPenalty(a,b){
    var horizontal=a[1]===b[1],penalty=0;
    routedSegments.forEach(function(s){
      var otherHorizontal=s[0][1]===s[1][1];
      if(horizontal===otherHorizontal){
        if(horizontal&&a[1]===s[0][1]&&Math.max(Math.min(a[0],b[0]),Math.min(s[0][0],s[1][0]))<Math.min(Math.max(a[0],b[0]),Math.max(s[0][0],s[1][0])))penalty+=70;
        if(!horizontal&&a[0]===s[0][0]&&Math.max(Math.min(a[1],b[1]),Math.min(s[0][1],s[1][1]))<Math.min(Math.max(a[1],b[1]),Math.max(s[0][1],s[1][1])))penalty+=70;
      }else{
        var h=horizontal?[a,b]:s,v=horizontal?s:[a,b];
        var hx1=Math.min(h[0][0],h[1][0]),hx2=Math.max(h[0][0],h[1][0]),vy1=Math.min(v[0][1],v[1][1]),vy2=Math.max(v[0][1],v[1][1]);
        if(v[0][0]>hx1&&v[0][0]<hx2&&h[0][1]>vy1&&h[0][1]<vy2)penalty+=420;
      }
    });return penalty;
  }
  function uniqueSorted(values){return values.filter(function(v,i,a){return a.indexOf(v)===i;}).sort(function(a,b){return a-b;});}
  function routeGrid(start,end,e){
    var rects=paddedRects(),xs=[start[0],end[0]],ys=[start[1],end[1]];
    Object.keys(nodeRect).forEach(function(id){var r=nodeRect[id];xs.push(r.l-ROUTE_CLEAR,r.r+ROUTE_CLEAR);ys.push(r.t-ROUTE_CLEAR,r.b+ROUTE_CLEAR);});
    for(var pi=0;pi<=PHASES.length;pi++)xs.push(U.margin+U.roleW+pi*U.colW);
    for(var li=0;li<=LANES.length;li++)ys.push(baseY+U.headH+(li===LANES.length?lanesTotalH:laneOffsets[li]));
    xs=uniqueSorted(xs);ys=uniqueSorted(ys);
    var points={},neighbors={};
    ys.forEach(function(y,yi){xs.forEach(function(x,xi){var key=xi+','+yi;if(!insideObstacle([x,y],rects))points[key]=[x,y];});});
    Object.keys(points).forEach(function(key){
      var ij=key.split(',').map(Number),xi=ij[0],yi=ij[1],p=points[key],n=[];
      [[xi-1,yi],[xi+1,yi],[xi,yi-1],[xi,yi+1]].forEach(function(q){var k=q[0]+','+q[1];if(points[k]&&segmentClear(p,points[k],rects))n.push(k);});neighbors[key]=n;
    });
    var sk=xs.indexOf(start[0])+','+ys.indexOf(start[1]),ek=xs.indexOf(end[0])+','+ys.indexOf(end[1]);
    var open=[{k:sk,dir:'',g:0,f:0}],best={},prev={},finish=null;
    while(open.length){
      open.sort(function(a,b){return a.f-b.f;});var cur=open.shift(),state=cur.k+'|'+cur.dir;if(best[state]!=null&&best[state]<cur.g)continue;
      if(cur.k===ek){finish=cur;break;}
      (neighbors[cur.k]||[]).forEach(function(nk){
        var p=points[cur.k],q=points[nk],dir=p[0]===q[0]?'v':'h',length=Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1]);
        var cost=length+(cur.dir&&cur.dir!==dir?55:0)+relationPenalty(p,q);
        if(edgeClass(e)!=='return'&&dir==='h'&&q[0]<p[0])cost+=length*2;
        var ng=cur.g+cost,ns=nk+'|'+dir;if(best[ns]!=null&&best[ns]<=ng)return;
        best[ns]=ng;prev[ns]={state:state,k:cur.k,dir:cur.dir};
        var heuristic=Math.abs(q[0]-end[0])+Math.abs(q[1]-end[1]);open.push({k:nk,dir:dir,g:ng,f:ng+heuristic});
      });
    }
    if(!finish)return [start,end];
    var path=[points[finish.k]],state=finish.k+'|'+finish.dir;
    while(prev[state]){var pr=prev[state];path.push(points[pr.k]);state=pr.state;}
    return path.reverse();
  }
  function simplifyPoints(points){
    var out=[];points.forEach(function(p){var last=out[out.length-1];if(!last||last[0]!==p[0]||last[1]!==p[1])out.push(p);});
    for(var i=out.length-2;i>0;i--){var a=out[i-1],b=out[i],c=out[i+1];if((a[0]===b[0]&&b[0]===c[0])||(a[1]===b[1]&&b[1]===c[1]))out.splice(i,1);}return out;
  }
  function stablePortOffset(e,id,source){
    /* Порты распределяются среди всех связей узла, а не отдельно среди
       входов и выходов. Иначе вход и последующий возврат могут незаметно
       занять одну и ту же траекторию у границы карточки. */
    var list=ROUTED_EDGES.filter(function(x){return x.f===id||x.t===id;}).sort(function(x,y){var xo=nodeRect[x.f===id?x.t:x.f]||{phase:0,lane:0,cy:0},yo=nodeRect[y.f===id?y.t:y.f]||{phase:0,lane:0,cy:0};return (xo.phase-yo.phase)||(xo.lane-yo.lane)||(xo.cy-yo.cy)||String(x.id).localeCompare(String(y.id));});
    var index=list.indexOf(e);return (index-(list.length-1)/2)*16;
  }
  function portTrackDepth(e,id,source){
    var list=ROUTED_EDGES.filter(function(x){return edgeClass(x)!=='return'&&(source?x.f===id:x.t===id);}).sort(function(x,y){return String(x.id).localeCompare(String(y.id),undefined,{numeric:true});});
    var a=nodeRect[e.f],b=nodeRect[e.t],pair=ROUTED_EDGES.filter(function(x){var xa=nodeRect[x.f],xb=nodeRect[x.t];return edgeClass(x)!=='return'&&xa&&xb&&a&&b&&xa.phase===a.phase&&xb.phase===b.phase;}).sort(function(x,y){return String(x.id).localeCompare(String(y.id),undefined,{numeric:true});});
    var index=Math.max(0,list.indexOf(e),pair.indexOf(e));return ROUTE_CLEAR+index*TRACK_STEP;
  }
  function portApproach(p,side,depth){if(side==='top')return [p[0],p[1]-depth];if(side==='bottom')return [p[0],p[1]+depth];if(side==='left')return [p[0]-depth,p[1]];return [p[0]+depth,p[1]];}
  function trackOffset(e){var a=nodeRect[e.f],b=nodeRect[e.t],same=ROUTED_EDGES.filter(function(x){var xa=nodeRect[x.f],xb=nodeRect[x.t];return edgeClass(x)!=='return'&&xa&&xb&&xa.phase===a.phase&&xb.phase===b.phase;});same.sort(function(x,y){return String(x.id).localeCompare(String(y.id));});return (same.indexOf(e)-(same.length-1)/2)*TRACK_STEP;}
  function affectedBounds(a,b){var p1=Math.min(a.phase,b.phase),p2=Math.max(a.phase,b.phase),l1=Math.min(a.lane,b.lane),l2=Math.max(a.lane,b.lane),top=Infinity,bottom=-Infinity;Object.keys(nodeRect).forEach(function(id){var r=nodeRect[id];if(r.phase>=p1&&r.phase<=p2&&r.lane>=l1&&r.lane<=l2){top=Math.min(top,r.t);bottom=Math.max(bottom,r.b);}});return {top:top,bottom:bottom};}
  function returnMode(e,a,b){if(LOOP_MODE==='current')return 'current';if(LOOP_MODE==='top'||LOOP_MODE==='bottom')return LOOP_MODE;var bounds=affectedBounds(a,b),topY=bounds.top-RETURN_CLEAR,bottomY=bounds.bottom+RETURN_CLEAR,boardTop=baseY+U.headH,boardBottom=boardTop+lanesTotalH;var topCost=Math.abs(a.t-topY)+Math.abs(b.t-topY)+(topY<boardTop?500:0),bottomCost=Math.abs(bottomY-a.b)+Math.abs(bottomY-b.b)+(bottomY>boardBottom?500:0);return topCost<=bottomCost?'top':'bottom';}
  function semanticForward(e,a,b,sp,tp,soP,toP){
    var fork=e.broadcast&&forkGroups[e.f+'|'+e.broadcast],forkPoint=null,start=soP;
    if(fork){forkPoint=[a.r+ROUTE_CLEAR+18,a.cy];start=forkPoint;e._junction=forkPoint;}
    var alternatives=ROUTED_EDGES.filter(function(x){var xb=nodeRect[x.t];return x.f===e.f&&edgeClass(x)==='forward'&&xb&&xb.phase===b.phase&&xb.lane===b.lane;});
    if(!fork&&alternatives.length>1&&b.phase===a.phase+1&&a.lane===b.lane){
      alternatives.sort(function(x,y){return nodeRect[x.t].cy-nodeRect[y.t].cy||String(x.id).localeCompare(String(y.id),undefined,{numeric:true});});
      var ai=alternatives.indexOf(e),midX=(a.r+b.l)/2+(ai-(alternatives.length-1)/2)*12,simple=simplifyPoints([sp,[midX,sp[1]],[midX,tp[1]],tp]);
      if(!crossedNodes(simple,e,2).length)return simple;
    }
    var core;
    if(a.phase===b.phase){var blocked=Object.keys(nodeRect).some(function(id){if(id===e.f||id===e.t)return false;var r=nodeRect[id],x=sp[0],y1=Math.min(sp[1],tp[1]),y2=Math.max(sp[1],tp[1]);return x>r.l-ROUTE_CLEAR&&x<r.r+ROUTE_CLEAR&&y2>r.t-ROUTE_CLEAR&&y1<r.b+ROUTE_CLEAR;});if(Math.abs(sp[0]-tp[0])<1&&!blocked)return simplifyPoints([sp,tp]);var sideX=U.margin+U.roleW+(a.phase+1)*U.colW-12+trackOffset(e);core=[start,[sideX,start[1]],[sideX,toP[1]],toP];}
    else{
      var rects=paddedRects(),spanL=Math.min(start[0],toP[0]),spanR=Math.max(start[0],toP[0]),blocking=Object.keys(nodeRect).map(function(id){return nodeRect[id];}).filter(function(r){return r.r+ROUTE_CLEAR>spanL&&r.l-ROUTE_CLEAR<spanR;}),topY=blocking.reduce(function(m,r){return Math.min(m,r.t-ROUTE_CLEAR);},Math.min(start[1],toP[1])),bottomY=blocking.reduce(function(m,r){return Math.max(m,r.b+ROUTE_CLEAR);},Math.max(start[1],toP[1])),off=trackOffset(e);
      var rails=[start[1]+off,toP[1]+off,topY+off,bottomY+off],bestTemplate=null,bestCost=Infinity;
      rails.forEach(function(y){var t=simplifyPoints([start,[start[0],y],[toP[0],y],toP]),clear=true;for(var i=0;i<t.length-1;i++){if(!segmentClear(t[i],t[i+1],rects)){clear=false;break;}}if(!clear)return;var length=0;t.slice(1).forEach(function(p,i){length+=Math.abs(p[0]-t[i][0])+Math.abs(p[1]-t[i][1]);});var cost=length+(t.length-2)*28+relationPenalty([start[0],y],[toP[0],y]);if(cost<bestCost){bestCost=cost;bestTemplate=t;}});
      core=bestTemplate||routeGrid(start,toP,e);
    }
    var head=fork?[sp,[forkPoint[0],sp[1]],forkPoint]:[sp,soP];return simplifyPoints(head.concat(core).concat([tp]));
  }
  function semanticJoin(e,a,b){
    var incoming=ROUTED_EDGES.filter(function(x){var xa=nodeRect[x.f];return x.t===e.t&&edgeClass(x)==='forward'&&x.required!==false&&xa&&xa.phase===b.phase-1;}).sort(function(x,y){return nodeRect[x.f].cy-nodeRect[y.f].cy||String(x.id).localeCompare(String(y.id),undefined,{numeric:true});});
    if(incoming.length<2||a.phase!==b.phase-1)return null;
    var minY=b.t+22,maxY=b.b-22,ports=incoming.map(function(x){return Math.max(minY,Math.min(maxY,nodeRect[x.f].cy));});
    for(var i=1;i<ports.length;i++)ports[i]=Math.max(ports[i],ports[i-1]+16);
    for(var j=ports.length-2;j>=0;j--)if(ports[j+1]>maxY){var shift=ports[j+1]-maxY;for(var k=0;k<=j+1;k++)ports[k]-=shift;}
    var index=incoming.indexOf(e),sp=[a.r,a.cy],tp=[b.l,ports[index]];
    if(Math.abs(sp[1]-tp[1])<1)return [sp,tp];
    var gutter=b.l-ROUTE_CLEAR-index*TRACK_STEP;
    return simplifyPoints([sp,[gutter,sp[1]],[gutter,tp[1]],tp]);
  }
  function semanticReturn(e,a,b,index){
    var mode=returnMode(e,a,b),preferred=mode==='bottom'?'bottom':'top';
    var so=stablePortOffset(e,e.f,true),to=stablePortOffset(e,e.t,false);
    var returns=ROUTED_EDGES.filter(function(x){return edgeClass(x)==='return';}),ei=returns.indexOf(e),p1=Math.min(a.phase,b.phase),p2=Math.max(a.phase,b.phase),rank=returns.slice(0,ei).filter(function(x){var xa=nodeRect[x.f],xb=nodeRect[x.t],q1=Math.min(xa.phase,xb.phase),q2=Math.max(xa.phase,xb.phase);return q2>=p1&&q1<=p2;}).length,bounds=affectedBounds(a,b);
    function candidate(side){
      var sp=portPoint(a,side,so),tp=portPoint(b,side,to),soP=outsidePoint(sp,side),toP=outsidePoint(tp,side),railY;
      if(mode==='current'&&side==='top')railY=Math.min(a.t,b.t)-20-rank*18;
      else railY=side==='top'?bounds.top-RETURN_CLEAR-rank*RETURN_STEP:bounds.bottom+RETURN_CLEAR+rank*RETURN_STEP;
      var railL=Math.min(soP[0],toP[0]),railR=Math.max(soP[0],toP[0]);
      function railBusy(y){return routedSegments.some(function(s){if(s[0][1]!==s[1][1]||Math.abs(s[0][1]-y)>=TRACK_STEP)return false;var l=Math.min(s[0][0],s[1][0]),r=Math.max(s[0][0],s[1][0]);return Math.max(l,railL)<Math.min(r,railR);});}
      var guard=0;while(railBusy(railY)&&guard++<12)railY+=side==='top'?-RETURN_STEP:RETURN_STEP;
      return {side:side,y:railY,sp:sp,tp:tp,soP:soP,toP:toP,points:simplifyPoints([sp,soP,[soP[0],railY],[toP[0],railY],toP,tp])};
    }
    var first=candidate(preferred),second=candidate(preferred==='top'?'bottom':'top'),chosen=!crossedNodes(first.points,e,2).length?first:second;
    if(crossedNodes(chosen.points,e,2).length){
      var middle=routeGrid(chosen.soP,chosen.toP,e);chosen.points=simplifyPoints([chosen.sp].concat(middle).concat([chosen.tp]));
    }
    e._returnRail={side:chosen.side,y:chosen.y};return chosen.points;
  }
  var labelBoxes=[];
  function boxesOverlap(a,b){return a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;}
  function segmentHitsBox(a,b,box){
    if(a[1]===b[1])return a[1]>box.t&&a[1]<box.b&&Math.max(Math.min(a[0],b[0]),box.l)<Math.min(Math.max(a[0],b[0]),box.r);
    return a[0]>box.l&&a[0]<box.r&&Math.max(Math.min(a[1],b[1]),box.t)<Math.min(Math.max(a[1],b[1]),box.b);
  }
  function labelConflicts(edge,box){var n=0;labelBoxes.forEach(function(other){if(boxesOverlap(box,other))n++;});Object.keys(nodeRect).forEach(function(id){var r=nodeRect[id];if(boxesOverlap(box,{l:r.l-4,r:r.r+4,t:r.t-4,b:r.b+4}))n++;});EDGES.forEach(function(other){if(other===edge||!other._points)return;for(var i=0;i<other._points.length-1;i++){if(segmentHitsBox(other._points[i],other._points[i+1],box)){n++;break;}}});return n;}
  function findLabelBay(edge,w,h,anchors){
    var steps=[18,30,44,60,80,104,132,164];
    for(var ai=0;ai<anchors.length;ai++)for(var si=0;si<steps.length;si++){
      var a=anchors[ai],d=steps[si],spots=[[a.x,a.y-d],[a.x,a.y+d],[a.x-d,a.y],[a.x+d,a.y],[a.x-d,a.y-d],[a.x+d,a.y-d],[a.x-d,a.y+d],[a.x+d,a.y+d]];
      for(var pi=0;pi<spots.length;pi++){var x=spots[pi][0],y=spots[pi][1],box={l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2};if(x-w/2<U.margin||x+w/2>canvasW-U.margin||y-h/2<baseY||y+h/2>baseY+U.headH+lanesTotalH)continue;if(!labelConflicts(edge,box))return {x:x,y:y,box:box,anchorX:a.x,anchorY:a.y};}
    }
    return null;
  }
  function labelFor(edge,text){
    var points=edge._points,kind=edge.kind;
    var lines=wrap(text,18),maxChars=Math.max.apply(null,lines.map(function(x){return x.length;}));
    var bgW=Math.max(34,maxChars*5.5+10),bgH=lines.length*11+8,screenW=bgW,screenH=bgH;
    var horizontal=[],vertical=[];for(var i=0;i<points.length-1;i++){var a=points[i],b=points[i+1];if(a[1]===b[1])horizontal.push({x1:Math.min(a[0],b[0]),x2:Math.max(a[0],b[0]),y:a[1],length:Math.abs(a[0]-b[0]),index:i});else vertical.push({x:a[0],y1:Math.min(a[1],b[1]),y2:Math.max(a[1],b[1]),length:Math.abs(a[1]-b[1]),index:i});}
    var klass=edgeClass(edge),ordered=horizontal.slice();if(klass==='return'||LABEL_MODE==='longest')ordered.sort(function(a,b){return b.length-a.length;});else if(LABEL_MODE==='target')ordered.sort(function(a,b){return b.index-a.index;});else ordered.sort(function(a,b){return a.index-b.index;});
    var best=null,bestScore=Infinity,fallback=null,fallbackScore=Infinity;
    function consider(x,y,score,anchorX,anchorY){var box={l:x-screenW/2,r:x+screenW/2,t:y-screenH/2,b:y+screenH/2},conflicts=labelConflicts(edge,box),candidate={x:x,y:y,lines:lines,bgW:bgW,bgH:bgH,screenW:screenW,screenH:screenH,box:box,anchorX:anchorX,anchorY:anchorY};if(!conflicts&&score<bestScore){bestScore=score;best=candidate;}var fs=score+conflicts*10000;if(fs<fallbackScore){fallbackScore=fs;fallback=candidate;}}
    ordered.forEach(function(seg,order){
      [0.5,0.35,0.65,0.2,0.8].forEach(function(frac){[-1,1].forEach(function(side){[5,17,29].forEach(function(extra){var x=seg.x1+(seg.x2-seg.x1)*frac,y=seg.y+side*(screenH/2+extra),score=order*160-seg.length*.18+Math.abs(frac-.5)*20+(side>0?5:0)+extra;consider(x,y,score,x,seg.y);});});});
    });
    if(!best)vertical.forEach(function(seg){
      /* Локальный вертикальный контракт читается лучше всего в выделенной
         полосе между карточками, а не сбоку от линии. */
      if(klass==='local'&&seg.length>=screenH+12)consider(seg.x,(seg.y1+seg.y2)/2,-seg.length*.35,seg.x,(seg.y1+seg.y2)/2);
      [0.5,0.35,0.65].forEach(function(frac){var y=seg.y1+(seg.y2-seg.y1)*frac;consider(seg.x+screenW/2+8,y,-seg.length*.2,seg.x,y);});
    });
    if(!best){var anchors=[];horizontal.forEach(function(s){anchors.push({x:(s.x1+s.x2)/2,y:s.y});});vertical.forEach(function(s){anchors.push({x:s.x,y:(s.y1+s.y2)/2});});var bay=findLabelBay(edge,screenW,screenH,anchors);if(bay)best={x:bay.x,y:bay.y,lines:lines,bgW:bgW,bgH:bgH,screenW:screenW,screenH:screenH,box:bay.box,anchorX:bay.anchorX,anchorY:bay.anchorY};}
    /* Последний резерв находится в свободном поле карты. Он может дать более
       длинную выноску, но никогда не кладёт текст поверх карточки. */
    if(!best){outer:for(var gy=baseY+U.headH+16;gy<baseY+U.headH+lanesTotalH;gy+=18)for(var gx=U.margin+U.roleW+screenW/2+8;gx<canvasW-U.margin-screenW/2;gx+=24){var box={l:gx-screenW/2,r:gx+screenW/2,t:gy-screenH/2,b:gy+screenH/2};if(!labelConflicts(edge,box)){var p=points[Math.floor((points.length-1)/2)];best={x:gx,y:gy,lines:lines,bgW:bgW,bgH:bgH,screenW:screenW,screenH:screenH,box:box,anchorX:p[0],anchorY:p[1]};break outer;}}}
    if(!best)return null;
    labelBoxes.push(best.box);return best;
  }
  function labelShape(e,label){
    if(!label)return S('g',{});
    var color=edgeClass(e)==='return'?returnCol:muted;
    var group=S('g',{class:'edge-label','pointer-events':'none'});
    if(label.anchorX!=null)group.appendChild(S('line',{x1:label.anchorX,y1:label.anchorY,x2:label.x,y2:label.y+(label.anchorY<label.y?-label.bgH/2:label.bgH/2),stroke:color,'stroke-width':.8,'stroke-opacity':.7}));
    group.appendChild(S('rect',{x:label.x-label.bgW/2,y:label.y-label.bgH/2,width:label.bgW,height:label.bgH,rx:5,fill:'#f3f1e9','fill-opacity':.96}));
    var text=S('text',{x:label.x,y:label.y,fill:color,'font-family':'Courier New','font-size':9,'font-weight':edgeClass(e)==='return'?700:400,'text-anchor':'middle','dominant-baseline':'middle'});
    label.lines.forEach(function(row,j){text.appendChild(S('tspan',{x:label.x,y:label.y+(j-(label.lines.length-1)/2)*11},row));});group.appendChild(text);return group;
  }
  function rememberSegments(points){for(var i=0;i<points.length-1;i++)routedSegments.push([points[i],points[i+1]]);}
  function pathFor(e,index){
    var a=nodeRect[e.f],b=nodeRect[e.t];if(!a||!b)return '';
    var points;if(edgeClass(e)==='return')points=semanticReturn(e,a,b,index);else{points=semanticJoin(e,a,b);if(!points){var isFork=e.broadcast&&forkGroups[e.f+'|'+e.broadcast],isLocal=edgeClass(e)==='local',localOffset=isLocal?trackOffset(e):null,so=isFork?0:(isLocal?localOffset:stablePortOffset(e,e.f,true)),to=isLocal?localOffset:stablePortOffset(e,e.t,false),fs=portSide(e,a,b,true),ts=portSide(e,a,b,false),sp=portPoint(a,fs,so),tp=portPoint(b,ts,to),soP=isFork?outsidePoint(sp,fs):portApproach(sp,fs,portTrackDepth(e,e.f,true)),toP=portApproach(tp,ts,portTrackDepth(e,e.t,false));points=semanticForward(e,a,b,sp,tp,soP,toP);}}
    e._points=points;rememberSegments(points);return roundedPath(points,10);
  }

  var edgeLayer=S('g',{id:'edges'}); board.appendChild(edgeLayer);
  ROUTED_EDGES.forEach(function (e,index) {
    e._path=pathFor(e,index);
    var isReturn=edgeClass(e)==='return',g=S('g',{id:e.id,class:'edge'+(isReturn?' loop':''),'data-kind':'edge','data-from':e.f,'data-to':e.t,'data-route':edgeClass(e)});
    g.appendChild(S('path',{d:e._path,fill:'none',stroke:'transparent','stroke-width':18,'pointer-events':'stroke'}));
    g.appendChild(S('path',{d:e._path,fill:'none',stroke:isReturn?returnCol:'#44534c','stroke-width':isReturn?2.4:1.8,'stroke-dasharray':isReturn?'8 6':'','marker-end':isReturn?'url(#arrow-return)':'url(#arrow)',class:'edge-line','pointer-events':'none'}));
    edgeLayer.appendChild(g);
  });
  ROUTED_EDGES.forEach(function(e){crossedNodes(e._points,e,0).forEach(function(id){GRAPH_WARNINGS.push(e.id+': линия пересекает узел '+id);});});
  var junctionLayer=S('g',{id:'junctions','pointer-events':'none'});board.appendChild(junctionLayer);
  Object.keys(forkGroups).forEach(function(key){var first=forkGroups[key][0],p=first._junction;if(p)junctionLayer.appendChild(S('circle',{cx:p[0],cy:p[1],r:3.2,fill:'#44534c',stroke:'#f3f1e9','stroke-width':1.4}));});
  var labelLayer=S('g',{id:'edge-labels'});board.appendChild(labelLayer);
  ROUTED_EDGES.forEach(function (e) {
    var g=S('g',{class:'edge-label-group','data-edge':e.id}),labelText=(edgeClass(e)==='return'?'↩ ':'')+(e.label||''),label=e._label=labelFor(e,labelText);e._condition=null;
    if(label)g.appendChild(S('rect',{x:label.box.l-3,y:label.box.t-3,width:label.screenW+6,height:label.screenH+6,fill:'transparent','pointer-events':'all'}));
    g.appendChild(labelShape(e,label));
    if(label)g.appendChild(copyIcon('#'+e.id+' («'+(e.label||'Контракт')+'»)',edgeClass(e)==='return'?returnCol:muted,label.x+label.screenW/2+3,label.y-7));
    labelLayer.appendChild(g);
  });
  function setEdgeActive(id,on){var edge=document.getElementById(id),label=labelLayer.querySelector('[data-edge="'+id+'"]');if(edge)edge.classList.toggle('is-active',on);if(label)label.classList.toggle('is-active',on);}
  ROUTED_EDGES.forEach(function(e){var edge=document.getElementById(e.id),label=labelLayer.querySelector('[data-edge="'+e.id+'"]');[edge,label].forEach(function(el){if(!el)return;el.addEventListener('mouseenter',function(){setEdgeActive(e.id,true);});el.addEventListener('mouseleave',function(){setEdgeActive(e.id,false);});});});
  window.__SWIMLANE_DEBUG__={loopMode:LOOP_MODE,labelMode:LABEL_MODE,warnings:GRAPH_WARNINGS.slice(),laneHeights:laneHeights.slice(),nodes:JSON.parse(JSON.stringify(nodeRect)),edges:ROUTED_EDGES.map(function(e){return {id:e.id,route:edgeClass(e),from:e.f,to:e.t,points:e._points,labelBox:e._label&&e._label.box,conditionBox:e._condition&&e._condition.box,broadcast:e.broadcast||null,required:e.required!==false};})};
  var debugData=document.createElement('script');debugData.type='application/json';debugData.id='swimlane-debug';debugData.textContent=JSON.stringify(window.__SWIMLANE_DEBUG__);document.body.appendChild(debugData);

  var nodeLayer=S('g',{id:'nodes'}); board.appendChild(nodeLayer);
  Object.keys(NODES).forEach(function (id) {
    var n=NODES[id],r=nodeRect[id]; if(!r) return;
    var isHuman=n.who==='human'||laneById[n.lane].kind==='human';
    var stroke=isHuman?human:agent,bg=isHuman?humanBg:agentBg;
    if(n.type==='gate'){stroke=gate;bg=gateBg} if(n.type==='accept'){stroke=accept;bg=acceptBg}
    var g=S('g',{id:id,class:'node','data-kind':'node'});
    g.appendChild(S('rect',{x:r.l,y:r.t,width:r.r-r.l,height:r.b-r.t,rx:9,fill:bg,stroke:stroke,'stroke-width':n.bold?2.6:1.7,class:'card'}));
    if(n.badge)g.appendChild(S('text',{x:r.l+18,y:r.t+20,fill:muted,'font-family':'Courier New','font-size':8,'font-weight':700,'letter-spacing':.7},n.badge.toUpperCase()));
    var titleY=r.t+(n.badge?44:30);
    n._titleLines.forEach(function(row,j){g.appendChild(S('text',{x:r.l+18,y:titleY+j*15,fill:ink,'font-family':'Avenir Next','font-size':12,'font-weight':700},row));});
    n._outLines.forEach(function(row,j){g.appendChild(S('text',{x:r.l+18,y:r.b-15-(n._outLines.length-1-j)*12,fill:muted,'font-family':'Avenir Next','font-size':9},row));});
    g.appendChild(copyIcon('#'+id+' («'+n.t+'»)',stroke,r.r-25,r.t+9));
    nodeLayer.appendChild(g);
  });

  /* Excel-like frozen panes. They are appended last so moving content never
     paints over the pinned row or role column. */
  board.appendChild(frozenTop);
  /* В SVG порядок слоёв заменяет z-index: подписи контрактов находятся выше
     шапки этапов, но скрываются под закреплённой колонкой ролей. */
  board.appendChild(labelLayer);
  board.appendChild(frozenLeft);board.appendChild(frozenCorner);

  var drawer=document.getElementById('drawer'),dt=document.getElementById('dt'),dm=document.getElementById('dm'),db=document.getElementById('db');
  function openItem(id,kind){
    var item=kind==='edge'?EDGES.find(function(e){return e.id===id;}):(kind==='lane'?laneById[id]:NODES[id]); if(!item)return;
    svg.querySelectorAll('g.lane-profile').forEach(function(g){g.classList.toggle('is-active',kind==='lane'&&g.getAttribute('data-lane')===id);});
    drawer.setAttribute('data-kind',kind);
    drawer.setAttribute('data-role-kind',kind==='lane'?(item.kind||''):((laneById[item.lane]||{}).kind||''));
    dt.textContent=kind==='edge'?(item.label||'Контракт'):(kind==='lane'?item.title:item.t);
    dm.textContent=kind==='edge'?('контракт · '+item.f+' → '+item.t):(kind==='lane'?((item.kind==='human'?'человеческая':'агентская')+' роль · единый профиль'):('узел · '+(laneById[item.lane]||{}).title));
    db.innerHTML=kind==='lane'?profileHTML(item):md(item.desc||''); drawer.classList.add('open');
  }
  function close(){drawer.classList.remove('open');svg.querySelectorAll('g.lane-profile').forEach(function(g){g.classList.remove('is-active');});}
  document.getElementById('dx').onclick=close;
  svg.querySelectorAll('g.node,g.edge,g.edge-label-group,g.lane-profile').forEach(function (g) {
    g.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var ci=ev.target.closest('.copyi');
      if(ci){var ref=ci.getAttribute('data-copy');copyText(ref);showToast('скопировано: '+ref);return;}
      if (moved) return;
      openItem(g.getAttribute('data-lane')||g.getAttribute('data-edge')||g.id, g.getAttribute('data-kind')||'edge');
    });
  });
  svg.querySelectorAll('g.lane-profile').forEach(function(g){
    g.addEventListener('keydown',function(ev){if(ev.key!=='Enter'&&ev.key!==' ')return;ev.preventDefault();openItem(g.getAttribute('data-lane'),'lane');});
  });
  svg.addEventListener('click',function(){if(!moved)close();});
  var DEF=[0,0,canvasW,canvasH],vb=DEF.slice(),target=DEF.slice(),drag=false,moved=false,px=0,py=0;
  function apply(){
    svg.setAttribute('viewBox',vb.join(' '));
    if(!FREEZE_HEADERS)return;
    var rect=svg.getBoundingClientRect();
    var scale=Math.min(rect.width/vb[2],rect.height/vb[3]);
    var visibleLeft=vb[0]-(rect.width-vb[2]*scale)/(2*scale);
    var visibleTop=vb[1]-(rect.height-vb[3]*scale)/(2*scale);
    var desiredX=Math.min(canvasW-U.margin-U.roleW,Math.max(U.margin,visibleLeft));
    var desiredY=Math.min(baseY+lanesTotalH,Math.max(baseY,visibleTop));
    var dx=desiredX-U.margin,dy=desiredY-baseY;
    document.getElementById('app').classList.toggle('panes-frozen',Math.abs(dx)>.5||Math.abs(dy)>.5);
    frozenLeft.setAttribute('transform','translate('+dx+' 0)');
    frozenTop.setAttribute('transform','translate(0 '+dy+')');
    frozenCorner.setAttribute('transform','translate('+dx+' '+dy+')');
  }
  function animate(){var active=false;for(var i=0;i<4;i++){var d=target[i]-vb[i];if(Math.abs(d)>.2){vb[i]+=d*.2;active=true}else vb[i]=target[i];}apply();if(active)requestAnimationFrame(animate);}
  svg.addEventListener('wheel',function(e){e.preventDefault();var rect=svg.getBoundingClientRect();if(e.ctrlKey||e.metaKey){var k=Math.exp(Math.max(-40,Math.min(40,e.deltaY))*.004);var mx=target[0]+(e.clientX-rect.left)/rect.width*target[2],my=target[1]+(e.clientY-rect.top)/rect.height*target[3];target=[mx-(mx-target[0])*k,my-(my-target[1])*k,target[2]*k,target[3]*k];}else{target[0]+=e.deltaX/rect.width*target[2];target[1]+=e.deltaY/rect.height*target[3];}animate();},{passive:false});
  svg.addEventListener('mousedown',function(e){drag=true;moved=false;px=e.clientX;py=e.clientY;svg.classList.add('panning');});
  addEventListener('mousemove',function(e){if(!drag)return;if(Math.abs(e.clientX-px)+Math.abs(e.clientY-py)>3)moved=true;var rect=svg.getBoundingClientRect();target[0]-=(e.clientX-px)/rect.width*target[2];target[1]-=(e.clientY-py)/rect.height*target[3];vb=target.slice();px=e.clientX;py=e.clientY;apply();});
  addEventListener('mouseup',function(){drag=false;svg.classList.remove('panning');});
  document.getElementById('fit').onclick=function(){target=DEF.slice();animate();};
  window.__SWIMLANE_SET_VIEWBOX__=function(next){vb=next.slice();target=next.slice();apply();};
  addEventListener('resize',apply);
  apply();
})();
