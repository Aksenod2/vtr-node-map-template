import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const input=process.argv[2];
if(!input){console.error('Использование: node проверить-карту.mjs "Карты/<имя>.html"');process.exit(2);}
const file=path.resolve(input);
const html=fs.readFileSync(file,'utf8');
const scripts=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(s=>s.trim());
const forbidden=/\b(?:process|require|global|globalThis|module|exports|eval|Function|WebAssembly)\b|__proto__|constructor/;
if(scripts.some(script=>forbidden.test(script))){console.error('❌ JavaScript карты содержит запрещённый исполняемый API');process.exit(1);}
const ctx=Object.create(null);
vm.createContext(ctx,{codeGeneration:{strings:false,wasm:false},microtaskMode:'afterEvaluate'});
try{for(const script of scripts)vm.runInContext(script,ctx,{filename:file,timeout:1000});}catch(error){console.error('❌ JavaScript карты не читается:',error.message);process.exit(1);}

const errors=[],warnings=[];
if(path.basename(path.dirname(file))!=='Карты')errors.push('HTML-карта должна находиться в папке «Карты/», а не рядом с движком');
const phases=ctx.PHASES||[],lanes=ctx.LANES||[],nodes=ctx.NODES||{},edges=ctx.EDGES||[];
const laneIds=new Set(lanes.map(x=>x.id));
const nodeIds=new Set(Object.keys(nodes));
const edgeIds=new Set();
const contractFields=['Что передаётся','Формат','Локация','Сопровождение','Валидация наличия','Валидация соответствия','Что при ошибке'];

if(!ctx.CONFIG?.title)errors.push('CONFIG.title не заполнен');
if(phases.length<2)errors.push('Нужно минимум два этапа PHASES');
if(!lanes.length)errors.push('Нет ролей LANES');
lanes.forEach((lane,i)=>{if(!lane.id||!lane.title)errors.push(`LANES[${i}]: нужны id и title`);if(!['human','agent'].includes(lane.kind))errors.push(`${lane.id||'роль'}: kind должен быть human или agent`);});

for(const [id,node] of Object.entries(nodes)){
  if(!node.t)errors.push(`${id}: нет названия действия`);
  if(!laneIds.has(node.lane))errors.push(`${id}: неизвестная роль ${node.lane}`);
  if(!Number.isInteger(node.phase)||!phases[node.phase])errors.push(`${id}: неизвестный этап ${node.phase}`);
  if('x' in node||'y' in node)errors.push(`${id}: координаты запрещены`);
  if(!node.out)warnings.push(`${id}: не указан измеримый выход`);
  if(!node.desc)warnings.push(`${id}: desc не заполнен`);
  if(String(node.badge||'').toLowerCase()==='узел')warnings.push(`${id}: слово «узел» на карточке лишнее`);
}

for(const edge of edges){
  const id=edge.id||'связь без id',from=edge.from||edge.f,to=edge.to||edge.t;
  if(edgeIds.has(id))errors.push(`${id}: повторяющийся id`);edgeIds.add(id);
  if(!nodeIds.has(from))errors.push(`${id}: неизвестный источник ${from}`);
  if(!nodeIds.has(to))errors.push(`${id}: неизвестный приёмник ${to}`);
  if(!edge.label)errors.push(`${id}: контракт без label`);
  if(!['forward','return','петля',undefined].includes(edge.kind))errors.push(`${id}: kind должен быть forward или return`);
  if((edge.kind==='return'||edge.kind==='петля')&&!edge.label)errors.push(`${id}: возврат без подписи`);
  const desc=String(edge.desc||'');
  if(!desc)warnings.push(`${id}: desc контракта не заполнен`);
  else contractFields.forEach(field=>{if(!desc.includes(field))warnings.push(`${id}: нет поля «${field}»`);});
}

for(const [id,node] of Object.entries(nodes)){
  const incoming=edges.filter(e=>(e.to||e.t)===id&&e.required!==false&&e.kind!=='return'&&e.kind!=='петля');
  if(incoming.length>1&&!node.joinPolicy)warnings.push(`${id}: несколько обязательных входов; явно задайте joinPolicy:'all'`);
  if(node.joinPolicy==='any'&&incoming.length>1)warnings.push(`${id}: проверьте, что альтернативы различимы по label контрактов`);
}

if(errors.length){console.log('❌ Блокеры:');errors.forEach(x=>console.log('- '+x));}
if(warnings.length){console.log('⚠️ Дыры и замечания:');warnings.forEach(x=>console.log('- '+x));}
if(!errors.length)console.log(`✅ Карта читается: ${Object.keys(nodes).length} действий, ${edges.length} контрактов, ${lanes.length} ролей, ${phases.length} этапов.`);
process.exit(errors.length?1:0);
