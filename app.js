import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.90.0';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const configured = SUPABASE_URL.includes('.supabase.co') && !SUPABASE_URL.includes('VOTRE-PROJET') && !SUPABASE_ANON_KEY.includes('VOTRE_CLE');
const db = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = (id) => document.getElementById(id);
let userId = null, currentSession = null, currentPlayer = null, realtimeChannel = null;
let side = 'buy', selectedProvince = 'France', timerInterval = null, endAt = null;
let localDemo = false;
const RESOURCES = ['Nourriture','Bois','Fer','Charbon','Pétrole'];
const ICONS = {Nourriture:'🌾',Bois:'🪵',Fer:'⛓️',Charbon:'⚫',Pétrole:'🛢️'};
const DEMO_PRICES = {Nourriture:8.5,Bois:6.2,Fer:12,Charbon:9.4,Pétrole:18.6};
const provinces = [
 ['Islande','neutral','Pétrole +1/min'],['Irlande','neutral','Nourriture +1/min'],['Royaume-Uni','enemy','Charbon +2/min'],['Norvège','neutral','Bois +2/min'],
 ['Suède','enemy','Fer +2/min'],['Finlande','neutral','Bois +1/min'],['Portugal','neutral','Nourriture +1/min'],['Espagne','own','Nourriture +2/min'],
 ['France','own','Fer +2/min'],['Belgique','own','Charbon +1/min'],['Pays-Bas','neutral','Nourriture +1/min'],['Allemagne','own','Fer +3/min'],
 ['Danemark','neutral','Nourriture +1/min'],['Pays baltes','neutral','Bois +1/min'],['Pologne','enemy','Charbon +2/min'],['Biélorussie','neutral','Bois +1/min'],
 ['Suisse','neutral','Fer +1/min'],['Tchéquie','neutral','Fer +1/min'],['Autriche','neutral','Fer +1/min'],['Italie','own','Nourriture +2/min'],
 ['Hongrie','neutral','Nourriture +1/min'],['Croatie','neutral','Bois +1/min'],['Serbie','enemy','Fer +1/min'],['Grèce','neutral','Nourriture +1/min'],
 ['Roumanie','neutral','Pétrole +1/min'],['Ukraine','enemy','Charbon +3/min'],['Turquie','neutral','Pétrole +2/min']
];
let demoPlayers = [], demoOrders = [];
let localOwners = {}, localGarrisons = {}, localPrices = {...DEMO_PRICES};
let productionTimer = null, localGameTick = null;
const PRODUCTION = {
 'Islande':['Pétrole',1],'Irlande':['Nourriture',1],'Royaume-Uni':['Charbon',2],'Norvège':['Bois',2],'Suède':['Fer',2],'Finlande':['Bois',1],
 'Portugal':['Nourriture',1],'Espagne':['Nourriture',2],'France':['Fer',2],'Belgique':['Charbon',1],'Pays-Bas':['Nourriture',1],'Allemagne':['Fer',3],
 'Danemark':['Nourriture',1],'Pays baltes':['Bois',1],'Pologne':['Charbon',2],'Biélorussie':['Bois',1],'Suisse':['Fer',1],'Tchéquie':['Fer',1],
 'Autriche':['Fer',1],'Italie':['Nourriture',2],'Hongrie':['Nourriture',1],'Croatie':['Bois',1],'Serbie':['Fer',1],'Grèce':['Nourriture',1],
 'Roumanie':['Pétrole',1],'Ukraine':['Charbon',3],'Turquie':['Pétrole',2]
};
const ADJACENCY = {
 'Islande':['Norvège'],'Irlande':['Royaume-Uni'],'Royaume-Uni':['Irlande','Norvège','Belgique'],
 'Norvège':['Royaume-Uni','Suède','Danemark'],'Suède':['Norvège','Finlande','Danemark','Pays baltes'],'Finlande':['Suède','Pays baltes'],
 'Portugal':['Espagne'],'Espagne':['Portugal','France'],'France':['Espagne','Belgique','Suisse','Italie','Allemagne'],
 'Belgique':['France','Royaume-Uni','Pays-Bas','Allemagne'],'Pays-Bas':['Belgique','Allemagne'],'Allemagne':['France','Belgique','Pays-Bas','Danemark','Pologne','Tchéquie','Suisse'],
 'Danemark':['Allemagne','Norvège','Suède'],'Pays baltes':['Suède','Finlande','Pologne','Biélorussie'],'Pologne':['Allemagne','Pays baltes','Biélorussie','Ukraine','Tchéquie'],
 'Biélorussie':['Pays baltes','Pologne','Ukraine'],'Suisse':['France','Allemagne','Italie','Autriche'],'Tchéquie':['Allemagne','Pologne','Autriche'],
 'Autriche':['Suisse','Tchéquie','Italie','Hongrie'],'Italie':['France','Suisse','Autriche','Croatie'],'Hongrie':['Autriche','Croatie','Serbie','Roumanie'],
 'Croatie':['Italie','Hongrie','Serbie'],'Serbie':['Croatie','Hongrie','Roumanie','Grèce'],'Grèce':['Serbie','Turquie'],
 'Roumanie':['Ukraine','Hongrie','Serbie'],'Ukraine':['Pologne','Biélorussie','Roumanie','Turquie'],'Turquie':['Ukraine','Grèce']
};
const MAP_POSITIONS = {
 'Islande':[13,17],'Irlande':[19,39],'Royaume-Uni':[28,43],'Norvège':[48,14],'Suède':[59,19],'Finlande':[72,20],
 'Portugal':[17,72],'Espagne':[27,69],'France':[38,56],'Belgique':[43,45],'Pays-Bas':[47,39],'Allemagne':[53,48],
 'Danemark':[53,33],'Pays baltes':[68,34],'Pologne':[64,46],'Biélorussie':[78,39],'Suisse':[45,60],'Tchéquie':[57,53],
 'Autriche':[59,61],'Italie':[51,73],'Hongrie':[66,59],'Croatie':[62,69],'Serbie':[70,69],'Grèce':[70,84],
 'Roumanie':[77,61],'Ukraine':[84,48],'Turquie':[84,79]
};


