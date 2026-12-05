const $ = s => document.querySelector(s);
const state = { user:null, page:"home", config:{mode:"flash",answerMode:"paper",operation:"add",digits:"3",digitMode:"same",mulX:2,mulY:1,count:2,questions:10,flashMs:900,prodMs:2500,extraSeconds:15,negative:false}, questions:[], answers:[], index:0, started:0, timer:null, phoneCode:null, phoneVersion:0 };
const main=$("#main"), topActions=$("#top-actions");
const api=async(path,options={})=>{const r=await fetch("/api"+path,{...options,headers:{"content-type":"application/json",...(options.headers||{})},credentials:"same-origin"});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Something went wrong");return d};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=s=>new Date(s).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
function topbar(){topActions.innerHTML=state.user?`<span class="top-user">Hi, ${esc(state.user.name.split(" ")[0])} ✨</span>${state.user.role==="admin"?'<button class="btn btn-soft btn-small" onclick="showAdmin()">Admin</button>':''}<button class="btn btn-plain btn-small" onclick="logout()">Sign out</button>`:`<button class="btn btn-plain btn-small" onclick="showAuth('login')">Log in</button><button class="btn btn-primary btn-small" onclick="showAuth('register')">Create account</button>`}
async function init(){try{const d=await api("/me");state.user=d.user}catch{}topbar();if(location.pathname==="/phone.html"){location.replace("/phone"+location.search);return}if(location.pathname==="/phone")return;renderHome()}
function renderHome(){state.page="home";topbar();main.innerHTML=`
<section class="hero"><div class="hero-copy"><div class="eyebrow">A LITTLE PRACTICE. A LOT OF PROGRESS.</div><h1>Make numbers<br><em>your superpower.</em></h1><p>A bright little space to build speed, focus and confidence with mental maths. Pick a mode, set your challenge and let’s go!</p><button class="btn btn-primary" onclick="startCTA()">Start practising ↗</button></div><div class="hero-art"><span class="spark s1">✦</span><span class="spark s2">✧</span><span class="spark s3">✦</span><div class="orb">🧮</div></div></section>
<div class="section-head"><div><h2>Your practice playground</h2><p>Choose how you want to train today.</p></div></div>
<div class="grid">
<div class="tile pink"><div class="tile-icon">⚡</div><h3>Flash mode</h3><p>Numbers appear one at a time, then disappear. Train your mental visualisation.</p></div>
<div class="tile mint"><div class="tile-icon">🧩</div><h3>Prodigy mode</h3><p>See the full sum together for a set time before the next challenge.</p></div>
<div class="tile yellow"><div class="tile-icon">📝</div><h3>Paper practice</h3><p>Solve away from the screen and print a neat answer key at the end.</p></div>
<div class="tile blue"><div class="tile-icon">📱</div><h3>Phone answer pad</h3><p>Pair a phone with a temporary QR code and type answers on a big keypad.</p></div>
<div class="tile pink"><div class="tile-icon">📈</div><h3>Progress tracker</h3><p>Keep an eye on accuracy, practice time and your recent sessions.</p></div>
<div class="tile mint"><div class="tile-icon">🏅</div><h3>Personal bests</h3><p>Build a streak, collect milestones and celebrate steady improvement.</p></div></div>
${state.user?`<div class="section-head"><div><h2>Ready for another round?</h2><p>Your next session is only a tap away.</p></div><button class="btn btn-soft" onclick="showProgress()">My progress</button></div><button class="btn btn-primary" onclick="showSetup()">Set up a practice session →</button>`:`<div class="section-head"><div><h2>Save your progress</h2><p>Create a student account to keep your practice history in one place.</p></div></div><button class="btn btn-primary" onclick="showAuth('register')">Create free account</button>`}`;}
function showAuth(mode){state.page="auth";topbar();main.innerHTML=`<div class="auth-wrap"><form class="auth-card" id="auth-form"><div class="eyebrow">WELCOME TO ABACUS CLUB</div><h1>${mode==="login"?"Welcome back!":"Let’s get started."}</h1><p class="muted">${mode==="login"?"Sign in to continue your practice.":"Create your student account. You can add more details later."}</p>${mode==="register"?`<div class="field"><label>Your name *</label><input name="name" required maxlength="80" placeholder="e.g. Aanya Sharma"></div>`:""}<div class="field"><label>Email address *</label><input name="email" type="email" required placeholder="you@example.com"></div><div class="field"><label>Password * (10+ characters)</label><input name="password" type="password" minlength="10" required placeholder="At least 10 characters"></div>${mode==="register"?`<div class="form-grid"><div class="field"><label>Class (optional)</label><input name="className" placeholder="e.g. Class 6"></div><div class="field"><label>School (optional)</label><input name="school" placeholder="School name"></div></div><p class="form-note">Please use a parent/guardian-approved email if you are under 18. Avoid adding information that is not needed for practice.</p>`:""}<p id="auth-error" class="muted"></p><button class="btn btn-primary full">${mode==="login"?"Log in":"Create account"}</button><p class="form-note" style="text-align:center">${mode==="login"?"New here?":"Already have an account?"} <button type="button" class="link-btn" onclick="showAuth('${mode==="login"?"register":"login"}')">${mode==="login"?"Create an account":"Log in"}</button></p></form></div>`;
$("#auth-form").onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),payload=Object.fromEntries(fd.entries());try{const d=await api(mode==="login"?"/login":"/register",{method:"POST",body:JSON.stringify(payload)});state.user=d.user;topbar();renderHome()}catch(err){$("#auth-error").textContent=err.message}};
}
function choiceGroup(label,key,items){return `<div class="field"><label>${label}</label><div class="choice-row">${items.map(([v,t])=>`<button type="button" class="choice ${state.config[key]===v?"active":""}" onclick="setChoice('${key}','${v}')">${t}</button>`).join("")}</div></div>`}
window.setChoice=(k,v)=>{state.config[k]=v;showSetup()};
function showSetup(){state.page="setup";topbar();const c=state.config,isMul=c.operation==="mul";main.innerHTML=`
<div class="section-head"><div><div class="eyebrow">BUILD YOUR CHALLENGE</div><h2>Practice settings</h2><p>Mix it up and make the session yours.</p></div><button class="btn btn-plain btn-small" onclick="renderHome()">← Back</button></div>
<div class="setup-layout"><section class="panel"><h2>1. Choose your style</h2><p class="panel-sub">How should each sum appear?</p>${choiceGroup("Practice mode","mode",[["flash","⚡ Flash"],["prodigy","🧩 Prodigy"]])}${choiceGroup("Answer method","answerMode",[["paper","📝 Paper"],["mobile","📱 Phone typing"]])}<div class="divider"></div><h2>2. Choose your maths</h2><p class="panel-sub">Pick the operations you want to practise.</p>${choiceGroup("Operation","operation",[["add","Addition"],["sub","Subtraction"],["mul","Multiplication"],["div","Division"],["mix","Add + subtract"]])}
${isMul?`
<div class="two-col"><div class="field"><label>First number (X) digits</label><select id="mulX"><option value="1">1 digit</option><option value="2">2 digits</option><option value="3">3 digits</option><option value="4">4 digits</option></select></div><div class="field"><label>Second number (Y) digits</label><select id="mulY"><option value="1">1 digit</option><option value="2">2 digits</option><option value="3">3 digits</option><option value="4">4 digits</option></select></div></div>
<div class="field"><label>How many sums?</label><select id="questions"><option>5</option><option>10</option><option>15</option><option>20</option><option>30</option><option>50</option></select></div>
`:`
<div class="two-col"><div class="field"><label>Digits per number</label><select id="digits"><option value="1">1 digit</option><option value="2">2 digits</option><option value="3">3 digits</option><option value="4">4 digits</option></select></div><div class="field"><label>Number pattern</label><select id="digitMode"><option value="same">Same digit length</option><option value="random">Random digit length</option></select></div></div>
<div class="two-col"><div class="field"><label>Numbers in each sum</label><select id="count"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option><option>8</option><option>10</option></select></div><div class="field"><label>How many sums?</label><select id="questions"><option>5</option><option>10</option><option>15</option><option>20</option><option>30</option><option>50</option></select></div></div>
<label class="checkline"><input id="negative" type="checkbox"> Allow negative answers (e.g. 50 − 60 = −10)</label>
`}
<div class="divider"></div><h2>3. Timing</h2><p class="panel-sub">Set how long numbers stay on screen.</p>
<div class="two-col"><div class="field"><label>Flash: each number (ms)</label><select id="flashMs"><option value="400">400 ms</option><option value="600">600 ms</option><option value="900">900 ms</option><option value="1200">1.2 sec</option><option value="1500">1.5 sec</option><option value="2000">2 sec</option><option value="3000">3 sec</option></select></div><div class="field"><label>Prodigy: full sum (ms)</label><select id="prodMs"><option value="1500">1.5 sec</option><option value="2500">2.5 sec</option><option value="4000">4 sec</option><option value="5000">5 sec</option><option value="7000">7 sec</option><option value="10000">10 sec</option></select></div></div>
<div class="field"><label>Extra answer time for phone mode (seconds)</label><select id="extraSeconds"><option>5</option><option>10</option><option selected>15</option><option>20</option><option>30</option><option>45</option><option>60</option></select></div>
<button class="btn btn-primary full" onclick="startFromSettings()">Create my practice →</button></section>
<aside class="summary-card"><div class="eyebrow">YOUR SESSION</div><h3>A little challenge, a lot of fun.</h3><div class="summary-big" id="summary-count">${c.questions}</div><p>practice sums in this round. You can change any setting before starting.</p><div class="divider"></div><p>✨ Your results are saved to your account so you can track your progress over time.</p><p>📄 Paper mode includes a printable answer key.</p><p>🔒 Phone pairing uses a temporary session code that expires automatically.</p></aside></div>`;
for(const k of ["digits","digitMode","mulX","mulY","count","questions","flashMs","prodMs","extraSeconds"]){const el=$("#"+k);if(el)el.value=c[k]}
if($("#negative"))$("#negative").checked=c.negative;
}

