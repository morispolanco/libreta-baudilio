param(
    [Parameter(Mandatory = $true)]
    [string]$RepoUrl
)

Write-Host "Preparando repositorio Git para La libreta de Baudilio..." -ForegroundColor Yellow

if (-not (Test-Path ".git")) {
    git init
}

git add .
git commit -m "Lanzamiento: La libreta de Baudilio (Next.js + Analitica Vercel)"
git branch -M main

$existingRemote = git remote 2>$null
if ($existingRemote -contains "origin") {
    git remote set-url origin $RepoUrl
} else {
    git remote add origin $RepoUrl
}

git push -u origin main
Write-Host "Listo. Ahora importa este repositorio en https://vercel.com/new" -ForegroundColor Green
