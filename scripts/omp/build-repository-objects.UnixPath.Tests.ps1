# Pester assertions are supplied by the repository's pinned Pester module.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseCompatibleCommands', '',
    Justification = 'Pester assertions are provided by the pinned module.')]
param()

# The Linux CI regression: the platform-root port routed every finalized path
# through the shared Get-OmpPlatformFullPath, which rejects Unix absolute
# paths as root-relative (helpers.ps1:105). Dot-sourcing
# build-repository-objects.ps1 with /tmp/... fake roots - exactly what
# test-index-html-integrity.ps1 does in CI job omp-pwsh-tests - threw on load.
# The fix keeps Unix absolute paths on the local normalization on non-Windows
# hosts; Windows routing through the helper is unchanged (C056-0). The
# Unix-absolute tests are skipped on Windows, where [System.IO.Path] always
# drive-qualifies the path before the helper sees it, so only a Linux host
# (CI) can show the throw.

Describe 'build-repository-objects.ps1 Unix absolute paths' {
    BeforeAll {
        $script:builderScript = Join-Path $PSScriptRoot 'build-repository-objects.ps1'
        . (Join-Path $PSScriptRoot 'validate-component-versions.helpers.ps1')

        $builderAst = [System.Management.Automation.Language.Parser]::ParseFile($script:builderScript, [ref]$null, [ref]$null)
        foreach ($wantedFunction in @('Resolve-PathFromBase', 'Get-BuildRepositoryFinalPath')) {
            $definition = $builderAst.Find({ param($node)
                $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and
                    $node.Name -eq $wantedFunction
            }, $true)
            if ($null -eq $definition) {
                throw "$wantedFunction was not found in build-repository-objects.ps1."
            }
            . ([scriptblock]::Create($definition.Extent.Text))
        }

        function New-UnixPathLayout {
            param([Parameter(Mandatory = $true)][string]$Name)

            $layout = Join-Path ([System.IO.Path]::GetTempPath()) ('odv-unix-path-' + $Name + '-' + [Guid]::NewGuid().ToString('N'))
            $platform = Join-Path $layout 'fake-omp'
            $null = New-Item -ItemType Directory -Path $platform -Force
            return [pscustomobject]@{ Layout = $layout; Platform = $platform }
        }
    }

    BeforeEach {
        $script:previousOmpPlatformRoot = $env:OMP_PLATFORM_ROOT
        $script:previousBuildPlatformRoot = $env:OpenModulePlatformRoot
        Remove-Item Env:\OMP_PLATFORM_ROOT -ErrorAction SilentlyContinue
        Remove-Item Env:\OpenModulePlatformRoot -ErrorAction SilentlyContinue
    }

    AfterEach {
        if ($null -eq $script:previousOmpPlatformRoot) { Remove-Item Env:\OMP_PLATFORM_ROOT -ErrorAction SilentlyContinue } else { $env:OMP_PLATFORM_ROOT = $script:previousOmpPlatformRoot }
        if ($null -eq $script:previousBuildPlatformRoot) { Remove-Item Env:\OpenModulePlatformRoot -ErrorAction SilentlyContinue } else { $env:OpenModulePlatformRoot = $script:previousBuildPlatformRoot }
    }

    It 'finalizes a Unix-absolute path without the shared-helper throw' -Skip:([System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT) {
        $layout = New-UnixPathLayout -Name 'final'
        try {
            $final = Get-BuildRepositoryFinalPath -Path $layout.Platform -BasePath $layout.Layout
            $final | Should -Be ([System.IO.Path]::GetFullPath($layout.Platform).TrimEnd('\', '/'))
        }
        finally {
            Remove-Item -LiteralPath $layout.Layout -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    It 'dot-sources the builder with Unix-absolute roots' -Skip:([System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT) {
        $workRoot = Join-Path ([System.IO.Path]::GetTempPath()) ('odv-unix-dotsource-' + [Guid]::NewGuid().ToString('N'))
        $fakeRepo = Join-Path $workRoot 'fake-repo'
        $fakeOmp = Join-Path $workRoot 'fake-omp'
        $fakeOut = Join-Path $workRoot 'objects'
        try {
            $null = New-Item -ItemType Directory -Path $fakeRepo -Force
            $null = New-Item -ItemType Directory -Path (Join-Path $fakeOmp (Join-Path 'scripts' 'deployment')) -Force
            Set-Content -LiteralPath (Join-Path $fakeOmp (Join-Path 'scripts' (Join-Path 'deployment' 'new-omp-artifact-package.ps1'))) -Value '# stub' -Encoding UTF8
            $fakeManifest = @{
                manifestVersion = 1
                repositoryKey = 'fakerepo'
                repositoryVersion = '1.0.0'
                moduleDefinitions = @()
                components = @()
            }
            ($fakeManifest | ConvertTo-Json -Depth 8) |
                Set-Content -LiteralPath (Join-Path $fakeRepo 'omp-components.json') -Encoding UTF8

            # Before the fix this threw helpers.ps1:105 while resolving the
            # platform root on load; a throw fails this test.
            . $script:builderScript -RepositoryRoot $fakeRepo -OutputRoot $fakeOut -OmpRepositoryRoot $fakeOmp
            ($null -ne (Get-Command -Name 'Update-OpenDocViewerIndexHtmlIntegrity' -ErrorAction SilentlyContinue)) | Should -Be $true
        }
        finally {
            Remove-Item -LiteralPath $workRoot -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    It 'keeps routing drive-absolute Windows paths through the shared helper' -Skip:([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
        $layout = New-UnixPathLayout -Name 'win'
        try {
            $expected = Get-OmpPlatformFullPath -Path $layout.Platform -BasePath $layout.Layout
            $final = Get-BuildRepositoryFinalPath -Path $layout.Platform -BasePath $layout.Layout
            $final | Should -Be $expected
        }
        finally {
            Remove-Item -LiteralPath $layout.Layout -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    It 'anchors a relative path at the base path' {
        $layout = New-UnixPathLayout -Name 'relative'
        try {
            $relative = Join-Path 'sub' 'fake-omp'
            $null = New-Item -ItemType Directory -Path (Join-Path $layout.Layout $relative) -Force
            $final = Get-BuildRepositoryFinalPath -Path $relative -BasePath $layout.Layout
            $final | Should -Be ([System.IO.Path]::GetFullPath((Join-Path $layout.Layout $relative)).TrimEnd('\', '/'))
        }
        finally {
            Remove-Item -LiteralPath $layout.Layout -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}
