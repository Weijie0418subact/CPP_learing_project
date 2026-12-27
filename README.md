# Amber C++ & CPE Academy（琥珀書房・103 題全攻略互動學院）

![Version](https://img.shields.io/badge/Version-v1.3.1-d98a42?style=flat-square)
![Platform](https://img.shields.io/badge/Platform-Windows%20x64%20%7C%20macOS%20Universal-8fb37c?style=flat-square)
![Judge](https://img.shields.io/badge/Judge-C%2B%2B17%20(g%2B%2B%20%7C%20MSVC%20%7C%20clang%2B%2B)-e4b25c?style=flat-square)
![Curriculum](https://img.shields.io/badge/Curriculum-22%20Units%20%7C%2040%20Lessons%20%7C%20103%20Problems-6b9ac4?style=flat-square)
![Theme](https://img.shields.io/badge/Theme-Amber%20Study%20Dark%20%2F%20Light-221b17?style=flat-square)

將 **Amber C++ Learning Academy（82 題循序漸進實戰）** 與 **Amber CPE Academy（21 題 CPE/UVa 經典演算法）** 完整整合為單一雙平台離線互動教學桌面軟體！共收錄 **103 題（515 組測資）、22 個單元、40 堂互動微課程、28 套動態視覺化教具**，並支援 **GitHub Private Gist 跨平台雲端同步**與 **啟動自動熱更新（`data/` + `static/`）**。

---

## 核心特色

- **Amber Study 深／淺琥珀書房雙主題**：同步切換 Windows / macOS 原生標題列深淺色與程式碼語法配色。
- **22 大單元（C++ 12 章 + CPE 10 章）循序教學**：
  - **40 堂互動微課程**：觀念圖解 → 快問快答 → 語法填空積木 → 程式追蹤 → 即時 C++ 微實作。
  - **103 題實戰題組**：支援搜尋、單元與 CPE 系列（`CPE26F` / `CPE26D` / `CPE26H`）篩選。
- **28 套互動視覺化實驗室**：涵蓋基礎型別、迴圈因數、`<iomanip>`、`bitset`、字串處理、指標信箱門牌與算術、傳值/參考/指標記憶體、`vector` 容量變化、高精度加法、Cantor 展開，以及 CPE 專屬的遞迴、Queue、踩地雷、環狀紙帶、LIS、貪婪、折半枚舉、Dijkstra、四元樹、0/1 背包 DP、排容原理、回溯搜尋、擴展歐幾里得與 Digit DP。
- **離線多編譯器 Online Judge**：Windows 自動偵測 `g++` 與 `MSVC cl.exe`（`140401A` 自動切換 MSVC）；macOS 自動使用 `clang++` / `g++`，精準判別 AC / PE / WA / CE / RE / TLE。
- **全自動熱更新（`data/` + `static/`）**：每次啟動於背景自動比對 GitHub `main` 分支（ETag + LF 正規化 SHA-256），離線優先、原子性快取，新題目、新單元、UI 修正與動畫教具免重裝即可生效。
- **跨平台雲端同步（GitHub Private Gist）**：每位使用者使用自己的 GitHub Token（僅需 `gist` 權限），進度與程式碼獨立備份於個人私密 Gist（`amber-cpp-learning-progress.json`），支援 Windows ↔ Mac 雙向自動同步與時間戳記合併。
- **遊戲化學習**：XP 經驗值、等級稱號、連續學習天數、每日目標、錯題複習本，以及自由探索／循序解鎖模式切換。
- **BYOK Google Gemini AI 助教與 CE 紅色高亮行號**：
  - 側邊抽屜式多輪對話（SSE 串流輸出、基礎 Markdown 渲染、中止生成與清空對話），切換題目／微實作自動隔離對話紀錄。
  - 自動擷取當前題目、測資、評測結果與**含 1-based 行號的程式碼**；編譯錯誤（`CE`）時編輯器自動以紅色高亮錯誤行（支援 `g++`、`clang++`、`MSVC cl.exe`），並提供一鍵「✨ 詢問 AI 編譯錯誤原因」按鈕（絕不自動呼叫 API）。
  - 預設 `gemini-3.5-flash-lite`（免費額度高、速度快），支援切換 `gemini-4-hydrogen`（強制低思考模式 `thinkingLevel: LOW`）與自訂模型；遇 HTTP `429` 限流自動降級重試。
  - **金鑰安全隔離**：API Key 僅存於本機獨立 `localStorage`，絕不寫入 `progress.json`、絕不上傳 GitHub Private Gist，也絕不包含在離線 `.json` 備份檔中。

---

## 學習路線圖（22 單元・103 題）

### Part 1：C++ 循序漸進實戰（Unit 0 ~ Unit 11，82 題）

| 單元 | 主題 | 對應實戰題數 |
|------|------|--------------|
| **Unit 0** | 零基礎啟程：骨架、型別、四則與除法商餘 | 4 題（`1312-B02A/B`、`P17`、`P04`） |
| **Unit 1** | 條件判斷、迴圈、因數分解與圖形輸出 | 9 題（`1312-B05`、`P10`、`P01`、`P15`、`P18`、`1312-B06A/B`、`1501-B06`、`1701-B08`） |
| **Unit 2** | 格式化輸出 `<iomanip>`、進位制、亂數與檔案 | 9 題（`P09`、`P13`、`P14`、`1312-B03A/B`、`P11`、`1312-B09`、`1312-B10`、`1501-B03`） |
| **Unit 3** | 字元 ASCII、`string` 與 `getline` 字串處理 | 13 題（`1312-B01`、`P02`、`P03`、`P05`–`P07`、`P12`、`P19`、`P20`、`1312-B07/B08`、`1701-B13`、`1701-B15`） |
| **Unit 4** | 自訂函式與函式多載（CPC13 前半） | 8 題（`130101A/B`、`130201A/B`、`130601A/B`、`1312-B04`、`1312-B11`） |
| **Unit 5** | 傳值、傳參考 `&`、指標 `*` 與回傳參考（CPC13 後半） | 8 題（`130301A/B`、`130401A/B`、`130501A/B`、`130701A/B`） |
| **Unit 6** | `vector` 動態陣列操作、範圍 for 與 `stringstream` | 9 題（`140101A/B`、`140102A/B`、`140201A/B`、`140202A/B`、`1501-B04`） |
| **Unit 7** | `vector` 排序搜尋與容量管理（CPC14 中段） | 8 題（`140301A/B`、`140302A/B`、`140401A/B`、`140402A/B`） |
| **Unit 8** | 指標走訪陣列與雙指標技巧（CPC14 後半） | 4 題（`140501A/B`、`140502A/B`） |
| **Unit 9** | STL 進階容器與綜合模擬 | 7 題（`P08`、`P16`、`1312-B12`–`B15`、`1601-B07`） |
| **Unit 10** | 高精度大數運算（字串直式加減與小數對齊） | 2 題（`1501-B10`、`1701-B18`） |
| **Unit 11** | 排列組合與階乘進位（Cantor 展開） | 1 題（`1601-B10`） |

### Part 2：CPE / UVa 經典演算法專區（Unit 12 ~ Unit 21，21 題）

| 單元 | 主題 | 對應題目 |
|------|------|----------|
| **Unit 12** | 基礎理論與 C++ 競賽起手式 | `CPE26D1`（Guard the Land） |
| **Unit 13** | 字串處理、遞迴記憶化與 STL 函式庫 | `CPE26F1`、`CPE26F2`、`CPE26F3`、`CPE26H1`（2 the 9s）、`CPE26H2`（Decode The Tape） |
| **Unit 14** | 窮舉假設檢定、`struct` 與網格模擬 | `CPE26D2`（Minesweeper）、`CPE26D3`（Brainfuck）、`CPE26H3`（Maze Traversal） |
| **Unit 15** | 貪婪演算法與二分搜尋 | `CPE26F4`、`CPE26D4`、`CPE26D5`（Containers / LIS） |
| **Unit 16** | 折半枚舉 Meet-in-the-Middle | `CPE26F5`（Sumsets） |
| **Unit 17** | Dijkstra 圖論最短路徑 | `CPE26F6`（Number Maze） |
| **Unit 18** | 四元樹分治法 Quadtrees | `CPE26D6`（Quadtrees） |
| **Unit 19** | 0/1 背包動態規劃與組合排容原理 | `CPE26F7`、`CPE26D7`、`CPE26H5`（Super Sale） |
| **Unit 20** | 回溯法與運算式搜尋（Backtracking & DFS） | `CPE26H4`（23 Out of 5） |
| **Unit 21** | 擴展歐幾里得與數位動態規劃（Digit DP + KMP） | `CPE26H6`（Euclid Problem）、`CPE26H7`（Count the Numbers） |

---

## 下載與安裝（Windows x64 / macOS Universal）

前往 [**GitHub Releases**](https://github.com/Weijie0418subact/CPP_learing_project/releases/latest) 下載對應系統版本：

### Windows x64
1. 下載 **`CPPLearningAcademy-Windows-x64.zip`** 並完整解壓縮（確保 `CPPLearningAcademy.exe`、`static/`、`data/` 位於同一目錄）。
2. 雙擊 **`CPPLearningAcademy.exe`** 即可啟動！
3. **環境需求**：Windows 10/11（內建 WebView2）、[.NET 10 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/10.0) 與本機 C++ 編譯器（MSYS2 `g++`；`140401A` 需 Visual Studio `MSVC cl.exe`）。

### macOS (Universal: Apple Silicon & Intel)
1. 若尚未安裝 C++ 編譯器，請先於終端機執行一次：
   ```bash
   xcode-select --install
   ```
2. 下載 **`CPPLearningAcademy-macOS.zip`** 解壓縮後雙擊 **`CPPLearningAcademy.app`**！
3. 若首次開啟出現「無法打開」或「無法驗證開發者」（Gatekeeper 隔離屬性），請在解壓資料夾執行：
   ```bash
   xattr -cr CPPLearningAcademy.app start_mac.command
   ```
   （或直接雙擊 `start_mac.command` 以瀏覽器模式啟動。）

> **macOS SSL 憑證備援**：`mac/mac_server.py` 會自動依序嘗試 `certifi.where()` → `/etc/ssl/cert.pem` → `/opt/homebrew/etc/openssl@3/cert.pem` → `/usr/local/etc/openssl@3/cert.pem`，並於必要時自動改用 macOS 內建 `/usr/bin/curl`（直接走系統鑰匙圈憑證）。

---

## 雲端同步與熱更新說明

- **GitHub Private Gist 雲端同步**：點擊左下角 **「☁️ 雲端同步／備份」**，產生僅勾選 `gist` 權限的 Token 貼上即可。Token 絕不會寫入備份 JSON（Windows 以 DPAPI 加密、macOS 以 `0600` 權限儲存於本機）。
- **離線 `.json` 匯出／匯入**：完整保留手動備份遷移功能。
- **熱更新範圍**：支援自動熱更新 `data/problems.json`、`data/curriculum.json` 與既有 9 個 `static/` 檔案（`index.html`、`style.css`、`logo.svg`、`js/*.js`）；若修改後端 `desktop/*.cs`、`mac/Main.swift`、`mac/mac_server.py` 或新增靜態檔名，才需發布新版安裝檔。

---

## 本地驗證與打包

```bash
node dev_server.mjs
pwsh ./scripts/package_release.ps1
./CPPLearningAcademy.exe --self-test selftest.log
```
