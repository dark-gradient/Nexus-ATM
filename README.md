# NEXUS ATM - WebAssembly Singly Linked List

A visually stunning next-generation ATM simulation bridging a C-based backend data structure to a high-end web interface using WebAssembly (Emscripten).

## 🚀 Architecture
- **Backend:** Pure C using singly linked lists to maintain accounts, balances, and real-time transaction history without requiring a traditional database.
- **Bridge:** JavaScript connecting to Emscripten-compiled `Module.ccall`/`cwrap` functions recursively.
- **Frontend:** Vanilla HTML/CSS/JS featuring a state-of-the-art dark cyberpunk theme, dynamic node-based particle geometry canvas, interactive screen states, and mouse-follow glow effects.
- **Deployment:** Pre-configured for Vercel with explicit MIME type handling for `.wasm` binaries.

## 🛠 Building
Compile the WebAssembly project using Emscripten. A `build.bat` script is included to bypass PowerShell string escaping issues on Windows:
```bash
.\scripts\build.bat
```
*(Dependencies: You must have the [Emscripten SDK](https://emscripten.org/docs/getting_started/downloads.html) installed and activated in your terminal).*

## 🎮 Running Locally
Since browsers strictly restrict loading `.wasm` payloads directly via `file://`, start a local HTTP server inside the project directory:
```bash
python -m http.server 8080
# Or using Node: npx serve
```
Navigate to `http://localhost:8080` in your browser.

## 👥 Demo Accounts
- **Account:** `100001` | **PIN:** `1234`
- **Account:** `100002` | **PIN:** `5678`
- **Account:** `100003` | **PIN:** `9012`
