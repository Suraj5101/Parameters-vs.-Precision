param(
  [switch]$Clean
)

$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot
try {
  if ($Clean) {
    Remove-Item -Force -ErrorAction SilentlyContinue main.aux, main.bbl, main.blg, main.log, main.out, main.fls, main.fdb_latexmk, main.toc, main.synctex.gz
    Write-Host "Cleaned LaTeX auxiliary files in $PSScriptRoot"
    exit 0
  }

  & pdflatex -interaction=nonstopmode -halt-on-error main.tex
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  & bibtex main
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  & pdflatex -interaction=nonstopmode -halt-on-error main.tex
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  & pdflatex -interaction=nonstopmode -halt-on-error main.tex
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  Write-Host "Built $PSScriptRoot\main.pdf"
}
finally {
  Pop-Location
}
