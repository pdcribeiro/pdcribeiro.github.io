// ===== sample data (placeholder until the real Excel import) =====
const TOPICS = [
  {id:"personality", en:"Personality & Interests", de:"Persönlichkeit & Interessen"},
  {id:"emotional",   en:"Emotional stories",       de:"Emotionale Geschichten"},
  {id:"love",        en:"Love & relationships",    de:"Liebe & Beziehungen"},
  {id:"sex",         en:"Sex",                     de:"Sex"},
  {id:"work",        en:"Work",                    de:"Arbeit"},
];
const ACTIONS = [
  {id:"ask-someone", en:"Ask someone else",  de:"Frag jemanden",      d_en:"Draw the next question. You choose who answers it.",              d_de:"Ziehe die nächste Frage. Du bestimmst, wer sie beantwortet."},
  {id:"everyone",    en:"Everyone answers",   de:"Alle antworten",      d_en:"Draw the next question. Everyone answers it, one after another.", d_de:"Ziehe die nächste Frage. Alle beantworten sie der Reihe nach."},
  {id:"bullshit",    en:"Bullshit",           de:"Bullshit",            d_en:"Answer with a completely made-up, ludicrous story — straight face. Reveal it later.", d_de:"Antworte mit einer völlig erfundenen, absurden Geschichte — mit leerem Gesicht. Decke sie später auf."},
  {id:"guess",       en:"Guess someone's story", de:"Rate die Geschichte", d_en:"Tell what you think another person's answer would be — then hear their real one.", d_de:"Erzähle, was du vermutest, was eine andere Person antworten würde — dann hör ihre echte Antwort."},
];
const Q = (id,as,t,en,de,subs)=>({id, assignment:as, topics:t, text_en:en, text_de:de, sub_questions:subs||[], own:false});
const SAMPLE = [
  Q(1,"tell-us",["personality"],"What's the best compliment you've ever received?","Was ist das beste Kompliment, das du je bekommen hast?"),
  Q(2,"story-time",["emotional"],"Tell us about a time you were completely wrong about someone.","Erzähl von einer Zeit, in der du dich bei jemandem völlig verschätzt hast."),
  Q(3,"topic-card",["love","emotional"],"Birth","Geburt",["How were you born? What do you know about it?","Natural birth or C-section — your take?","How would you want your own child to enter the world?"]),
  Q(4,"sentence-completion",["emotional"],"I feel most alone when ___.","Ich fühle mich am einsamsten, wenn ___."),
  Q(5,"tell-us",["work","personality"],"What do people misunderstand about your job?","Was wird über deine Arbeit oft falsch verstanden?"),
  Q(6,"tell-us",["love"],"What does feeling at home with someone mean to you?","Was bedeutet es für dich, bei jemandem zu Hause zu sein?"),
  Q(7,"story-time",["love","emotional"],"Tell us about your most awkward date.","Erzähl von deinem unbehaglichsten Date."),
  Q(8,"tell-us",["sex"],"How did you first learn about sex as a kid?","Wie hast du als Kind zum ersten Mal von Sex erfahren?"),
  Q(9,"story-time",["love","emotional"],"Breakups: been dumped, bad rejection, or dumped someone — tell the one you remember most.","Trennungen: verlassen, schlimmes Körbchen, oder jemanden verlassen — erzähl die, die du am meisten erinnerst."),
  Q(10,"tell-us",["personality"],"What are you weirdly proud of?","Worauf bist du auf seltsame Weise stolz?"),
  Q(11,"tell-us",["personality","work"],"What's the best advice you've ever ignored?","Was ist der beste Rat, den du je ignoriert hast?"),
  Q(12,"sentence-completion",["work"],"If money didn't matter, my life would look like ___.","Wenn Geld keine Rolle spielte, würde mein Leben aussehen wie ___."),
];

