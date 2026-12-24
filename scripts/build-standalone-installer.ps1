#requires -Version 5.1
<#
.SYNOPSIS
    Builds a per-machine OpenDocViewer MSI from a release distribution zip.

.DESCRIPTION
    Accepts either an existing distribution zip or a release tag. A tag downloads
    OpenDocViewer-dist-<tag>.zip from the published OpenDocViewer release assets.
    The payload is the content of the archive's top-level dist directory. Archives
    whose payload files are at the archive root are supported too; no extra dist
    directory is installed in either layout.

    The script generates GeneratedPayload.wxs and all WiX/MSBuild intermediate
    output in a unique per-build work directory. Every file receives one
    deterministic component, subdirectories are preserved, and empty leaf
    directories receive an explicit CreateFolder component. The generated
    component IDs are stable across builds.

.PARAMETER DistZip
    Path to an existing OpenDocViewer distribution zip. Mutually exclusive with Tag.

.PARAMETER Tag
    Release tag in the form vX.Y.Z. The release asset is downloaded with gh.
    Mutually exclusive with DistZip.

.PARAMETER Version
    Three-part MSI product version. Defaults to the version in package.json.
    An explicit value allows a tag build whose product version differs from the tag.

.PARAMETER ProductCode
    Optional explicit MSI ProductCode GUID, intended for testing replacement of
    a same-version package with a different product identity. Omit it for normal
    builds so WiX generates the product identity as before.

.PARAMETER OutputDirectory
    Destination for OpenDocViewer-<version>.msi. Defaults to the git-ignored
    artifacts/standalone-installer directory in this repository.

.PARAMETER SignScript
    Optional path to the external signing helper. Defaults to the sibling
    OpenModulePlatform clone's scripts/deployment/sign-artifacts.ps1.

.PARAMETER Sign
    Calls the external signing helper after building. Missing signing configuration
    leaves the MSI unsigned and successful unless RequireSignature is also used.

.PARAMETER RequireSignature
    Requires Sign and verifies that the resulting MSI has a valid Authenticode
    signature. Missing signing script or configuration is then an error.

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/build-standalone-installer.ps1 -Tag v2.13.0

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/build-standalone-installer.ps1 -DistZip .\OpenDocViewer-dist-v2.13.0.zip -Version 2.13.0
#>
[CmdletBinding(DefaultParameterSetName = 'DistZip')]
param(
    [Parameter(Mandatory = $true, ParameterSetName = 'DistZip')]
    [string]$DistZip,

    [Parameter(Mandatory = $true, ParameterSetName = 'Tag')]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$Tag,

    [Parameter()]
    [string]$Version,

    [Parameter()]
    [string]$ProductCode = '',

    [Parameter()]
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\artifacts\standalone-installer'),

    [Parameter()]
    [string]$SignScript = '',

    [Parameter()]
    [switch]$Sign,

    [Parameter()]
    [switch]$RequireSignature
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$env:GIT_TERMINAL_PROMPT = '0'
$env:GH_PROMPT_DISABLED = '1'

function Assert-MsiVersion {
    param([string]$Value)

    if ($Value -notmatch '^\d+\.\d+\.\d+$') {
        throw "Version '$Value' is invalid. Use three numeric fields: X.Y.Z."
    }

    $parts = @($Value.Split('.') | ForEach-Object { [int64]$_ })
    if ($parts[0] -gt 255 -or $parts[1] -gt 255 -or $parts[2] -gt 65535) {
        throw "Version '$Value' exceeds Windows Installer limits (major/minor <= 255, build <= 65535)."
    }
}

function Get-StableId {
    param(
        [string]$Prefix,
        [string]$RelativePath
    )

    $normalized = $RelativePath.Replace('\', '/').ToUpperInvariant()
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $hash = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($normalized))
    }
    finally {
        $sha.Dispose()
    }

    $hex = [System.BitConverter]::ToString($hash).Replace('-', '')
    return $Prefix + $hex.Substring(0, 32)
}

