/**
 * ═══════════════════════════════════════════════════════
 *  HARDHAT PROJECT — Benchmark Testi
 *  - Sözleşme Derleme Süresi
 *  - Deploy Süresi (Besu quickstart ağı)
 *  - Read/Write Çağrı Süreleri
 * ═══════════════════════════════════════════════════════
 *  Kullanım: node benchmark.js
 *  Ön koşul : Besu ağı aktif (docker-compose up -d)
 */

const { ethers } = require("ethers");
const { execSync } = require("child_process");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "hardhat", ".env") });

const RPC_URL    = process.env.RPC_URL    || "http://localhost:8545";
const PRIV_KEY   = process.env.PRIVATE_KEY || "0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63";
const ITERATIONS = 5;

// ── Renk yardımcıları ──────────────────────────────────
const c = {
  reset : "\x1b[0m",  green : "\x1b[32m", red   : "\x1b[31m",
  cyan  : "\x1b[36m", dim   : "\x1b[2m",  bold  : "\x1b[1m",
  yellow: "\x1b[33m",
};
const col  = (k, t) => `${c[k]}${t}${c.reset}`;
const sep  = ()     => console.log(col("dim", "─".repeat(60)));
const head = (n, t) => {
  console.log("");
  console.log(col("cyan", `  ╔${"═".repeat(56)}╗`));
  console.log(col("cyan", `  ║  ${col("bold", `TEST ${n}:`)} ${t.padEnd(45)}║`));
  console.log(col("cyan", `  ╚${"═".repeat(56)}╝`));
};
const ok   = pass => pass ? `\x1b[42m\x1b[37m BAŞARILI \x1b[0m` : `\x1b[41m\x1b[37m BAŞARISIZ \x1b[0m`;
const line = (label, val, unit = "") =>
  console.log(`    ${col("dim","►")} ${label.padEnd(35)} ${col("bold", String(val))} ${unit}`);

const results = [];
const addR = (n, name, metric, val, unit, target, pass) =>
  results.push({ n, name, metric, val, unit, target, pass });

// ── Zaman ölçüm yardımcısı ────────────────────────────
async function measure(fn) {
  const t0 = performance.now();
  const r  = await fn();
  return { elapsed: performance.now() - t0, result: r };
}

// ── 0: RPC Bağlantı Kontrolü ──────────────────────────
let provider, wallet, besuOnline = false;

async function preflight() {
  console.log(col("dim", "\n  Ön kontrol: Besu RPC bağlantısı..."));
  try {
    provider = new ethers.JsonRpcProvider(RPC_URL);
    const block = await Promise.race([
      provider.getBlockNumber(),
      new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 5000)),
    ]);
    wallet = new ethers.Wallet(PRIV_KEY, provider);
    besuOnline = true;
    console.log(`    ${col("green","●")} Besu RPC ONLINE  — blok: ${block}`);
  } catch (e) {
    console.log(`    ${col("red","●")} Besu RPC OFFLINE — ${e.message}`);
  }
  sep();
}

// ── TEST 1: Hardhat Compile Süresi ────────────────────
async function testCompile() {
  head(1, "Sözleşme Derleme Süresi (npx hardhat compile)");
  const times = [];
  for (let i = 0; i < ITERATIONS; i++) {
    const t0 = performance.now();
    try {
      execSync("npx hardhat compile --force", {
        cwd: path.join(__dirname, "..", "hardhat"),
        stdio: "ignore",
      });
      const elapsed = performance.now() - t0;
      times.push(elapsed);
      console.log(`    ${col("green","✓")} Deneme ${i+1}: ${elapsed.toFixed(0)} ms`);
    } catch (e) {
      console.log(`    ${col("red","✗")} Deneme ${i+1}: HATA — ${e.message.slice(0,60)}`);
    }
  }
  const avg = times.length ? times.reduce((a,b)=>a+b,0)/times.length : 0;
  sep();
  line("Ortalama Compile Süresi", avg.toFixed(0), "ms");
  line("Min", Math.min(...times).toFixed(0), "ms");
  line("Max", Math.max(...times).toFixed(0), "ms");
  const pass = avg < 30000;
  console.log(`    ${ok(pass)}`);
  addR(1,"Compile Süresi","Ortalama",avg,"ms","<30s",pass);
}

