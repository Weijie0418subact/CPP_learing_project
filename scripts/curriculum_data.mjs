// 10 Progressive Units (Unit 0 ~ Unit 9): 18 interactive lessons + all 72 Boss problems.

export const PROBLEM_UNIT_MAP = {
  unit0: ["1312-B02A", "1312-B02B", "P17", "P04"],
  unit1: ["1312-B05", "P10", "P01", "P15", "P18", "1312-B06A", "1312-B06B"],
  unit2: ["P09", "P13", "P14", "1312-B03A", "1312-B03B", "P11", "1312-B09", "1312-B10"],
  unit3: ["1312-B01", "P02", "P03", "P05", "P06", "P07", "P12", "P19", "P20", "1312-B07", "1312-B08"],
  unit4: ["130101A", "130101B", "130201A", "130201B", "130601A", "130601B", "1312-B04", "1312-B11"],
  unit5: ["130301A", "130301B", "130401A", "130401B", "130501A", "130501B", "130701A", "130701B"],
  unit6: ["140101A", "140101B", "140102A", "140102B", "140201A", "140201B", "140202A", "140202B"],
  unit7: ["140301A", "140301B", "140302A", "140302B", "140401A", "140401B", "140402A", "140402B"],
  unit8: ["140501A", "140501B", "140502A", "140502B"],
  unit9: ["P08", "P16", "1312-B12", "1312-B13", "1312-B14", "1312-B15"]
};

