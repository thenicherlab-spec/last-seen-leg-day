/* LAST SEEN: LEG DAY — board rendering, wanted poster, rescue confirmation. */
(function(){
'use strict';
var L = window.LastSeen, state = { analysis:null, user:null, demo:true };
var $ = function(id){ return document.getElementById(id); };
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function toast(msg){ var t=$('toast'); t.textContent=msg; t.classList.add('on');
  setTimeout(function(){ t.classList.remove('on'); }, 4200); }
function shortTitle(t){ return String(t||'').replace(/\s*\((Barbell|Dumbbell|Cable|Machine)\)\s*/,''); }

function leadCard(r){
  if(!r) return '<article class="card"><span class="pin"></span><span class="tag">No cold cases</span>'+
    '<h3>Everyone accounted for</h3><p class="big">Suspiciously balanced training.</p>'+
    '<p>The board has nothing on you. Yet.</p><div class="foot">Case closed · for now</div></article>';
  return '<article class="card"><span class="pin"></span><span class="tag">Missing</span>'+
    '<h3>'+esc(shortTitle(r.title))+'</h3>'+
    '<p class="big">Last seen <b>'+r.daysMissing+' days ago</b>.</p>'+
    '<p>'+esc(r.wearing)+'</p><p>Family is worried.</p>'+
    '<p style="color:var(--mut);font-size:14px">Last confirmed sighting: '+esc(r.lastSeenLabel)+
    ' · '+r.sessions+' sessions on record</p>'+
    '<div class="foot">Reward: one honest session</div></article>';
}
function wantedCard(m, others){
  if(!m) return '<article class="card"><span class="pin"></span><span class="tag">Wanted</span>'+
    '<h3>Nobody</h3><p class="big">Every muscle group reported for duty.</p>'+
    '<div class="foot">The board salutes you</div></article>';
  var assoc = others.filter(function(x){return x.id!==m.id;}).slice(0,2)
    .map(function(x){return x.label.toLowerCase();}).join(', ');
  return '<article class="card"><span class="pin"></span><span class="tag">Wanted</span>'+
    '<h3>'+esc(m.label)+'</h3>'+
    '<p class="big">No confirmed sighting in '+m.daysMissing+' days.</p>'+
    (assoc ? '<p>Known associates: '+esc(assoc)+'.</p>' : '')+
    '<p>'+esc(m.line)+'</p>'+
    '<p style="color:var(--mut);font-size:14px">'+m.sets28+' primary sets in the last 28 days</p>'+
    '<div class="foot">Approach with a warm-up</div></article>';
}
function poiCard(r, a){
  if(!r) return '<article class="card"><span class="pin"></span><span class="tag amber">Person of interest</span>'+
    '<h3>No suspects</h3><p class="big">A quiet fortnight at the gym.</p>'+
    '<div class="foot">Surveillance continues</div></article>';
  var alibi = a.evidence.legDays28 === 0
    ? 'Upper body has an alibi. Leg day does not.'
    : 'Leg day was seen '+a.evidence.legDays28+'× in 28 days. A start.';
  return '<article class="card"><span class="pin"></span><span class="tag amber">Person of interest</span>'+
    '<h3>'+esc(shortTitle(r.title))+'</h3>'+
    '<p class="big">Seen at the scene <b>'+r.recent14+'× in 14 days</b>.</p>'+
    '<p>'+esc(alibi)+'</p>'+
    '<p style="color:var(--mut);font-size:14px">'+r.sessions+' sessions on record · last seen '+esc(r.lastSeenLabel)+'</p>'+
    '<div class="foot">Under surveillance</div></article>';
}

function render(a){
  state.analysis = a;
  if(!a.enoughEvidence){
    $('app').innerHTML = '<div class="notice"><b>Not enough evidence yet.</b> The board needs at '+
      'least three logged Hevy workouts before it can accuse anyone of anything. Log a few sessions — '+
      'preferably including legs, while you still can — then come back. Meanwhile, '+
      '<a href="#" id="seeDemo">see the demo case</a>.</div>';
    var d=$('seeDemo'); if(d) d.onclick=function(e){e.preventDefault(); loadDemo();};
    return;
  }
  var ev=a.evidence, html='';
  html += '<section class="board"><svg class="string" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">'+
    '<polyline points="165,6 500,26 835,2" fill="none" stroke="#c1272d" stroke-width="3"/></svg>'+
    '<div class="grid">'+leadCard(a.leadCase)+wantedCard(a.wanted[0],a.wanted)+poiCard(a.personOfInterest,a)+'</div></section>';

  if(a.coldCases.length>1){
    html += '<h2>The cold cases</h2><p class="h2sub">Exercises with a history, and then a silence. '+
      'One-offs from a hotel gym don’t count — these were regulars.</p><div class="grid4">';
    a.coldCases.slice(1,5).forEach(function(r){
      html += '<article class="card mini"><span class="pin"></span>'+
        '<div class="days">'+r.daysMissing+' <small>DAYS</small></div>'+
        '<h3>'+esc(shortTitle(r.title))+'</h3><p>'+esc(r.wearing)+'</p><p>'+esc(r.line)+'</p>'+
        '<div class="foot">'+esc(r.lastSeenLabel)+'</div></article>';
    });
    html += '</div>';
  }

  if(a.wanted.length>1){
    html += '<h2>Also wanted</h2><p class="h2sub">Muscle groups that haven’t been anyone’s main job in a while.</p><div class="grid4">';
    a.wanted.slice(1,5).forEach(function(m){
      html += '<article class="card mini"><span class="pin"></span><span class="tag">Wanted</span>'+
        '<h3>'+esc(m.label)+'</h3><p class="big">'+m.daysMissing+' days</p>'+
        '<p style="font-size:14.5px;color:var(--mut)">Last primary work: '+esc(m.lastSeenLabel)+'</p>'+
        '<div class="foot">'+m.sets28+' sets / 28 days</div></article>';
    });
    html += '</div>';
  }

  html += '<h2>The evidence wall</h2><p class="h2sub">Numbers only. The board does not editorialise. Much.</p>'+
    '<div class="evidence">'+
    evBox(ev.workouts28,'Workouts · 28 days','You do go to the gym. That part is not in dispute.')+
    evBox(ev.legDays28,'Leg days · 28 days', ev.legDays28===0?'Zero. The defence rests.':'Present, if not exactly enthusiastic.')+
    evBox(ev.openCases,'Open cases','Regulars who stopped showing up.')+
    evBox(ev.longestGap+'d','Longest silence','The biggest gap between any two workouts on record.')+
    '</div>';

  if(a.rescue && a.rescue.exercises.length){
    html += '<section class="rescue" id="rescue"><div class="rk">RESCUE MISSION</div>'+
      '<h3>One tap builds the comeback session — and writes it back into Hevy as a routine.</h3>'+
      '<p class="fine">Re-entry loads, deliberately below your last logged top sets. One heavy compound, '+
      'because this is a reunion, not a punishment.</p><table><thead><tr><th>Missing person</th>'+
      '<th class="hideS">Last seen wearing</th><th>Rescue prescription</th><th class="hideS">Why so gentle</th></tr></thead><tbody>';
    a.rescue.exercises.forEach(function(e){
      html += '<tr><td><b>'+esc(shortTitle(e.title))+'</b><br><span class="pill">'+e.daysMissing+' days missing</span></td>'+
        '<td class="hideS">'+(e.lastKg? L.trim(e.lastKg)+' kg × '+(e.lastReps||'—') : (e.lastReps? e.lastReps+' reps':'—'))+'</td>'+
        '<td><b>'+e.sets+' × '+e.reps+(e.kg? ' @ '+L.trim(e.kg)+' kg':'')+'</b></td>'+
        '<td class="hideS">'+e.pct+'% of last top set</td></tr>';
    });
    html += '</tbody></table><div class="row">'+
      '<button class="btn red" id="rescueBtn" type="button">'+(state.demo?'Connect Hevy to rescue them':'Rescue them')+'</button>'+
      '<button class="btn ghost" id="posterBtn2" type="button" style="color:var(--ink);border-color:#b7a888">Wanted poster PNG</button>'+
      '<span class="fine">Nothing is written until you confirm. Edit anything in Hevy afterwards.</span></div></section>';
  }
  $('app').innerHTML = html;
  var rb=$('rescueBtn'); if(rb) rb.onclick = rescueClicked;
  var p2=$('posterBtn2'); if(p2) p2.onclick = downloadPoster;
}
function evBox(n,l,c){ return '<div class="ev"><div class="n">'+esc(n)+'</div><div class="l">'+esc(l)+
  '</div><div class="c">'+esc(c)+'</div></div>'; }

function rescueClicked(){
  if(state.demo){ window.location.href='/api/auth'; return; }
  var a=state.analysis, names=a.rescue.exercises.map(function(e){return shortTitle(e.title);}).join(', ');
  $('confirmText').textContent = 'Create “'+a.rescue.title+'” in Hevy with '+a.rescue.exercises.length+
    ' rescued exercises: '+names+'.';
  $('confirm').showModal();
}
$('confirmNo').onclick=function(){ $('confirm').close(); };
$('confirmYes').onclick=function(){
  var btn=$('confirmYes'); btn.disabled=true; btn.textContent='Writing to Hevy…';
  fetch('/api/rescue',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({rescue:state.analysis.rescue})})
    .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
    .then(function(x){
      $('confirm').close();
      toast(x.ok ? 'Rescue mission is in your Hevy routines. Go get them.'
                 : (x.j.error || 'Hevy refused the paperwork. Try again in a minute.'));
    })
    .catch(function(){ $('confirm').close(); toast('Network trouble. Nobody was rescued. Yet.'); })
    .finally(function(){ btn.disabled=false; btn.textContent='Yes, write it to Hevy'; });
};

/* ---- Shareable wanted poster, drawn on canvas. No libraries, no uploads. ---- */
function downloadPoster(){
  var a=state.analysis; if(!a || !a.leadCase){ toast('No open case to put on a poster.'); return; }
  var c=document.createElement('canvas'); c.width=1080; c.height=1350;
  var x=c.getContext('2d'), r=a.leadCase;
  x.fillStyle='#1d1917'; x.fillRect(0,0,1080,1350);
  x.fillStyle='rgba(243,236,221,.07)';
  for(var i=0;i<900;i++){ x.fillRect((i*137)%1080,(i*251)%1350,3,3); }
  x.save(); x.translate(540,675); x.rotate(-0.012);
  x.fillStyle='#f3ecdd'; x.shadowColor='rgba(0,0,0,.55)'; x.shadowBlur=50; x.shadowOffsetY=18;
  x.fillRect(-440,-545,880,1090); x.shadowBlur=0; x.shadowOffsetY=0;
  x.textAlign='center'; x.fillStyle='#c1272d';
  x.font='900 44px Helvetica, Arial, sans-serif'; x.fillText('M I S S I N G',0,-440);
  x.fillStyle='#211c18'; x.font='700 96px Georgia, serif';
  wrap(x, shortTitle(r.title).toUpperCase(), 0, -320, 780, 100, 2);
  // Silhouette box: a barbell, waiting.
  x.strokeStyle='#c9bda2'; x.lineWidth=3; x.strokeRect(-300,-190,600,300);
  x.fillStyle='#e7dcc4'; x.fillRect(-300,-190,600,300);
  x.strokeStyle='#3a322b'; x.lineWidth=14; x.beginPath(); x.moveTo(-230,-40); x.lineTo(230,-40); x.stroke();
  x.fillStyle='#211c18';
  [[-215,150],[-175,120],[175,120],[215,150]].forEach(function(p){ x.fillRect(p[0]-16,-40-p[1]/2,32,p[1]); });
  x.fillStyle='#c1272d'; x.beginPath(); x.arc(0,-545,20,0,7); x.fill();
  x.fillStyle='#211c18'; x.font='700 58px Georgia, serif';
  x.fillText('Last seen '+r.daysMissing+' days ago',0,205);
  x.font='400 42px Helvetica, Arial, sans-serif'; x.fillStyle='#38302a';
  x.fillText(r.wearing,0,275);
  x.fillText('Family is worried.',0,340);
  if(a.wanted[0]) x.fillText('Also wanted: '+a.wanted.slice(0,3).map(function(m){return m.label.toLowerCase();}).join(', ')+'.',0,420);
  x.strokeStyle='#c9bda2'; x.lineWidth=2; x.beginPath(); x.moveTo(-360,470); x.lineTo(360,470); x.stroke();
  x.fillStyle='#7c1d1d'; x.font='900 34px Helvetica, Arial, sans-serif';
  x.fillText('REWARD: ONE HONEST SESSION',0,525);
  x.restore();
  x.textAlign='center'; x.fillStyle='#e0a63c'; x.font='800 30px Helvetica, Arial, sans-serif';
  x.fillText('LAST SEEN: LEG DAY  ·  YOUR HEVY LOG, INVESTIGATED',540,1305);
  var aEl=document.createElement('a');
  aEl.download='last-seen-'+shortTitle(r.title).toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.png';
  aEl.href=c.toDataURL('image/png'); aEl.click();
  toast('Poster downloaded. Send it to whoever needs to see it.');
}
function wrap(x,text,cx,y,maxW,lh,maxLines){
  var words=text.split(' '), lines=[], line='';
  words.forEach(function(w){ var t=line?line+' '+w:w;
    if(x.measureText(t).width>maxW && line){ lines.push(line); line=w; } else line=t; });
  if(line) lines.push(line);
  lines=lines.slice(0,maxLines);
  lines.forEach(function(l,i){ x.fillText(l,cx,y+i*lh); });
}

function setUser(user, demo){
  state.user=user; state.demo=demo;
  $('who').innerHTML = demo
    ? 'Showing <b>demo evidence</b> — Alex, a fictional lifter with devoted arms.'
    : 'Case file: <b>'+esc(user && user.username || 'you')+'</b>';
  $('connectBtn').style.display = demo ? '' : 'none';
  $('logout').style.display = demo ? 'none' : '';
  $('stamp').textContent = demo ? 'DEMO CASE' : 'CASE OPEN';
}
function loadDemo(){
  var d=L.demoData(); setUser(d.user,true); $('notice').innerHTML='';
  render(L.analyze(d.workouts,d.templates));
}
$('demoBtn').onclick=loadDemo;
$('posterBtn').onclick=downloadPoster;

var params=new URLSearchParams(location.search);
if(params.get('error')) $('notice').innerHTML='<div class="notice">Hevy connection didn’t complete ('+
  esc(params.get('error'))+'). No data was read. The demo case is below; connect whenever you’re ready.</div>';
if(params.get('demo')) loadDemo();
else fetch('/api/data').then(function(r){ if(!r.ok) throw 0; return r.json(); })
  .then(function(d){ setUser(d.user,false); render(L.analyze(d.workouts,d.templates)); })
  .catch(loadDemo);
})();