function startFromSettings(){
  const c=state.config;
  for(const k of ["digits","digitMode","mulX","mulY","count","questions","flashMs","prodMs","extraSeconds"]){
    const el=$("#"+k);
    if(el) c[k]=k==="digitMode"?el.value:Number(el.value);
  }
  if($("#negative")) c.negative=$("#negative").checked;
  state.questions=makeQuestions();
  state.answers=[];
  state.index=0;
  state.phoneVersion=0;
  state.started=Date.now();
  if(c.answerMode==="mobile") createPhonePair();
  else runQuestion();
}

function randDigits(d, allowZero=false){
  const min=d===1?(allowZero?0:1):10**(d-1);
  const max=10**d-1;
  return Math.floor(min+Math.random()*(max-min+1));
}

function makeQuestions(){
  const c=state.config;
  if(c.operation==="mul"){
    return Array.from({length:c.questions},()=>{
      const x=randDigits(Number(c.mulX)||2, false);
      const y=randDigits(Number(c.mulY)||1, false);
      return {nums:[x,y],ops:["×"],answer:x*y};
    });
  }
  return Array.from({length:c.questions},(_,i)=>{
    let nums=[],ops=[];
    for(let j=0;j<c.count;j++){
      let digits=c.digitMode==="same"?c.digits:1+Math.floor(Math.random()*c.digits);
      nums.push(randDigits(Number(digits), true));
      if(j>0){
        let op=c.operation==="mix"?(Math.random()<.5?"+":"−"):({add:"+",sub:"−",mul:"×",div:"÷"}[c.operation]);
        ops.push(op);
      }
    }
    let value=nums[0];
    for(let j=1;j<nums.length;j++){
      let op=ops[j-1];
      if(op==="+")value+=nums[j];
      if(op==="−")value-=nums[j];
      if(op==="×")value*=nums[j];
      if(op==="÷"){nums[j]=Math.max(1,nums[j]);value=Math.round(value/nums[j]*100)/100}
    }
    if(!c.negative&&value<0){
      nums[0]+=Math.abs(value);
      value=nums[0];
      for(let j=1;j<nums.length;j++){
        if(ops[j-1]==="+")value+=nums[j];
        else if(ops[j-1]==="−")value-=nums[j];
        else if(ops[j-1]==="×")value*=nums[j];
        else value=Math.round(value/Math.max(1,nums[j])*100)/100;
      }
    }
    return {nums,ops,answer:Math.round(value*100)/100};
  });
}

