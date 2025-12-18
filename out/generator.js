"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateModelFromPython = generateModelFromPython;
const child_process_1 = require("child_process");
const path = __importStar(require("path"));
function detectPythonBinary() {
    // Try 'python' then 'python3'
    const tryCmd = (cmd) => {
        try {
            const res = (0, child_process_1.spawnSync)(cmd, ['--version'], { encoding: 'utf8' });
            if (res.status === 0 || (res.stderr && res.stderr.includes('Python'))) {
                return true;
            }
        }
        catch (e) {
            // ignore
        }
        return false;
    };
    if (tryCmd('python'))
        return 'python';
    if (tryCmd('python3'))
        return 'python3';
    // fallback to python (it will likely error)
    return 'python';
}
function generateModelFromPython(classText) {
    return new Promise((resolve, reject) => {
        const pythonCmd = detectPythonBinary();
        const scriptPath = path.join(__dirname, '..', 'python', 'generate_model.py');
        // spawn python script
        const child = (0, child_process_1.spawn)(pythonCmd, [scriptPath], { stdio: ['pipe', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk) => {
            stdout += chunk.toString();
        });
        child.stderr.on('data', (chunk) => {
            stderr += chunk.toString();
        });
        child.on('error', (err) => {
            reject(err);
        });
        child.on('close', (code) => {
            if (code !== 0) {
                reject(new Error(`Python generator exited with code ${code}. stderr: ${stderr}`));
            }
            else {
                resolve(stdout);
            }
        });
        // write classText to stdin and close stdin
        child.stdin.write(classText);
        child.stdin.end();
    });
}
//# sourceMappingURL=generator.js.map