function Get-StableGuid {
    param([string]$RelativePath)

    $normalized = $RelativePath.Replace('\', '/').ToUpperInvariant()
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $hash = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($normalized))
    }
    finally {
        $sha.Dispose()
    }

    $guidBytes = New-Object 'byte[]' 16
    [System.Array]::Copy($hash, $guidBytes, 16)
    return ([System.Guid]::new($guidBytes)).ToString().ToUpperInvariant()
}

function Read-AdminFileRules {
    param(
        [string]$ConfigPath,
        [string]$PayloadRoot,
        [System.IO.FileInfo[]]$PayloadFiles
    )

    if (-not (Test-Path -LiteralPath $ConfigPath -PathType Leaf)) {
        throw "Administrator-file configuration was not found: $ConfigPath"
    }

    $config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
    $shippedEditable = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    $adminCreatedExact = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

    foreach ($entry in @($config.files)) {
        $relativePath = ([string]$entry.path).Replace('\', '/')
        if ([string]::IsNullOrWhiteSpace($relativePath) -or
            [System.IO.Path]::IsPathRooted($relativePath) -or
            $relativePath.StartsWith('/') -or
            @($relativePath.Split('/') | Where-Object { $_ -eq '' -or $_ -eq '.' -or $_ -eq '..' }).Count -gt 0) {
            throw "Administrator-file path '$($entry.path)' is invalid. Use a normalized relative path."
        }

        $isGlob = $relativePath.IndexOfAny([char[]]@('*', '?')) -ge 0
        if ($entry.category -eq 'shipped-editable') {
            if ($isGlob) {
                throw "Shipped-editable path '$relativePath' must be an exact path, not a glob."
            }
            if (-not $shippedEditable.Add($relativePath)) {
                throw "Shipped-editable path '$relativePath' is listed more than once."
            }
        }
        elseif ($entry.category -eq 'admin-created') {
            if ($isGlob) {
                # By schema contract, globs classify only files absent from the
                # dist zip. Shipped files that match a glob remain ordinary payload.
                continue
            }
            elseif (-not $adminCreatedExact.Add($relativePath)) {
                throw "Admin-created path '$relativePath' is listed more than once."
            }
        }
        else {
            throw "Administrator-file path '$relativePath' has unsupported category '$($entry.category)'."
        }
    }

    foreach ($path in $shippedEditable) {
        if ($adminCreatedExact.Contains($path)) {
            throw "Administrator-file path '$path' cannot be both shipped-editable and admin-created."
        }
    }

    $payloadPaths = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($file in $PayloadFiles) {
        $relativePath = [System.IO.Path]::GetRelativePath($PayloadRoot, $file.FullName).Replace('\', '/')
        $payloadPaths.Add($relativePath) | Out-Null
    }

    foreach ($path in $shippedEditable) {
        if (-not $payloadPaths.Contains($path)) {
            throw "Shipped-editable path '$path' is missing from the distribution payload. Correct the zip or $ConfigPath."
        }
    }

    foreach ($relativePath in $payloadPaths) {
        if ($shippedEditable.Contains($relativePath)) {
            continue
        }

        if ($adminCreatedExact.Contains($relativePath)) {
            throw "Admin-created path '$relativePath' is present in the distribution payload. Remove it from the zip or correct $ConfigPath."
        }
    }

    return $shippedEditable
}

function Write-PayloadDirectory {
    param(
        [System.Xml.XmlWriter]$Writer,
        [System.IO.DirectoryInfo]$Directory,
        [string]$RelativeDirectory,
        [System.Collections.Generic.HashSet[string]]$ShippedEditablePaths,
        [System.Collections.Generic.List[string]]$ComponentIds,
        [ref]$GeneratedFileCount,
        [ref]$EmptyDirectoryCount
    )

    $items = @(Get-ChildItem -LiteralPath $Directory.FullName -Force)
    $files = @($items | Where-Object { -not $_.PSIsContainer } | Sort-Object Name)
    $directories = @($items | Where-Object { $_.PSIsContainer } | Sort-Object Name)

    foreach ($file in $files) {
        if ([string]::IsNullOrEmpty($RelativeDirectory)) {
            $relativeFile = $file.Name
        }
        else {
            $relativeFile = $RelativeDirectory + '/' + $file.Name
        }

        $componentId = Get-StableId -Prefix 'cmp_' -RelativePath $relativeFile
        $isShippedEditable = $ShippedEditablePaths.Contains($relativeFile)
        $ComponentIds.Add($componentId) | Out-Null
        $GeneratedFileCount.Value++

        $Writer.WriteStartElement('Component')
        $Writer.WriteAttributeString('Id', $componentId)
        if ($isShippedEditable) {
            $Writer.WriteAttributeString('Guid', (Get-StableGuid -RelativePath ('shipped-editable:' + $relativeFile)))
            $Writer.WriteAttributeString('Permanent', 'yes')
            $Writer.WriteAttributeString('NeverOverwrite', 'yes')
        }
        else {
            $Writer.WriteAttributeString('Guid', '*')
        }
        $Writer.WriteAttributeString('Bitness', 'always64')
        $Writer.WriteStartElement('File')
        $Writer.WriteAttributeString('Source', $file.FullName)
        if ($isShippedEditable) {
            $Writer.WriteAttributeString('KeyPath', 'yes')
        }
        $Writer.WriteEndElement()
        $Writer.WriteEndElement()
    }

    if ($items.Count -eq 0 -and -not [string]::IsNullOrEmpty($RelativeDirectory)) {
        $componentId = Get-StableId -Prefix 'cmp_empty_' -RelativePath $RelativeDirectory
        $ComponentIds.Add($componentId) | Out-Null
        $EmptyDirectoryCount.Value++

        $Writer.WriteStartElement('Component')
        $Writer.WriteAttributeString('Id', $componentId)
        $Writer.WriteAttributeString('Guid', (Get-StableGuid -RelativePath $RelativeDirectory))
        $Writer.WriteAttributeString('Bitness', 'always64')
        $Writer.WriteAttributeString('KeyPath', 'yes')
        $Writer.WriteStartElement('CreateFolder')
        $Writer.WriteEndElement()
        $Writer.WriteEndElement()
    }

    foreach ($child in $directories) {
        if ([string]::IsNullOrEmpty($RelativeDirectory)) {
            $relativeChild = $child.Name
        }
        else {
            $relativeChild = $RelativeDirectory + '/' + $child.Name
        }

        $Writer.WriteStartElement('Directory')
        $Writer.WriteAttributeString('Id', (Get-StableId -Prefix 'dir_' -RelativePath $relativeChild))
        $Writer.WriteAttributeString('Name', $child.Name)
        Write-PayloadDirectory -Writer $Writer -Directory $child -RelativeDirectory $relativeChild -ShippedEditablePaths $ShippedEditablePaths -ComponentIds $ComponentIds -GeneratedFileCount $GeneratedFileCount -EmptyDirectoryCount $EmptyDirectoryCount
        $Writer.WriteEndElement()
    }
}

function New-PayloadFragment {
    param(
        [string]$PayloadRoot,
        [string]$FragmentPath,
        [string]$AdminFileConfigPath
    )

    $files = @(Get-ChildItem -LiteralPath $PayloadRoot -Recurse -Force -File)
    if ($files.Count -eq 0) {
        throw "The distribution payload '$PayloadRoot' contains no files."
    }
    $shippedEditablePaths = Read-AdminFileRules -ConfigPath $AdminFileConfigPath -PayloadRoot $PayloadRoot -PayloadFiles $files

    $componentIds = New-Object 'System.Collections.Generic.List[string]'
    $generatedFileCount = 0
    $emptyDirectoryCount = 0
    $settings = New-Object System.Xml.XmlWriterSettings
    $settings.Indent = $true
    $settings.Encoding = New-Object System.Text.UTF8Encoding($false)
    $writer = [System.Xml.XmlWriter]::Create($FragmentPath, $settings)

    try {
        $writer.WriteStartDocument()
        $writer.WriteStartElement('Wix', 'http://wixtoolset.org/schemas/v4/wxs')
        $writer.WriteStartElement('Fragment')
        # Windows Installer by default keeps an existing unversioned file that was modified after it
        # was created. A manual deployment that was updated in place has such files, and would keep
        # its old index.html. Mode "a" always replaces ordinary files; the shipped-editable files
        # are kept by NeverOverwrite on their components.
        $writer.WriteStartElement('Property')
        $writer.WriteAttributeString('Id', 'REINSTALLMODE')
        $writer.WriteAttributeString('Value', 'amus')
        $writer.WriteEndElement()
        $writer.WriteStartElement('DirectoryRef')
        $writer.WriteAttributeString('Id', 'INSTALLFOLDER')
        Write-PayloadDirectory -Writer $writer -Directory (Get-Item -LiteralPath $PayloadRoot) -RelativeDirectory '' -ShippedEditablePaths $shippedEditablePaths -ComponentIds $componentIds -GeneratedFileCount ([ref]$generatedFileCount) -EmptyDirectoryCount ([ref]$emptyDirectoryCount)
        $writer.WriteEndElement()

        $writer.WriteStartElement('ComponentGroup')
        $writer.WriteAttributeString('Id', 'OpenDocViewerPayload')
        foreach ($componentId in $componentIds) {
            $writer.WriteStartElement('ComponentRef')
            $writer.WriteAttributeString('Id', $componentId)
            $writer.WriteEndElement()
        }
        $writer.WriteEndElement()
        $writer.WriteEndElement()
        $writer.WriteEndElement()
        $writer.WriteEndDocument()
    }
    finally {
        $writer.Dispose()
    }

    if ($generatedFileCount -ne $files.Count) {
        throw "Internal payload generation error: discovered $($files.Count) files but generated $generatedFileCount file components."
    }

    Write-Host "Generated WiX payload: $generatedFileCount files, $emptyDirectoryCount empty directories, $($shippedEditablePaths.Count) shipped-editable files."
}

function Invoke-ExternalSignScript {
    param(
        [string]$ScriptPath,
        [string]$MsiPath
    )

    # The helper uses exit 0 for SkipIfUnconfigured. Isolate that exit in an
    # in-process runspace so RequireSignature can still inspect the MSI.
    $runspace = [System.Management.Automation.Runspaces.RunspaceFactory]::CreateRunspace()
    $runspace.Open()
    $powerShell = [System.Management.Automation.PowerShell]::Create()
    try {
        $powerShell.Runspace = $runspace
        $runspace.SessionStateProxy.SetVariable('SignScript', $ScriptPath)
        $runspace.SessionStateProxy.SetVariable('msiPath', $MsiPath)
        $powerShell.AddScript({
            $LASTEXITCODE = 0
            & $SignScript -Path $msiPath -IncludePattern 'OpenDocViewer-*.msi' -SkipIfUnconfigured
            if ($LASTEXITCODE -ne 0) {
                throw "External signing helper exited with code $LASTEXITCODE."
            }
        }.ToString()) | Out-Null
        $output = $powerShell.Invoke()
        foreach ($item in $output) {
            Write-Host ([string]$item)
        }
        foreach ($warning in $powerShell.Streams.Warning) {
            Write-Warning $warning.Message
        }
        $skipReason = ''
        foreach ($information in $powerShell.Streams.Information) {
            $message = $information.ToString()
            Write-Host $message
            # The helper signals unresolved configuration via Write-Host and exit 0.
            if ($message -match '^Trusted Signing is not configured\b') {
                $skipReason = $message
            }
        }
        if ($powerShell.HadErrors) {
            $details = @($powerShell.Streams.Error | ForEach-Object { $_.ToString() }) -join '; '
            throw "Signing script failed: $details"
        }
        return $skipReason
    }
    finally {
        $powerShell.Dispose()
        $runspace.Dispose()
    }
}

if ($RequireSignature -and -not $Sign) {
    throw 'RequireSignature requires the Sign switch.'
}

$versionWasSpecified = $PSBoundParameters.ContainsKey('Version')
$repositoryRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$packageJsonPath = Join-Path $repositoryRoot 'package.json'
$packageJson = Get-Content -LiteralPath $packageJsonPath -Raw | ConvertFrom-Json
$resolvedVersion = if ($versionWasSpecified) { $Version } else { [string]$packageJson.version }
Assert-MsiVersion -Value $resolvedVersion
$resolvedProductCode = ''
if (-not [string]::IsNullOrWhiteSpace($ProductCode)) {
    $parsedProductCode = [Guid]::Empty
    if (-not [Guid]::TryParse($ProductCode, [ref]$parsedProductCode) -or $parsedProductCode -eq [Guid]::Empty) {
        throw "ProductCode '$ProductCode' is invalid. Use a non-empty GUID."
    }
    $resolvedProductCode = $parsedProductCode.ToString('B').ToUpperInvariant()
}

if ($PSCmdlet.ParameterSetName -eq 'Tag' -and -not $versionWasSpecified) {
    $tagVersion = $Tag.Substring(1)
    if ($tagVersion -ne $resolvedVersion) {
        throw "Tag '$Tag' identifies version $tagVersion, but package.json resolves to $resolvedVersion. Pass -Version explicitly to build a different MSI version."
    }
}

if ([string]::IsNullOrWhiteSpace($SignScript)) {
    $SignScript = Join-Path $repositoryRoot '..\OpenModulePlatform\scripts\deployment\sign-artifacts.ps1'
}
$SignScript = [System.IO.Path]::GetFullPath($SignScript)

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$resolvedOutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$msiBaseName = "OpenDocViewer-$resolvedVersion"
$msiPath = Join-Path $resolvedOutputDirectory ($msiBaseName + '.msi')
$workRoot = Join-Path $resolvedOutputDirectory ('.work-' + [Guid]::NewGuid().ToString('N'))
$extractionRoot = Join-Path $workRoot 'extracted'
$projectPath = Join-Path $repositoryRoot 'installer\OpenDocViewer.Installer.wixproj'
$adminFileConfigPath = Join-Path $PSScriptRoot 'standalone-installer-admin-files.json'
$objectDirectory = Join-Path $workRoot 'obj'
$binDirectory = Join-Path $workRoot 'bin'
$generatedFragment = Join-Path $objectDirectory 'GeneratedPayload.wxs'

New-Item -ItemType Directory -Path $extractionRoot -Force | Out-Null
New-Item -ItemType Directory -Path $objectDirectory -Force | Out-Null

try {
    if ($PSCmdlet.ParameterSetName -eq 'Tag') {
        $assetName = "OpenDocViewer-dist-$Tag.zip"
        $resolvedDistZip = Join-Path $workRoot $assetName
        Write-Host "Downloading release asset $assetName for $Tag..."
        & gh release download $Tag -R 'Optimal2/OpenDocViewer' -p $assetName --dir $workRoot
        if ($LASTEXITCODE -ne 0) {
            throw "gh release download failed with exit code $LASTEXITCODE."
        }
    }
    else {
        if (-not (Test-Path -LiteralPath $DistZip -PathType Leaf)) {
            throw "Distribution zip was not found: $DistZip"
        }
        $resolvedDistZip = (Resolve-Path -LiteralPath $DistZip).Path
    }

    if (-not (Test-Path -LiteralPath $resolvedDistZip -PathType Leaf)) {
        throw "Distribution zip was not found after download: $resolvedDistZip"
    }

    $zipHash = (Get-FileHash -LiteralPath $resolvedDistZip -Algorithm SHA256).Hash
    Write-Host "Input zip SHA-256: $zipHash"
    Write-Host "Input zip: $resolvedDistZip"

    Expand-Archive -LiteralPath $resolvedDistZip -DestinationPath $extractionRoot -Force
    $distDirectory = Get-ChildItem -LiteralPath $extractionRoot -Force -Directory |
        Where-Object { $_.Name -eq 'dist' } |
        Select-Object -First 1
    $payloadRoot = if ($null -ne $distDirectory) { $distDirectory.FullName } else { $extractionRoot }
    Write-Host "Payload root: $payloadRoot"

    New-PayloadFragment -PayloadRoot $payloadRoot -FragmentPath $generatedFragment -AdminFileConfigPath $adminFileConfigPath

    $buildArguments = @(
        'build',
        $projectPath,
        '-c', 'Release',
        '--no-incremental',
        "-p:ProductVersion=$resolvedVersion",
        "-p:PayloadFolder=$payloadRoot",
        "-p:GeneratedPayloadFragment=$generatedFragment",
        ('-p:BaseIntermediateOutputPath=' + $objectDirectory + '\'),
        ('-p:BaseOutputPath=' + $binDirectory + '\'),
        "-p:OutputName=$msiBaseName",
        "-p:OutputPath=$resolvedOutputDirectory"
    )
    if (-not [string]::IsNullOrEmpty($resolvedProductCode)) {
        $buildArguments += "-p:ProductCode=$resolvedProductCode"
    }
    & dotnet @buildArguments
    if ($LASTEXITCODE -ne 0) {
        throw "dotnet build failed with exit code $LASTEXITCODE."
    }
    if (-not (Test-Path -LiteralPath $msiPath -PathType Leaf)) {
        throw "Build completed but the expected MSI was not found: $msiPath"
    }

    if ($Sign) {
        $skipReason = ''
        if (-not (Test-Path -LiteralPath $SignScript -PathType Leaf)) {
            $skipReason = "Signing script was not found at '$SignScript'."
        }
        else {
            try {
                $skipReason = Invoke-ExternalSignScript -ScriptPath $SignScript -MsiPath $msiPath
            }
            catch {
                throw [System.Management.Automation.ErrorRecord]::new(
                    $_.Exception, 'StandaloneInstallerSigningFailed',
                    [System.Management.Automation.ErrorCategory]::InvalidResult, $msiPath)
            }
        }
        if ($skipReason) {
            $message = "Signing not configured: $skipReason"
            if ($RequireSignature) {
                throw [System.Management.Automation.ErrorRecord]::new(
                    [InvalidOperationException]::new($message), 'StandaloneInstallerSigningNotConfigured',
                    [System.Management.Automation.ErrorCategory]::ResourceUnavailable, $SignScript)
            }
            Write-Warning "$message MSI left unsigned."
        }
        else {
            $signature = Get-AuthenticodeSignature -LiteralPath $msiPath
            if ($signature.Status -ne 'Valid') {
                $message = "Signing failed: the MSI signature status is '$($signature.Status)'."
                if ($RequireSignature) {
                    throw [System.Management.Automation.ErrorRecord]::new(
                        [InvalidOperationException]::new($message), 'StandaloneInstallerSigningFailed',
                        [System.Management.Automation.ErrorCategory]::InvalidResult, $msiPath)
                }
                Write-Warning $message
            }
        }
    }

    $msiHash = (Get-FileHash -LiteralPath $msiPath -Algorithm SHA256).Hash
    $msiInfo = Get-Item -LiteralPath $msiPath
    Write-Host "MSI: $($msiInfo.FullName)"
    Write-Host "MSI size: $($msiInfo.Length) bytes"
    Write-Host "MSI SHA-256: $msiHash"
}
finally {
    if (Test-Path -LiteralPath $workRoot) {
        Remove-Item -LiteralPath $workRoot -Recurse -Force
    }
}