function expr(q){return q.nums.map((n,i)=>i?`${q.ops[i-1]} ${n}`:`${n}`).join("   ")}

function runQuestion(){
  clearInterval(state.timer);
  clearInterval(state.phonePoll);
  clearInterval(state.answerTimer);
  if(state.index>=state.questions.length){finishPractice();return}
  const q=state.questions[state.index], c=state.config;
  main.innerHTML=`<div class="practice"><div class="practice-top"><button class="btn btn-plain btn-small" onclick="quitPractice()">✕ Exit</button><div class="question-number">${state.index+1} / ${state.questions.length}</div><div class="timer" id="timer">●</div></div><div class="progress"><span style="width:${state.index/state.questions.length*100}%"></span></div><div class="question-stage"><div class="question-number">${c.mode==="flash"?"FOCUS ON EACH NUMBER":"SOLVE THE WHOLE SUM"}</div><div class="question-value" id="qvalue">Ready?</div><div class="question-ops" id="qhint">Get set…</div></div><div id="practice-bottom"></div></div>`;
  let sequence=c.mode==="flash"?q.nums.map(n=>String(n)):[expr(q)];
  let i=-1;
  const next=()=>{
    i++;
    if(i>=sequence.length){
      clearInterval(state.timer);
      if(c.answerMode==="paper"){state.answers.push(null);state.index++;runQuestion()}
      else waitForPhoneAnswer();
      return;
    }
    $("#qvalue").textContent=sequence[i];
    $("#qhint").textContent=c.mode==="flash"?`Number ${i+1} of ${sequence.length}`:"Remember the total";
  };
  next();
  state.timer=setInterval(next,c.mode==="flash"?c.flashMs:c.prodMs);
}

