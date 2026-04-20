/**
 * ═══════════════════════════════════════════════════════
 *  BACKEND PROJECT — API Benchmark Testi
 *  - API Yanıt Süresi (≤ 200 ms)
 *  - Eşzamanlı Yük Testi
 *  - Güvenlik / Penetrasyon Testi
 *  - Hata Yönetimi Testi
 * ═══════════════════════════════════════════════════════
 *  Kullanım   : node benchmark.js
 *  Ön koşul   : node server.js (port 3001 çalışıyor olmalı)
 *               Besu ağı aktif (docker-compose up -d)
 */

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const API_BASE   = "http://localhost:3001";
const ITER       = 10;
const PARALLEL   = 5;
const ADMIN_USER = "emircan";  // Mevcut admin kullanıcısı
const AUTH_HEADER = { "x-username": ADMIN_USER };

// ── Renk yardımcıları ──────────────────────────────────
const c = {
  reset:"\x1b[0m", green:"\x1b[32m", red:"\x1b[31m",
  cyan:"\x1b[36m", dim:"\x1b[2m",   bold:"\x1b[1m", yellow:"\x1b[33m",
};
const col  = (k, t) => `${c[k]}${t}${c.reset}`;
const sep  = ()     => console.log(col("dim","─".repeat(60)));
const head = (n, t) => {
  console.log("");
  console.log(col("cyan",`  ╔${"═".repeat(56)}╗`));
  console.log(col("cyan",`  ║  ${col("bold",`TEST ${n}:`)} ${t.padEnd(45)}║`));
  console.log(col("cyan",`  ╚${"═".repeat(56)}╝`));
};
const ok   = p => p ? `\x1b[42m\x1b[37m BAŞARILI \x1b[0m` : `\x1b[41m\x1b[37m BAŞARISIZ \x1b[0m`;
const line = (l,v,u="") =>
  console.log(`    ${col("dim","►")} ${l.padEnd(35)} ${col("bold",String(v))} ${u}`);

const results = [];
const addR = (n, name, metric, val, unit, target, pass) =>
  results.push({n, name, metric, val, unit, target, pass});

// ── HTTP İstek Yardımcısı ─────────────────────────────
async function req(method, path, body=null, headers={}) {
  const url = `${API_BASE}${path}`;
  const opts = {
    method,
    headers: {"Content-Type":"application/json",...headers},
  };
  if (body) opts.body = JSON.stringify(body);
  try {
    const t0 = performance.now();
    const r  = await Promise.race([
      fetch(url, opts),
      new Promise((_,rj) => setTimeout(()=>rj(new Error("timeout")),10000)),
    ]);
    const elapsed = performance.now() - t0;
    const data = await r.json().catch(()=>null);
    return { status: r.status, data, ok: r.ok, elapsed };
  } catch(e) {
    return { status:0, data:null, ok:false, elapsed:10000, error:e.message };
  }
}

// ── Ön Kontrol ────────────────────────────────────────
let apiOnline = false;
async function preflight() {
  console.log(col("dim","\n  Ön kontrol: API sunucusu bağlantısı..."));
  const r = await req("GET","/wallet/info",null,AUTH_HEADER);
  apiOnline = r.status !== 0;
  console.log(`    ${apiOnline?col("green","●"):col("red","●")} API (${API_BASE}): ${apiOnline?"ONLINE":"OFFLINE"} — status: ${r.status}`);
  sep();
  if (!apiOnline) {
    console.log(col("red","  ⚠️  API sunucusu çalışmıyor! node server.js ile başlatın."));
    process.exit(1);
  }
}

// ── TEST 1: Endpoint Yanıt Süresi ─────────────────────
async function testResponseTime() {
  head(1,"API Endpoint Yanıt Süresi (≤ 200 ms)");

  const endpoints = [
    { method:"POST", path:"/login",        name:"POST /login",
      body:{ username:"emircan", password:"emircan" } },
    { method:"GET",  path:"/wallet/info",  name:"GET /wallet/info",   headers:AUTH_HEADER },
    { method:"GET",  path:"/my-operations",name:"GET /my-operations", headers:AUTH_HEADER },
  ];

  const allAvg = [];
  for (const ep of endpoints) {
    const times = [];
    for (let i=0; i<ITER; i++) {
      const {elapsed} = await req(ep.method, ep.path, ep.body||null, ep.headers||{});
      times.push(elapsed);
    }
    const avg = times.reduce((a,b)=>a+b,0)/times.length;
    const max = Math.max(...times);
    allAvg.push(avg);
    const p = avg<=200;
    console.log(`    ${p?col("green","✓"):col("red","✗")} ${ep.name.padEnd(30)} Ort:${avg.toFixed(1).padStart(7)} ms  Max:${max.toFixed(1).padStart(7)} ms  ${p?col("green","OK"):col("red","YAVAŞ")}`);
  }

  const overall = allAvg.reduce((a,b)=>a+b,0)/allAvg.length;
  sep();
  line("Genel Ortalama", overall.toFixed(2), "ms");
  const pass = overall <= 200;
  console.log(`    ${ok(pass)}`);
  addR(1,"API Yanıt Süresi","Ortalama",overall,"ms","≤200ms",pass);
}

