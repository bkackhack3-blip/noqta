# نُقطة — Noqta

موقع مهام ونقاط: تسجيل بغوغل، مهام داخلية + مهام من شركات (offerwalls)، نقاط، واستبدال بجواهر فري فاير.

## البنية
- `public/index.html` — الواجهة كاملة (SPA، عربية RTL، موبايل أولاً): الرئيسية، المهام، السحب، حسابي، القواعد، ولوحة الأدمن.
- `api/index.js` — كل الـAPI فـserverless function وحدة (Vercel Node 22): جلسة، مهام، بونص، سحب، history، postbacks، وأدمن.
- Firebase Auth (تسجيل بغوغل) + Firestore (قاعدة البيانات) عبر `firebase-admin`.

## متغيرات البيئة (Vercel → Settings → Environment Variables)
| المتغير | الوصف |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | JSON ديال service account (Firebase Console → Project settings → Service accounts → Generate new private key). |
| `FIREBASE_WEB_CONFIG` | JSON: `{"apiKey":"…","authDomain":"….firebaseapp.com","projectId":"…","appId":"…"}` |
| `ADMIN_EMAILS` | إيميلات الأدمن مفصولة بفاصلة. |
| `SIGNING_SECRET` | نص عشوائي طويل لتوقيع بداية المهام. |

## التشغيل
1. Firebase project جديد (Spark، بلا بطاقة) → Authentication → Sign-in method → Google: Enable.
2. Firestore → Create database (production mode).
3. Authentication → Settings → Authorized domains → زيد دومين الموقع (مثلاً `xxx.vercel.app`).
4. Vercel → New Project → اربط الrepo → زيد متغيرات البيئة → Deploy.
5. أول طلب لـ`/api/config` كيعمر `config/main` + 6 مهام داخلية افتراضية.

## الاقتصاد (كيتعدل من لوحة الأدمن)
- `pointsPerUsd = 1000` → 1000 نقطة = 1$ من الأرباح.
- `usdPerDiamond = 0.012` → 12 نقطة = جوهرة وحدة (1200 نقطة = 100 جوهرة).
- الباكات: 100 / 310 / 520 / 1060 جوهرة.
- سقف المهام الداخلية 300 نقطة/نهار، ومهام الشركات 5000 نقطة/نهار.
- `redeemOpen=false` فالبداية: النقاط كتتجمع، والسحب كيتفتح ملي كتوصل أول دفعة من الشركة.

## ربط شبكات المهام (postback)
كل شبكة عندها سر خاص (`offerwalls.<network>.secret`) و`enabled=true` ملي كتوافق.

Postback URL:
```
https://<domain>/api/postback/cpx?uid={user_id}&txid={trans_id}&amount={amount_usd}&sig={signature}
```
التوقيع:
```
sig = HMAC_SHA256(secret, "<network>|<txid>|<uid>|<amount>")
```
الحماية: HMAC، منع التكرار بـtxid، سقف لكل عملية (`maxTxUsd`)، سقف نهاري، ورفض الحسابات الموقوفة.

## الحماية من النصب
- حساب واحد لكل هوية غوغل (uid).
- بصمة متصفح + IP hash: 3 حسابات ولا أكثر بنفس البصمة → `flagged` وكيبان فالأدمن.
- بداية المهمة كتعطي token موقّع + وقت؛ الإكمال كيترفض إلا كان أسرع من المدة أو الجواب غالط.
- كل مهمة داخلية مرة وحدة. سقوف نهارية. السحب كيخصم بالمعاملة والرفض كيرجع النقاط.

## الأدمن
كيدخل بنفس تسجيل غوغل، وكيشوف «لوحة الأدمن» إلا كان إيميلو فـ`ADMIN_EMAILS`: إحصائيات، قبول/رفض السحب، توقيف/تفعيل الحسابات، تبديل الإعدادات.

## اللي باقي (خارج الكود)
- شبكة مهام وحدة على الأقل (CPX Research / BitLabs).
- حساب دفع (Payoneer / PayPal) باسم محمد.
- دومين اختياري: `noqta.ma` ولا `.io`.