async function createPhonePair(){
  try{
    const d=await api("/phone/create",{method:"POST",body:JSON.stringify({questions:state.questions.map(q=>({expression:expr(q),answer:q.answer}))})});
    state.phoneCode=d.code;
    state.phoneVersion=0;
    runPhoneHost();
  }catch(e){alert(e.message);showSetup()}
}

function runPhoneHost(){
  clearInterval(state.phonePoll);
  main.innerHTML=`<div class="practice"><div class="practice-top"><button class="btn btn-plain btn-small" onclick="quitPractice()">✕ Exit</button><span class="eyebrow">PHONE ANSWER MODE</span></div><div class="panel" style="text-align:center;padding:35px"><div class="eyebrow">SCAN TO CONNECT</div><h2>Pair your phone keypad</h2><p class="muted">Scan the QR code or open <b>${location.host}/phone</b> and type the code below.</p><div id="qr" style="display:inline-block;background:white;padding:12px;border-radius:16px;margin:15px"></div><div class="summary-big">${state.phoneCode}</div><div class="divider"></div><h3 id="host-progress">Waiting for phone to connect…</h3><p id="host-last" class="muted">Numbers will flash on this screen once connected.</p><button class="btn btn-primary" onclick="startMobileFlash()">Start flashing now →</button></div></div>`;
  new QRCode($("#qr"),{text:location.origin+"/phone?code="+state.phoneCode,width:190,height:190});
  state.phonePoll=setInterval(async()=>{
    try{
      const d=await api("/phone/"+state.phoneCode);
      if(d.connected){
        clearInterval(state.phonePoll);
        $("#host-progress").textContent="Phone connected ✓ Starting…";
        setTimeout(()=>startMobileFlash(), 900);
      }
    }catch{}
  }, 1000);
}

