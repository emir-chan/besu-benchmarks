/**
 * ═══════════════════════════════════════════════════════
 *  FRONTEND PROJECT — Benchmark Testi (Puppeteer)
 *  - Sayfa Yükleme Süresi
 *  - Vite Build Süresi
 *  - API Entegrasyon Testi
 *  - Bundle Boyutu Analizi
 * ═══════════════════════════════════════════════════════
 *  Kullanım: node benchmark.js
 *  Ön koşul : npm run dev (http://localhost:5173)
 *             puppeteer kurulu olmalı: npm install puppeteer
 */

const { execSync, exec } = require("child_process");
const path = require("path");
const fs   = require("fs");

const FRONTEND_URL = "http://localhost:5173";
const API_BASE     = "http://localhost:3001";

// ── Renk yardımcıları ──────────────────────────────────
const c = {
  reset:"\x1b[0m", green:"\x1b[32m", red:"\x1b[31m",
  cyan:"\x1b[36m", dim:"\x1b[2m",   bold:"\x1b[1m", yellow:"\x1b[33m",
};
const col  = (k,t)=>`${c[k]}${t}${c.reset}`;
const sep  = ()=>console.log(col("dim","─".repeat(60)));
const head = (n,t)=>{
  console.log("");
  console.log(col("cyan",`  ╔${"═".repeat(56)}╗`));
  console.log(col("cyan",`  ║  ${col("bold",`TEST ${n}:`)} ${t.padEnd(45)}║`));
  console.log(col("cyan",`  ╚${"═".repeat(56)}╝`));
};
const ok   = p=>p?`\x1b[42m\x1b[37m BAŞARILI \x1b[0m`:`\x1b[41m\x1b[37m BAŞARISIZ \x1b[0m`;
const line = (l,v,u="")=>
  console.log(`    ${col("dim","►")} ${l.padEnd(35)} ${col("bold",String(v))} ${u}`);

const results = [];
const addR = (n,name,metric,val,unit,target,pass)=>
  results.push({n,name,metric,val,unit,target,pass});

// ── HTTP ─────────────────────────────────────────────
async function httpGet(url) {
  try {
    const t0 = performance.now();
    const r  = await Promise.race([
      fetch(url),
      new Promise((_,rj)=>setTimeout(()=>rj(new Error("timeout")),10000)),
    ]);
    return { status:r.status, elapsed:performance.now()-t0, ok:r.ok };
  } catch(e) {
    return { status:0, elapsed:10000, ok:false, error:e.message };
  }
}

// ── Ön Kontrol ────────────────────────────────────────
let devOnline=false, apiOnline=false;

async function preflight() {
  console.log(col("dim","\n  Ön kontrol: Servisler..."));

  const dev = await httpGet(FRONTEND_URL);
  devOnline = dev.status!==0;
  console.log(`    ${devOnline?col("green","●"):col("red","●")} Vite Dev Server (${FRONTEND_URL}): ${devOnline?"ONLINE":"OFFLINE"} — ${dev.status}`);

  const api = await httpGet(`${API_BASE}/user/test`);
  apiOnline = api.status!==0;
  console.log(`    ${apiOnline?col("green","●"):col("red","●")} Backend API (${API_BASE}): ${apiOnline?"ONLINE":"OFFLINE"} — ${api.status}`);
  sep();
}

// ── TEST 1: Vite Yükleme Süresi (HTTP) ────────────────
async function testPageLoad() {
  head(1,"Vite Dev Server Sayfa Yükleme Süresi");
  if (!devOnline) {
    console.log(col("yellow","    ⚠️  Dev server çevrimdışı. Test atlanıyor."));
    addR(1,"Sayfa Yükleme","Durum","ATLANDI","","-",false); return;
  }

  const times = [];
  for (let i=0; i<10; i++) {
    const {elapsed,status} = await httpGet(FRONTEND_URL);
    times.push(elapsed);
    process.stdout.write(col("dim",`    [${i+1}] ${elapsed.toFixed(0)}ms (${status})  `));
    if((i+1)%5===0) console.log("");
  }

  const avg = times.reduce((a,b)=>a+b,0)/times.length;
  const min = Math.min(...times);
  const max = Math.max(...times);

  sep();
  line("Ortalama Yükleme", avg.toFixed(1), "ms");
  line("Min", min.toFixed(1), "ms");
  line("Max", max.toFixed(1), "ms");
  const pass = avg < 500;
  console.log(`    ${ok(pass)}`);
  addR(1,"Sayfa Yükleme","Ortalama",avg,"ms","<500ms",pass);
}

// ── TEST 2: Vite Build Süresi ─────────────────────────
async function testBuildTime() {
  head(2,"Vite Production Build Süresi");
  const buildTimes = [];
  for (let i=0; i<2; i++) {
    console.log(col("dim",`    Build ${i+1}/2 başlatılıyor...`));
    const t0 = performance.now();
    try {
      execSync("cmd /c \"npm run build\"", {
        cwd: path.join(__dirname, ".."),
        stdio: "ignore",
        timeout: 120000,
      });
      const elapsed = performance.now()-t0;
      buildTimes.push(elapsed);
      console.log(`    ${col("green","✓")} Build ${i+1}: ${(elapsed/1000).toFixed(1)} s`);
    } catch(e) {
      console.log(`    ${col("red","✗")} Build ${i+1}: HATA — ${e.message.slice(0,60)}`);
    }
  }

  const avg = buildTimes.length ? buildTimes.reduce((a,b)=>a+b,0)/buildTimes.length : 0;
  sep();
  line("Ortalama Build Süresi", (avg/1000).toFixed(1), "s");

  // dist boyutu
  const distPath = path.join(__dirname,"..","dist","assets");
  if (fs.existsSync(distPath)) {
    let totalBytes = 0;
    fs.readdirSync(distPath).forEach(f=>{
      try { totalBytes += fs.statSync(path.join(distPath,f)).size; } catch{}
    });
    line("Bundle Boyutu", (totalBytes/1024).toFixed(1), "KB");
  }

  const pass = buildTimes.length>0 && avg < 60000;
  console.log(`    ${ok(pass)}`);
  addR(2,"Build Süresi","Ortalama",avg/1000,"s","<60s",pass);
}

