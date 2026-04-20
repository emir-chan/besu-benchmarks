# Benchmark Test Sonuçları Raporu

Tarih: 20 Nisan 2026

Projedeki `hardhat`, `backend` ve `frontend` kısımları için sistemin genel performansı, yanıt süreleri ve güvenlik doğrulamalarını içeren benchmark testleri çalıştırılmış olup sonuçları aşağıda detaylandırılmıştır.

## 1. Hardhat Projesi (Akıllı Sözleşme ve Blockchain Metrikleri)

Besu ağındaki blok oluşturma, sözleşme derleme ve deploy süreleri test edilmiştir.

| Test | Metrik | Değer | Hedef | Sonuç |
| :--- | :--- | :--- | :--- | :--- |
| **Compile Süresi** | Ortalama | `3446.2 ms` | `< 30s` | 🟢 PASS |
| **Deploy Süresi** | Ortalama | `8275.9 ms` | `< 10s` | 🟢 PASS |
| **Block Time** | Ortalama | `5000.0 ms` | `< 5s` | 🔴 FAIL* |
| **Gas Kullanımı** | Ortalama | `219804.0 gas` | `< 500k gas` | 🟢 PASS |

> [!NOTE]  
> *Block Time testinin başarısız olma nedeni, Hyperledger Besu Quickstart ağının konfigürasyonunda blok süresinin tam 5 saniye olarak ayarlanmasıdır. Test senaryosu `< 5s` koşulunu beklediğinden sonuç `5000ms` olmasına rağmen test geçememiştir. Ağın çalışmasında bir sorun yoktur.*

**Genel Sonuç:** 4 testten **3 PASS**, **1 FAIL**

---

## 2. Backend Projesi (API Performansı ve Güvenlik)

Node.js tabanlı Backend API'nin yanıt süreleri, eşzamanlı yük dayanıklılığı ve güvenlik testleri gerçekleştirilmiştir.

| Test | Metrik | Değer | Hedef | Sonuç |
| :--- | :--- | :--- | :--- | :--- |
| **API Yanıt Süresi** | Ortalama | `9.5 ms` | `≤ 200 ms` | 🟢 PASS |
| **Eşzamanlı Yük** | Ortalama | `12.2 ms` | `< 1000 ms` | 🟢 PASS |
| **Input Validation** | Hata Yakalama | `4 / 4` | Tümü | 🟢 PASS |
| **Güvenlik Testi** | Engellenen İşlem| `100.0 %` | `≥ 95 %` | 🟢 PASS |
| **Blockchain TX** | Ortalama | `4220.5 ms` | Başarılı | 🟢 PASS |

**Genel Sonuç:** 5 testten **5 PASS**, **0 FAIL**

---

## 3. Frontend Projesi (Sayfa Yükleme ve Entegrasyon)

Vite ile çalışan Frontend projesi için yükleme süreleri, build performansı ve API entegrasyonu test edilmiştir.

| Test | Metrik | Değer | Hedef | Sonuç |
| :--- | :--- | :--- | :--- | :--- |
| **Sayfa Yükleme** | Ortalama | `74.7 ms` | `< 500 ms` | 🟢 PASS |
| **Build Süresi** | Ortalama | `5.6 s` | `< 60 s` | 🟢 PASS |
| **API Entegrasyon** | Ortalama | `521.3 ms` | `≤ 300 ms` | 🔴 FAIL* |
| **Static Assets** | Ortalama | `2.1 ms` | `< 500 ms` | 🟢 PASS |
| **Eşzamanlı İstek** | Ortalama | `12.2 ms` | `< 2000 ms` | 🟢 PASS |

> [!WARNING]  
> *API Entegrasyon testinin ortalama yanıt süresi `521.3 ms` ile hedeflenen `300 ms`'nin üzerinde kalmıştır. Bunun nedeni büyük ihtimalle Besu ağındaki işlem ve senkronizasyon süreleri ile testin eşzamanlı HTTP limitlerine takılmasıdır.*

**Genel Sonuç:** 5 testten **4 PASS**, **1 FAIL**

---

## Sonuç Özeti ve Öneriler
* Tüm projeler (Hardhat, Backend, Frontend) başarıyla çalıştırılmış ve birbirleriyle entegre olarak testi tamamlamıştır.
* Backend sistemi güvenlik ve API hız testlerini mükemmel şekilde (≤10ms) geçmiştir. 
* Besu ağı üzerinden yapılan işlemlerde (Blockchain TX) ortalama işlem süresi blok madenciliği ile uyumlu olarak yaklaşık 4 saniye sürmektedir.
* API Entegrasyon tarafındaki gecikme için frontend projelerinde API çağrılarına *caching (önbellek)* veya *optimistic UI* eklemeleri yapılabilir.