// ── TEST 2: Eşzamanlı Yük Testi ───────────────────────
async function testConcurrent() {
  head(2,"Eşzamanlı Yük Testi (5 paralel istek)");

  const roundTimes = [];
  for (let round=0; round<5; round++) {
    const t0 = performance.now();
    await Promise.all(
      Array.from({length:PARALLEL}, ()=>
        req("POST","/login",{ username:"emircan", password:"emircan" })
      )
    );
    const elapsed = performance.now()-t0;
    roundTimes.push(elapsed);
    console.log(`    Tur ${round+1}: ${elapsed.toFixed(1)} ms (${PARALLEL} paralel istek)`);
  }
  const avg = roundTimes.reduce((a,b)=>a+b,0)/roundTimes.length;
  sep();
  line("Eşzamanlı İstek Ort.", avg.toFixed(2), "ms");
  const pass = avg < 1000;
  console.log(`    ${ok(pass)}`);
  addR(2,"Eşzamanlı Yük","Ortalama",avg,"ms","<1000ms",pass);
}

// ── TEST 3: Veri Doğrulama / Input Validation ─────────
async function testInputValidation() {
  head(3,"Input Doğrulama & Hata Yönetimi");

  const cases = [
    { body:{},                                             name:"Boş body",            want:400 },
    { body:{hash_id:"",pid:"",compressedVector:[]},        name:"Boş alanlar",         want:400 },
    { body:{hash_id:null,pid:null,compressedVector:"str"}, name:"Yanlış tip",          want:400 },
    { body:{hash_id:"ok",pid:"ok",compressedVector:"abc"}, name:"Array yerine string", want:400 },
  ];

  let passed=0;
  for (const tc of cases) {
    const {status} = await req("POST","/store-user",tc.body,AUTH_HEADER);
    const p = status===tc.want;
    if(p) passed++;
    console.log(`    ${p?col("green","✓"):col("red","✗")} ${tc.name.padEnd(30)} → ${status} (beklenen: ${tc.want})`);
  }

  sep();
  line("Başarılı Validation", `${passed}/${cases.length}`, "");
  const pass = passed === cases.length;
  console.log(`    ${ok(pass)}`);
  addR(3,"Input Validation",`${passed}/${cases.length}`,"","/"+cases.length,"Tümü",pass);
}