function startMobileFlash(){
  clearInterval(state.phonePoll);
  state.started=Date.now();
  runQuestion();
}

function waitForPhoneAnswer(){
  let left=state.config.extraSeconds||15;
  $("#qvalue").textContent="📱";
  $("#qhint").textContent="Type your answer on the phone!";
  $("#timer").textContent=left+"s";
  state.answerTimer=setInterval(()=>{
    left--;
    if($("#timer")) $("#timer").textContent=left+"s";
    if(left<=0){
      clearInterval(state.answerTimer);
      clearInterval(state.phonePoll);
      state.answers[state.index]="";
      state.index++;
      runQuestion();
    }
  }, 1000);
  state.phonePoll=setInterval(async()=>{
    try{
      const d=await api("/phone/"+state.phoneCode);
      if(d.answerVersion>state.phoneVersion){
        state.phoneVersion=d.answerVersion;
        clearInterval(state.answerTimer);
        clearInterval(state.phonePoll);
        state.answers[state.index]=d.latestAnswer;
        $("#qvalue").textContent="✓";
        $("#qhint").textContent="Answer received!";
        state.index++;
        setTimeout(()=>runQuestion(), 600);
      }
    }catch{}
  }, 700);
}

async function finishPhoneSession(){clearInterval(state.phonePoll);clearInterval(state.answerTimer);const answers=state.answers.slice(0,state.questions.length);await saveResults(answers);renderResults(answers)}
function quitPractice(){clearInterval(state.timer);clearInterval(state.phonePoll);clearInterval(state.answerTimer);if(confirm("Leave this practice session? Your unfinished round will not be saved."))showSetup()}
function finishPractice(){clearInterval(state.timer);clearInterval(state.phonePoll);clearInterval(state.answerTimer);const answers=state.config.answerMode==="paper"?state.questions.map(()=>null):state.answers;saveResults(answers).then(()=>renderResults(answers))}
async function saveResults(answers){const correct=answers.reduce((n,a,i)=>n+(a!==null&&a!==undefined&&String(a).trim()!==""&&Math.abs(Number(a)-state.questions[i].answer)<.001?1:0),0);try{await api("/sessions",{method:"POST",body:JSON.stringify({mode:state.config.mode,answerMode:state.config.answerMode,operation:state.config.operation,settings:state.config,questions:state.questions.map(q=>({expression:expr(q),answer:q.answer})),answers,correct,duration:Math.round((Date.now()-state.started)/1000)})})}catch(e){console.warn(e)}}
function renderResults(answers){const isPaper=state.config.answerMode==="paper";const correct=answers.reduce((n,a,i)=>n+(a!==null&&a!==undefined&&String(a).trim()!==""&&Math.abs(Number(a)-state.questions[i].answer)<.001?1:0),0);main.innerHTML=`<div class="practice"><div class="eyebrow">ROUND COMPLETE ✨</div><h1 style="font:900 38px Nunito">You did it!</h1><p class="muted">${isPaper?"Your answer sheet is ready to print.":"Nice work showing up and practising."}</p><div class="result-grid"><div class="stat"><b>${state.questions.length}</b><span>SUMS</span></div><div class="stat"><b>${isPaper?"—":correct}</b><span>CORRECT</span></div><div class="stat"><b>${isPaper?"—":Math.round(correct/state.questions.length*100)+"%"}</b><span>ACCURACY</span></div></div><div class="panel"><div class="section-head" style="margin:0 0 12px"><div><h2>Answer sheet</h2><p>Use this to check your work.</p></div><button class="btn btn-soft no-print" onclick="window.print()">Print / Save PDF</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Question</th><th>Correct answer</th><th>Your answer</th><th>Result</th></tr></thead><tbody>${state.questions.map((q,i)=>`<tr><td>${i+1}</td><td>${esc(expr(q))}</td><td><b>${q.answer}</b></td><td>${isPaper?"Write on paper":esc(answers[i]??"—")}</td><td>${isPaper?"Check":Math.abs(Number(answers[i])-q.answer)<.001?"✓ Correct":"Review"}</td></tr>`).join("")}</tbody></table></div><p class="form-note">Practice report · ${new Date().toLocaleString()} · Abacus Club</p></div><div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button class="btn btn-primary" onclick="showSetup()">Practise again</button><button class="btn btn-soft" onclick="showProgress()">View my progress</button><button class="btn btn-plain" onclick="renderHome()">Home</button></div></div>`}
async function showProgress(){if(!state.user){showAuth("login");return}try{const d=await api("/my-progress");const rows=d.sessions;main.innerHTML=`<div class="section-head"><div><div class="eyebrow">YOUR GROWTH</div><h2>My progress</h2><p>Every little practice session adds up.</p></div><button class="btn btn-plain btn-small" onclick="renderHome()">← Home</button></div><div class="grid"><div class="tile mint"><h3>${rows.length}</h3><p>Sessions completed</p></div><div class="tile pink"><h3>${rows.length?Math.round(rows.reduce((a,r)=>a+r.accuracy,0)/rows.length):0}%</h3><p>Average accuracy</p></div><div class="tile yellow"><h3>${rows.reduce((a,r)=>a+r.total,0)}</h3><p>Questions practised</p></div></div><div class="panel" style="margin-top:18px"><h2>Recent sessions</h2><div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Mode</th><th>Operation</th><th>Questions</th><th>Accuracy</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${fmt(r.created_at)}</td><td>${esc(r.mode)}</td><td>${esc(r.operation)}</td><td>${r.total}</td><td>${r.accuracy}%</td></tr>`).join("")||'<tr><td colspan="5">No sessions yet. Start your first round!</td></tr>'}</tbody></table></div></div>`}catch(e){alert(e.message)}}
async function showAdmin(){if(state.user?.role!=="admin")return;try{const d=await api("/admin/users");const users=d.users;const total=users.reduce((a,u)=>a+u.sessions,0);main.innerHTML=`<div class="section-head"><div><div class="eyebrow">COACH & ADMIN SPACE</div><h2>Student dashboard</h2><p>Progress at a glance. Student details are visible only to admins.</p></div><button class="btn btn-plain btn-small" onclick="renderHome()">← Home</button></div><div class="grid"><div class="tile pink"><h3>${users.length}</h3><p>Student accounts</p></div><div class="tile mint"><h3>${total}</h3><p>Practice sessions</p></div><div class="tile yellow"><h3>${users.length?Math.round(users.reduce((a,u)=>a+u.avg_accuracy,0)/users.length):0}%</h3><p>Average accuracy</p></div></div><div class="admin-layout" style="margin-top:18px"><div class="panel"><h3>Student practice volume</h3><canvas id="admin-chart" class="chart" width="500" height="190"></canvas></div><div class="panel"><h3>Admin settings</h3><p class="panel-sub">Keep your administrator password secure.</p><form id="pw-form"><div class="field"><label>Current password</label><input type="password" name="currentPassword" required></div><div class="field"><label>New password (10+ characters)</label><input type="password" name="newPassword" minlength="10" required></div><button class="btn btn-primary btn-small">Update password</button><span id="pw-status" class="form-note"></span></form><div class="notice">Tip: download or print an individual student report to share with their parent or guardian.</div></div></div><div class="panel" style="margin-top:18px"><h3>All students</h3><div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Class</th><th>School</th><th>Sessions</th><th>Avg. accuracy</th><th>Report</th></tr></thead><tbody>${users.map(u=>`<tr><td><b>${esc(u.name)}</b><br><span class="muted">${esc(u.email)}</span></td><td>${esc(u.class_name||"—")}</td><td>${esc(u.school||"—")}</td><td>${u.sessions}</td><td>${u.avg_accuracy}%</td><td><button class="btn btn-soft btn-small" onclick="studentReport('${u.id}')">View PDF ↗</button></td></tr>`).join("")||'<tr><td colspan="6">No student accounts yet.</td></tr>'}</tbody></table></div></div>`;drawBars($("#admin-chart"),users.slice(0,12).map(u=>({label:u.name.split(" ")[0],value:u.sessions})));$("#pw-form").onsubmit=async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target));try{await api("/admin/change-password",{method:"POST",body:JSON.stringify(b)});$("#pw-status").textContent=" Password updated."}catch(err){$("#pw-status").textContent=err.message}}}catch(e){alert(e.message)}}
function drawBars(canvas,data){const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const max=Math.max(1,...data.map(d=>d.value));data.forEach((d,i)=>{const x=25+i*(w-45)/Math.max(1,data.length),barH=(h-45)*d.value/max;ctx.fillStyle=["#b9b0f3","#f2bfd0","#b9e8d3","#f7df9c"][i%4];ctx.beginPath();ctx.roundRect(x,h-28-barH,Math.max(10,(w-60)/Math.max(1,data.length)-9),barH,7);ctx.fill();ctx.fillStyle="#8588a4";ctx.font="11px sans-serif";ctx.fillText(d.label,x,h-10)})}
async function studentReport(id){try{const d=await api("/admin/user/"+id);const s=d.student,rows=d.sessions;main.innerHTML=`<div class="section-head no-print"><div><div class="eyebrow">STUDENT REPORT</div><h2>${esc(s.name)}</h2><p>${esc(s.class_name||"")} · ${esc(s.school||"")}</p></div><div><button class="btn btn-soft" onclick="window.print()">Print / Save PDF</button> <button class="btn btn-plain" onclick="showAdmin()">Back</button></div></div><div class="panel pdf-soft"><div class="eyebrow">ABACUS CLUB · PROGRESS REPORT</div><h1 class="print-title" style="font:900 32px Nunito">${esc(s.name)}</h1><p class="muted">${esc(s.email)} · ${esc(s.class_name||"Class not added")} · ${esc(s.school||"School not added")}</p><div class="result-grid"><div class="stat"><b>${rows.length}</b><span>SESSIONS</span></div><div class="stat"><b>${rows.reduce((a,r)=>a+r.total,0)}</b><span>QUESTIONS</span></div><div class="stat"><b>${rows.length?Math.round(rows.reduce((a,r)=>a+r.accuracy,0)/rows.length):0}%</b><span>AVG. ACCURACY</span></div></div><h3>Session history</h3><table class="data-table"><thead><tr><th>Date</th><th>Mode</th><th>Operation</th><th>Score</th><th>Accuracy</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${fmt(r.created_at)}</td><td>${esc(r.mode)}</td><td>${esc(r.operation)}</td><td>${r.correct}/${r.total}</td><td>${r.accuracy}%</td></tr>`).join("")}</tbody></table><p class="form-note" style="margin-top:24px">A supportive snapshot of practice activity. Results are a learning aid, not a formal assessment.</p><p class="form-note">Generated ${new Date().toLocaleDateString()} · Abacus Club</p></div>`}catch(e){alert(e.message)}}
async function logout(){await api("/logout",{method:"POST"}).catch(()=>{});state.user=null;topbar();renderHome()}
window.startCTA=()=>state.user?showSetup():showAuth("register");window.showAuth=showAuth;window.showSetup=showSetup;window.startFromSettings=startFromSettings;window.runQuestion=runQuestion;window.quitPractice=quitPractice;window.renderHome=renderHome;window.showProgress=showProgress;window.showAdmin=showAdmin;window.logout=logout;window.finishPhoneSession=finishPhoneSession;window.studentReport=studentReport;window.startMobileFlash=startMobileFlash;
init();
