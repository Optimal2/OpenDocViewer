# Pester assertions are supplied by the repository's pinned Pester module.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseCompatibleCommands', '',
    Justification = 'Pester assertions are provided by the pinned module.')]
param()

Describe 'build-repository-objects.ps1 platform root publishing' {
    BeforeAll {
        $script:builderScript = Join-Path $PSScriptRoot 'build-repository-objects.ps1'
        # The build script resolves the platform root through Get-OmpPlatformFullPath,
        # which rejects Unix absolute paths (see validate-component-versions.helpers.ps1),
        # so the publishing tests are skipped on non-Windows platforms.

        . (Join-Path $PSScriptRoot 'validate-component-versions.helpers.ps1')

        function Get-ExpectedCanonicalPlatformRoot {
            param([Parameter(Mandatory = $true)][string]$Path)

            return (Get-OmpCanonicalDirectoryPath -Path $Path).TrimEnd('\', '/')
        }

        function dotnet {
            $dotnetArguments = @($args | ForEach-Object { [string]$_ })
            [System.IO.File]::WriteAllLines($env:OMP_TEST_DOTNET_ARGUMENTS, $dotnetArguments)
            $outputIndex = [Array]::IndexOf($dotnetArguments, '-o')
            if ($outputIndex -ge 0) {
                $payloadPath = $dotnetArguments[$outputIndex + 1]
                $null = New-Item -ItemType Directory -Path $payloadPath -Force
                [System.IO.File]::WriteAllText((Join-Path $payloadPath 'payload.txt'), 'fake payload')
            }
            $global:LASTEXITCODE = 0
        }

        function New-PublishFixture {
            param([Parameter(Mandatory = $true)][string]$Root)

            $null = New-Item -ItemType Directory -Path (Join-Path $Root 'Consumer') -Force
            $null = New-Item -ItemType Directory -Path (Join-Path $Root 'scripts/deployment') -Force
            [System.IO.File]::WriteAllText((Join-Path $Root 'Consumer/Consumer.csproj'), '<Project Sdk="Microsoft.NET.Sdk" />')
            [System.IO.File]::WriteAllText((Join-Path $Root 'omp-components.json'), @'
{
  "manifestVersion": 1,
  "repositoryKey": "consumer",
  "repositoryVersion": "1.0.0",
  "moduleDefinitions": [],
  "components": [
    {
      "componentKey": "fake-worker",
      "moduleKey": "fake_module",
      "appKey": "fake_app",
      "packageType": "worker",
      "targetName": "fake-target",
      "version": "1.0.0",
      "projectPath": "Consumer/Consumer.csproj"
    }
  ]
}
'@)
            [System.IO.File]::WriteAllText((Join-Path $Root 'scripts/deployment/new-omp-artifact-package.ps1'), @'
param(
    [string]$ModuleKey,
    [string]$AppKey,
    [string]$PackageType,
    [string]$TargetName,
    [string]$Version,
    [string]$PayloadPath,
    [string]$OutputPath,
    [string[]]$ConfigurationFile,
    [string]$SourceRepositoryKey,
    [string]$SourceCommitSha,
    [switch]$SourceDirty
)
$packageRoot = Join-Path $OutputPath ('staging-' + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $packageRoot -Force
try {
    [System.IO.File]::WriteAllText((Join-Path $packageRoot 'omp-artifact-package.json'), '{"formatVersion":1}')
    $packageName = '{0}__{1}__{2}__{3}__{4}.zip' -f $ModuleKey, $AppKey, $PackageType, $TargetName, $Version
    Compress-Archive -Path (Join-Path $packageRoot 'omp-artifact-package.json') -DestinationPath (Join-Path $OutputPath $packageName) -Force
}
finally {
    Remove-Item -LiteralPath $packageRoot -Recurse -Force
}
'@)
        }

        function Invoke-PublishFixture {
            param(
                [Parameter(Mandatory = $true)][string]$Repository,
                [Parameter(Mandatory = $true)][string]$Platform,
                [Parameter(Mandatory = $true)][string]$Output
            )

            & $script:builderScript -RepositoryRoot $Repository -OmpRepositoryRoot $Platform `
                -OutputRoot $Output -ComponentKey 'fake-worker' -BuildArtifacts 3>$null 6>$null | Out-Null
        }
    }

    BeforeEach {
        $script:previousOmpPlatformRoot = $env:OMP_PLATFORM_ROOT
        $script:previousBuildPlatformRoot = $env:OpenModulePlatformRoot
        Remove-Item Env:\OMP_PLATFORM_ROOT -ErrorAction SilentlyContinue
        Remove-Item Env:\OpenModulePlatformRoot -ErrorAction SilentlyContinue

        $workRoot = Join-Path $TestDrive ([Guid]::NewGuid().ToString('N'))
        $script:consumer = Join-Path $workRoot 'consumer'
        $script:platform = Join-Path $workRoot 'platform'
        $script:output = Join-Path $workRoot 'output'
        New-PublishFixture -Root $script:consumer
        New-PublishFixture -Root $script:platform
        $script:previousDotnetArgumentsPath = $env:OMP_TEST_DOTNET_ARGUMENTS
        $env:OMP_TEST_DOTNET_ARGUMENTS = Join-Path $workRoot 'dotnet-arguments.txt'
    }

    AfterEach {
        if ($null -eq $script:previousDotnetArgumentsPath) { Remove-Item Env:\OMP_TEST_DOTNET_ARGUMENTS -ErrorAction SilentlyContinue } else { $env:OMP_TEST_DOTNET_ARGUMENTS = $script:previousDotnetArgumentsPath }
        if ($null -eq $script:previousOmpPlatformRoot) { Remove-Item Env:\OMP_PLATFORM_ROOT -ErrorAction SilentlyContinue } else { $env:OMP_PLATFORM_ROOT = $script:previousOmpPlatformRoot }
        if ($null -eq $script:previousBuildPlatformRoot) { Remove-Item Env:\OpenModulePlatformRoot -ErrorAction SilentlyContinue } else { $env:OpenModulePlatformRoot = $script:previousBuildPlatformRoot }
    }

    It 'rejects conflicting environment roots even with an explicit checkout' {
        $env:OMP_PLATFORM_ROOT = $script:platform
        $env:OpenModulePlatformRoot = $script:consumer
        { Invoke-PublishFixture -Repository $script:consumer -Platform $script:platform -Output $script:output } |
            Should -Throw -ExpectedMessage '*different platform checkouts*'
    }

    It 'passes the configured platform root to a consumer dotnet publish' -Skip:([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
        $configuredRoot = $script:platform + [System.IO.Path]::DirectorySeparatorChar
        $expectedRoot = Get-ExpectedCanonicalPlatformRoot -Path $script:platform

        Invoke-PublishFixture -Repository $script:consumer -Platform $configuredRoot -Output $script:output

        $dotnetArguments = @(Get-Content -LiteralPath $env:OMP_TEST_DOTNET_ARGUMENTS)
        $dotnetArguments[0] | Should -Be 'publish'
        $dotnetArguments | Should -Contain ('-p:OpenModulePlatformRoot={0}' -f $expectedRoot)
    }

    It 'does not add the platform root when publishing the platform itself' -Skip:([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
        # The consumer fixture carries the platform marker file too, so it can be
        # passed as its own platform root and the final paths compare equal.
        Invoke-PublishFixture -Repository $script:consumer -Platform $script:consumer -Output $script:output

        $dotnetArguments = @(Get-Content -LiteralPath $env:OMP_TEST_DOTNET_ARGUMENTS)
        $dotnetArguments[0] | Should -Be 'publish'
        @($dotnetArguments | Where-Object { $_ -like '-p:OpenModulePlatformRoot=*' }).Count | Should -Be 0
    }

    It 'uses OMP_PLATFORM_ROOT when no explicit platform root is passed' -Skip:([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
        # A consumer has no packaging script of its own; a repository that has
        # one is the platform and packages itself.
        Remove-Item -LiteralPath (Join-Path $script:consumer 'scripts\deployment\new-omp-artifact-package.ps1')
        $env:OMP_PLATFORM_ROOT = $script:platform + [System.IO.Path]::DirectorySeparatorChar
        $env:OpenModulePlatformRoot = $null
        $expectedRoot = Get-ExpectedCanonicalPlatformRoot -Path $script:platform

        & $script:builderScript -RepositoryRoot $script:consumer `
            -OutputRoot $script:output -ComponentKey 'fake-worker' -BuildArtifacts 3>$null 6>$null | Out-Null

        $dotnetArguments = @(Get-Content -LiteralPath $env:OMP_TEST_DOTNET_ARGUMENTS)
        $dotnetArguments[0] | Should -Be 'publish'
        $dotnetArguments | Should -Contain ('-p:OpenModulePlatformRoot={0}' -f $expectedRoot)
    }

    It 'matches the script canonicalization through a directory junction' -Skip:([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
        $platformAlias = Join-Path (Split-Path -Parent $script:platform) ('platform-alias-root-' + [Guid]::NewGuid().ToString('N'))
        $null = New-Item -ItemType Junction -Path $platformAlias -Target $script:platform
        $configuredRoot = $platformAlias + [System.IO.Path]::DirectorySeparatorChar
        $expectedRoot = Get-ExpectedCanonicalPlatformRoot -Path $script:platform

        Invoke-PublishFixture -Repository $script:consumer -Platform $configuredRoot -Output $script:output

        $dotnetArguments = @(Get-Content -LiteralPath $env:OMP_TEST_DOTNET_ARGUMENTS)
        $dotnetArguments[0] | Should -Be 'publish'
        $dotnetArguments | Should -Contain ('-p:OpenModulePlatformRoot={0}' -f $expectedRoot)
    }
}