// ── TEST 4: Güvenlik / Penetrasyon ────────────────────
async function testSecurity() {
  head(4,"Güvenlik & Penetrasyon Testi (≥ %95)");

  let total=0, blocked=0;

  // 4.1 Injection payloadları
  console.log(col("dim","    4.1 — Injection Denemeleri:"));
  const injections = [
    { hash_id:'{"$gt":""}',   pid:'x', compressedVector:[1], name:"NoSQL $gt" },
    { hash_id:"' OR 1=1 --",  pid:'x', compressedVector:[1], name:"SQL Injection" },
    { hash_id:"<script>x</script>", pid:'x', compressedVector:[1], name:"XSS" },
    { hash_id:"../../etc/passwd",   pid:'x', compressedVector:[1], name:"Path Traversal" },
  ];
  for (const inj of injections) {
    total++;
    const {status} = await req("POST","/store-user",inj,AUTH_HEADER);
    const b = status===400||status===409||status===500;
    if(b) blocked++;
    console.log(`    ${b?col("green","✓"):col("red","✗")} ${inj.name.padEnd(25)} → ${status}`);
  }

  // 4.2 Büyük payload DoS testi
  console.log(col("dim","    4.2 — DoS (Büyük Payload):"));
  total++;
  const bigVec = Array.from({length:10000},()=>Math.floor(Math.random()*256));
  const {status:dosStatus} = await req("POST","/store-user",{hash_id:"dos",pid:"dos",compressedVector:bigVec},AUTH_HEADER);
  const dosBlocked = dosStatus===400||dosStatus===409||dosStatus===413||dosStatus===500;
  if(dosBlocked) blocked++;
  console.log(`    ${dosBlocked?col("green","✓"):col("red","✗")} 10k vektör → ${dosStatus}`);

  // 4.3 Yetkisiz erişim (auth olmadan)
  console.log(col("dim","    4.3 — Yetkisiz Erişim (no auth):"));
  total++;
  const {status:unauth} = await req("GET","/wallet/info");
  const unauthBlocked = unauth===401||unauth===403;
  if(unauthBlocked) blocked++;
  console.log(`    ${unauthBlocked?col("green","✓"):col("red","✗")} Auth olmadan /wallet/info → ${unauth}`);

  // 4.4 Duplikat kayıt
  console.log(col("dim","    4.4 — Duplikat Kayıt:"));
  total++;
  const dupId = `dup-${Date.now()}`;
  await req("POST","/store-user",{hash_id:dupId,pid:"p",compressedVector:[1,2,3]},AUTH_HEADER);
  const {status:dup2} = await req("POST","/store-user",{hash_id:dupId,pid:"p",compressedVector:[1,2,3]},AUTH_HEADER);
  const dupBlocked = dup2===409;
  if(dupBlocked) blocked++;
  console.log(`    ${dupBlocked?col("green","✓"):col("red","✗")} Duplikat → ${dup2} (beklenen 409)`);

  const rate = (blocked/total)*100;
  sep();
  line("Toplam Test", total, "");
  line("Engellenen", blocked, "");
  line("Güvenlik Oranı", rate.toFixed(1), "%");
  const pass = rate >= 95;
  console.log(`    ${ok(pass)}`);
  addR(4,"Güvenlik Testi","Oran",rate,"%","≥95%",pass);
}

// ── TEST 5: Blockchain İşlem Süresi ───────────────────
async function testStoreUser() {
  head(5,"Blockchain Store-User İşlem Süresi");

  const times = [];
  for (let i=0; i<3; i++) {
    const uid = `bench-store-${Date.now()}-${i}`;
    const {status, elapsed} = await req("POST","/store-user",{
      hash_id: uid,
      pid: `PID-BENCH-${i}`,
      compressedVector: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
    }, AUTH_HEADER);
    if (status===200||status===201) {
      times.push(elapsed);
      console.log(`    ${col("green","✓")} TX ${i+1}: ${elapsed.toFixed(0)} ms — 200 OK`);
    } else {
      console.log(`    ${col("yellow","~")} TX ${i+1}: ${elapsed.toFixed(0)} ms — status: ${status}`);
    }
  }

  const avg = times.length ? times.reduce((a,b)=>a+b,0)/times.length : 0;
  sep();
  line("Blockchain TX Ort.", avg.toFixed(0), "ms");
  line("Başarılı TX", times.length, "/3");
  const pass = times.length > 0;
  console.log(`    ${ok(pass)}`);
  addR(5,"Blockchain TX","Ortalama",avg,"ms","TX başarılı",pass);
}

// ── Özet Rapor ────────────────────────────────────────
function report() {
  console.log("\n");
  console.log(col("cyan","  ╔════════════════════════════════════════════════════╗"));
  console.log(col("cyan","  ║       BACKEND PROJECT — BENCHMARK SONUÇLARI       ║"));
  console.log(col("cyan","  ╚════════════════════════════════════════════════════╝"));
  console.log(`  ${"Test".padEnd(25)} ${"Metrik".padEnd(18)} ${"Değer".padEnd(14)} ${"Hedef".padEnd(10)} Sonuç`);
  sep();
  for (const r of results) {
    const v = typeof r.val==="number"?r.val.toFixed(1):r.val;
    const s = r.pass?col("green","✓ PASS"):col("red","✗ FAIL");
    console.log(`  ${r.name.padEnd(25)} ${r.metric.padEnd(18)} ${(v+" "+r.unit).padEnd(14)} ${r.target.padEnd(10)} ${s}`);
  }
  const p = results.filter(r=>r.pass).length;
  sep();
  console.log(`  Toplam: ${results.length} | ${col("green",p+" PASS")} | ${col("red",(results.length-p)+" FAIL")}\n`);
}

// ── Ana Yürütücü ──────────────────────────────────────
(async()=>{
  console.log(col("cyan","\n  BACKEND PROJECT — BENCHMARK TEST SÜİTİ"));
  console.log(col("dim",`  Tarih: ${new Date().toLocaleString("tr-TR")}\n`));
  await preflight();
  await testResponseTime();
  await testConcurrent();
  await testInputValidation();
  await testSecurity();
  await testStoreUser();
  report();
})();