// ===== state =====
const DEFAULTS = {"2":{cards:2,timer:false},"3-4":{cards:3,timer:false},"5+":{cards:1,timer:true}};
let S = {
  screen:"setup", lang:"en", group:"3-4", cards:3, timer:false, actionsOn:true,
  actionOn:{on:1, everyone:1, bullshit:1, guess:1}, topics:new Set(["personality","emotional","love"]),
  names:[], pullerIdx:0, drawn:[], picked:null, deck:[], qview:null, infoOpen:false, tleft:undefined, setupFull:false,
};
function custom(){ try { return JSON.parse(localStorage.getItem("dt_custom")||"[]"); } catch(e){ return []; } }
function saveCustom(l){ localStorage.setItem("dt_custom", JSON.stringify(l)); }
function allQ(){ return SAMPLE.concat(custom()); }
function t(obj){ return S.lang==="de" && obj.de!==undefined ? obj.de : obj.en; }
function topicName(id){ const x=TOPICS.find(t=>t.id===id); return x?x[S.lang]:id; }
const ASSIGN = { "tell-us":{en:"Tell us",de:"Erzähl"}, "story-time":{en:"Story time",de:"Story-Zeit"}, "topic-card":{en:"Topic card",de:"Themenkarte"}, "sentence-completion":{en:"Sentence completion",de:"Satzergänzung"} };

// ===== helpers =====
const $ = s=>document.querySelector(s);
const esc = s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function filteredDeck(){ const sel=S.topics.size?S.topics:null; return shuffle(allQ().filter(q=>!sel || q.topics.some(x=>S.topics.has(x)))); }
function deal(){
  S.deck = filteredDeck();
  const acts = S.actionsOn ? ACTIONS.filter(a=>S.actionOn[a.id]) : [];
  const n = S.cards;
  const drawn = [];
  for(let i=0;i<n;i++){
    // ~1/4 of slots become an action card when enabled
    if(acts.length && S.deck.length && Math.random()<0.25){ drawn.push({kind:"action", action:acts[Math.floor(Math.random()*acts.length)]}); }
    else if(S.deck.length){ drawn.push({kind:"question", q:S.deck.shift(), open:false}); }
  }
  if(!drawn.length) drawn.push({kind:"question", q:allQ()[0], open:false});
  S.drawn = drawn;
}
function startRound(){ S.screen="draw"; S.tleft=undefined; deal(); go(); }
function puller(){ return S.names.length ? S.names[S.pullerIdx % S.names.length] : null; }
// picking a card goes straight into the round — no confirmation step (choice is final)
function pick(i){
  const d=S.drawn[i];
  if(d.kind==="action"){
    const q = S.deck.length ? S.deck.shift() : allQ()[0];
    S.qview = { kind:"action", action:d.action, q, who:null };
  } else {
    S.qview = { kind:"question", q:d.q, who:null, mode:null };
  }
  S.screen="question"; go();
}
function answered(){
  stopTimer();
  S.pullerIdx = S.names.length ? (S.pullerIdx+1)%S.names.length : S.pullerIdx;
  startRound();
}
// timer
let T=null;
function startTimer(){ stopTimer(); if(!S.timer) return; S.tleft=120; render(); T=setInterval(()=>{ S.tleft--; if(S.tleft<=0){ S.tleft=0; stopTimer(); } render(); },1000); }
function stopTimer(){ if(T){ clearInterval(T); T=null; } }
window.addEventListener("beforeunload",stopTimer);