// ── TEST 3: API Entegrasyon (Frontend→Backend) ─────────
async function testApiIntegration() {
  head(3,"Frontend→Backend API Entegrasyonu");
  if (!apiOnline) {
    console.log(col("yellow","    ⚠️  Backend API çevrimdışı. Test atlanıyor."));
    addR(3,"API Entegrasyon","Durum","ATLANDI","","-",false); return;
  }

  const ENDPOINTS = [
    { url:`${API_BASE}/user/test-id`,             name:"GET /user/:id" },
    { url:`${API_BASE}/user/test-id/exists`,       name:"GET /user/:id/exists" },
  ];

  const allAvg = [];
  for (const ep of ENDPOINTS) {
    const times = [];
    for (let i=0; i<10; i++) {
      const {elapsed} = await httpGet(ep.url);
      times.push(elapsed);
    }
    const avg = times.reduce((a,b)=>a+b,0)/times.length;
    allAvg.push(avg);
    const p = avg<=200;
    console.log(`    ${p?col("green","✓"):col("red","✗")} ${ep.name.padEnd(30)} Ort: ${avg.toFixed(1)} ms`);
  }

  const overall = allAvg.reduce((a,b)=>a+b,0)/allAvg.length;
  sep();
  line("API Entegrasyon Ort.", overall.toFixed(1), "ms");
  const pass = overall <= 300;
  console.log(`    ${ok(pass)}`);
  addR(3,"API Entegrasyon","Ortalama",overall,"ms","≤300ms",pass);
}

// ── TEST 4: Static Asset Süresi ────────────────────────
async function testStaticAssets() {
  head(4,"Static Asset Yükleme Süresi");
  if (!devOnline) {
    console.log(col("yellow","    ⚠️  Dev server çevrimdışı. Test atlanıyor."));
    addR(4,"Static Assets","Durum","ATLANDI","","-",false); return;
  }

  const assets = [
    `${FRONTEND_URL}/src/main.jsx`,
    `${FRONTEND_URL}/src/App.jsx`,
    `${FRONTEND_URL}/src/index.css`,
  ];

  const times = [];
  for (const asset of assets) {
    const {elapsed, status} = await httpGet(asset);
    times.push(elapsed);
    const label = asset.split("/").pop().padEnd(25);
    console.log(`    ${col("dim","►")} ${label} ${elapsed.toFixed(1)} ms  (status: ${status})`);
  }

  const avg = times.reduce((a,b)=>a+b,0)/times.length;
  sep();
  line("Ortalama Asset Yükleme", avg.toFixed(1), "ms");
  const pass = avg < 500;
  console.log(`    ${ok(pass)}`);
  addR(4,"Static Assets","Ortalama",avg,"ms","<500ms",pass);
}

// ── TEST 5: Eşzamanlı İstek Testi ─────────────────────
async function testConcurrent() {
  head(5,"Eşzamanlı Sayfa İsteği (10 paralel)");
  if (!devOnline) {
    console.log(col("yellow","    ⚠️  Dev server çevrimdışı. Test atlanıyor."));
    addR(5,"Eşzamanlı","Durum","ATLANDI","","-",false); return;
  }

  const roundTimes = [];
  for (let round=0; round<5; round++) {
    const t0 = performance.now();
    await Promise.all(Array.from({length:10},()=>httpGet(FRONTEND_URL)));
    const elapsed = performance.now()-t0;
    roundTimes.push(elapsed);
    console.log(`    Tur ${round+1}: ${elapsed.toFixed(1)} ms (10 paralel)`);
  }

  const avg = roundTimes.reduce((a,b)=>a+b,0)/roundTimes.length;
  sep();
  line("Eşzamanlı İstek Ort.", avg.toFixed(1), "ms");
  const pass = avg < 2000;
  console.log(`    ${ok(pass)}`);
  addR(5,"Eşzamanlı İstek","Ortalama",avg,"ms","<2000ms",pass);
}

// ── Özet Rapor ────────────────────────────────────────
function report() {
  console.log("\n");
  console.log(col("cyan","  ╔════════════════════════════════════════════════════╗"));
  console.log(col("cyan","  ║      FRONTEND PROJECT — BENCHMARK SONUÇLARI       ║"));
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
  console.log(col("cyan","\n  FRONTEND PROJECT — BENCHMARK TEST SÜİTİ"));
  console.log(col("dim",`  Tarih: ${new Date().toLocaleString("tr-TR")}\n`));
  await preflight();
  await testPageLoad();
  await testBuildTime();
  await testApiIntegration();
  await testStaticAssets();
  await testConcurrent();
  report();
})();
