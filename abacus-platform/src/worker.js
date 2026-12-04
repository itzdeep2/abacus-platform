const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });

const corsHeaders = {
  "access-control-allow-origin": "",
  "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-allow-credentials": "true"
};

function uid() { return crypto.randomUUID(); }
function b64(bytes) {
  let s = ""; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
}
async function sha(value) {
  return b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
async function passwordHash(password, salt = b64(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name:"PBKDF2", salt:new TextEncoder().encode(salt), iterations:100000, hash:"SHA-256" }, key, 256);
  return `${salt}.${b64(bits)}`;
}
async function verifyPassword(password, stored) {
  const [salt, expected] = stored.split(".");
  return (await passwordHash(password, salt)).split(".")[1] === expected;
}
function cookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const item = raw.split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : null;
}
async function currentUser(request, env) {
  const token = cookie(request, "abacus_session");
  if (!token) return null;
  const tokenHash = await sha(token);
  const row = await env.DB.prepare(
    "SELECT u.id,u.name,u.email,u.role,u.phone,u.class_name,u.school FROM auth_sessions a JOIN users u ON u.id=a.user_id WHERE a.token_hash=? AND a.expires_at>?"
  ).bind(tokenHash, Math.floor(Date.now()/1000)).first();
  return row || null;
}
function setCookie(token, maxAge=60*60*24*14) {
  return `abacus_session=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
function clearCookie() { return "abacus_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"; }
async function body(request) { try { return await request.json(); } catch { return {}; } }
function cleanText(value, max=120) { return String(value ?? "").trim().slice(0,max); }
function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }

async function api(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS") return new Response(null, {status:204, headers:corsHeaders});
  if (!path.startsWith("/api/")) {
    if (path === "/phone" || path === "/phone/") return env.ASSETS.fetch(new Request(new URL("/phone.html", request.url), request));
    return env.ASSETS.fetch(request);
  }

  if (path === "/api/register" && request.method === "POST") {
    const b = await body(request);
    const name = cleanText(b.name,80), email = cleanText(b.email,180).toLowerCase();
    const password = String(b.password || "");
    if (!name || !validEmail(email) || password.length < 10) return json({error:"Enter a name, valid email, and password with at least 10 characters."},400);
    const id = uid(), hash = await passwordHash(password);
    try {
      await env.DB.prepare("INSERT INTO users (id,name,email,password_hash,phone,class_name,school) VALUES (?,?,?,?,?,?,?)")
        .bind(id,name,email,hash,cleanText(b.phone,30)||null,cleanText(b.className,40)||null,cleanText(b.school,100)||null).run();
    } catch { return json({error:"That email may already have an account."},409); }
    const token = b64(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)")
      .bind(await sha(token),id,Math.floor(Date.now()/1000)+1209600).run();
    return json({user:{id,name,email,role:"student"}},201,{"set-cookie":setCookie(token)});
  }

  if (path === "/api/login" && request.method === "POST") {
    const b = await body(request);
    const email = cleanText(b.email,180).toLowerCase();
    const row = await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
    if (!row || !(await verifyPassword(String(b.password||""),row.password_hash))) return json({error:"Email or password is incorrect."},401);
    const token = b64(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare("INSERT INTO auth_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)")
      .bind(await sha(token),row.id,Math.floor(Date.now()/1000)+1209600).run();
    return json({user:{id:row.id,name:row.name,email:row.email,role:row.role}},200,{"set-cookie":setCookie(token)});
  }

  if (path === "/api/logout" && request.method === "POST") {
    const token = cookie(request,"abacus_session");
    if (token) await env.DB.prepare("DELETE FROM auth_sessions WHERE token_hash=?").bind(await sha(token)).run();
    return json({ok:true},200,{"set-cookie":clearCookie()});
  }


if (path.startsWith("/api/phone/") && request.method === "GET") {
    const code = path.split("/").pop();
    const row = await env.DB.prepare("SELECT code,questions_json,current_index,latest_answer,answer_version,expires_at FROM phone_sessions WHERE code=? AND expires_at>?")
      .bind(code, Math.floor(Date.now()/1000)).first();
    if (!row) return json({error:"This phone session has expired or the code is invalid."}, 404);
    let connected = Boolean(row.latest_answer);
    if (url.searchParams.get("connect") === "1" && row.answer_version === 0 && !row.latest_answer) {
      await env.DB.prepare("UPDATE phone_sessions SET latest_answer='__CONNECTED__' WHERE code=?").bind(code).run();
      connected = true;
    }
    return json({
      code: row.code,
      total: JSON.parse(row.questions_json).length,
      currentIndex: row.current_index,
      latestAnswer: row.latest_answer === "__CONNECTED__" ? null : row.latest_answer,
      answerVersion: row.answer_version,
      connected
    });
  }

  if (path.startsWith("/api/phone/") && request.method === "POST") {
    const code = path.split("/").pop(), b = await body(request);
    const row = await env.DB.prepare("SELECT code FROM phone_sessions WHERE code=? AND expires_at>?").bind(code, Math.floor(Date.now()/1000)).first();
    if (!row) return json({error:"This phone session has expired."}, 404);
    await env.DB.prepare("UPDATE phone_sessions SET latest_answer=?,answer_version=answer_version+1,current_index=current_index+1 WHERE code=?")
      .bind(cleanText(b.answer, 30), code).run();
    return json({ok:true});
  }
  
  const user = await currentUser(request,env);
  if (path === "/api/me" && request.method === "GET") return user ? json({user}) : json({user:null});
  if (!user) return json({error:"Please sign in first."},401);

  if (path === "/api/sessions" && request.method === "POST") {
    const b = await body(request);
    const questions = Array.isArray(b.questions) ? b.questions.slice(0,200) : [];
    const answers = Array.isArray(b.answers) ? b.answers.slice(0,200) : [];
    if (!questions.length) return json({error:"No practice questions received."},400);
    const correct = Number(b.correct)||0, total=questions.length;
    await env.DB.prepare(`INSERT INTO sessions
      (id,user_id,mode,answer_mode,operation,settings_json,questions_json,answers_json,total,correct,accuracy,duration_seconds)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(uid(),user.id,cleanText(b.mode,20),cleanText(b.answerMode,20),cleanText(b.operation,30),
        JSON.stringify(b.settings||{}),JSON.stringify(questions),JSON.stringify(answers),total,correct,
        Math.round(correct/total*100),Math.max(0,Number(b.duration)||0)).run();
    return json({ok:true});
  }

  if (path === "/api/my-progress" && request.method === "GET") {
    const rows = await env.DB.prepare("SELECT id,mode,answer_mode,operation,total,correct,accuracy,duration_seconds,created_at FROM sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 40").bind(user.id).all();
    return json({sessions:rows.results||[]});
  }

  if (path === "/api/admin/users" && request.method === "GET") {
    if (user.role !== "admin") return json({error:"Admin access required."},403);
    const rows = await env.DB.prepare(`SELECT u.id,u.name,u.email,u.phone,u.class_name,u.school,u.created_at,
      COUNT(s.id) AS sessions, COALESCE(ROUND(AVG(s.accuracy)),0) AS avg_accuracy,
      COALESCE(SUM(s.total),0) AS questions_answered
      FROM users u LEFT JOIN sessions s ON s.user_id=u.id
      WHERE u.role='student' GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`).all();
    return json({users:rows.results||[]});
  }

  if (path.startsWith("/api/admin/user/") && request.method === "GET") {
    if (user.role !== "admin") return json({error:"Admin access required."},403);
    const id = path.split("/").pop();
    const student = await env.DB.prepare("SELECT id,name,email,phone,class_name,school,created_at FROM users WHERE id=? AND role='student'").bind(id).first();
    if (!student) return json({error:"Student not found."},404);
    const rows = await env.DB.prepare("SELECT * FROM sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(id).all();
    return json({student,sessions:(rows.results||[]).map(r=>({...r,settings_json:undefined,questions_json:undefined,answers_json:undefined}))});
  }

  if (path === "/api/admin/change-password" && request.method === "POST") {
    if (user.role !== "admin") return json({error:"Admin access required."},403);
    const b = await body(request);
    if (String(b.newPassword||"").length < 10) return json({error:"Use at least 10 characters."},400);
    const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id=?").bind(user.id).first();
    if (!row || !(await verifyPassword(String(b.currentPassword||""),row.password_hash))) return json({error:"Current password is incorrect."},401);
    await env.DB.prepare("UPDATE users SET password_hash=? WHERE id=?").bind(await passwordHash(String(b.newPassword)),user.id).run();
    return json({ok:true});
  }

  if (path === "/api/phone/create" && request.method === "POST") {
    const b = await body(request);
    const questions = Array.isArray(b.questions) ? b.questions.slice(0,200) : [];
    if (!questions.length) return json({error:"No questions to send."},400);
    const code = String(Math.floor(100000 + Math.random()*900000));
    await env.DB.prepare("DELETE FROM phone_sessions WHERE expires_at<?").bind(Math.floor(Date.now()/1000)).run();
    await env.DB.prepare("INSERT INTO phone_sessions(code,owner_user_id,questions_json,expires_at) VALUES(?,?,?,?)")
      .bind(code,user.id,JSON.stringify(questions),Math.floor(Date.now()/1000)+3600).run();
    return json({code,phoneUrl:`${url.origin}/phone?code=${code}`,expiresIn:3600});
  }

 if (path.startsWith("/api/phone/") && request.method === "POST") {
    const code = path.split("/").pop();
    const row = await env.DB.prepare("SELECT code,questions_json,current_index,latest_answer,answer_version,expires_at FROM phone_sessions WHERE code=? AND expires_at>?")
      .bind(code,Math.floor(Date.now()/1000)).first();
    return row ? json({code:row.code,questions:JSON.parse(row.questions_json),currentIndex:row.current_index,latestAnswer:row.latest_answer,answerVersion:row.answer_version})
      : json({error:"This phone session has expired."},404);
  }

  if (path.startsWith("/api/phone/") && request.method === "POST") {
    const code = path.split("/").pop(), b=await body(request);
    const row = await env.DB.prepare("SELECT code FROM phone_sessions WHERE code=? AND expires_at>?").bind(code,Math.floor(Date.now()/1000)).first();
    if (!row) return json({error:"This phone session has expired."},404);
    await env.DB.prepare("UPDATE phone_sessions SET latest_answer=?,answer_version=answer_version+1,current_index=current_index+1 WHERE code=?")
      .bind(cleanText(b.answer,30),code).run();
    return json({ok:true});
  }

  if (path.startsWith("/api/phone-index/") && request.method === "POST") {
    const code = path.split("/").pop(), b=await body(request);
    const row = await env.DB.prepare("SELECT code FROM phone_sessions WHERE code=? AND owner_user_id=? AND expires_at>?")
      .bind(code,user.id,Math.floor(Date.now()/1000)).first();
    if (!row) return json({error:"Phone session expired."},404);
    await env.DB.prepare("UPDATE phone_sessions SET current_index=? WHERE code=?").bind(Math.max(0,Number(b.index)||0),code).run();
    return json({ok:true});
  }

  return json({error:"Not found."},404);
}

export default {
  async fetch(request, env) {
    try { return await api(request,env); }
    catch (error) { console.error(error); return json({error:"Server error. Check your Cloudflare Worker logs."},500); }
  }
};