// ===== i18n strings =====
const L = {
  subq:{en:"Sub-questions",de:"Unterfragen"},
  g2:{en:"1-on-1 · fewer cards, slow down, no superficial answers.",de:"Zu zweit · weniger Karten, langsamer, keine oberflächlichen Antworten."},
  g34:{en:"Standard · deal 3, pick 1.",de:"Standard · 3 ziehen, 1 wählen."},
  g5:{en:"Party · 1 card each, 2-min timer.",de:"Party · 1 Karte pro Person, 2-Min-Timer."},
  tagline:{en:"A conversation game. Honesty is the only rule.",de:"Ein Gesprächsspiel. Ehrlichkeit ist die einzige Regel."},
  start:{en:"Start",de:"Start"},
  round:{en:"Puller:",de:"Zieht:"},
  actCards:{en:"Action cards",de:"Aktionskarten"}, onn:{en:"ON",de:"AN"}, off:{en:"OFF",de:"AUS"},
  ruleNoRedraw:{en:"Pick one — your choice is final, no redraw.",de:"Wähle eine — die Wahl ist final, kein Neuziehen."},
  tapFull:{en:"Topic card · 3 sub-questions",de:"Themenkarte · 3 Unterfragen"},
  tapChoose:{en:"Tap to choose",de:"Zum Wählen tippen"},
  question:{en:"Question",de:"Frage"},
  next:{en:"Next",de:"Weiter"},
  newQ:{en:"Add your own question",de:"Eigene Frage hinzufügen"},
  qText:{en:"Question text…",de:"Fragetext…"},
  assign:{en:"Assignment",de:"Aufgabe"}, cancel:{en:"Cancel",de:"Abbrechen"}, save:{en:"Save",de:"Speichern"},
  what:{en:"What is this?",de:"Was ist das?"},
  rulesShort:{en:"Deep Talk is a conversation game. The only rule that matters: honesty. There are no right or wrong answers and you cannot win. The goal: conversations that make people feel less alone with their experiences.",de:"Deep Talk ist ein Gesprächsspiel. Die wichtigste Regel: Ehrlichkeit. Es gibt keine richtigen oder falschen Antworten, und man kann nicht gewinnen. Ziel: Gespräche, die das Gefühl nehmen, mit seinen Erfahrungen allein zu sein."},
  rulesGroup:{en:"2 players: fewer cards, take your time, don't accept superficial answers. 3–4: standard. 5+: 1 card per person with a 2-minute timer — big groups fragment focus.",de:"2 Spieler: weniger Karten, lass dir Zeit, akzeptiere keine oberflächlichen Antworten. 3–4: Standard. 5+: 1 Karte pro Person mit 2-Minuten-Timer — große Gruppen zersetzen den Fokus."},
  endGame:{en:"End",de:"Ende"},
  custom:{en:"Custom setup",de:"Anpassen"},
  cards:{en:"Cards per round",de:"Karten pro Runde"},
  timer:{en:"Answer timer",de:"Antwort-Timer"}, timerHint:{en:"2 minutes per person, party mode",de:"2 Minuten pro Person, Party-Modus"},
  topics:{en:"Topics",de:"Themen"},
  back:{en:"Back",de:"Zurück"},
};

