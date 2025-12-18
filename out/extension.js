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
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const generator_1 = require("./generator");
function activate(context) {
    console.log('Pydantic Generator activated');
    const disposable = vscode.commands.registerCommand('extension.generatePydantic', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showInformationMessage('Open a Python file and place the cursor inside a SQLAlchemy model class.');
            return;
        }
        const document = editor.document;
        const selection = editor.selection;
        let classText = document.getText(selection);
        if (!classText || classText.trim() === '') {
            const extracted = extractClassAtCursor(document, selection.active);
            if (!extracted) {
                vscode.window.showErrorMessage('No class found at cursor. Select the SQLAlchemy class or place the cursor inside it.');
                return;
            }
            classText = extracted;
        }
        try {
            const generated = await (0, generator_1.generateModelFromPython)(classText);
            if (!generated || generated.trim() === '') {
                vscode.window.showErrorMessage('Generator returned empty output.');
                return;
            }
            // Write/append to schemas.py in same folder
            const folder = path.dirname(document.uri.fsPath);
            const schemaPath = path.join(folder, 'schemas.py');
            const schemaUri = vscode.Uri.file(schemaPath);
            const importHeader = 'from pydantic import BaseModel\n\n';
            const encoder = new TextEncoder();
            try {
                const existingBytes = await vscode.workspace.fs.readFile(schemaUri);
                const existingText = Buffer.from(existingBytes).toString('utf8');
                let toWrite = existingText;
                if (!existingText.includes('from pydantic import BaseModel')) {
                    toWrite = importHeader + existingText;
                }
                toWrite += '\n\n' + generated;
                await vscode.workspace.fs.writeFile(schemaUri, encoder.encode(toWrite));
                vscode.window.showInformationMessage('Appended generated Pydantic model to schemas.py');
            }
            catch (err) {
                // File likely doesn't exist; create
                const content = importHeader + generated;
                await vscode.workspace.fs.writeFile(schemaUri, encoder.encode(content));
                vscode.window.showInformationMessage('Created schemas.py with generated Pydantic model');
            }
        }
        catch (err) {
            vscode.window.showErrorMessage('Error generating model: ' + (err.message || String(err)));
            console.error(err);
        }
    });
    context.subscriptions.push(disposable);
}
function deactivate() {
    // nothing to do
}
/**
 * Very small heuristic to extract the class block around a position.
 * This grabs from the nearest 'class X(' or 'class X:' line above the cursor,
 * then collects lines until a dedent at the same or lower indent is found.
 */
function extractClassAtCursor(document, position) {
    const lineCount = document.lineCount;
    let startLine = position.line;
    // walk up to find class definition
    while (startLine >= 0) {
        const t = document.lineAt(startLine).text;
        if (/^\s*class\s+\w+\s*(\(|:)/.test(t)) {
            break;
        }
        startLine--;
    }
    if (startLine < 0)
        return null;
    // compute class indent
    const classLine = document.lineAt(startLine).text;
    const indentMatch = classLine.match(/^(\s*)/);
    const classIndent = indentMatch ? indentMatch[1].length : 0;
    // collect until dedent to <= classIndent and not decorator
    let endLine = startLine + 1;
    while (endLine < lineCount) {
        const lineText = document.lineAt(endLine).text;
        if (lineText.trim() === '') {
            endLine++;
            continue;
        }
        const indMatch = lineText.match(/^(\s*)/);
        const indent = indMatch ? indMatch[1].length : 0;
        if (indent <= classIndent && !/^\s*@/.test(lineText)) {
            break;
        }
        endLine++;
    }
    const range = new vscode.Range(new vscode.Position(startLine, 0), new vscode.Position(endLine, 0));
    return document.getText(range);
}
//# sourceMappingURL=extension.js.map