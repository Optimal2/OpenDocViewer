# Pester assertions are supplied by the repository's pinned Pester module.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseCompatibleCommands', '',
    Justification = 'Pester assertions are provided by the pinned module.')]
param()

# The B029-0 duplicate: without the merge, two -ArtifactConfigurationFile
# caller mappings for the same normalized path produced two package-manifest
# entries and ArtifactPackageExtractor threw on the duplicate at import.
# Merge-ComponentConfigurationMappings (ported from OpenModulePlatform
# df17e87c) runs here with an empty manifest list - this repository has no
# component-manifest configuration mappings - so a caller that names the same
# normalized path twice fails the build naming the component and the path.

Describe 'build-repository-objects.ps1 configuration mapping merge' {
    BeforeAll {
        $script:builderScript = Join-Path $PSScriptRoot 'build-repository-objects.ps1'
        $builderAst = [System.Management.Automation.Language.Parser]::ParseFile($script:builderScript, [ref]$null, [ref]$null)
        $mergeDefinition = $builderAst.Find({ param($node)
            $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and
                $node.Name -eq 'Merge-ComponentConfigurationMappings'
        }, $true)
        if ($null -eq $mergeDefinition) {
            throw 'Merge-ComponentConfigurationMappings was not found in build-repository-objects.ps1.'
        }
        . ([scriptblock]::Create($mergeDefinition.Extent.Text))

        $script:repositoryRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

        function Get-MergePlatformRoot {
            $candidates = @()
            if (-not [string]::IsNullOrWhiteSpace($env:OMP_PLATFORM_ROOT)) {
                $candidates += $env:OMP_PLATFORM_ROOT
            }
            if (-not [string]::IsNullOrWhiteSpace($env:OpenModulePlatformRoot)) {
                $candidates += $env:OpenModulePlatformRoot
            }
            $candidates += (Join-Path (Split-Path -Parent $script:repositoryRoot) 'OpenModulePlatform')
            foreach ($candidate in $candidates) {
                if (Test-Path -LiteralPath (Join-Path $candidate 'scripts\deployment\new-omp-artifact-package.ps1') -PathType Leaf) {
                    return $candidate
                }
            }
            return ''
        }
        $script:platformRoot = Get-MergePlatformRoot
        if (-not [string]::IsNullOrWhiteSpace($script:platformRoot)) {
            $script:packageScript = Join-Path $script:platformRoot 'scripts\deployment\new-omp-artifact-package.ps1'
        }

        $script:callerContent = '{ "Title": "caller" }'

        function New-MergeLayout {
            param([Parameter(Mandatory = $true)][string]$Root)

            $manifestFile = Join-Path $Root 'manifest-appsettings.json'
            $callerFile = Join-Path $Root 'caller-appsettings.json'
            $manifestSite = Join-Path $Root 'manifest-site.json'
            $callerSite = Join-Path $Root 'caller-site.json'
            [System.IO.File]::WriteAllText($manifestFile, '{ "Title": "manifest" }')
            [System.IO.File]::WriteAllText($callerFile, $script:callerContent)
            [System.IO.File]::WriteAllText($manifestSite, '{ "Title": "manifest" }')
            [System.IO.File]::WriteAllText($callerSite, $script:callerContent)

            $payload = Join-Path $Root 'payload'
            $null = New-Item -ItemType Directory -Path $payload -Force
            [System.IO.File]::WriteAllText((Join-Path $payload 'plugin.txt'), 'fixture')

            return [ordered]@{
                ManifestAppSettings = "appsettings.json=$manifestFile"
                CallerAppSettings   = "AppSettings.json=$callerFile"
                ManifestSite        = "config\site.json=$manifestSite"
                CallerSite          = "config/site.json=$callerSite"
            }
        }

        function Get-MergePackageManifest {
            param([Parameter(Mandatory = $true)][string]$PackagePath)

            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $archive = [System.IO.Compression.ZipFile]::OpenRead($PackagePath)
            try {
                $entry = $archive.Entries | Where-Object {
                    [string]::Equals(
                        $_.FullName.Replace('\', '/'),
                        'omp-artifact-package.json',
                        [StringComparison]::OrdinalIgnoreCase)
                } | Select-Object -First 1
                if ($null -eq $entry) {
                    throw "Package manifest is missing from '$PackagePath'."
                }

                $reader = [System.IO.StreamReader]::new($entry.Open())
                try {
                    return ($reader.ReadToEnd() | ConvertFrom-Json)
                }
                finally {
                    $reader.Dispose()
                }
            }
            finally {
                $archive.Dispose()
            }
        }

        function Get-MergePackageEntryText {
            param(
                [Parameter(Mandatory = $true)][string]$PackagePath,
                [Parameter(Mandatory = $true)][string]$EntryName
            )

            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $archive = [System.IO.Compression.ZipFile]::OpenRead($PackagePath)
            try {
                $entry = $archive.Entries | Where-Object {
                    [string]::Equals(
                        $_.FullName.Replace('\', '/'),
                        $EntryName.Replace('\', '/'),
                        [StringComparison]::OrdinalIgnoreCase)
                } | Select-Object -First 1
                if ($null -eq $entry) {
                    throw "Package entry '$EntryName' was not found in '$PackagePath'."
                }

                $reader = [System.IO.StreamReader]::new($entry.Open())
                try {
                    return $reader.ReadToEnd()
                }
                finally {
                    $reader.Dispose()
                }
            }
            finally {
                $archive.Dispose()
            }
        }

        function New-MergeBuilderRepo {
            param(
                [Parameter(Mandatory = $true)][string]$Root,
                [Parameter(Mandatory = $true)][string]$CallerOne,
                [Parameter(Mandatory = $true)][string]$CallerTwo
            )

            $null = New-Item -ItemType Directory -Path (Join-Path $Root 'artifacts') -Force
            [System.IO.File]::WriteAllText((Join-Path $Root 'omp-components.json'), @'
{
  "manifestVersion": 1,
  "repositoryKey": "fakerepo",
  "repositoryVersion": "1.0.0",
  "moduleDefinitions": [],
  "components": [
    {
      "componentKey": "fake-web",
      "moduleKey": "fake_module",
      "appKey": "fake_app",
      "packageType": "web-app",
      "targetName": "fake-target",
      "version": "9.9.9"
    }
  ]
}
'@)
            $outRoot = Join-Path $Root 'out'
            & $script:builderScript -RepositoryRoot $Root -OmpRepositoryRoot (Join-Path $Root 'platform-stub') `
                -OutputRoot $outRoot -ComponentKey 'fake-web' `
                -ArtifactConfigurationFile $CallerOne, $CallerTwo 3>$null 6>$null | Out-Null
        }
    }

    It 'Replaces the manifest mapping with the caller mapping for the same path, keeping order stable' {
        $layout = New-MergeLayout -Root $TestDrive
        $merged = Merge-ComponentConfigurationMappings `
            -ComponentKey 'fake-web' `
            -ManifestMappings @($layout.ManifestAppSettings, 'other.json=C:\x\other.json') `
            -CallerMappings @($layout.CallerAppSettings)

        $merged.Count | Should -Be 2
        $merged[0] | Should -Be $layout.CallerAppSettings
        $merged[1] | Should -Be 'other.json=C:\x\other.json'
    }

    It 'Treats case and slash variants as the same relative path' {
        $layout = New-MergeLayout -Root $TestDrive
        $merged = Merge-ComponentConfigurationMappings `
            -ComponentKey 'fake-web' `
            -ManifestMappings @($layout.ManifestSite) `
            -CallerMappings @($layout.CallerSite)

        $merged.Count | Should -Be 1
        $merged[0] | Should -Be $layout.CallerSite
    }

    It 'Fails when the caller names the same normalized path twice, naming the component and the path' {
        $layout = New-MergeLayout -Root $TestDrive
        $message = ''
        try {
            Merge-ComponentConfigurationMappings `
                -ComponentKey 'fake-web' `
                -ManifestMappings @() `
                -CallerMappings @($layout.CallerAppSettings, $layout.ManifestAppSettings) | Out-Null
        }
        catch {
            $message = $_.Exception.Message
        }

        $message | Should -Match "component 'fake-web'"
        $message | Should -Match 'appsettings\.json'
    }

    It 'Builds one package entry per path from the merged mappings, each carrying the caller content' {
        if ([string]::IsNullOrWhiteSpace($script:platformRoot)) {
            Set-ItResult -Skipped -Because 'no OpenModulePlatform checkout is beside the repository (CI deliberately provides none).'
        }

        $layout = New-MergeLayout -Root $TestDrive
        $merged = Merge-ComponentConfigurationMappings `
            -ComponentKey 'fake-web' `
            -ManifestMappings @($layout.ManifestAppSettings, $layout.ManifestSite) `
            -CallerMappings @($layout.CallerAppSettings, $layout.CallerSite)

        $zipPath = Join-Path $TestDrive 'merged.zip'
        & $script:packageScript `
            -ModuleKey 'fake_module' `
            -AppKey 'fake_app' `
            -PackageType 'web-app' `
            -TargetName 'fake-target' `
            -Version '9.9.9' `
            -PayloadPath (Join-Path $TestDrive 'payload') `
            -OutputPath $zipPath `
            -ConfigurationFile $merged | Out-Null

        $manifest = Get-MergePackageManifest -PackagePath $zipPath
        @($manifest.configurationFiles).Count | Should -Be 2
        @($manifest.configurationFiles | ForEach-Object { $_.relativePath }) | Should -Be @('AppSettings.json', 'config/site.json')

        $sources = @($manifest.configurationFiles | ForEach-Object { $_.source })
        $sources.Count | Should -Be 2
        Get-MergePackageEntryText -PackagePath $zipPath -EntryName $sources[0] | Should -Be $script:callerContent
        Get-MergePackageEntryText -PackagePath $zipPath -EntryName $sources[1] | Should -Be $script:callerContent
    }

    It 'Fails the full builder when the caller names the same normalized path twice' {
        $first = Join-Path $TestDrive 'caller-one.json'
        $second = Join-Path $TestDrive 'caller-two.json'
        [System.IO.File]::WriteAllText($first, $script:callerContent)
        [System.IO.File]::WriteAllText($second, $script:callerContent)
        $repo = Join-Path $TestDrive 'repo'
        $message = ''
        try {
            New-MergeBuilderRepo -Root $repo `
                -CallerOne "fake-web:appsettings.json=$first" `
                -CallerTwo "fake-web:AppSettings.json=$second"
        }
        catch {
            $message = $_.Exception.Message
        }

        $message | Should -Match "component 'fake-web'"
        $message | Should -Match 'appsettings\.json'
    }
}