// ===== views =====
function go(){ stopTimer(); render(); }
function render(){
  const app=$("#app");
  if(S.screen==="setup") app.innerHTML = setupView();
  else if(S.screen==="draw") app.innerHTML = drawView();
  else if(S.screen==="question") app.innerHTML = qView();
  else if(S.screen==="add") app.innerHTML = addView();
  if(S.infoOpen) app.insertAdjacentHTML("beforeend", infoSheet());
}
function topbar(left){
  return `<div class="top">
    <div class="row">${left||""}</div>
    <div class="row">
      <button class="iconbtn" onclick="setLang()" aria-label="language">${S.lang==="en"?"DE":"EN"}</button>
      <button class="iconbtn" onclick="S.infoOpen=true;render()" aria-label="about">?</button>
    </div>
  </div>`;
}
function setupView(){
  if(!S.setupFull){
    const big = (g,label,sub)=>`<button class="group" onclick="quickStart('${g}')"><div class="n">${label}</div><div class="d">${sub}</div></button>`;
    return `
    ${topbar()}
    <div class="home">
      <div class="brand"><h1>Deep Talk</h1><div class="sub">${L.tagline[S.lang]}</div></div>
      ${big("2","2",L.g2[S.lang])}
      ${big("3-4","3–4",L.g34[S.lang])}
      ${big("5+","5+",L.g5[S.lang])}
      <button class="custom" onclick="S.setupFull=true;render()">${L.custom[S.lang]}</button>
    </div>`;
  }
  const topicChips = TOPICS.map(x=>`<button class="chip ${S.topics.has(x.id)?"on":""}" onclick="togTopic('${x.id}')">${esc(t(x))}</button>`).join("");
  const actRows = ACTIONS.map(a=>`<div class="subtoggle toggle ${S.actionOn[a.id]?"on":""}" role="button" tabindex="0" onclick="togAct('${a.id}')" onkeydown="if(event.key==='Enter')togAct('${a.id}')"><span>${esc(t(a))}</span><span class="knob"></span></div>`).join("");
  const cardOpts=[1,2,3,5].map(n=>`<button class="${n===S.cards?"on":""}" onclick="setCards(${n})">${n}</button>`).join("");
  return `
  ${topbar(`<button class="iconbtn" onclick="S.setupFull=false;render()" aria-label="back">‹</button>`)}
  <div class="sect">${L.topics[S.lang]}</div>
  <div class="chips">${topicChips}<button class="chip ghost" onclick="S.screen='add';render()">+ ${L.newQ[S.lang].replace(/^(Add your own |Eigene )/,"")}</button></div>
  <div class="sect">${L.cards[S.lang]}</div>
  <div class="seg">${cardOpts}</div>
  <div class="setrow toggle ${S.timer?"on":""}" role="button" tabindex="0" onclick="S.timer=!S.timer;render()" onkeydown="if(event.key==='Enter'){S.timer=!S.timer;render()}">
    <div><div class="label">${L.timer[S.lang]}</div><div class="hint">${L.timerHint[S.lang]}</div></div><span class="knob"></span>
  </div>
  <div class="sect">${L.actCards[S.lang]}</div>
  <div class="panel ${S.actionsOn?"":"disabled"}">
    <button class="master ${S.actionsOn?"on":""}" onclick="togActions()"><span>${L.actCards[S.lang]}</span><span class="state">${S.actionsOn?L.onn[S.lang]:L.off[S.lang]}</span><span class="knob"></span></button>
    ${S.actionsOn? `<div class="subtoggles">${actRows}</div>`:""}
  </div>
  <div class="footer"><button class="cta" onclick="startRound()">${L.start[S.lang]} →</button></div>`;
}
function drawView(){
  const cards = S.drawn.map((c,i)=>{
    if(c.kind==="action"){
      const a=c.action;
      return `<button class="card actioncard" onclick="pick(${i})"><span class="badge action">${S.lang==="de"?"Aktionskarte":"Action card"}</span><div class="q">${esc(t(a))}</div><div class="meta"><span>${esc(S.lang==="de"?a.d_de:a.d_en).slice(0,60)}…</span><span class="go">→</span></div></button>`;
    }
    const q=c.q;
    const badges = (q.own?`<span class="badge own">${S.lang==="de"?"eigene":"own"}</span>`:"") + `<span class="badge">${(ASSIGN[q.assignment]||{})[S.lang]||q.assignment}</span>`;
    const text = (S.lang==="de"?q.text_de:q.text_en);
    const hint = q.sub_questions.length?L.tapFull[S.lang]:"";
    return `<button class="card" onclick="pick(${i})">${badges}
      <div class="q">${esc(text)}</div>
      <div class="meta"><span>${hint}</span><span class="go">→</span></div>
    </button>`;
  }).join("");
  return `${topbar(`<button class="iconbtn" onclick="stopGame()" aria-label="end">✕</button>`)}
    ${puller()?`<div class="puller">${L.round[S.lang]} <b>${esc(puller())}</b></div>`:""}
    ${cards}`;
}
function qView(){
  const v=S.qview; const q=v.q;
  const badge = `<span class="badge">${(ASSIGN[q.assignment]||{})[S.lang]||q.assignment}</span>`;
  const subs = q.sub_questions.length?`<div class="subs"><div class="label">${L.subq[S.lang]}</div><ul class="subq" style="font-size:15px">${q.sub_questions.map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div>`:"";
  const flow = v.kind==="action" ? `<div class="card actioncard actionflow"><span class="badge action">${esc(t(v.action))}</span>
      <div class="q">${esc(S.lang==="de"?v.action.d_de:v.action.d_en)}</div></div>` : "";
  return `${topbar(`<button class="iconbtn" onclick="stopGame()" aria-label="end">✕</button>`)}
  ${S.timer?`<div class="timer ${S.tleft<=10?"warn":""} ${T?"":"paused"}" onclick="startTimer()"><span class="dot"></span>${fmt(S.tleft)}</div>`:""}
  <div class="qcard ${v.kind==="action"?"actioncard":""}"><div class="badges">${badge}</div><div class="q">${esc(S.lang==="de"?q.text_de:q.text_en)}</div>${subs}</div>
  ${flow}
  <div class="footer"><button class="cta" onclick="answered()">${L.next[S.lang]} →</button></div>`;
}
function addView(){
  return `${topbar(`<button class="iconbtn" onclick="S.screen='setup';render()" aria-label="back">‹</button>`)}
  <div class="sect">${L.newQ[S.lang]}</div>
  <input type="text" id="nq" placeholder="${L.qText[S.lang]}">
  <div class="sect">Topics</div>
  <div class="chips">${TOPICS.map(x=>`<button class="chip" id="tp_${x.id}" onclick="this.classList.toggle('on')">${esc(t(x))}</button>`).join("")}</div>
  <div class="sect">${L.assign[S.lang]}</div>
  <select id="asg">${Object.entries(ASSIGN).map(([k,v])=>`<option value="${k}">${v[S.lang]}</option>`).join("")}</select>
  <div class="footer row">
    <button style="flex:1" class="cta ghost" onclick="S.screen='setup';render()">${L.cancel[S.lang]}</button>
    <button style="flex:1" class="cta" onclick="saveQ()">✓ ${L.save[S.lang]}</button>
  </div>`;
}
function infoSheet(){
  return `<div class="overlay" onclick="S.infoOpen=false;render()"><div class="sheet" onclick="event.stopPropagation()">
    <h2>${L.what[S.lang]}</h2>
    <p>${L.rulesShort[S.lang]}</p>
    <div class="rulebox">${L.rulesGroup[S.lang]}</div>
    <button class="cta" style="margin-top:16px" onclick="S.infoOpen=false;render()">OK</button>
  </div></div>`;
}