function toast(message, error=false){ const el=$('toast'); el.textContent=message; el.classList.add('show'); el.classList.toggle('error',error); setTimeout(()=>el.classList.remove('show'),3200); }
function showView(name){ document.querySelectorAll('.view').forEach(v=>v.classList.remove('active')); $(name+'View').classList.add('active'); }
function connected(label){ $('connectionLabel').textContent=label; document.querySelector('.top-status').classList.toggle('connected',label==='Connecté'); }
function cleanName(value){ return value.trim().replace(/[<>]/g,'').slice(0,18); }
async function ensureUser(){
 if(!db) return null;
 const {data:{session}}=await db.auth.getSession();
 if(session?.user){userId=session.user.id;return userId;}
 const {data,error}=await db.auth.signInAnonymously(); if(error) throw error; userId=data.user.id; return userId;
}
function setSession(session,player,demo=false){currentSession=session;currentPlayer=player;localDemo=demo; $('lobbyCode').textContent=session.code; $('lobbyStatus').textContent=session.status==='active'?'En cours':'En attente'; showView(session.status==='active'?'game':'lobby'); refreshLobby(); if(!demo) subscribeSession(); if(session.status==='active') startGameClock(session.started_at);}
async function createSession(){
 const nickname=cleanName($('hostName').value); if(!nickname){toast('Choisissez un pseudonyme.',true);return;}
 if(!db){startDemo(nickname,true);return;}
 try{await ensureUser(); const {data,error}=await db.rpc('create_game_session',{p_nickname:nickname,p_max_players:Number($('maxPlayers').value)});if(error)throw error; await loadSession(data.session_id);toast('Session créée. Partagez le code !');}catch(e){toast(e.message||'Impossible de créer la session.',true);}
}
async function joinSession(){
 const nickname=cleanName($('joinName').value), code=$('roomCode').value.replace(/\D/g,''); if(!nickname||code.length!==6){toast('Saisissez un pseudonyme et un code à 6 chiffres.',true);return;}
 if(!db){startDemo(nickname,false,code);return;}
 try{await ensureUser(); const {data,error}=await db.rpc('join_game_session',{p_code:code,p_nickname:nickname});if(error)throw error;await loadSession(data.session_id);toast('Vous avez rejoint la session.');}catch(e){toast(e.message||'Code invalide ou session complète.',true);}
}
async function loadSession(id){const {data,error}=await db.from('game_sessions').select('*').eq('id',id).single();if(error)throw error;const {data:p,error:pe}=await db.from('game_players').select('*').eq('session_id',id).eq('user_id',userId).single();if(pe)throw pe;setSession(data,p);}
function localOrdersSeed(){
 demoOrders=[];
 for(const resource of RESOURCES){
  const mid=DEMO_PRICES[resource];
  demoOrders.push({id:crypto.randomUUID(),user_id:'demo-ai',nickname:'État-major IA',resource,side:'sell',quantity:80,remaining:80,price:Math.round(mid*1.04*100)/100,created_at:new Date().toISOString()});
  demoOrders.push({id:crypto.randomUUID(),user_id:'demo-ai',nickname:'État-major IA',resource,side:'buy',quantity:80,remaining:80,price:Math.round(mid*.96*100)/100,created_at:new Date().toISOString()});
 }
}
function startDemo(nickname,host,code){
 localDemo=true;userId='demo-'+Math.random().toString(36).slice(2);
 const id='demo-session';const session={id,code:code||String(Math.floor(100000+Math.random()*900000)),host_user_id:userId,status:'waiting',max_players:Number($('maxPlayers').value),started_at:null};
 const opponent={user_id:'demo-ai',nickname:'État-major IA',is_host:false,cash:12000,resources:{Nourriture:300,Bois:150,Fer:120,Charbon:100,Pétrole:60},soldiers:120};
 const me={user_id:userId,nickname,is_host:host,cash:12000,resources:{Nourriture:300,Bois:150,Fer:120,Charbon:100,Pétrole:60},soldiers:120};
 demoPlayers=[me,opponent];currentPlayer=me;localOrdersSeed();
 localPrices={...DEMO_PRICES};
 localOwners={'Espagne':userId,'France':userId,'Belgique':userId,'Allemagne':userId,'Italie':userId,'Suisse':userId,'Royaume-Uni':'demo-ai','Suède':'demo-ai','Pologne':'demo-ai','Serbie':'demo-ai','Ukraine':'demo-ai','Finlande':'demo-ai'};
 Object.keys(PRODUCTION).forEach(n=>{if(!localOwners[n])localOwners[n]=null;});
 localGarrisons=Object.fromEntries(Object.keys(PRODUCTION).map(n=>[n,localOwners[n]?60:0]));
 currentPlayer.soldiers=Object.entries(localGarrisons).filter(([n])=>localOwners[n]===userId).reduce((a,[,v])=>a+v,0);
 currentSession=session;setSession(session,currentPlayer,true);
 toast('Mode démonstration : économie et conquête locales. Pour le multijoueur réel, configurez Supabase.');
}
async function refreshLobby(){
 let players=demoPlayers;
 if(!localDemo&&db&&currentSession){const {data,error}=await db.from('game_players').select('*').eq('session_id',currentSession.id).order('joined_at');if(error){toast(error.message,true);return;}players=data||[];}
 $('playerCount').textContent=`${players.length} / ${currentSession.max_players}`;
 $('playerList').innerHTML=players.map((p,i)=>`<div class="player-row"><span class="player-avatar">${(p.nickname||'?').slice(0,1).toUpperCase()}</span><div><b>${escapeHtml(p.nickname)}</b><small>${p.is_host?'Organisateur':'Commandant'}</small></div><span class="player-online">EN LIGNE</span></div>`).join('')||'<p class="muted">En attente des joueurs…</p>';
 const isHost=currentSession.host_user_id===userId; $('startBtn').style.display=isHost?'block':'none'; $('startHint').textContent=isHost?'Vous pouvez lancer la partie.':'En attente du lancement par l’organisateur.';
}
function escapeHtml(s=''){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function subscribeSession(){if(!db||!currentSession)return;if(realtimeChannel)db.removeChannel(realtimeChannel);realtimeChannel=db.channel('session-'+currentSession.id).on('postgres_changes',{event:'*',schema:'public',table:'game_players',filter:`session_id=eq.${currentSession.id}`},refreshLobby).on('postgres_changes',{event:'*',schema:'public',table:'game_sessions',filter:`id=eq.${currentSession.id}`},async()=>{const {data}=await db.from('game_sessions').select('*').eq('id',currentSession.id).single();if(data){currentSession=data;if(data.status==='active'){showView('game');startGameClock(data.started_at);}refreshLobby();}}).on('postgres_changes',{event:'*',schema:'public',table:'market_orders',filter:`session_id=eq.${currentSession.id}`},refreshMarket).subscribe();}
async function startGame(){if(!currentSession)return;if(localDemo){currentSession.status='active';currentSession.started_at=new Date().toISOString();demoPlayers.forEach(p=>p.cash=p.cash||12000);showView('game');startGameClock(currentSession.started_at);startLocalSimulation();toast('La partie commence !');return;}try{const {error}=await db.rpc('start_game_session',{p_session_id:currentSession.id});if(error)throw error;toast('La partie commence !');}catch(e){toast(e.message,true);}}
function startGameClock(start){if(!start)return;endAt=new Date(start).getTime()+3600000;if(timerInterval)clearInterval(timerInterval);const tick=()=>{const left=Math.max(0,endAt-Date.now());$('timer').textContent=`${String(Math.floor(left/60000)).padStart(2,'0')}:${String(Math.floor(left%60000/1000)).padStart(2,'0')}`;if(left===0){clearInterval(timerInterval);if(localDemo)finishLocalGame();toast('Fin de partie !');}};tick();timerInterval=setInterval(tick,1000);renderResources();renderMap();refreshMarket();}
function renderResources(){const p=localDemo?currentPlayer:currentPlayer;if(!p)return;const resources=p.resources||{};$('resourceBar').innerHTML=`<div class="cash-resource"><small>TRÉSORERIE</small><b>${Number(p.cash||0).toLocaleString('fr-FR')} $</b></div>`+RESOURCES.map(r=>`<div><small>${ICONS[r]} ${r.toUpperCase()}</small><b>${Number(resources[r]||0).toLocaleString('fr-FR')}</b></div>`).join('');}
function ownerOf(name){return localDemo?localOwners[name]:(provinces.find(x=>x[0]===name)?.[1]==='own'?userId:provinces.find(x=>x[0]===name)?.[1]==='enemy'?'enemy':null);}
let dragState=null;
function renderMap(){
 $('provinceMap').innerHTML=provinces.map((p)=>{const name=p[0],owner=localDemo?localOwners[name]:p[1]==='own'?userId:p[1]==='enemy'?'enemy':null;const cls=owner===userId?'own':owner?'enemy':'neutral';const pos=MAP_POSITIONS[name]||[50,50];const troops=localDemo?(localGarrisons[name]||0):(owner?80:0);return `<button type="button" class="province ${cls} ${selectedProvince===name?'selected':''}" data-province="${name}" style="left:${pos[0]}%;top:${pos[1]}%" aria-label="${name}, ${troops} soldats"><b>${name}</b><small>${owner===userId?'VOUS':owner?'ADVERSE':'NEUTRE'}</small><span class="province-troops">⚔ ${troops}</span></button>`;}).join('');
 document.querySelectorAll('.province').forEach(b=>{
  b.addEventListener('click',()=>selectProvince(b.dataset.province));
  b.addEventListener('pointerdown',e=>{const from=b.dataset.province;if(ownerOf(from)!==userId)return;dragState={from,x:e.clientX,y:e.clientY,moved:false};b.classList.add('dragging');});
  b.addEventListener('pointermove',e=>{if(dragState&&dragState.from===b.dataset.province&&Math.hypot(e.clientX-dragState.x,e.clientY-dragState.y)>8)dragState.moved=true;});
  b.addEventListener('pointerup',e=>{if(!dragState)return;const from=dragState.from,to=b.dataset.province;const moved=Math.hypot(e.clientX-dragState.x,e.clientY-dragState.y)>8;document.querySelectorAll('.province.dragging').forEach(x=>x.classList.remove('dragging'));dragState=null;if(moved&&from!==to){const amount=Math.max(1,Math.floor(Number($('mapMoveAmount')?.value)||25));moveArmyBetween(from,to,amount);}});
  b.addEventListener('pointercancel',()=>{dragState=null;document.querySelectorAll('.province.dragging').forEach(x=>x.classList.remove('dragging'));});
 });
 const ownNames=Object.keys(PRODUCTION).filter(n=>ownerOf(n)===userId);
 $('moveFrom').innerHTML=ownNames.map(n=>`<option>${n}</option>`).join('')||'<option value="">Aucune province</option>';
 $('moveTo').innerHTML=Object.keys(PRODUCTION).map(n=>`<option>${n}</option>`).join('');
 if(!ownNames.includes($('moveFrom').value))$('moveFrom').value=ownNames[0]||'';
 selectProvince(selectedProvince in PRODUCTION?selectedProvince:(ownNames[0]||'France'),false);
}
function selectProvince(name,rerender=true){
 selectedProvince=name;const p=provinces.find(x=>x[0]===name)||provinces[0];const owner=ownerOf(name);
 $('provinceName').textContent=p[0];$('provinceOwner').textContent=owner===userId?'Votre territoire':owner?'Territoire adverse':'Territoire neutre';
 const prod=PRODUCTION[name];$('provinceProduction').textContent=`${prod[0]} +${prod[1]}/min`;
 $('provinceGarrison').textContent=`${localDemo?(localGarrisons[name]||0):(owner?80:0)} soldats`;
 if(rerender)document.querySelectorAll('.province').forEach(b=>b.classList.toggle('selected',b.dataset.province===name));
}
function startLocalSimulation(){
 if(productionTimer)clearInterval(productionTimer);if(localGameTick)clearInterval(localGameTick);
 productionTimer=setInterval(()=>{if(!localDemo||currentSession?.status!=='active')return;for(const [province,owner] of Object.entries(localOwners)){if(owner===userId){const [resource,rate]=PRODUCTION[province];currentPlayer.resources[resource]=(currentPlayer.resources[resource]||0)+rate/2;}}renderResources();},30000);
 localGameTick=setInterval(()=>{if(!localDemo||currentSession?.status!=='active')return;for(const r of RESOURCES){const pressure=demoOrders.filter(o=>o.resource===r&&o.remaining>0).length;const drift=(Math.random()-.48)*.06+Math.min(.04,pressure*.005);localPrices[r]=Math.max(.5,Math.round(localPrices[r]*(1+drift)*100)/100);}refreshMarket();},10000);
}
function moveArmyBetween(from,to,amount){
 if(!localDemo){toast('Les ordres militaires en ligne ne sont pas encore synchronisés entre joueurs.',true);return;}
 if(!from||!to||from===to||!Number.isInteger(amount)||amount<1){toast('Ordre de mouvement invalide.',true);return;}
 if(localOwners[from]!==userId){toast('Vous ne contrôlez pas cette région.',true);return;}
 if(!(ADJACENCY[from]||[]).includes(to)){toast(`${to} n'est pas voisine de ${from}.`,true);return;}
 if((localGarrisons[from]||0)<amount){toast('Garnison insuffisante.',true);return;}
 localGarrisons[from]-=amount;
 if(localOwners[to]===userId){localGarrisons[to]=(localGarrisons[to]||0)+amount;toast(`${amount} soldats déplacés vers ${to}.`);}
 else{
  const defenders=localGarrisons[to]||0;const attackPower=amount*(.85+Math.random()*.3),defencePower=defenders*(.85+Math.random()*.3);
  if(attackPower>defencePower){localOwners[to]=userId;localGarrisons[to]=Math.max(1,Math.floor(amount-defenders*.55));toast(`${to} conquise !`);}
  else{localGarrisons[to]=Math.max(0,Math.floor(defenders-amount*.55));toast(`Attaque repoussée à ${to}.`,true);}
 }
 currentPlayer.soldiers=Object.entries(localGarrisons).filter(([n])=>localOwners[n]===userId).reduce((a,[,v])=>a+v,0);
 $('armyCount').textContent=currentPlayer.soldiers;renderMap();renderResources();
}
function moveArmy(){
 const from=$('moveFrom').value,to=$('moveTo').value,amount=Math.floor(Number($('moveAmount').value));
 moveArmyBetween(from,to,amount);
}
function finishLocalGame(){
 if(!localDemo)return;const owned=Object.values(localOwners).filter(v=>v===userId).length;
 const enemy=Object.values(localOwners).filter(v=>v==='demo-ai').length;
 const score=owned*100+Math.floor(currentPlayer.cash/100)+currentPlayer.soldiers;
 const rival=enemy*100+Math.floor((demoPlayers[1]?.cash||0)/100)+(demoPlayers[1]?.soldiers||0);
 toast(score>=rival?`Victoire ! ${owned} provinces contrôlées.`:`Défaite. ${owned} provinces contrôlées.`,score<rival);
 currentSession.status='finished';
}
async function recruit(){if(!currentPlayer)return;const cost=150;if(Number(currentPlayer.cash)<cost){toast('Trésorerie insuffisante.',true);return;}if(localDemo){currentPlayer.cash-=cost;const own=Object.keys(localOwners).filter(n=>localOwners[n]===userId);if(!own.length){toast('Aucune province à recruter.',true);return;}localGarrisons[own[0]]=(localGarrisons[own[0]]||0)+25;currentPlayer.soldiers=(currentPlayer.soldiers||120)+25;$('armyCount').textContent=currentPlayer.soldiers;renderResources();renderMap();toast(`25 soldats recrutés à ${own[0]}.`);return;}toast('Le recrutement militaire multijoueur sera ajouté au prochain module.');}
function setSide(v){side=v;document.querySelectorAll('[data-side]').forEach(b=>b.classList.toggle('selected',b.dataset.side===v));$('placeOrderBtn').textContent=v==='buy'?'Confirmer l’achat':'Confirmer la vente';}
function updateTotal(){const q=Math.max(0,Number($('tradeQuantity').value)||0),p=Math.max(0,Number($('tradePrice').value)||0);$('orderTotal').textContent=(q*p).toLocaleString('fr-FR',{maximumFractionDigits:2})+' $';}
async function placeOrder(){const resource=$('tradeResource').value,qty=Number($('tradeQuantity').value),price=Number($('tradePrice').value);if(!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<=0){toast('Quantité et prix doivent être positifs.',true);return;}if(localDemo){const inv=Number(currentPlayer.resources?.[resource]||0);if(side==='sell'&&inv<qty){toast('Stock insuffisant.',true);return;}if(side==='buy'&&currentPlayer.cash<qty*price){toast('Trésorerie insuffisante.',true);return;}demoOrders.push({id:crypto.randomUUID(),user_id:userId,nickname:currentPlayer.nickname,resource,side,quantity:qty,remaining:qty,price,created_at:new Date().toISOString()});if(side==='sell')currentPlayer.resources[resource]-=qty;else currentPlayer.cash-=qty*price;matchDemoOrders(resource);localPrices[resource]=Math.max(.5,Math.round((localPrices[resource]*(side==='buy'?1.015:.985))*100)/100);renderResources();refreshMarket();toast('Ordre enregistré dans la simulation.');return;}
 try{const {data,error}=await db.rpc('place_market_order',{p_session_id:currentSession.id,p_resource:resource,p_side:side,p_quantity:qty,p_limit_price:price});if(error)throw error;toast(`Ordre traité : ${data.filled_quantity||0} unité(s) exécutée(s).`);const {data:updatedPlayer}=await db.from('game_players').select('*').eq('session_id',currentSession.id).eq('user_id',userId).single();if(updatedPlayer){currentPlayer=updatedPlayer;renderResources();}await refreshMarket();}catch(e){toast(e.message||'Ordre refusé.',true);}}
function matchDemoOrders(resource){const buys=demoOrders.filter(o=>o.resource===resource&&o.side==='buy'&&o.remaining>0).sort((a,b)=>b.price-a.price);const sells=demoOrders.filter(o=>o.resource===resource&&o.side==='sell'&&o.remaining>0).sort((a,b)=>a.price-b.price);for(const buy of buys){for(const sell of sells){if(buy.remaining<=0)break;if(sell.remaining<=0||buy.price<sell.price||buy.user_id===sell.user_id)continue;const q=Math.min(buy.remaining,sell.remaining),price=sell.price;buy.remaining-=q;sell.remaining-=q;const buyer=demoPlayers.find(p=>p.user_id===buy.user_id),seller=demoPlayers.find(p=>p.user_id===sell.user_id);if(buyer&&seller){buyer.resources[resource]=(buyer.resources[resource]||0)+q;buyer.cash+=(buy.price-price)*q;seller.cash+=price*q;}}}}
async function refreshMarket(){let orders=demoOrders;if(!localDemo&&db&&currentSession){const {data,error}=await db.from('market_orders').select('id,user_id,resource,side,remaining_quantity,limit_price,created_at').eq('session_id',currentSession.id).gt('remaining_quantity',0).order('limit_price',{ascending:true}).limit(100);if(error){console.warn(error);return;}orders=data||[];}
 $('marketRows').innerHTML=RESOURCES.map(r=>{const price=localDemo?localPrices[r]:DEMO_PRICES[r];return `<div class="market-row"><span class="commodity">${ICONS[r]} <b>${r}</b></span><strong>${price.toFixed(2)} $</strong><span class="change ${r==='Fer'||r==='Pétrole'?'up':'down'}">${r==='Fer'?'+8,5':r==='Pétrole'?'-3,1':'+1,2'}%</span><button class="btn btn-tiny" data-quick="${r}">Trader</button></div>`;}).join('');document.querySelectorAll('[data-quick]').forEach(b=>b.addEventListener('click',()=>{$('tradeResource').value=b.dataset.quick;$('tradePrice').value=(localDemo?localPrices:DEMO_PRICES)[b.dataset.quick];updateTotal();}));
 const filtered=orders.filter(o=>o.remaining??o.remaining_quantity>0);$('orderBook').innerHTML=filtered.length?filtered.map(o=>`<div class="book-row"><span>${o.side==='buy'?'ACHAT':'VENTE'} · ${o.resource}</span><b>${o.remaining??o.remaining_quantity} unités</b><strong>${Number(o.price??o.limit_price).toFixed(2)} $</strong></div>`).join(''):'<p class="muted">Aucun ordre en attente. Soyez le premier à proposer un prix.</p>';}
function setupTabs(){document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t===b));document.querySelectorAll('.tab-panel').forEach(p=>p.classList.toggle('active',p.id==='tab-'+b.dataset.tab));if(b.dataset.tab==='market')refreshMarket();}));}
$('createBtn').addEventListener('click',createSession);$('joinBtn').addEventListener('click',joinSession);$('startBtn').addEventListener('click',startGame);$('recruitBtn').addEventListener('click',recruit);$('moveArmyBtn').addEventListener('click',moveArmy);$('placeOrderBtn').addEventListener('click',placeOrder);$('tradeQuantity').addEventListener('input',updateTotal);$('tradePrice').addEventListener('input',updateTotal);document.querySelectorAll('[data-side]').forEach(b=>b.addEventListener('click',()=>setSide(b.dataset.side)));$('roomCode').addEventListener('input',e=>e.target.value=e.target.value.replace(/\D/g,'').slice(0,6));$('copyCodeBtn').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(currentSession.code);toast('Code copié.');}catch{toast('Code : '+currentSession.code);}});$('leaveLobbyBtn').addEventListener('click',()=>{if(realtimeChannel&&db)db.removeChannel(realtimeChannel);currentSession=null;currentPlayer=null;if(productionTimer)clearInterval(productionTimer);if(localGameTick)clearInterval(localGameTick);showView('home');});setupTabs();updateTotal();connected(configured?'Connexion…':'Mode configuration');
if(db){ensureUser().then(()=>connected('Connecté')).catch(e=>{connected('Erreur connexion');toast(e.message,true);});}else{connected('Configuration requise');}
