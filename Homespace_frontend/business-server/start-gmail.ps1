param([switch]$Replace, [switch]$VerifyOnly)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $HOME '.homespace-companies'
$file = Join-Path $dir 'gmail.xml'
$setup = $Replace -or !(Test-Path -LiteralPath $file)
if ($setup) {
    $sender = (Read-Host 'Gmail sender address').Trim()
    $cred = [PSCredential]::new($sender, (Read-Host 'Gmail app password' -AsSecureString))
} else {
    $cred = Import-Clixml -LiteralPath $file
}
Push-Location $PSScriptRoot
try {
    $env:BUSINESS_SMTP_HOST = 'smtp.gmail.com'
    $env:BUSINESS_SMTP_USER = $cred.UserName
    $env:BUSINESS_SMTP_PASSWORD = $cred.GetNetworkCredential().Password.Replace(' ', '')
    node --input-type=module -e "import mail from 'nodemailer'; try {await mail.createTransport({host:'smtp.gmail.com',port:465,secure:true,connectionTimeout:12000,auth:{user:process.env.BUSINESS_SMTP_USER,pass:process.env.BUSINESS_SMTP_PASSWORD}}).verify();console.log('Gmail verified')} catch(e){console.error(e.code,e.responseCode);process.exitCode=1}"
    if ($LASTEXITCODE -ne 0) {throw 'Gmail verification failed. No credentials changed.'}
    if ($setup) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
        $cred | Export-Clixml -LiteralPath $file
        Write-Output 'Saved Windows-encrypted credential'
    }
    if (!$VerifyOnly) {
        Set-Location (Split-Path $PSScriptRoot -Parent)
        npm.cmd run dev -- --port 5173 --strictPort
    }
} finally {
    $env:BUSINESS_SMTP_PASSWORD = $null
    $cred.Password.Dispose()
    Pop-Location
}