// ── TEST 2: Deploy Süresi ─────────────────────────────
async function testDeploy() {
  head(2, "Akıllı Sözleşme Deploy Süresi (Besu ağı)");
  if (!besuOnline) {
    console.log(col("yellow","    ⚠️  Besu çevrimdışı. Test atlanıyor."));
    addR(2,"Deploy","Durum","ATLANDI","","-",false); return;
  }

  // Derlenmiş ABI/Bytecode'u oku
  let StorageFactory, VerifyFactory;
  try {
    const sABI = require("../hardhat/artifacts/contracts/UserStorage.sol/UserStorage.json");
    const vABI = require("../hardhat/artifacts/contracts/UserVerification.sol/UserVerification.json");
    StorageFactory = new ethers.ContractFactory(sABI.abi, sABI.bytecode, wallet);
    VerifyFactory  = new ethers.ContractFactory(vABI.abi, vABI.bytecode, wallet);
  } catch {
    console.log(col("yellow","    ⚠️  Artifacts bulunamadı. Önce npx hardhat compile çalıştırın."));
    addR(2,"Deploy","Durum","ATLANDI","","-",false); return;
  }

  const deployTimes = [];
  for (let i = 0; i < 2; i++) {
    try {
      const { elapsed, result } = await measure(async () => {
        const c = await StorageFactory.deploy();
        await c.waitForDeployment();
        return await c.getAddress();
      });
      deployTimes.push(elapsed);
      console.log(`    ${col("green","✓")} Deploy ${i+1}: ${elapsed.toFixed(0)} ms — addr: ${result.slice(0,20)}...`);
    } catch (e) {
      console.log(`    ${col("red","✗")} Deploy ${i+1}: ${e.reason||e.message.slice(0,60)}`);
    }
  }

  const avg = deployTimes.length ? deployTimes.reduce((a,b)=>a+b,0)/deployTimes.length : 0;
  sep();
  line("Ortalama Deploy Süresi", avg.toFixed(0), "ms");
  const pass = deployTimes.length === 2 && avg < 10000;
  console.log(`    ${ok(pass)}`);
  addR(2,"Deploy Süresi","Ortalama",avg,"ms","<10s",pass);
}

// ── TEST 3: Block Mining Süresi ───────────────────────
async function testBlockTime() {
  head(3, "Block Mining Süresi (ardışık bloklar)");
  if (!besuOnline) {
    console.log(col("yellow","    ⚠️  Besu çevrimdışı. Test atlanıyor."));
    addR(3,"Block Time","Durum","ATLANDI","","-",false); return;
  }

  const gaps = [];
  let prevBlock = await provider.getBlock("latest");
  console.log(`    Başlangıç bloğu: #${prevBlock.number}`);
  for (let i = 0; i < 4; i++) {
    await new Promise(r => setTimeout(r, 3000));
    const cur = await provider.getBlock("latest");
    if (cur.number > prevBlock.number) {
      const gap = (cur.timestamp - prevBlock.timestamp) * 1000;
      gaps.push(gap);
      console.log(`    ${col("green","✓")} Blok #${cur.number}: ${gap.toFixed(0)} ms`);
      prevBlock = cur;
    } else {
      console.log(`    ${col("dim","●")} Yeni blok yok (${i+1}/4)`);
    }
  }
  const avg = gaps.length ? gaps.reduce((a,b)=>a+b,0)/gaps.length : 0;
  sep();
  line("Ortalama Blok Süresi", avg.toFixed(0), "ms");
  line("Ölçülen Blok Sayısı", gaps.length, "");
  const pass = avg > 0 && avg < 5000;
  console.log(`    ${ok(pass)}`);
  addR(3,"Block Time","Ortalama",avg,"ms","<5s",pass);
}

