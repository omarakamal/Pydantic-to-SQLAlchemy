import { spawn, spawnSync } from 'child_process';
import * as path from 'path';

function detectPythonBinary(): string {
  // Try 'python' then 'python3'
  const tryCmd = (cmd: string) => {
    try {
      const res = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
      if (res.status === 0 || (res.stderr && res.stderr.includes('Python'))) {
        return true;
      }
    } catch (e) {
      // ignore
    }
    return false;
  };

  if (tryCmd('python')) return 'python';
  if (tryCmd('python3')) return 'python3';
  // fallback to python (it will likely error)
  return 'python';
}

export function generateModelFromPython(classText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const pythonCmd = detectPythonBinary();
    const scriptPath = path.join(__dirname, '..', 'python', 'generate_model.py');

    // spawn python script
    const child = spawn(pythonCmd, [scriptPath], { stdio: ['pipe', 'pipe', 'pipe'] });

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
      } else {
        resolve(stdout);
      }
    });

    // write classText to stdin and close stdin
    child.stdin.write(classText);
    child.stdin.end();
  });
}
