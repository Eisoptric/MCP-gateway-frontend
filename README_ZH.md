<div align="center">

<img src="public/logo.png" alt="Eisoptric" width="112" height="112" />

# MCP Gateway Console

**MCP Gateway 的網頁主控台。MCP Gateway 是介於 AI Agent 與工具之間的 Gateway。**

在同一個主控台連接 MCP 伺服器、決定每個 Agent 看得到哪些工具、撰寫決定每一次呼叫的政策、核准需要人工確認的操作，並查閱稽核紀錄。

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Check](https://github.com/eisoptric/MCP-gateway-frontend/actions/workflows/check.yml/badge.svg)](https://github.com/eisoptric/MCP-gateway-frontend/actions/workflows/check.yml)
![Next.js](https://img.shields.io/badge/Next.js-16.4-000000.svg?logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg?logo=typescript&logoColor=white)

[功能](#功能) · [快速開始](#快速開始) · [設定](#設定) · [架構](#架構) · [安全](#安全) · [開發](#開發) · [已知限制](#已知限制) · [更新紀錄](CHANGELOG.md) · [English](README.md)

</div>

---

> [!NOTE]
> **託管服務已經停止。** Eisoptric 在 2026 年 12 月停掉了託管的 MCP Gateway（`console.eisoptric.com` 與 `api.eisoptric.com`）。程式碼仍以 Apache 2.0 開放。請自己架設：先架 API（[MCP-gateway-backend](https://github.com/eisoptric/MCP-gateway-backend/blob/main/README_ZH.md#快速開始)），再架這個主控台（[快速開始](#快速開始)）。

## 這是什麼

[MCP Gateway](https://eisoptric.com) 位於你的 AI Agent 與 MCP 伺服器之間。Agent 只連到一個 MCP 端點，並以 OAuth 登入；Gateway 保管上游的憑證、只讓每個 Agent 看到它被允許使用的工具、對每一次呼叫評估政策、把敏感的呼叫留待人工核准，並記錄每一個步驟。

這個 repository 是它的主控台：一個與 API 一起執行的 Next.js 應用程式。主控台本身不保存任何資料，每個請求都送到 API，也就是獨立的 [MCP-gateway-backend](https://github.com/eisoptric/MCP-gateway-backend) repository 中的 FastAPI 服務。

- **免費且開放原始碼。** 每個帳號都能使用所有功能。如果這個專案對你有幫助，可以[在 GitHub 上贊助這個專案](https://github.com/sponsors/eisoptric)。
- **雙語。** 每個畫面都有英文與繁體中文（台灣）。
- **Agent 也能操作。** 每個控制項都有輔助使用名稱，電腦操作 Agent 可以跟人一樣操作主控台（[說明](#無障礙與電腦操作)）。

## 功能

側邊欄依序為：

| 頁面 | 路由 | 用途 |
|---|---|---|
| ✅ **核准** | `/approvals` | 被政策攔下、等待核准的工具呼叫：Agent、工具、參數、觸發的規則、風險、各群組的進度與期限。可以核准或拒絕。核准不代表工具已經執行；執行狀態另外顯示。 |
| 🔁 **重送** | `/approvals/resubmit` | 已核准、等待 Agent 再次送出的呼叫，以及到期前剩下的時間。 |
| 🏠 **首頁** | `/overview` | Agent、已連接的 MCP 伺服器、工具呼叫與待核准項目的數量，工具使用量，以及最近的活動。每 10 秒更新一次。 |
| 🧩 **市集** | `/tools` | 依分類列出各發行者提供的遠端 MCP 伺服器。可以在彈出視窗中以供應商的 OAuth 登入連接，或貼上 access token；其他伺服器可以用網址加入。Token 保存在 API。 |
| 🔗 **連線** | `/tools/connections` | 這個組織已連接的 MCP 伺服器：狀態、工具、使用量、最近的呼叫。可以重新整理工具清單、重新連線、更換 token 或移除伺服器。 |
| 🤖 **Agent** | `/agents` | 已連到 MCP Gateway 的 Agent、註冊者，以及它們的工具。**Connect Agents** 會列出要貼進 MCP 用戶端的內容：端點（`<API 來源>/mcp`）、HTTP 傳輸、OAuth 登入、`eisoptric.mcp` scope 與 `X-Eisoptric-Profile` 標頭，並附上可直接使用的用戶端設定。 |
| 🎛️ **工具對應** | `/tools/mapping` | 工具集：使用這個集合的 Agent 可以找到哪些工具，以及每個工具預設直接執行或需要核准。可以把工具集指派給 Agent。 |
| 🛡️ **政策** | `/policies` | 有版本的執行期政策，以 IF / THEN 規則判斷工具參數（允許、需要核准並設定各群組的法定人數、拒絕）。可以在畫布、表單或 JSON 上編輯；以範本（Read Only、Balanced、Strict）從工具集產生草稿，並即時看到模型的進度；請模型修改草稿；用一次呼叫測試政策；驗證、檢查它會允許什麼，然後啟用。政策中的拒絕會蓋過工具集中的允許。 |
| 📜 **稽核紀錄** | `/activity` | 每次呼叫的事件鏈：請求、評估、核准、執行。可以篩選並匯出為 JSON。有權限的成員可以在瀏覽器中解密保存的請求與回應。 |
| 🪝 **Webhook** | `/webhooks` | 在 `approval.granted`、`approval.rejected` 與 `approval.expired` 時通知的 HTTPS 端點，以 HMAC-SHA256 簽章。可以下載或輪替簽章密鑰、送出測試、查看並重試傳送，以及設定核准與重送的期限（1 分鐘到 7 天）。 |

側邊欄底部的帳號選單：

| 頁面 | 路由 | 用途 |
|---|---|---|
| 👤 **個人資料** | `/profile` | 名稱、照片、變更電子郵件（兩個信箱各收一組驗證碼）、密碼、深淺模式、登入驗證（電子郵件驗證碼與通行金鑰），以及要寄信通知你的事件。 |
| 👥 **團隊** | `/team` | 僅限組織帳號。成員、職稱，以及對 Agent、政策、核准與團隊的 `none` / `read` / `write` 權限；以電子郵件寄送邀請；核准群組。 |
| 🏢 **組織** | `/settings` | 組織名稱與標誌、payload 加密（建立組織金鑰、保存復原金鑰、以復原金鑰解鎖）、組織為自訂伺服器核准的 MCP 主機，以及成員數。 |
| 🌐 **語言** | | English 或繁體中文，儲存在你的帳號。 |
| ❤️ **贊助** | | 開啟 GitHub Sponsors。 |

主控台以外的頁面：`/login`（先輸入密碼，再輸入電子郵件驗證碼、使用通行金鑰或輸入驗證器代碼）、`/register`（個人帳號，或由你擔任管理員的團隊帳號）、`/mfa`（設定通行金鑰或驗證器，組織管理員必須擇一完成）、`/connect-passkey`（代理人在 API 上的登入頁交給主控台完成的通行金鑰步驟）、`/accept-invite`、`/trust`（漏洞通報；另有 `/.well-known/security.txt`）、`/status`（API 與資料庫的可用率）與 `/health`。舊的 `/subscription` 連結會顯示贊助說明頁；沒有任何付費方案。

## 快速開始

你需要 Node.js 22（CI 與 Docker 映像檔使用的版本），以及一個執行中的 API。程式碼的預設值仍指向已關閉的 `https://api.eisoptric.com`，所以下面兩個變數一定要設定。

### 在你的電腦上

先啟動 API：照著[後端的快速開始](https://github.com/eisoptric/MCP-gateway-backend/blob/main/README_ZH.md#快速開始)操作，它會在 `http://localhost:8000` 提供服務。接著：

```bash
git clone https://github.com/eisoptric/MCP-gateway-frontend.git
cd MCP-gateway-frontend
npm ci
API_URL=http://localhost:8000 NEXT_PUBLIC_WS_URL=http://localhost:8000 npm run dev
```

開啟 [http://localhost:3000/register](http://localhost:3000/register) 註冊。用 API 的 `SEED_USER_EMAIL` 地址註冊的帳號會成為平台管理員。驗證碼以 Email 寄送，所以 API 需要設定好 Resend。

也可以把這兩個變數寫進 `.env.local`（見 [`.env.example`](.env.example)）。變更 `API_URL` 後要重新啟動 `next dev`：rewrite 只在載入設定時讀取一次。

### 在你自己的伺服器上

兩個位址都會編譯進映像檔，所以要在建置時傳入。[`Dockerfile`](Dockerfile) 會做出一個 Next.js standalone 伺服器，以非特權使用者在 `3000` 埠執行：

```bash
docker build -t mcp-gateway-console \
  --build-arg API_URL=https://api.example.com \
  --build-arg NEXT_PUBLIC_WS_URL=https://api.example.com .
docker run -d -p 127.0.0.1:3000:3000 mcp-gateway-console
```

請放在負責 TLS 的反向代理後面：正式建置會要求瀏覽器只用 HTTPS。把主控台的來源放在 API 的 `CORS_ORIGINS` 第一個；不在清單裡的來源，API 會拒絕它的 passkey 與變更。

[`docker-compose.yml`](docker-compose.yml) 建置的是同一個映像檔，但位址是已關閉的託管 API。使用前請修改裡面的兩個 `args`。

## 設定

| 變數 | 預設值 | 用途 |
|---|---|---|
| `API_URL` | `https://api.eisoptric.com`（已關閉，請改成你的） | `/gateway-api/*` 要轉送到的位置。在載入 `next.config.ts` 時讀取，所以 Docker 映像檔會把它建置進去（`--build-arg API_URL=…`）。 |
| `NEXT_PUBLIC_WS_URL` | `https://api.eisoptric.com`（已關閉，請改成你的） | 瀏覽器看到的 API 公開來源。用來在 Agent 頁面顯示 MCP 端點、作為 Agent passkey 交接的送出目標，並列入 Content-Security-Policy。建置時內嵌。未設定時會讀取 `NEXT_PUBLIC_API_URL`。 |
| `ORIGIN_AUTH_SECRET` | 未設定 | 設定後，除了 `/health` 以外的每個請求都必須在來源標頭中帶上這個值，否則回傳 `403`。在 Cloud Run 上（有設定 `K_SERVICE`），未設定這個值時主控台會拒絕所有請求。 |
| `ORIGIN_AUTH_HEADER` | `x-eisoptric-origin-auth` | 攜帶來源密鑰的標頭。 |
| `ORIGIN_AUTH_SECRET_PREVIOUS` | 未設定 | 同樣接受，讓密鑰可以在不中斷服務的情況下輪替。 |
| `CONSOLE_PROXY_SECRET` | 未設定 | 與 API 共用。設定後，並且在 Cloudflare 後面使用 `ORIGIN_AUTH_SECRET` 時，主控台會把每個瀏覽器的位址告訴 API，登入限制就能依瀏覽器計算，而不是整個主控台共用。只要設定了 `ORIGIN_AUTH_SECRET` 或 `K_SERVICE` 就必須設定：缺少這個值，或 `CF-Connecting-IP` 裡沒有瀏覽器位址時（見[來源檢查](#來源檢查)），主控台對所有 `/gateway-api/*` 請求回傳 `503`。 |
| `DOCKER_BUILD` | 未設定 | `1` 會建置 Next.js 的 `standalone` 輸出。Dockerfile 會設定它。 |

`NEXT_PUBLIC_WS_URL` 沿用舊版的名稱，當時主控台會對 API 開啟 WebSocket。現在主控台不開啟任何 WebSocket。

[`next.config.ts`](next.config.ts) 另外設定了 290 秒的 proxy 逾時（產生政策要等模型回應；這個值刻意略低於部署 workflow 裡 Cloud Run 的 300 秒請求時限）、[安全](#安全)一節列出的安全標頭，以及兩個給舊連結的轉址：`/runs` 轉到 `/activity`，`/agents/:id/runs/:runId` 轉到 `/activity?event=:runId`。

## 架構

```mermaid
flowchart LR
  B["瀏覽器"] -- "頁面" --> C["主控台<br/><sub>Next.js</sub>"]
  B -- "/gateway-api/*" --> C
  C -- "rewrite" --> A["MCP Gateway API<br/><sub>FastAPI</sub>"]
  G["AI Agent<br/><sub>MCP 用戶端</sub>"] -- "MCP over HTTP + OAuth<br/>/mcp" --> A
  A --> U["上游 MCP 伺服器"]
```

**單一來源。** 瀏覽器只呼叫主控台自己的來源。`src/lib/api.ts` 把每個 API 請求送到 `/gateway-api/<path>`，再由 Next.js rewrite 轉送到 `API_URL`。`src/proxy.ts` 只放行主控台會用到的 API 路徑；OAuth 頁面、`/mcp` 與平台管理路由在這裡一律回傳 `404`。因此 cookie 都是第一方 cookie，也不需要設定 CORS。產生政策時的 server-sent events 也走同一個 rewrite。主控台不開啟任何 WebSocket。Agent 從不與主控台通訊，而是直接呼叫 API 的 `/mcp` 端點。

**在用戶端繪製的頁面。** 根 layout 在每個請求時繪製，讓每個回應都有自己的 CSP nonce（見下文）。頁面本身是 client component。`src/app/(console)/` 包含所有需要登入的頁面；它的 layout 以驗證關卡包住頁面：沒有 session 時導向 `/login?next=…`，管理員尚未設定通行金鑰或驗證器時導向 `/mfa`。

**狀態。**

- **伺服器資料**透過 TanStack Query 取得。一個查詢（`["console"]`）載入多數頁面共用的快照（Agent、MCP 伺服器、工具集、核准、活動），每 10 秒以及視窗取得焦點時重新取得。變更操作完成後會讓它失效。
- **用戶端狀態**是兩個 zustand store：`auth-store`（登入的使用者與組織，以 `gateway-auth` 保存在 `localStorage`；不保存 token）與 `locale-store`（`gateway-locale`）。

**語言。** [`src/lib/i18n/messages/`](src/lib/i18n/messages) 裡每種語言一個檔案（`en.ts`、`zh.ts`）。`zh` 的型別由 `en` 推導，缺少翻譯時型別檢查會失敗。每種語言是獨立的 chunk，只會下載使用中的那一種；頁面會等它載入後才顯示，所以不會出現缺字或 key。`useI18n()` 回傳 `t("section.key", vars)`，找不到時退回 key 本身。預設語言是繁體中文。選擇語言會更新 `<html lang>`（`zh-Hant` 或 `en-US`），登入時也會儲存到帳號（`PATCH /auth/locale`）。

**介面。** Tailwind CSS 4，shadcn 元件建立在 Radix 與 Base UI 上，以 `next-themes` 切換深淺模式，政策畫布使用 React Flow。

| 路徑 | 內容 |
|---|---|
| `src/app/(console)/` | 需要登入的頁面 |
| `src/app/{login,register,mfa,connect-passkey,accept-invite,trust,status,health}/` | 公開頁面（`/status` 是服務狀態頁）與健康檢查 |
| `src/components/` | 依領域分類的介面：`layout`、`policies`、`tools`、`approvals`、`activity`、`account`、`settings`、`ui` |
| `src/lib/` | API 用戶端（`api.ts`，依功能拆在 `api/` 底下）、i18n、密碼雜湊（`password.ts`）、payload 加密（`payload-crypto.ts`）、政策圖、MCP 目錄 |
| `src/hooks/`、`src/stores/` | TanStack Query hook 與 zustand store |
| `src/proxy.ts`、`src/lib/edge.ts` | 來源檢查、API 路徑允許清單與每個請求的 CSP |

這個版本的 Next.js 把 Middleware 改名為 Proxy，所以請求處理寫在 `src/proxy.ts`。它與舊版有不相容的變更；[`AGENTS.md`](AGENTS.md) 指向 `node_modules/next/dist/docs/` 中隨套件附帶的文件。

## 安全

通報漏洞：寄信到 security@eisoptric.com（[`/.well-known/security.txt`](public/.well-known/security.txt)）。

### 內容安全政策（CSP）

[`src/proxy.ts`](src/proxy.ts) 在靜態檔案以外的每個請求執行。對頁面，它會產生一個隨機 nonce，放進請求（`x-nonce`），並設定 `Content-Security-Policy` 回應標頭：

- `script-src 'self' 'nonce-…' 'strict-dynamic' 'wasm-unsafe-eval'`：只執行帶有這個回應 nonce 的腳本，以及它們載入的腳本。允許 WebAssembly 是為了 Argon2id。開發模式另外加上 `'unsafe-eval'`。
- `connect-src 'self'` 與 `NEXT_PUBLIC_WS_URL` 指定的 API 來源（開發模式另加 `localhost`）。
- `object-src 'none'`、`frame-ancestors 'none'`、`frame-src 'none'`、`base-uri 'self'`、`form-action 'self'` 與同一個 API 來源（代理人登入的通行金鑰步驟會送到那裡），正式環境另加 `upgrade-insecure-requests`。

根 layout 呼叫 `connection()`，讓每個頁面都在請求時繪製，Next.js 才能把 nonce 加到自己的腳本上；它也把 nonce 交給在 hydration 前執行的主題腳本。`_next/static`、`favicon.ico` 與 `logo.png` 不經過 proxy。`/gateway-api` 下的 API 請求會經過來源檢查與路徑允許清單，但這裡不會加上 CSP：API 會自己設定標頭。

`next.config.ts` 另外加上 `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: no-referrer`、關閉相機、麥克風、定位、付款、USB 與動作感測器的 `Permissions-Policy`，正式環境另加 `Strict-Transport-Security`。除了 `/connect-passkey` 以外，每個頁面還會送出 `Cross-Origin-Opener-Policy: same-origin-allow-popups`，其他來源的頁面即使開啟主控台，也拿不到它的視窗參照。`/connect-passkey` 不加，是因為 Agent 的登入流程會在 Agent 用戶端開啟的視窗裡經過這一頁。

主控台為了連接 MCP 伺服器而開啟提供方的登入視窗時，會先切斷那個視窗回到主控台的連結，視窗裡的任何頁面都無法把主控台分頁導到別處。視窗關閉後，主控台再向 API 確認結果。

### 來源檢查

在 Cloud Run 上，或任何設定了 `ORIGIN_AUTH_SECRET` 的環境，主控台只回應經由前端入口進來的請求。Proxy 會比對一個密鑰標頭（`ORIGIN_AUTH_SECRET`，以 SHA-256 摘要做固定時間比較），不符合時回傳 `403`；`/health` 不受限制，讓探測可以連到。

這項檢查啟用後，主控台只從 `CF-Connecting-IP` 標頭讀取瀏覽器的位址，不讀其他標頭，也不讀 `X-Forwarded-For`。Cloudflare 會在每個請求上設定這個標頭。使用其他反向代理時，要讓代理把 `CF-Connecting-IP` 設成用戶端的位址，並覆蓋用戶端自己送來的值；如果原樣轉送用戶端送來的值，任何人都能自己決定登入嘗試要算在哪個位址上。這個標頭不存在或不是 IP 位址時，即使設定了 `CONSOLE_PROXY_SECRET`，主控台仍會對所有 `/gateway-api/*` 請求回傳 `503`。

### Session

- **密碼不會離開瀏覽器。** [`src/lib/password.ts`](src/lib/password.ts) 以電子郵件為 salt 對密碼執行 Argon2id，再以 HKDF 拆成登入驗證值（API 只會收到這個）與留在瀏覽器中的包裝金鑰。
- **Session 是 API 設定的 HttpOnly cookie**（`eisoptric_session`）。登入後，主控台只在 cookie 設定完成前把 bearer token 暫存在記憶體中，從不寫入儲存空間。
- **第二因素。** 輸入密碼後，登入會要求電子郵件驗證碼、通行金鑰（WebAuthn），或是對已設定驗證器的帳號要求驗證器代碼或備用碼。組織管理員必須先設定通行金鑰或驗證器才能進入主控台，而且只靠電子郵件驗證碼無法登入：輸入驗證碼後還要再用通行金鑰或驗證器確認。
- **再次驗證。** API 要求時，變更電子郵件、關閉電子郵件驗證碼或移除通行金鑰前，需要再次輸入密碼、電子郵件驗證碼或使用通行金鑰。變更密碼時需要輸入目前的密碼。
- API 回傳 `401` 時，會清除本機 session 並回到 `/login`。

### Payload 加密

保存的稽核 payload（工具參數與上游回應）以組織的金鑰加密，API 無法解開。

- 組織的 ML-KEM-1024 金鑰對在瀏覽器中產生。它的復原金鑰只顯示一次供下載，從不上傳。
- 每位成員的私鑰以上述由 Argon2id 推導出的包裝金鑰加密；使用主控台期間保存在記憶體中，不寫入瀏覽器儲存空間。重新整理後記憶體會清空，主控台會在你開啟加密內容時再請你輸入密碼；密碼同樣不會被儲存。
- 有權限的成員開啟稽核事件時，原始 payload 在瀏覽器中解密。
- 成員的新金鑰必須由團隊管理員核對指紋後核准；忘記密碼的成員可以由另一位成員協助重新取得紀錄。主控台會為這兩種情況顯示提示。

## 無障礙與電腦操作

主控台中每個控制項都有輔助使用角色與名稱，取自與可見文字相同的訊息，因此螢幕閱讀器與電腦操作 Agent（透過瀏覽器或輔助使用樹操作的模型）可以依名稱找到「核准」、「連接」、某個政策欄位或工具集，而不是靠像素：

- 政策編輯器、群組、token 欄位與篩選器中的輸入框、下拉選單與搜尋框都有標籤。只有圖示的按鈕都有 `aria-label`。
- Agent 與連線表格中的每一列都是按鈕，可以用鍵盤操作，並回報是否被選取（`aria-pressed`）。語言與深淺模式等切換也以同樣方式回報狀態。
- 選單會回報 `aria-expanded`，按 Escape 關閉；行動版側邊欄關閉時為 `inert`。
- `<html lang>` 跟隨所選的語言。
- 鍵盤焦點在每個控制項上都有清楚的外框（`globals.css` 裡的一條規則）；金鑰核准與協助存取的對話框可以按 Escape 關閉，關閉後請求維持待處理。

## 開發

```bash
npm run dev     # Next.js 開發伺服器，3000 埠
npm run build   # 正式建置
npm run start   # 執行正式建置
npm run lint    # ESLint（eslint-config-next）
npx tsc --noEmit   # 嚴格型別檢查
```

`npm test` 以 Node 內建的測試執行器跑單元測試：代理的白名單、密碼推導（含固定答案，套件更新不可能悄悄改變結果）、金鑰指紋，以及加解密與換密碼／換信箱時帶著金鑰走的流程（`fetch` 以一張回應表取代）、政策編輯器的狀態、兩種語言，以及一些小工具函式。目前沒有瀏覽器測試。

[Check workflow](.github/workflows/check.yml) 在每次推送到 `main` 與每個 pull request 時執行：[gitleaks](https://github.com/gitleaks/gitleaks) 秘密掃描、`npm ci`、正式環境相依套件稽核、lint、型別檢查、測試與正式建置。Dependabot 每週更新 npm 套件、GitHub Actions 與 Docker 基底映像。

每個使用者看得到的字串都要同時加進 `src/lib/i18n/messages/` 的 `en.ts` 與 `zh.ts`；每個新的控制項都要以這些訊息提供輔助使用名稱。`README.md` 與 `README_ZH.md` 一起修改。

## 部署

[部署 workflow](.github/workflows/deploy-cloud-run.yml) 是 Eisoptric 託管服務當時使用的。它只有手動啟動時才會執行（**Actions → Deploy Frontend to Cloud Run → Run workflow**，在 `main` 上）；推送到 `main` 不會部署。它會建置 `linux/amd64` 映像檔、推送到 Artifact Registry，並以 Workload Identity Federation 驗證，把該映像檔摘要部署到 Cloud Run 的 `3000` 埠。請先把 workflow 開頭的 `API_URL` 改成你自己的 API。Repository 的 secrets 與變數，以及部署順序（先部署 API），見 [`DEPLOY.md`](DEPLOY.md)。

## 已知限制

以下是 [0.1.0](CHANGELOG.md) 時已知、尚未修正的問題。API 本身的清單在 [backend README](https://github.com/eisoptric/MCP-gateway-backend/blob/main/README_ZH.md#已知限制)。

- 重新驗證時密碼打錯，API 會回 `401`，主控台會因此登出。
- MCP 登入進行中，離開頁面或在自訂表單切換分頁，主控台就會停止輪詢。API 端仍會完成登入，重新整理就看得到結果。
- 如果提供方回呼帶的 state API 認不出來，主控台就無法對應到這次登入，會一直等到 15 分鐘逾時。
- 已經匯出組織私鑰的成員，在權限被撤銷之後仍保有那份副本。
- 程式碼中預設的 API 位址（`next.config.ts`、`src/lib/ws.ts`、`docker-compose.yml`）是已關閉的託管 API；`/trust` 與 `security.txt` 寫的是 Eisoptric 的聯絡信箱。
- 沒有瀏覽器測試。passkey 登入與重新驗證、提供方的登入視窗，以及用真實 MCP 提供方登入，都沒有在瀏覽器裡完整跑過。
- 主控台對外的 uptime 檢查改由後端 repository 建立的 Cloud Monitoring 檢查負責（[Uptime checks from Cloud Monitoring](https://github.com/eisoptric/MCP-gateway-backend/blob/main/infra/gcp/README.md#uptime-checks-from-cloud-monitoring)）。Cloudflare 的 Bot Fight Mode 會放行 Google 的探測，目前是推論，尚未實際看到。

## 授權

[Apache License 2.0](LICENSE) © 2026 Rick Weng。詳見 [`NOTICE`](NOTICE)。在此之前發布的版本採用 FSL-1.1-ALv2 授權。