// ===== actions =====
function setLang(){ S.lang = S.lang==="en"?"de":"en"; render(); }
function setGroup(g){ S.group=g; const d=DEFAULTS[g]; S.cards=d.cards; S.timer=d.timer; }
function quickStart(g){ setGroup(g); startRound(); }
function setCards(n){ S.cards=n; render(); }
function togTopic(id){ S.topics.has(id)?S.topics.delete(id):S.topics.add(id); render(); }
function togAct(id){ S.actionOn[id] = S.actionOn[id]?0:1; render(); }
function togActions(){ S.actionsOn=!S.actionsOn; render(); }
function stopGame(){ stopTimer(); S.screen="setup"; S.setupFull=false; render(); }
function saveQ(){
  const inp = document.getElementById("nq");
  const topics=[...document.querySelectorAll("[id^=tp_]")].filter(b=>b.classList.contains("on")).map(b=>b.id.replace("tp_",""));
  if(!inp.value.trim()||!topics.length){ inp.style.borderColor = "#b5543a"; return; }
  const list=custom();
  list.push({ id:"own_"+Date.now(), assignment:document.getElementById("asg").value, topics, text_en:inp.value.trim(), text_de:inp.value.trim(), sub_questions:[], own:true });
  saveCustom(list); S.screen="setup";
  topics.forEach(t=>S.topics.add(t));
  render();
}
function fmt(s){ return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); }
// auto-start timer when entering a question in party mode
const _render=render; render=function(){ _render(); if(S.screen==="question" && S.timer && S.tleft===undefined){ S.tleft=120; T=setInterval(()=>{ S.tleft=(S.tleft||0)-1; if(S.tleft<=0){clearInterval(T);T=null;} _render(); },1000); } };
render();
