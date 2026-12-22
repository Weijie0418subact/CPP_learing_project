# Amber C++ Learning Academy（琥珀書房・C++ 循序漸進 72 題互動學院）

![Platform](https://img.shields.io/badge/Platform-Windows%20x64-d98a42?style=flat-square)
![Judge](https://img.shields.io/badge/Judge-C%2B%2B17%20(g%2B%2B%20%7C%20MSVC)-8fb37c?style=flat-square)
![Curriculum](https://img.shields.io/badge/Curriculum-10%20Units%20%7C%2018%20Lessons%20%7C%2072%20Problems-e4b25c?style=flat-square)
![Theme](https://img.shields.io/badge/Theme-Amber%20Study%20Dark%20%2F%20Light-221b17?style=flat-square)

參考 **Amber Study 琥珀書房** 雙主題設計與 `simpleCPPExamJudge` 全系列 **72 題題庫（360 組測資）**，打造的離線單機互動教學桌面軟體。從零基礎骨架、型別、條件與迴圈出發，先複習觀念、再練習語法積木與即時 C++ 微實作，最後循序累積並親手寫出全部 **72 題完整程式**！

---

## 核心特色

- **Amber Study 深／淺琥珀書房雙主題**：同步切換 Windows 原生標題列深淺色與程式碼語法配色。
- **10 大單元（Unit 0 ~ Unit 9）循序教學**：
  - **18 堂互動微課程**：觀念圖解 → 快問快答 → 語法填空積木 → 程式追蹤／重排 → **18 個即時 C++ 微實作實驗**。
  - **72 題單元實戰題組**：依概念分門別類收錄於各單元下方，點選即可進入三欄式 Online Judge 挑戰。
- **10 套互動視覺化實驗室**：`int`/`long long` 溢位與歐幾里得商餘、除盡因數、`<iomanip>` 格式化預覽、`bitset<8>`、0-based 字串 ASCII、HTML 標籤狀態機、傳值/傳參考/指標記憶體、`vector` 增刪操作、`size`/`capacity`（g++ 2× vs MSVC 1.5×）、雙指標反轉。
- **72 題搜尋＋單元篩選離線 Online Judge**：自動偵測 `g++` 與 `MSVC cl.exe`，支援 AC / PE / WA / CE / RE / TLE 評測，`140401A` 自動切換 MSVC。
- **遊戲化學習**：XP 經驗值、等級稱號、連續學習天數、每日目標、錯題複習本，以及自由探索／循序解鎖模式切換。

---

## 10 大單元路線圖（完整對應 72 題）

| 單元 | 主題 | 對應實戰題數 |
|------|------|--------------|
| **Unit 0** | 零基礎啟程：骨架、型別、四則與除法商餘 | 4 題（`1312-B02A/B`、`P17`、`P04`） |
| **Unit 1** | 條件判斷、迴圈與數學因數 | 7 題（`1312-B05`、`P10`、`P01`、`P15`、`P18`、`1312-B06A/B`） |
| **Unit 2** | 格式化輸出 `<iomanip>`、二進位、亂數與檔案 | 8 題（`P09`、`P13`、`P14`、`1312-B03A/B`、`P11`、`1312-B09`、`1312-B10`） |
| **Unit 3** | 字元 ASCII、`string` 與 `getline` 字串處理 | 11 題（`1312-B01`、`P02`、`P03`、`P05`–`P07`、`P12`、`P19`、`P20`、`1312-B07/B08`） |
| **Unit 4** | 自訂函式與函式多載（CPC13 前半） | 8 題（`130101A/B`、`130201A/B`、`130601A/B`、`1312-B04`、`1312-B11`） |
| **Unit 5** | 傳值、傳參考 `&`、指標 `*` 與回傳參考（CPC13 後半） | 8 題（`130301A/B`、`130401A/B`、`130501A/B`、`130701A/B`） |
| **Unit 6** | `vector` 動態陣列操作、範圍 for 與迭代器（CPC14 前半） | 8 題（`140101A/B`、`140102A/B`、`140201A/B`、`140202A/B`） |
| **Unit 7** | `vector` 排序搜尋與容量管理（CPC14 中段） | 8 題（`140301A/B`、`140302A/B`、`140401A/B`、`140402A/B`） |
| **Unit 8** | 指標走訪陣列與雙指標技巧（CPC14 後半） | 4 題（`140501A/B`、`140502A/B`） |
| **Unit 9** | STL 進階容器與綜合模擬（畢業篇） | 6 題（`P08`、`P16`、`1312-B12`–`B15`） |

---

## 下載與安裝（Windows x64）

前往 [**GitHub Releases**](https://github.com/Weijie0418subact/CPP_learing_project/releases/latest) 下載 **`CPPLearningAcademy-Windows-x64.zip`**：

1. 完整解壓縮壓縮檔（確保 `CPPLearningAcademy.exe`、`static/`、`data/` 位於同一目錄）。
2. 雙擊 **`CPPLearningAcademy.exe`** 即可啟動！
3. **環境需求**：Windows 10/11（內建 WebView2）、[.NET 10 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/10.0) 與本機 C++ 編譯器（MSYS2 `g++`；`140401A` 需 Visual Studio `MSVC cl.exe`）。

---

## 本地驗證與打包

```bash
node scripts/build_data.mjs
node dev_server.mjs
pwsh ./scripts/package_release.ps1
./CPPLearningAcademy.exe --self-test
```