// ── TEST 4: Gas Kullanımı ─────────────────────────────
async function testGasUsage() {
  head(4, "İşlem Gas Kullanımı Analizi");
  if (!besuOnline) {
    console.log(col("yellow","    ⚠️  Besu çevrimdışı. Test atlanıyor."));
    addR(4,"Gas","Durum","ATLANDI","","-",false); return;
  }

  let contract;
  try {
    const sABI = require("../hardhat/artifacts/contracts/UserStorage.sol/UserStorage.json");
    const factory = new ethers.ContractFactory(sABI.abi, sABI.bytecode, wallet);
    const deployed = await factory.deploy();
    await deployed.waitForDeployment();
    contract = deployed;
    console.log(`    ${col("green","✓")} Test sözleşmesi deploy edildi`);
  } catch {
    console.log(col("yellow","    ⚠️  Deploy başarısız, atlanıyor."));
    addR(4,"Gas","Durum","ATLANDI","","-",false); return;
  }

  const gasValues = [];
  for (let i = 0; i < 3; i++) {
    try {
      const id  = `gas-test-${Date.now()}-${i}`;
      const vec = [1,2,3,4,5,6,7,8];
      const tx  = await contract.registerUser(id, vec, `PID-${i}`);
      const rx  = await tx.wait();
      gasValues.push(Number(rx.gasUsed));
      console.log(`    ${col("green","✓")} TX ${i+1}: Gas=${rx.gasUsed}`);
    } catch (e) {
      console.log(`    ${col("red","✗")} TX ${i+1}: ${e.reason||e.message.slice(0,60)}`);
    }
  }
  const avgGas = gasValues.length ? gasValues.reduce((a,b)=>a+b,0)/gasValues.length : 0;
  sep();
  line("Ortalama Gas Kullanımı", avgGas.toFixed(0), "gas");
  line("Max Gas", gasValues.length?Math.max(...gasValues):0, "gas");
  const pass = gasValues.length === 3 && avgGas < 500000;
  console.log(`    ${ok(pass)}`);
  addR(4,"Gas Kullanımı","Ortalama",avgGas,"gas","<500k gas",pass);
}

// ── Özet Rapor ────────────────────────────────────────
function report() {
  console.log("\n");
  console.log(col("cyan","  ╔════════════════════════════════════════════════════╗"));
  console.log(col("cyan","  ║       HARDHAT PROJE — BENCHMARK SONUÇLARI         ║"));
  console.log(col("cyan","  ╚════════════════════════════════════════════════════╝"));
  console.log(`  ${"Test".padEnd(25)} ${"Metrik".padEnd(20)} ${"Değer".padEnd(12)} ${"Hedef".padEnd(12)} Sonuç`);
  sep();
  for (const r of results) {
    const v = typeof r.val==="number" ? r.val.toFixed(1) : r.val;
    const s = r.pass ? col("green","✓ PASS") : col("red","✗ FAIL");
    console.log(`  ${r.name.padEnd(25)} ${r.metric.padEnd(20)} ${String(v+" "+r.unit).padEnd(12)} ${r.target.padEnd(12)} ${s}`);
  }
  const passed = results.filter(r=>r.pass).length;
  console.log(col("dim","\n  ─────────────────────────────────────────────────────"));
  console.log(`  Toplam: ${results.length} test | ${col("green",passed+" PASS")} | ${col("red",(results.length-passed)+" FAIL")}\n`);
}

// ── Ana Yürütücü ──────────────────────────────────────
(async () => {
  console.log(col("cyan","\n  HARDHAT PROJECT — BENCHMARK TEST SÜİTİ"));
  console.log(col("dim",`  Tarih: ${new Date().toLocaleString("tr-TR")}\n`));
  await preflight();
  await testCompile();
  await testDeploy();
  await testBlockTime();
  await testGasUsage();
  report();
})();
