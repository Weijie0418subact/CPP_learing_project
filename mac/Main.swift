import Cocoa
import Foundation
import WebKit

private func resolveResourcesDir() -> String {
    let fm = FileManager.default
    if let res = Bundle.main.resourcePath,
       fm.fileExists(atPath: (res as NSString).appendingPathComponent("mac_server.py")),
       fm.fileExists(atPath: (res as NSString).appendingPathComponent("data/problems.json")) {
        return res
    }
    let cwd = fm.currentDirectoryPath
    for cand in [cwd, (cwd as NSString).deletingLastPathComponent] {
        if fm.fileExists(atPath: (cand as NSString).appendingPathComponent("mac_server.py")),
           fm.fileExists(atPath: (cand as NSString).appendingPathComponent("data/problems.json")) {
            return cand
        }
    }
    return Bundle.main.resourcePath ?? cwd
}

private func findPython3() -> String? {
    let fm = FileManager.default
    for p in ["/opt/homebrew/bin/python3", "/usr/local/bin/python3", "/Library/Frameworks/Python.framework/Versions/Current/bin/python3", "/usr/bin/python3"] {
        if fm.isExecutableFile(atPath: p) { return p }
    }
    let proc = Process()
    proc.executableURL = URL(fileURLWithPath: "/usr/bin/env")
    proc.arguments = ["which", "python3"]
    let pipe = Pipe()
    proc.standardOutput = pipe
    proc.standardError = Pipe()
    do {
        try proc.run()
        proc.waitUntilExit()
        if proc.terminationStatus == 0 {
            let out = String(data: pipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            if !out.isEmpty && fm.isExecutableFile(atPath: out) { return out }
        }
    } catch {}
    return nil
}

private func startServer(resourcesDir: String, pythonPath: String) throws -> (Process, URL) {
    let proc = Process()
    proc.executableURL = URL(fileURLWithPath: pythonPath)
    proc.arguments = ["-u", "-X", "utf8", "mac_server.py", "--port", "0"]
    proc.currentDirectoryURL = URL(fileURLWithPath: resourcesDir)

    var env = ProcessInfo.processInfo.environment
    env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:\(env["PATH"] ?? "")"
    env["PYTHONIOENCODING"] = "utf-8"
    proc.environment = env

    let outPipe = Pipe()
    let errPipe = Pipe()
    proc.standardOutput = outPipe
    proc.standardError = errPipe

    let sem = DispatchSemaphore(value: 0)
    let lock = NSLock()
    var buffer = ""
    var detected: URL?
    var errLog = ""

    outPipe.fileHandleForReading.readabilityHandler = { h in
        let d = h.availableData
        if d.isEmpty { h.readabilityHandler = nil; return }
        guard let chunk = String(data: d, encoding: .utf8) else { return }
        lock.lock()
        if detected == nil {
            buffer += chunk
            for line in buffer.components(separatedBy: .newlines) {
                if let r = line.range(of: "http://127.0.0.1:") {
                    if let u = URL(string: String(line[r.lowerBound...]).trimmingCharacters(in: .whitespacesAndNewlines)) {
                        detected = u
                        sem.signal()
                        break
                    }
                }
            }
        }
        lock.unlock()
    }
    errPipe.fileHandleForReading.readabilityHandler = { h in
        let d = h.availableData
        if d.isEmpty { h.readabilityHandler = nil; return }
        if let chunk = String(data: d, encoding: .utf8) {
            lock.lock(); if errLog.count < 4096 { errLog += chunk }; lock.unlock()
        }
    }

    try proc.run()
    if sem.wait(timeout: .now() + 12.0) == .timedOut || detected == nil {
        if proc.isRunning { proc.terminate() }
        throw NSError(domain: "CPPLearningAcademy", code: 1, userInfo: [NSLocalizedDescriptionKey: "本機評測伺服器啟動逾時。\n\(errLog)"])
    }
    return (proc, detected!)
}

private func postJSON(url: URL, body: [String: Any], timeout: TimeInterval = 25) -> [String: Any]? {
    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try? JSONSerialization.data(withJSONObject: body)
    let sem = DispatchSemaphore(value: 0)
    var out: [String: Any]?
    URLSession.shared.dataTask(with: req) { data, resp, _ in
        if let http = resp as? HTTPURLResponse, http.statusCode == 200,
           let d = data,
           let obj = try? JSONSerialization.jsonObject(with: d) as? [String: Any] {
            out = obj
        }
        sem.signal()
    }.resume()
    _ = sem.wait(timeout: .now() + timeout)
    return out
}

private func runSelfTest(resourcesDir: String) -> Int32 {
    guard let py = findPython3() else { fputs("python3 not found\n", stderr); return 1 }
    do {
        let (proc, baseURL) = try startServer(resourcesDir: resourcesDir, pythonPath: py)
        defer { if proc.isRunning { proc.terminate(); proc.waitUntilExit() } }

        guard let hRes = postJSON(url: baseURL.appendingPathComponent("api/health"), body: [:]),
              let hData = hRes["data"] as? [String: Any],
              let pCount = hData["problem_count"] as? Int, pCount >= 103 else {
            fputs("Health check failed\n", stderr); return 2
        }
        print("Health OK: problem_count=\(pCount), clang=\(hData["clang_available"] ?? false)")

        guard let pRes = postJSON(url: baseURL.appendingPathComponent("api/problem_detail"), body: ["id": "P01"]),
              let pData = pRes["data"] as? [String: Any],
              let refCode = pData["reference_code"] as? String else {
            fputs("Failed to fetch P01\n", stderr); return 3
        }
        guard let sRes = postJSON(url: baseURL.appendingPathComponent("api/submit"), body: ["problem_id": "P01", "language": "cpp_clang", "code": refCode]),
              let sData = sRes["data"] as? [String: Any],
              (sData["verdict"] as? String) == "AC" else {
            fputs("P01 submit failed\n", stderr); return 4
        }
        print("P01 (cpp_clang) -> AC [\(sData["passed"] ?? 0)/\(sData["total"] ?? 0)]")
        return 0
    } catch {
        fputs("Self-test error: \(error.localizedDescription)\n", stderr)
        return 5
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate {
    private let resourcesDir: String
    private var serverProcess: Process?
    private var window: NSWindow?
    private var webView: WKWebView?

    init(resourcesDir: String) {
        self.resourcesDir = resourcesDir
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenus()
        guard let py = findPython3() else {
            showAlert(title: "找不到 Python 3", message: "請開啟「終端機」執行：\nxcode-select --install\n或安裝官方 Python 3 後再重新開啟。")
            NSApp.terminate(nil)
            return
        }
        let startURL: URL
        do {
            let (proc, url) = try startServer(resourcesDir: resourcesDir, pythonPath: py)
            self.serverProcess = proc
            startURL = url.appendingPathComponent("index.html")
        } catch {
            showAlert(title: "啟動失敗", message: error.localizedDescription)
            NSApp.terminate(nil)
            return
        }

        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1400, height: 880),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        win.title = "Amber C++ Academy — 琥珀書房・72 題互動學院 v1.1.0"
        win.minSize = NSSize(width: 1024, height: 660)
        win.appearance = NSAppearance(named: .darkAqua)
        win.backgroundColor = NSColor(red: 0.094, green: 0.075, blue: 0.063, alpha: 1.0)
        win.center()
        win.delegate = self

        let config = WKWebViewConfiguration()
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")
        let wv = WKWebView(frame: win.contentView?.bounds ?? .zero, configuration: config)
        wv.autoresizingMask = [.width, .height]
        wv.uiDelegate = self
        wv.setValue(false, forKey: "drawsBackground")

        win.contentView?.addSubview(wv)
        wv.load(URLRequest(url: startURL))
        win.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        self.window = win
        self.webView = wv
    }

    // Enable native <input type="file"> picker for importing backup .json files on macOS.
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        if let win = window {
            panel.beginSheetModal(for: win) { resp in
                completionHandler(resp == .OK ? panel.urls : nil)
            }
        } else {
            completionHandler(panel.runModal() == .OK ? panel.urls : nil)
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { if let p = serverProcess, p.isRunning { p.terminate() } }

    private func showAlert(title: String, message: String) {
        let a = NSAlert()
        a.alertStyle = .critical
        a.messageText = title
        a.informativeText = message
        a.addButton(withTitle: "確定")
        a.runModal()
    }

    private func setupMenus() {
        let mainMenu = NSMenu()
        let appItem = NSMenuItem()
        mainMenu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "結束 Amber C++ Academy", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let editItem = NSMenuItem()
        mainMenu.addItem(editItem)
        let editMenu = NSMenu(title: "編輯")
        editMenu.addItem(withTitle: "還原", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "重做", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(NSMenuItem.separator())
        editMenu.addItem(withTitle: "剪下", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "拷貝", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "貼上", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "全選", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu
        NSApp.mainMenu = mainMenu
    }
}

let resourcesDir = resolveResourcesDir()
if CommandLine.arguments.contains("--self-test") {
    exit(runSelfTest(resourcesDir: resourcesDir))
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate(resourcesDir: resourcesDir)
app.delegate = delegate
app.run()
