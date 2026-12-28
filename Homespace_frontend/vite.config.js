import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import companyPlugin from './business-server/companyApi.mjs'
import businessPlugin from './business-server/server.mjs'

import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

// Load the local Windows credential only in the development server.
function localMail() {
  if (process.platform !== 'win32' || process.env.BUSINESS_SMTP_USER || process.env.BUSINESS_SMTP_PASSWORD ||
      !existsSync(join(homedir(), '.homespace-companies', 'gmail.xml'))) return {}
  try {
    const command = '$ErrorActionPreference="Stop"; $c=Import-Clixml -LiteralPath "$HOME/.homespace-companies/gmail.xml"; @{user=$c.UserName;password=$c.GetNetworkCredential().Password.Replace(" ","")} | ConvertTo-Json -Compress'
    const raw = execFileSync(join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', command], {encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']})
    return JSON.parse(raw)
  } catch {
    console.warn('Could not unlock Gmail. Run business-server/start-gmail.ps1 -Replace.')
    return {}
  }
}
export default defineConfig({
  plugins: [react(), businessPlugin(), companyPlugin(localMail)],
})