export const UNITS = [
  {
    id: "unit0",
    index: 0,
    title: "零基礎啟程：骨架、型別、四則與除法商餘",
    subtitle: "從 #include <iostream>、cin/cout、long long 溢位到 C++ 取餘 vs 歐幾里得除法",
    badge: "UNIT 0・零基礎起手式",
    problem_ids: PROBLEM_UNIT_MAP.unit0,
    nodes: [
      {
        id: "u0_l1",
        type: "lesson",
        title: "0.1 程式骨架、型別與 cin/cout 輸出入",
        subtitle: "看懂 main()、int vs long long 溢位與 EOF 迴圈",
        xp: 40,
        est_min: 5,
        visualizer: "cppTypesViz",
        steps: [
          {
            type: "concept",
            title: "C++ 萬用骨架與資料型別",
            body:
              "所有 C++ 題目的結構都從 **`#include <iostream>`** 與 **`int main()`** 開始。\n" +
              "題庫幾乎每題都是 **EOF 多筆測資**：只要寫 `while (cin >> a >> b)` 就能自動讀到檔案結尾！\n" +
              "另外記住：**`int` 上限約 2.14 × 10⁹**，連乘或大數相加一定要用 **`long long`**。",
            visualizer: "cppTypesViz",
            code_example:
`#include <iostream>
using namespace std;

int main() {
    long long a, b;
    while (cin >> a >> b) {
        cout << a + b << "\\n";
    }
    return 0;
}`,
            key_points: [
              "cin >> x 成功時為 true，讀到檔案結尾 (EOF) 自動結束 while 迴圈。",
              "遇到連乘積（如 P04）或平方（如 1312-B10）務必宣告 long long 防溢位。",
              "換行優先用 \"\\n\"，速度遠快於 endl。"
            ]
          },
          {
            type: "quiz",
            prompt: "假設要讀入多筆整數 `x` 直到檔案結尾（沒有指定筆數也沒有結束符號），標準寫法是？",
            options: [
              "cin >> x;",
              "while (cin >> x) { ... }",
              "for (int i = 0; i < 100; i++) cin >> x;",
              "while (x != EOF) cin >> x;"
            ],
            answer: 1,
            explanation: "while (cin >> x) 會在每次成功讀入一個整數時進入迴圈，遇到 EOF 時自動停下。"
          },
          {
            type: "fill_blank",
            prompt: "補齊可安全計算大數乘積的 EOF 多筆測資程式：",
            template: "{{0}} a, b;\nwhile ({{1}}) {\n    cout << a * b << {{2}};\n}",
            blanks: ["long long", "cin >> a >> b", "\"\\n\""],
            choices: ["long long", "int", "cin >> a >> b", "cout << a", "\"\\n\"", "endl"]
          },
          {
            type: "mini_code",
            title: "微實作：EOF 兩數相加與相乘",
            prompt: "讀入多組整數 `a b` 直到 EOF（`|a|, |b| ≤ 10⁹`），每組輸出一行 `a+b a*b`（單一空白分隔）。",
            starter_code:
`#include <iostream>
using namespace std;

int main() {
    // TODO: 使用 long long 與 while (cin >> a >> b)
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

int main() {
    long long a, b;
    while (cin >> a >> b) {
        cout << a + b << " " << a * b << "\\n";
    }
    return 0;
}
`,
            testcases: [
              { input: "3 4\n100000 100000\n", output: "7 12\n200000 10000000000\n" },
              { input: "-5 6\n", output: "1 -30\n" }
            ]
          }
        ]
      },
      {
        id: "u0_l2",
        type: "lesson",
        title: "0.2 整數除法、取餘數 % 與歐幾里得除法",
        subtitle: "徹底搞懂 (-7) % 3 = -1 與數學非負餘數的差別",
        xp: 45,
        est_min: 6,
        visualizer: "cppTypesViz",
        steps: [
          {
            type: "concept",
            title: "C++ 截斷商餘 vs 數學歐幾里得商餘",
            body:
              "在 C++ 中，`/` 會向 0 截斷，`%` 會保留**被除數的正負號**：例如 `-7 / 3 == -2`、`-7 % 3 == -1`（對應題目 `1312-B02A`）。\n" +
              "但數學定義的**歐幾里得除法**要求餘數 `0 ≤ r < |b|`（對應題目 `1312-B02B`）！只要多一行修正就能輕鬆轉換。",
            code_example:
`long long q = a / b;
long long r = a % b;
if (r < 0) {
    if (b > 0) { r += b; q -= 1; }
    else       { r -= b; q += 1; }
}
// 驗證：q * b + r == a 且 0 <= r < |b|！`,
            key_points: [
              "語法除法 (1312-B02A)：直接輸出 a / b 與 a % b。",
              "數學除法 (1312-B02B)：若 r < 0，調整讓 r 落在 [0, |b|-1] 且保持 q*b+r == a。"
            ]
          },
          {
            type: "quiz",
            prompt: "在 C++ 中執行 `cout << (-7) / 3 << \" \" << (-7) % 3;` 會印出什麼？",
            options: ["-3 2", "-2 -1", "-2 1", "-3 -1"],
            answer: 1,
            explanation: "C++ 除法向 0 截斷：(-2)*3 + (-1) == -7，所以輸出 -2 -1。"
          },
          {
            type: "trace",
            prompt: "若要用數學歐幾里得除法表示 `-7` 除以 `3`（要求 `0 ≤ r < 3`），正確的商與餘數為何？",
            code: "a = -7, b = 3; // a = q * b + r, 0 <= r < 3",
            options: ["q = -2, r = -1", "q = -3, r = 2", "q = -2, r = 1", "q = -3, r = 1"],
            answer: 1,
            explanation: "(-3) × 3 + 2 = -9 + 2 = -7，且 0 ≤ 2 < 3！"
          },
          {
            type: "mini_code",
            title: "微實作：哨兵值連乘積",
            prompt: "讀入若干正整數，遇到 `0` 時停下並輸出之前所有非零整數的連乘積（用 `long long` 儲存）。",
            starter_code:
`#include <iostream>
using namespace std;

int main() {
    long long x, prod = 1;
    // TODO: 讀入直到 x == 0，累乘後輸出 prod
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

int main() {
    long long x, prod = 1;
    while (cin >> x && x != 0) {
        prod *= x;
    }
    cout << prod << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "2 3 4 0\n", output: "24\n" },
              { input: "10000 10000 2 0\n", output: "200000000\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit1",
    index: 1,
    title: "條件判斷、迴圈與數學因數",
    subtitle: "if/else、switch、for/while 極值追蹤與除盡因數（蒸九而盡 / 除二務盡 / 最大奇因數）",
    badge: "UNIT 1・流程控制",
    problem_ids: PROBLEM_UNIT_MAP.unit1,
    nodes: [
      {
        id: "u1_l1",
        type: "lesson",
        title: "1.1 if/else、switch 與區域變數初始化",
        subtitle: "分數等第、面積比較與極值初始化陷阱",
        xp: 45,
        est_min: 5,
        steps: [
          {
            type: "concept",
            title: "switch 整數區間技巧與極值初始化",
            body:
              "想判斷成績等第（`1312-B05`）時，把分數除以 10（`score / 10`）就能用 **`switch`** 寫出超乾淨的 `case 10: case 9:`！\n" +
              "找一串數字的最大／最小值（`P18`）時，**千萬不要把 `minVal` 設成 `0` 或 `maxVal` 設成 `0`**，請用**第一筆資料**當初值！",
            code_example:
`switch (score / 10) {
    case 10:
    case 9:  grade = 'A'; break;
    case 8:  grade = 'B'; break;
    case 7:  grade = 'C'; break;
    case 6:  grade = 'D'; break;
    default: grade = 'F'; break;
}`,
            key_points: [
              "每個 case 結束務必加上 break;，否則會 fall-through 繼續往下執行！",
              "區域變數 int sum = 0; 一定要初始化，不然裡面是垃圾值。"
            ]
          },
          {
            type: "quiz",
            prompt: "如果 `switch (score / 10)` 的 `case 9:` 忘記寫 `break;`，當 `score = 95` 時會發生什麼事？",
            options: ["輸出 A", "繼續執行 case 8 的程式碼變成 B", "編譯錯誤", "跳過 default"],
            answer: 1,
            explanation: "switch 會從命中的 case 一路往下執行直到遇到 break 或大括號結尾（稱為 fall-through）。"
          },
          {
            type: "fill_blank",
            prompt: "補齊正確計算 `n` 個整數（可能全為負數）最大值的寫法：",
            template: "int x; cin >> x;\nint mx = {{0}};\nfor (int i = 1; i < n; i++) {\n    cin >> x;\n    if (x > mx) {{1}};\n}",
            blanks: ["x", "mx = x"],
            choices: ["x", "0", "mx = x", "x = mx"]
          },
          {
            type: "mini_code",
            title: "微實作：分數等第分類",
            prompt: "讀入整數分數 `s`（0~100），使用 `switch (s / 10)` 輸出等第：`90-100` → `A`、`80-89` → `B`、`70-79` → `C`、`60-69` → `D`、其餘 → `F`。",
            starter_code:
`#include <iostream>
using namespace std;

int main() {
    int s;
    cin >> s;
    // TODO: 使用 switch (s / 10)
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

int main() {
    int s;
    cin >> s;
    switch (s / 10) {
        case 10:
        case 9: cout << "A\\n"; break;
        case 8: cout << "B\\n"; break;
        case 7: cout << "C\\n"; break;
        case 6: cout << "D\\n"; break;
        default: cout << "F\\n"; break;
    }
    return 0;
}
`,
            testcases: [
              { input: "100\n", output: "A\n" },
              { input: "83\n", output: "B\n" },
              { input: "59\n", output: "F\n" }
            ]
          }
        ]
      },
      {
        id: "u1_l2",
        type: "lesson",
        title: "1.2 while 除盡因數與最大奇因數",
        subtitle: "用互動動畫看懂 n /= 2 與 n /= 9 的迴圈技巧",
        xp: 50,
        est_min: 6,
        visualizer: "loopFactorViz",
        steps: [
          {
            type: "concept",
            title: "除盡因數模板（P01 / 1312-B06A / 1312-B06B）",
            body:
              "題庫裡有三題共用完全一樣的核心寫法：\n" +
              "`while (n % d == 0) { n /= d; }`\n" +
              "當 `d = 2` 時，最後剩下的 `n` 就是**最大奇因數**（`P01`）！當 `d = 9` 時就是**蒸九而盡**（`1312-B06A`）！\n" +
              "記得要先特判 `if (n == 0)`，否則 `0 % d == 0` 會變成**無窮迴圈 TLE**！",
            visualizer: "loopFactorViz",
            code_example:
`if (n != 0) {
    while (n % d == 0) {
        n /= d;
    }
}`,
            key_points: [
              "一定要先檢查 n != 0，避免 0 % d == 0 無限迴圈！",
              "列舉因數（P15）時用 for (int i = 3; i <= n; i++) if (n % i == 0)。"
            ]
          },
          {
            type: "quiz",
            prompt: "若直接執行 `int n = 0; while (n % 2 == 0) n /= 2;` 會發生什麼事？",
            options: ["輸出 0", "輸出 1", "無窮迴圈 (TLE)", "編譯錯誤"],
            answer: 2,
            explanation: "0 % 2 永遠等於 0，且 0 / 2 還是 0，迴圈永遠不會停止！"
          },
          {
            type: "mini_code",
            title: "微實作：求最大奇因數",
            prompt: "讀入一個正整數 `n`，反覆除以 2 直到變成奇數後輸出。",
            starter_code:
`#include <iostream>
using namespace std;

int main() {
    long long n;
    cin >> n;
    // TODO: 除盡所有因數 2
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

int main() {
    long long n;
    cin >> n;
    while (n > 0 && n % 2 == 0) n /= 2;
    cout << n << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "24\n", output: "3\n" },
              { input: "64\n", output: "1\n" },
              { input: "15\n", output: "15\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit2",
    index: 2,
    title: "格式化輸出、二進位、亂數與檔案",
    subtitle: "<iomanip> 小數/寬度/進位、bitset 二進位、srand/rand 亂數與 ofstream 寫檔",
    badge: "UNIT 2・標準輸出與工具",
    problem_ids: PROBLEM_UNIT_MAP.unit2,
    nodes: [
      {
        id: "u2_l1",
        type: "lesson",
        title: "2.1 <iomanip> 精準控制小數、寬度與 16 進位",
        subtitle: "即時預覽 fixed、setprecision、setw、setfill 與 hex",
        xp: 50,
        est_min: 6,
        visualizer: "formatPreviewViz",
        steps: [
          {
            type: "concept",
            title: "格式化輸出三大常用組合",
            body:
              "在 `P09`（成績對齊）、`P13`（級數小數）與 `P14`（16 進位乘法表）中都會用到 **`#include <iomanip>`**。\n" +
              "拖動下方數值與選項，立刻看到 `cout` 輸出的精確變化！",
            visualizer: "formatPreviewViz",
            code_example:
`#include <iomanip>
// 1. 固定小數點後兩位
cout << fixed << setprecision(2) << 3.1 << "\\n";        // 3.10
// 2. 寬度補零（setw 只對下一個輸出有效！）
cout << setfill('0') << setw(4) << 7 << "\\n";          // 0007
// 3. 16 進位大寫（hex 是永久狀態，記得切回 dec）
cout << uppercase << hex << 255 << dec << "\\n";        // FF`,
            key_points: [
              "setw(n) 只對緊接著的下一個輸出項有效。",
              "hex 與 uppercase 會一直維持，下次印十進位前要寫 dec。"
            ]
          },
          {
            type: "quiz",
            prompt: "以下哪行輸出結果是 `0042`？",
            options: [
              "cout << setw(4) << 42;",
              "cout << setfill('0') << setw(4) << 42;",
              "cout << fixed << setprecision(4) << 42;",
              "cout << hex << setw(4) << 42;"
            ],
            answer: 1,
            explanation: "setfill('0') 設定補零字元，setw(4) 指定寬度為 4，因此輸出 0042。"
          },
          {
            type: "mini_code",
            title: "微實作：固定小數後三位輸出",
            prompt: "讀入兩個整數 `a b`，輸出 `(double)a / b` 四捨五入至小數點後 3 位。",
            starter_code:
`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    // TODO: 使用 fixed 與 setprecision(3)
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << fixed << setprecision(3) << ((double)a / b) << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "1 3\n", output: "0.333\n" },
              { input: "5 2\n", output: "2.500\n" }
            ]
          }
        ]
      },
      {
        id: "u2_l2",
        type: "lesson",
        title: "2.2 二進位 bitset、亂數 rand 與檔案輸出 ofstream",
        subtitle: "用位元面板看懂 8-bit 展開與其他實用標頭檔",
        xp: 50,
        est_min: 6,
        visualizer: "bitsetViz",
        steps: [
          {
            type: "concept",
            title: "bitset<8>、srand/rand 與 ofstream",
            body:
              "- **二進位**（`1312-B03A`/`B03B`）：`#include <bitset>` 一行 `cout << bitset<8>(n)` 直接印出 8 位二進位！\n" +
              "- **亂數**（`P11`/`1312-B09`）：`#include <cstdlib>`，先 `srand(seed)` 再呼叫 `rand() % n`。\n" +
              "- **檔案輸出**（`1312-B10`）：`#include <fstream>`，宣告 `ofstream fout(\"square.txt\");` 即可像 `cout` 一樣寫檔。",
            visualizer: "bitsetViz",
            code_example:
`#include <bitset>
cout << bitset<8>(13) << "\\n"; // 00001101

#include <cstdlib>
srand(seed);
int r = rand() % 6; // 0 ~ 5

#include <fstream>
ofstream fout("square.txt");
fout << x * x << "\\n";`,
            key_points: [
              "bitset<8>(x) 的長度必須是編譯期常數。",
              "不同 OS 的 rand() 序列不同，題庫 P11 / 1312-B09 以 Windows g++ 標準庫為準。"
            ]
          },
          {
            type: "quiz",
            prompt: "執行 `cout << bitset<8>(10);` 會輸出什麼？",
            options: ["1010", "00001010", "00001100", "10100000"],
            answer: 1,
            explanation: "10 = 8 + 2 = 1010₂，bitset<8> 會自動在左側補齊 0 到 8 位：00001010。"
          },
          {
            type: "mini_code",
            title: "微實作：十進位轉 8 位元二進位",
            prompt: "讀入一個 0~255 的整數 `n`，輸出對應的 8 位元二進位字串。",
            starter_code:
`#include <iostream>
#include <bitset>
using namespace std;

int main() {
    int n;
    cin >> n;
    // TODO: 使用 bitset<8>
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <bitset>
using namespace std;

int main() {
    int n;
    cin >> n;
    cout << bitset<8>(n) << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "0\n", output: "00000000\n" },
              { input: "13\n", output: "00001101\n" },
              { input: "255\n", output: "11111111\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit3",
    index: 3,
    title: "字元 ASCII、string 與 getline 字串處理",
    subtitle: "涵蓋 11 道字串題：ASCII、toupper、getline、標籤狀態機、find 與 reverse 回文",
    badge: "UNIT 3・字串實戰大滿貫",
    problem_ids: PROBLEM_UNIT_MAP.unit3,
    nodes: [
      {
        id: "u3_l1",
        type: "lesson",
        title: "3.1 0-based 字串索引、ASCII 與 <cctype>",
        subtitle: "點開字元格子看內碼、大小寫轉換與字元分類",
        xp: 55,
        est_min: 6,
        visualizer: "arrayIndexViz",
        steps: [
          {
            type: "concept",
            title: "ASCII 與 <cctype> 字元判斷神器",
            body:
              "在 C++ 中每個 `char` 本質上都是一個小整數（ASCII 編碼：`'A'=65`、`'a'=97`、`'0'=48`）。\n" +
              "引入 **`#include <cctype>`** 即可使用 `isalpha(c)`、`isdigit(c)`、`toupper(c)`、`tolower(c)`，輕鬆解開 `1312-B01`、`P05`、`P12`！",
            visualizer: "arrayIndexViz",
            code_example:
`#include <cctype>
string s;
getline(cin, s); // 含空白整行讀取！
for (char &c : s) {
    c = (char)toupper((unsigned char)c);
}`,
            key_points: [
              "字串包含空白時一定要用 getline(cin, s) 而非 cin >> s。",
              "把 char 轉為 int 印出：(int)ch 即可看到 ASCII 內碼 (1312-B01)。"
            ]
          },
          {
            type: "quiz",
            prompt: "已知 `'A'` 的 ASCII 碼是 65，請問 `(int)'D'` 是多少？",
            options: ["67", "68", "69", "100"],
            answer: 1,
            explanation: "'A'=65, 'B'=66, 'C'=67, 'D'=68；小寫 'a' 才是 97。"
          },
          {
            type: "mini_code",
            title: "微實作：整行字串轉大寫",
            prompt: "用 `getline` 讀入一整行文字（含空白與標點），將所有小寫英文字母轉成大寫後輸出。",
            starter_code:
`#include <iostream>
#include <string>
#include <cctype>
using namespace std;

int main() {
    string s;
    getline(cin, s);
    // TODO: 將 s 中小寫字母轉為大寫
    cout << s << "\\n";
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <string>
#include <cctype>
using namespace std;

int main() {
    string s;
    getline(cin, s);
    for (char &c : s) {
        c = (char)toupper((unsigned char)c);
    }
    cout << s << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "Hello, C++ World!\n", output: "HELLO, C++ WORLD!\n" },
              { input: "abc123xyz\n", output: "ABC123XYZ\n" }
            ]
          }
        ]
      },
      {
        id: "u3_l2",
        type: "lesson",
        title: "3.2 字串進階：狀態機、reverse 與 find_first_of",
        subtitle: "一次掌握移除 HTML 標籤、Email 擷取、回文判斷與找數字",
        xp: 55,
        est_min: 7,
        visualizer: "stringOpsViz",
        steps: [
          {
            type: "concept",
            title: "字串三大高頻招式互動演示",
            body:
              "這張卡片涵蓋了 `P06`、`P07`、`P20`、`1312-B08` 四題的核心技巧：\n" +
              "1. **狀態旗標** `bool inTag`：遇 `<` 開啟、遇 `>` 關閉，不在標籤內才輸出。\n" +
              "2. **反轉回文**：`string r = s; reverse(r.begin(), r.end());`\n" +
              "3. **搜尋字元**：`s.find('@')` 或 `s.find_first_of(\"0123456789\")`。",
            visualizer: "stringOpsViz",
            code_example:
`// 1. 回文判斷 (P20)
string r = s;
reverse(r.begin(), r.end());
bool isPal = (s == r);

// 2. 找第一個數字字元 (1312-B08)
size_t pos = s.find_first_of("0123456789");
if (pos != string::npos) cout << s[pos] << "\\n";`,
            key_points: [
              "find / find_first_of 找不到時會回傳 string::npos。",
              "substr(0, pos) 可擷取開頭到 '@' 之前的帳號 (P07)。"
            ]
          },
          {
            type: "quiz",
            prompt: "使用 `size_t pos = s.find('@');` 搜尋字串時，如果找不到 `'@'` 會回傳什麼？",
            options: ["-1 (int)", "0", "string::npos", "s.size()"],
            answer: 2,
            explanation: "find 系列函式找不到目標時一律回傳常數 string::npos。"
          },
          {
            type: "mini_code",
            title: "微實作：回文判斷",
            prompt: "讀入一個字串 `s`，若為回文輸出 `YES`，否則輸出 `NO`。",
            starter_code:
`#include <iostream>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    string s;
    cin >> s;
    // TODO: 複製 s 並使用 reverse 判斷是否相等
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    string s;
    cin >> s;
    string r = s;
    reverse(r.begin(), r.end());
    cout << (s == r ? "YES" : "NO") << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "level\n", output: "YES\n" },
              { input: "amber\n", output: "NO\n" },
              { input: "a\n", output: "YES\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit4",
    index: 4,
    title: "自訂函式與函式多載（CPC13 前半）",
    subtitle: "模組化思考、回傳值、同名多載 (Overloading)、階乘與質數函式",
    badge: "UNIT 4・CPC13 函式基礎",
    problem_ids: PROBLEM_UNIT_MAP.unit4,
    nodes: [
      {
        id: "u4_l1",
        type: "lesson",
        title: "4.1 自訂函式與函式多載 Overloading",
        subtitle: "寫出 cube()、rectArea() 與同名不同型別的 add()",
        xp: 55,
        est_min: 6,
        steps: [
          {
            type: "concept",
            title: "把邏輯拆成函式 & 同名多載",
            body:
              "自訂函式包含：**回傳型別、函式名稱、參數清單**。C++ 允許**同名但參數型別或個數不同**的函式同時存在，稱為**函式多載（Function Overloading）**（`130201A`/`B`）！",
            code_example:
`int add(int a, int b) { return a + b; }
double add(double a, double b) { return a + b; }

long long cube(long long x) { return x * x * x; }`,
            key_points: [
              "只有回傳型別不同不能構成多載，必須參數型別或數量不同。",
              "階乘與立方成長極快，回傳型別優先用 long long。"
            ]
          },
          {
            type: "quiz",
            prompt: "以下哪一組宣告構成合法的 C++ 函式多載？",
            options: [
              "int f(int x); 和 double f(int x);",
              "int f(int x); 和 double f(double x);",
              "int f(int a); 和 int f(int b);",
              "void f(); 和 int f();"
            ],
            answer: 1,
            explanation: "多載必須以「參數清單（型別或個數）」區分，不能只改回傳型別或參數名稱。"
          },
          {
            type: "mini_code",
            title: "微實作：撰寫立方函式 cube()",
            prompt: "完成 `long long cube(long long x)` 函式，讀入整數 `n` 並輸出它的立方。",
            starter_code:
`#include <iostream>
using namespace std;

long long cube(long long x) {
    // TODO: 回傳 x 的三次方
    return 0;
}

int main() {
    long long n;
    cin >> n;
    cout << cube(n) << "\\n";
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

long long cube(long long x) {
    return x * x * x;
}

int main() {
    long long n;
    cin >> n;
    cout << cube(n) << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "3\n", output: "27\n" },
              { input: "-5\n", output: "-125\n" },
              { input: "1000\n", output: "1000000000\n" }
            ]
          }
        ]
      },
      {
        id: "u4_l2",
        type: "lesson",
        title: "4.2 階乘計算與質數判定函式",
        subtitle: "用 O(√n) isPrime() 優雅解開前 N 個質數 (1312-B11)",
        xp: 55,
        est_min: 6,
        steps: [
          {
            type: "concept",
            title: "isPrime(n) 只需要檢查到 √n！",
            body:
              "若 `n` 有因數且不是質數，必有一個因數 `≤ √n`。寫成 **`i * i <= n`** 既快又不用擔心浮點數誤差！",
            code_example:
`bool isPrime(int n) {
    if (n < 2) return false;
    for (int i = 2; i * i <= n; i++) {
        if (n % i == 0) return false;
    }
    return true;
}`,
            key_points: [
              "記得特判 n < 2（0 和 1 都不是質數！）。",
              "寫 i * i <= n 比 sqrt(n) 更精準且不需 <cmath>。"
            ]
          },
          {
            type: "quiz",
            prompt: "以下關於質數判定函式的敘述何者正確？",
            options: [
              "1 是最小的質數",
              "只需要檢查到 i * i <= n 即可",
              "2 不是質數",
              "迴圈應從 i = 1 開始"
            ],
            answer: 1,
            explanation: "1 不是質數、2 是最小質數；若 n 可分解成 a×b，必有 min(a,b) ≤ √n。"
          },
          {
            type: "mini_code",
            title: "微實作：判斷是否為質數",
            prompt: "讀入整數 `n`，若為質數輸出 `PRIME`，否則輸出 `NOT`。",
            starter_code:
`#include <iostream>
using namespace std;

bool isPrime(int n) {
    // TODO: 完成 O(sqrt(n)) 質數判定
    return false;
}

int main() {
    int n;
    cin >> n;
    cout << (isPrime(n) ? "PRIME" : "NOT") << "\\n";
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

bool isPrime(int n) {
    if (n < 2) return false;
    for (int i = 2; i * i <= n; i++) {
        if (n % i == 0) return false;
    }
    return true;
}

int main() {
    int n;
    cin >> n;
    cout << (isPrime(n) ? "PRIME" : "NOT") << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "1\n", output: "NOT\n" },
              { input: "2\n", output: "PRIME\n" },
              { input: "97\n", output: "PRIME\n" },
              { input: "99\n", output: "NOT\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit5",
    index: 5,
    title: "傳值、傳參考 &、指標 * 與回傳參考（CPC13 後半）",
    subtitle: "用並排記憶體動畫一次搞懂 CPC13 最核心的三種參數傳遞機制",
    badge: "UNIT 5・CPC13 傳情銘心",
    problem_ids: PROBLEM_UNIT_MAP.unit5,
    nodes: [
      {
        id: "u5_l1",
        type: "lesson",
        title: "5.1 傳值 vs 傳參考 (&) vs 指標 (*)",
        subtitle: "徹底分清無效交換、正宗交換與指標交換",
        xp: 60,
        est_min: 7,
        visualizer: "passByRefViz",
        steps: [
          {
            type: "concept",
            title: "三種參數傳遞方式一目了然",
            body:
              "這張圖正是 `130301`（傳值無效）、`130401`（傳參考正宗交換）與 `130501`（指標交換）的靈魂！點擊播放觀察記憶體位址差異：",
            visualizer: "passByRefViz",
            code_example:
`void badSwap(int a, int b)   { int t = a; a = b; b = t; }   // 影本，無效！
void refSwap(int& a, int& b) { int t = a; a = b; b = t; }   // 別名，有效！
void ptrSwap(int* a, int* b) { int t = *a; *a = *b; *b = t; } // 傳址 &x，有效！`,
            key_points: [
              "呼叫 ptrSwap 時必須傳入記憶體位址：ptrSwap(&x, &y)。",
              "呼叫 refSwap 時直接傳變數即可：refSwap(x, y)。"
            ]
          },
          {
            type: "quiz",
            prompt: "已有函式 `void doublePtr(int* p) { *p *= 2; }` 與 `int x = 5;`，正確的呼叫方式是？",
            options: ["doublePtr(x);", "doublePtr(&x);", "doublePtr(*x);", "doublePtr(int* x);"],
            answer: 1,
            explanation: "指標參數接收的是記憶體位址，所以要用取址運算子 &x！"
          },
          {
            type: "mini_code",
            title: "微實作：指標交換 ptrSwap",
            prompt: "完成 `void ptrSwap(int* a, int* b)`，讀入 `x y` 後呼叫 `ptrSwap(&x, &y)` 並輸出交換結果。",
            starter_code:
`#include <iostream>
using namespace std;

void ptrSwap(int* a, int* b) {
    // TODO: 透過指標解參考 *a, *b 交換數值
}

int main() {
    int x, y;
    cin >> x >> y;
    ptrSwap(&x, &y);
    cout << x << " " << y << "\\n";
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

void ptrSwap(int* a, int* b) {
    int t = *a;
    *a = *b;
    *b = t;
}

int main() {
    int x, y;
    cin >> x >> y;
    ptrSwap(&x, &y);
    cout << x << " " << y << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "10 25\n", output: "25 10\n" },
              { input: "-3 8\n", output: "8 -3\n" }
            ]
          }
        ]
      },
      {
        id: "u5_l2",
        type: "lesson",
        title: "5.2 回傳參考 int&（大者加倍與陣列別名）",
        subtitle: "把函式呼叫放到等號左邊直接修改原本變數！",
        xp: 60,
        est_min: 6,
        steps: [
          {
            type: "concept",
            title: "當函式回傳的是「別名」而非「複本」",
            body:
              "在 `130701A`（大者加倍）與 `130701B`（陣列別名）中，函式回傳型別是 **`int&`**：\n" +
              "`int& getMax(int& a, int& b) { return (a >= b) ? a : b; }`\n" +
              "因此你可以直接寫 **`getMax(x, y) *= 2;`**，把較大的那個變數直接加倍！",
            code_example:
`int& getMax(int& a, int& b) {
    return (a >= b) ? a : b;
}
// 使用方式：
getMax(x, y) *= 2;`,
            key_points: [
              "絕對不要回傳函式內部「區域變數」的參考（函式結束就銷毀了）。",
              "參數也必須是參考 int& a, int& b，才能把呼叫端變數的參考回傳出去。"
            ]
          },
          {
            type: "quiz",
            prompt: "執行 `int x = 3, y = 7; getMax(x, y) *= 2; cout << x << \" \" << y;` 會輸出？",
            options: ["3 7", "6 7", "3 14", "6 14"],
            answer: 2,
            explanation: "getMax(x, y) 回傳的是 y 的參考（別名），因此 *= 2 會直接把 y 改成 14！"
          },
          {
            type: "mini_code",
            title: "微實作：大者加倍",
            prompt: "完成 `int& getMax(int& a, int& b)`，讀入 `x y`，呼叫 `getMax(x, y) *= 2;` 後輸出 `x y`。",
            starter_code:
`#include <iostream>
using namespace std;

int& getMax(int& a, int& b) {
    // TODO: 回傳較大者的參考
    return a;
}

int main() {
    int x, y;
    cin >> x >> y;
    getMax(x, y) *= 2;
    cout << x << " " << y << "\\n";
    return 0;
}
`,
            reference_code:
`#include <iostream>
using namespace std;

int& getMax(int& a, int& b) {
    return (a >= b) ? a : b;
}

int main() {
    int x, y;
    cin >> x >> y;
    getMax(x, y) *= 2;
    cout << x << " " << y << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "3 7\n", output: "3 14\n" },
              { input: "9 4\n", output: "18 4\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit6",
    index: 6,
    title: "vector 動態陣列操作、範圍 for 與迭代器（CPC14 前半）",
    subtitle: "掌握 push_back / pop_back / insert / erase / range-for / rbegin 逆印",
    badge: "UNIT 6・CPC14 向量容器",
    problem_ids: PROBLEM_UNIT_MAP.unit6,
    nodes: [
      {
        id: "u6_l1",
        type: "lesson",
        title: "6.1 vector 增刪改查：push_back / insert / erase",
        subtitle: "動手操作動態陣列觀察元素如何插入與位移",
        xp: 60,
        est_min: 7,
        visualizer: "vectorOpsViz",
        steps: [
          {
            type: "concept",
            title: "vector<int> 核心操作互動實驗室",
            body:
              "試著點擊下方按鈕操作 `push_back`、`pop_back`、`insert`、`erase`，觀察 `vector` 長度與元素的即時變化！",
            visualizer: "vectorOpsViz",
            code_example:
`vector<int> v = {10, 20, 30};
v.push_back(40);                  // {10, 20, 30, 40}
v.insert(v.begin() + 1, 99);      // {10, 99, 20, 30, 40}
v.erase(v.begin() + 2);           // {10, 99, 30, 40}
v.pop_back();                     // {10, 99, 30}`,
            key_points: [
              "insert 與 erase 的位置必須是「迭代器」，例如 v.begin() + idx。",
              "pop_back() 回傳 void 且不檢查空容器，使用前可確認 !v.empty()。"
            ]
          },
          {
            type: "quiz",
            prompt: "對 `vector<int> v = {1, 2, 3, 4};` 執行 `v.erase(v.begin() + 1);` 後，v 會變成？",
            options: ["{2, 3, 4}", "{1, 3, 4}", "{1, 2, 4}", "{1, 2, 3}"],
            answer: 1,
            explanation: "v.begin() + 1 指向索引 1 的元素 2，刪除後剩下 {1, 3, 4}。"
          },
          {
            type: "mini_code",
            title: "微實作：首尾相加",
            prompt: "讀入 `n` 與 `n` 個整數存入 `vector<int> v`，輸出 `v.front() + v.back()`。",
            starter_code:
`#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    // TODO: 讀入並輸出首尾相加
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    cout << v.front() + v.back() << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "4\n10 20 30 5\n", output: "15\n" },
              { input: "1\n7\n", output: "14\n" }
            ]
          }
        ]
      },
      {
        id: "u6_l2",
        type: "lesson",
        title: "6.2 範圍 for (auto& x) 與反向迭代器 rbegin/rend",
        subtitle: "優雅寫出加分調整 (140201A) 與迭代逆印 (140202A)",
        xp: 60,
        est_min: 6,
        steps: [
          {
            type: "concept",
            title: "range-for 想改值記得加 &",
            body:
              "- `for (int x : v)` → `x` 是影本，改了不會影響 `v`。\n" +
              "- `for (int& x : v)` → `x` 是參考，**可以直接改寫 `v` 內的元素**！\n" +
              "- **反向迭代器**：`for (auto it = v.rbegin(); it != v.rend(); ++it)` 由尾到頭優雅走訪。",
            code_example:
`for (int& x : v) {
    if (x % 2 == 0) x *= 2; // 偶數加倍！
}
for (auto it = v.rbegin(); it != v.rend(); ++it) {
    cout << *it << " ";
}`,
            key_points: [
              "反向迭代器一樣使用 ++it（往前一格），不是 --it！",
              "要修改元素內容時，範圍 for 務必寫 for (auto& x : v)。"
            ]
          },
          {
            type: "quiz",
            prompt: "以下哪個寫法能把 `vector<int> v` 的每個元素都加 5？",
            options: [
              "for (int x : v) x += 5;",
              "for (int& x : v) x += 5;",
              "for (const int& x : v) x += 5;",
              "for (auto x : v) x = x + 5;"
            ],
            answer: 1,
            explanation: "只有加上非 const 參考 int& x 才能直接修改 vector 內部元素！"
          },
          {
            type: "mini_code",
            title: "微實作：反向迭代器逆印",
            prompt: "讀入 `n` 與 `n` 個整數存入 `vector<int> v`，用 `rbegin()/rend()` 反向輸出（單一空白分隔，行尾無空白）。",
            starter_code:
`#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    // TODO: 使用 rbegin() 與 rend() 逆印
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    bool first = true;
    for (auto it = v.rbegin(); it != v.rend(); ++it) {
        if (!first) cout << " ";
        cout << *it;
        first = false;
    }
    cout << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "4\n1 2 3 4\n", output: "4 3 2 1\n" },
              { input: "1\n9\n", output: "9\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit7",
    index: 7,
    title: "vector 排序搜尋與容量管理（CPC14 中段）",
    subtitle: "sort、count、size vs capacity 倍增（g++ 2× vs MSVC 1.5×）、reserve 與 resize",
    badge: "UNIT 7・CPC14 容量與搜尋",
    problem_ids: PROBLEM_UNIT_MAP.unit7,
    nodes: [
      {
        id: "u7_l1",
        type: "lesson",
        title: "7.1 sort、去極總和與 count 計數",
        subtitle: "善用 <algorithm> 一行搞定統計、排序與目標計數",
        xp: 60,
        est_min: 6,
        steps: [
          {
            type: "concept",
            title: "sort() 與 count() 實戰組合",
            body:
              "排序後最小值就是 `v[0]`、最大值就是 `v[n-1]`！搭配 `std::count(v.begin(), v.end(), target)` 就能快速統計出現次數（`140302B`）。",
            code_example:
`sort(v.begin(), v.end());
// 去極總和 (140301B)：排除 v[0] 與 v[n-1]
long long sum = 0;
for (int i = 1; i < n - 1; i++) sum += v[i];
// 目標計數 (140302B)
int cnt = count(v.begin(), v.end(), target);`,
            key_points: [
              "sort() 與 count() 都位於 <algorithm>。",
              "若要去除最大值與最小值，排序後直接累加索引 1 .. n - 2！"
            ]
          },
          {
            type: "quiz",
            prompt: "排序好的 `vector<int> v` 長度為 `n ≥ 3`，想計算去掉最大與最小值後的總和，迴圈索引應為？",
            options: ["0 .. n-1", "1 .. n-1", "1 .. n-2", "0 .. n-2"],
            answer: 2,
            explanation: "排序後 v[0] 是最小、v[n-1] 是最大，所以累加 1 到 n-2 即可！"
          },
          {
            type: "mini_code",
            title: "微實作：目標計數",
            prompt: "讀入 `n`、目標 `t` 與 `n` 個整數，使用 `count()` 輸出 `t` 出現的次數。",
            starter_code:
`#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int n, t;
    cin >> n >> t;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    // TODO: 使用 count()
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int n, t;
    cin >> n >> t;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    cout << count(v.begin(), v.end(), t) << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "6 2\n1 2 3 2 2 5\n", output: "3\n" },
              { input: "3 9\n1 2 3\n", output: "0\n" }
            ]
          }
        ]
      },
      {
        id: "u7_l2",
        type: "lesson",
        title: "7.2 capacity / reserve / resize 與編譯器差異",
        subtitle: "看懂為什麼 140401A 在 g++ (2×) 與 MSVC (1.5×) 結果不同！",
        xp: 65,
        est_min: 7,
        visualizer: "vectorCapViz",
        steps: [
          {
            type: "concept",
            title: "size() vs capacity() 互動比較",
            body:
              "- **`size()`**：目前實際存有幾個元素。\n" +
              "- **`capacity()`**：底層記憶體最多能裝幾個（滿了會自動重新配置搬家：GCC/MinGW 約 **2 倍**，MSVC 約 **1.5 倍**！）。\n" +
              "- **`reserve(k)`**：只預留容量 `capacity`，不改 `size`。\n" +
              "- **`resize(k, val)`**：真的改變元素個數 `size`（多退少補）。",
            visualizer: "vectorCapViz",
            code_example:
`vector<int> a;
a.reserve(100); // size() == 0, capacity() >= 100
a.resize(5, 7); // size() == 5, 內容全為 7`,
            key_points: [
              "本題庫 140401A 以 MSVC (1.5×) 為準，在評測區打開時系統會自動幫你切換成 MSVC 編譯器！",
              "先 reserve(n) 可避免 push_back 過程反覆重新配置記憶體。"
            ]
          },
          {
            type: "quiz",
            prompt: "對一個空的 `vector<int> v;` 呼叫 `v.reserve(50);` 後，`v.size()` 與 `v.capacity()` 分別為何？",
            options: ["size=50, capacity=50", "size=0, capacity>=50", "size=50, capacity=0", "size=0, capacity=0"],
            answer: 1,
            explanation: "reserve 只預先配置容量，不會新增任何元素，所以 size 仍是 0！"
          },
          {
            type: "mini_code",
            title: "微實作：resize 多退少補",
            prompt: "讀入 `n` 與 `n` 個整數，再讀入新長度 `m`，呼叫 `v.resize(m, 0)` 後印出全部 `m` 個元素（空白分隔）。",
            starter_code:
`#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n, m;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    cin >> m;
    // TODO: v.resize(m, 0) 並輸出
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n, m;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    cin >> m;
    v.resize(m, 0);
    for (int i = 0; i < m; i++) {
        cout << v[i] << (i + 1 == m ? "\\n" : " ");
    }
    return 0;
}
`,
            testcases: [
              { input: "3\n1 2 3\n5\n", output: "1 2 3 0 0\n" },
              { input: "4\n10 20 30 40\n2\n", output: "10 20\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit8",
    index: 8,
    title: "指標走訪陣列與雙指標技巧（CPC14 後半）",
    subtitle: "親手操作 p++ / p-- 與左 l 右 r 雙指標區間加總與反轉",
    badge: "UNIT 8・指標與雙指標",
    problem_ids: PROBLEM_UNIT_MAP.unit8,
    nodes: [
      {
        id: "u8_l1",
        type: "lesson",
        title: "8.1 指標算術走訪與雙指標反轉",
        subtitle: "用動態雙指標視覺化徹底看懂 140501A ~ 140502B",
        xp: 65,
        est_min: 7,
        visualizer: "ptrTraverseViz",
        steps: [
          {
            type: "concept",
            title: "陣列名稱就是首元素指標！",
            body:
              "`int* p = a;` 指向 `a[0]`；每執行 **`p++`** 就自動往後跳「一個 `int`（4 bytes）」，指向下一個元素！\n" +
              "搭配左指標 `int* l = a;` 與右指標 `int* r = a + n - 1;`，就能用 **`while (l < r)`** 原地反轉整個陣列！",
            visualizer: "ptrTraverseViz",
            code_example:
`int* l = a;
int* r = a + n - 1;
while (l < r) {
    swap(*l, *r);
    l++;
    r--;
}`,
            key_points: [
              "指標逆訪可寫 for (int* p = a + n - 1; p >= a; p--)。",
              "區間加總 [L, R] 只需 for (int* p = a + L; p <= a + R; p++) sum += *p;"
            ]
          },
          {
            type: "quiz",
            prompt: "假設 `int a[5] = {10, 20, 30, 40, 50};`，`int* p = a + 1;`，執行 `p += 2;` 後 `*p` 是多少？",
            options: ["20", "30", "40", "50"],
            answer: 2,
            explanation: "a + 1 指向 20，再加 2 指向 a[3]，值為 40！"
          },
          {
            type: "mini_code",
            title: "微實作：雙指標陣列反轉",
            prompt: "讀入 `n` 與 `n` 個整數存入陣列 `a`，用雙指標 `int* l, *r` 原地反轉後輸出（單一空白分隔）。",
            starter_code:
`#include <iostream>
#include <algorithm>
using namespace std;

int main() {
    int n, a[1005];
    cin >> n;
    for (int i = 0; i < n; i++) cin >> a[i];
    // TODO: 使用 int* l = a; int* r = a + n - 1; 反轉
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <algorithm>
using namespace std;

int main() {
    int n, a[1005];
    cin >> n;
    for (int i = 0; i < n; i++) cin >> a[i];
    int* l = a;
    int* r = a + n - 1;
    while (l < r) {
        swap(*l, *r);
        l++;
        r--;
    }
    for (int i = 0; i < n; i++) {
        cout << a[i] << (i + 1 == n ? "\\n" : " ");
    }
    return 0;
}
`,
            testcases: [
              { input: "5\n1 2 3 4 5\n", output: "5 4 3 2 1\n" },
              { input: "4\n10 20 30 40\n", output: "40 30 20 10\n" }
            ]
          }
        ]
      }
    ]
  },

  {
    id: "unit9",
    index: 9,
    title: "STL 進階容器與綜合模擬（畢業篇）",
    subtitle: "set 自動排序去重、map 鍵值映射、stringstream 拆行與大數取餘",
    badge: "UNIT 9・畢業綜合挑戰",
    problem_ids: PROBLEM_UNIT_MAP.unit9,
    nodes: [
      {
        id: "u9_l1",
        type: "lesson",
        title: "9.1 set / map / stringstream 與大數取餘",
        subtitle: "一次打通 P08、P16、1312-B12 ~ B15 六道綜合題！",
        xp: 75,
        est_min: 8,
        steps: [
          {
            type: "concept",
            title: "四大實戰進階工具箱",
            body:
              "1. **`set<int>`**（`1312-B12`）：自動**排序且去重複**！\n" +
              "2. **`map<string, int>`**（`P16`）：統計撲克牌點數／花色出現次數超方便。\n" +
              "3. **`stringstream`**（`1312-B13`）：把一整行數字字串輕鬆拆解讀成 `int`。\n" +
              "4. **大數逐位取餘**（`1312-B14`）：數字大到 `long long` 都裝不下時，讀成 `string s`，執行 **`rem = (rem * 10 + (c - '0')) % 77`**！",
            code_example:
`// 1. set 自動排序去重
set<int> st;
st.insert(5); st.insert(2); st.insert(5); // {2, 5}

// 2. 大數字串逐位取餘 (1312-B14)
int rem = 0;
for (char c : numStr) {
    rem = (rem * 10 + (c - '0')) % 77;
}`,
            key_points: [
              "set 內元素永遠遞增且唯一；判斷是否為空可用 st.empty()。",
              "讀一整行不定長數字時，用 getline(cin, line) + stringstream ss(line) + while (ss >> x)。"
            ]
          },
          {
            type: "quiz",
            prompt: "依序把 `7, 3, 7, 1, 3` 插入 `set<int> s;`，最後走訪印出的結果是？",
            options: ["7 3 7 1 3", "1 3 7", "7 3 1", "1 3 3 7 7"],
            answer: 1,
            explanation: "std::set 紅黑樹會自動由小到大排序並移除重複值！"
          },
          {
            type: "mini_code",
            title: "畢業微實作：大數字串 mod 77 判斷",
            prompt: "讀入一個可能超過 100 位數的正整數字串 `s`，若能被 77 整除輸出 `YES`，否則輸出 `NO`。",
            starter_code:
`#include <iostream>
#include <string>
using namespace std;

int main() {
    string s;
    cin >> s;
    // TODO: 逐位計算 rem = (rem * 10 + (c - '0')) % 77
    return 0;
}
`,
            reference_code:
`#include <iostream>
#include <string>
using namespace std;

int main() {
    string s;
    cin >> s;
    int rem = 0;
    for (char c : s) {
        if (c >= '0' && c <= '9') {
            rem = (rem * 10 + (c - '0')) % 77;
        }
    }
    cout << (rem == 0 ? "YES" : "NO") << "\\n";
    return 0;
}
`,
            testcases: [
              { input: "77\n", output: "YES\n" },
              { input: "770000000000000000000000000077\n", output: "YES\n" },
              { input: "12345678901234567890\n", output: "NO\n" }
            ]
          }
        ]
      }
    ]
  }
];
