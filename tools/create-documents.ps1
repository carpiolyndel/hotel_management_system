param(
  [string]$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Xml-Escape([string]$Value) {
  return [System.Security.SecurityElement]::Escape($Value)
}

function New-Run([string]$Text, [bool]$Bold = $false, [bool]$Code = $false) {
  $safe = Xml-Escape $Text
  if ($Code) { return "<w:r><w:rPr><w:rFonts w:ascii='Consolas' w:hAnsi='Consolas'/><w:sz w:val='20'/></w:rPr><w:t xml:space='preserve'>$safe</w:t></w:r>" }
  if ($Bold) { return "<w:r><w:rPr><w:b/></w:rPr><w:t xml:space='preserve'>$safe</w:t></w:r>" }
  return "<w:r><w:t xml:space='preserve'>$safe</w:t></w:r>"
}

function New-Paragraph([string]$Text, [string]$Style = 'Normal', [string]$Prefix = '') {
  $runs = New-Run $Text
  if ($Prefix) { $runs = (New-Run $Prefix) + $runs }
  return "<w:p><w:pPr><w:pStyle w:val='$Style'/></w:pPr>$runs</w:p>"
}

function New-Table([string[]]$Rows) {
  if ($Rows.Count -lt 2) { return '' }
  $parsed = @()
  foreach ($row in $Rows) {
    $cells = @($row.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    if (($cells -join '') -match '^:?-+:?$') { continue }
    $parsed += ,$cells
  }
  if ($parsed.Count -eq 0) { return '' }
  $cols = ($parsed | Measure-Object -Property Count -Maximum).Maximum
  $xml = "<w:tbl><w:tblPr><w:tblBorders><w:top w:val='single' w:sz='4'/><w:left w:val='single' w:sz='4'/><w:bottom w:val='single' w:sz='4'/><w:right w:val='single' w:sz='4'/><w:insideH w:val='single' w:sz='4'/><w:insideV w:val='single' w:sz='4'/></w:tblBorders><w:tblCellMar><w:top w:w='70' w:type='dxa'/><w:bottom w:w='70' w:type='dxa'/><w:left w:w='90' w:type='dxa'/><w:right w:w='90' w:type='dxa'/></w:tblCellMar></w:tblPr>"
  foreach ($ri in 0..($parsed.Count - 1)) {
    $xml += '<w:tr>'
    for ($ci = 0; $ci -lt $cols; $ci++) {
      $value = if ($ci -lt $parsed[$ri].Count) { [string]$parsed[$ri][$ci] } else { '' }
      $cell = New-Run $value ($ri -eq 0)
      $fill = if ($ri -eq 0) { "<w:shd w:fill='DCE6F1'/>" } else { '' }
      $xml += "<w:tc><w:tcPr><w:tcW w:w='1800' w:type='dxa'/>$fill</w:tcPr><w:p><w:pPr><w:spacing w:after='0' w:line='240' w:lineRule='auto'/></w:pPr>$cell</w:p></w:tc>"
    }
    $xml += '</w:tr>'
  }
  return $xml + '</w:tbl>'
}

function Convert-Markdown([string]$Path) {
  $lines = @(Get-Content -LiteralPath $Path -Encoding UTF8)
  $out = [System.Text.StringBuilder]::new()
  $i = 0
  while ($i -lt $lines.Count) {
    $line = $lines[$i]
    if ($line -eq '<!-- page-break -->') {
      [void]$out.Append('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
      $i++; continue
    }
    if ([string]::IsNullOrWhiteSpace($line)) { $i++; continue }
    if ($line -match '^```') {
      $i++; $code = [System.Collections.Generic.List[string]]::new()
      while ($i -lt $lines.Count -and $lines[$i] -notmatch '^```') { $code.Add($lines[$i]); $i++ }
      $i++
      $text = Xml-Escape ($code -join "`n")
      [void]$out.Append("<w:p><w:pPr><w:pStyle w:val='CodeBlock'/></w:pPr><w:r><w:rPr><w:rFonts w:ascii='Consolas' w:hAnsi='Consolas'/><w:sz w:val='18'/></w:rPr><w:t xml:space='preserve'>$text</w:t></w:r></w:p>")
      continue
    }
    if ($line -match '^\|') {
      $rows = [System.Collections.Generic.List[string]]::new()
      while ($i -lt $lines.Count -and $lines[$i] -match '^\|') { $rows.Add($lines[$i]); $i++ }
      [void]$out.Append((New-Table $rows.ToArray()))
      continue
    }
    if ($line -match '^(#{1,3})\s+(.*)$') {
      $level = $Matches[1].Length
      $style = "Heading$level"
      [void]$out.Append((New-Paragraph $Matches[2] $style))
      $i++; continue
    }
    if ($line -match '^>\s?(.*)$') {
      [void]$out.Append((New-Paragraph $Matches[1] 'Quote'))
      $i++; continue
    }
    if ($line -match '^\s*-\s+(.*)$') {
      [void]$out.Append((New-Paragraph $Matches[1] 'ListParagraph' '•  '))
      $i++; continue
    }
    if ($line -match '^\s*\d+\.\s+(.*)$') {
      [void]$out.Append((New-Paragraph $Matches[1] 'ListParagraph' ($Matches[0] -replace '\s+.*$', '.  ')))
      $i++; continue
    }
    $para = [System.Collections.Generic.List[string]]::new()
    while ($i -lt $lines.Count -and -not [string]::IsNullOrWhiteSpace($lines[$i]) -and $lines[$i] -notmatch '^(#{1,3}\s|```|\||>\s?|\s*-\s+|\s*\d+\.\s+)') { $para.Add($lines[$i].Trim()); $i++ }
    if ($para.Count -eq 0) { $para.Add($line.Trim()); $i++ }
    $txt = ($para -join ' ') -replace '\*\*(.*?)\*\*', '$1' -replace '`([^`]*)`', '$1'
    $txt = [regex]::Replace($txt, '\[([^\]]+)\]\(([^)]+)\)', '$1 ($2)')
    [void]$out.Append((New-Paragraph $txt))
  }
  return $out.ToString()
}

function Write-Docx([string]$Markdown, [string]$Output) {
  $temp = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path (Join-Path $temp '_rels') -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $temp 'word\_rels') -Force | Out-Null
  $body = Convert-Markdown $Markdown
  $document = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>$body<w:sectPr><w:footerReference w:type="default" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>
"@
  $styles = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="160" w:line="480" w:lineRule="auto"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="17365D"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="220" w:after="120" w:line="480" w:lineRule="auto"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="1F4E79"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360"/><w:spacing w:after="80" w:line="480" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360" w:right="360"/></w:pPr><w:rPr><w:i/><w:color w:val="555555"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="CodeBlock"><w:name w:val="Code Block"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="100" w:line="240" w:lineRule="auto"/><w:shd w:fill="F2F2F2"/><w:ind w:left="160" w:right="160"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="18"/></w:rPr></w:style>
</w:styles>
"@
  $footer = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>
'@
  $entries = @{
    '[Content_Types].xml' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'
    '_rels/.rels' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    'word/document.xml' = $document
    'word/styles.xml' = $styles
    'word/footer1.xml' = $footer
    'word/_rels/document.xml.rels' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
  }
  foreach ($entry in $entries.GetEnumerator()) {
    $target = Join-Path $temp $entry.Key
    $parent = Split-Path $target -Parent
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
    [System.IO.File]::WriteAllText($target, [string]$entry.Value, [System.Text.UTF8Encoding]::new($false))
  }
  if (Test-Path -LiteralPath $Output) { Remove-Item -LiteralPath $Output -Force }
  [System.IO.Compression.ZipFile]::CreateFromDirectory($temp, $Output)
}

$docs = Join-Path $Root 'docs'
Write-Docx (Join-Path $docs 'case-study.md') (Join-Path $docs 'case-study.docx')
Write-Docx (Join-Path $docs 'final-mini-capstone.md') (Join-Path $docs 'final-mini-capstone.docx')
Write-Docx (Join-Path $docs 'uat-survey.md') (Join-Path $docs 'uat-survey.docx')
Write-Output "Created docs\case-study.docx, docs\final-mini-capstone.docx, and docs\uat-survey.docx"
