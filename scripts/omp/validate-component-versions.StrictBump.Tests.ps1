[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseCompatibleCommands', '',
    Justification = 'Assertions use the repository Pester 5+ module.')]
param()

Describe 'Version bump checks require a strict System.Version increase' {
    BeforeAll {
        $script:validatorSource = Join-Path $PSScriptRoot 'validate-component-versions.ps1'
        $script:helpersSource = Join-Path $PSScriptRoot 'validate-component-versions.helpers.ps1'

        function Write-FixtureFile {
            param(
                [Parameter(Mandatory = $true)][string]$RootPath,
                [Parameter(Mandatory = $true)][string]$RelativePath,
                [Parameter(Mandatory = $true)][AllowEmptyString()][string]$Content
            )

            $fullPath = Join-Path $RootPath $RelativePath
            $directory = Split-Path -Parent $fullPath
            if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
                $null = New-Item -ItemType Directory -Path $directory -Force
            }
            [System.IO.File]::WriteAllText($fullPath, $Content, [System.Text.Encoding]::UTF8)
        }

        function Set-FixtureVersions {
            param(
                [Parameter(Mandatory = $true)][string]$RootPath,
                [string]$ComponentVersion,
                [string]$RepositoryVersion,
                [string]$ModuleDefinitionVersion,
                [string]$MinimumModuleVersion
            )

            $manifestPath = Join-Path $RootPath 'omp-components.json'
            $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($PSBoundParameters.ContainsKey('ComponentVersion')) {
                $manifest.components[0].version = $ComponentVersion
            }
            if ($PSBoundParameters.ContainsKey('RepositoryVersion')) {
                $manifest.repositoryVersion = $RepositoryVersion
            }
            if ($PSBoundParameters.ContainsKey('ModuleDefinitionVersion')) {
                $manifest.moduleDefinitions[0].definitionVersion = $ModuleDefinitionVersion
            }
            if ($PSBoundParameters.ContainsKey('MinimumModuleVersion')) {
                $manifest.components[0].minModuleDefinitionVersion = $MinimumModuleVersion
            }
            [System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 10), [System.Text.Encoding]::UTF8)
        }

        function Set-FixtureDefinitionVersion {
            param(
                [Parameter(Mandatory = $true)][string]$RootPath,
                [Parameter(Mandatory = $true)][string]$Version
            )

            $definitionPath = Join-Path $RootPath 'TestModule/test.module-definition.json'
            $definition = Get-Content -LiteralPath $definitionPath -Raw -Encoding UTF8 | ConvertFrom-Json
            $definition.definitionVersion = $Version
            [System.IO.File]::WriteAllText($definitionPath, ($definition | ConvertTo-Json -Depth 10), [System.Text.Encoding]::UTF8)
        }

        function Add-FixtureSourceChange {
            param([Parameter(Mandatory = $true)][string]$RootPath)

            Write-FixtureFile -RootPath $RootPath -RelativePath 'src/app.js' -Content "changed`n"
        }

        function Complete-FixtureCommit {
            param(
                [Parameter(Mandatory = $true)][string]$RootPath,
                [Parameter(Mandatory = $true)][string]$Message
            )

            & git -C $RootPath add -A
            if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }
            & git -C $RootPath commit -m $Message --quiet
            if ($LASTEXITCODE -ne 0) { throw 'git commit failed.' }
        }

        function New-FixtureRepository {
            param([Parameter(Mandatory = $true)][string]$RootPath)

            $null = New-Item -ItemType Directory -Path $RootPath -Force
            $ompScriptsDir = Join-Path $RootPath 'scripts/omp'
            $null = New-Item -ItemType Directory -Path $ompScriptsDir -Force
            Copy-Item -LiteralPath $script:validatorSource -Destination (Join-Path $ompScriptsDir 'validate-component-versions.ps1') -Force
            Copy-Item -LiteralPath $script:helpersSource -Destination (Join-Path $ompScriptsDir 'validate-component-versions.helpers.ps1') -Force

            Write-FixtureFile -RootPath $RootPath -RelativePath 'package.json' -Content '{"name":"fixture"}'
            Write-FixtureFile -RootPath $RootPath -RelativePath 'src/app.js' -Content "baseline`n"
            Write-FixtureFile -RootPath $RootPath -RelativePath 'TestModule/sql/init.sql' -Content 'SELECT 1;'
            Write-FixtureFile -RootPath $RootPath -RelativePath 'TestModule/test.module-definition.json' -Content (@{
                moduleKey = 'test_module'
                definitionVersion = '1.0.0'
                sqlScripts = @(
                    @{ path = 'TestModule/sql/init.sql' }
                )
            } | ConvertTo-Json -Depth 10)
            Write-FixtureFile -RootPath $RootPath -RelativePath 'omp-components.json' -Content (@{
                manifestVersion = 1
                repositoryKey = 'testrepo'
                repositoryVersion = '1.0.0'
                moduleDefinitions = @(
                    @{
                        moduleKey = 'test_module'
                        definitionVersion = '1.0.0'
                        path = 'TestModule/test.module-definition.json'
                    }
                )
                components = @(
                    @{
                        componentKey = 'test_app'
                        packageType = 'web-app'
                        moduleKey = 'test_module'
                        appKey = 'test_app'
                        version = '1.0.0'
                        projectPath = '.'
                        minModuleDefinitionVersion = '1.0.0'
                    }
                )
            } | ConvertTo-Json -Depth 10)

            & git -C $RootPath init --quiet
            if ($LASTEXITCODE -ne 0) { throw 'git init failed.' }
            & git -C $RootPath config core.autocrlf false
            if ($LASTEXITCODE -ne 0) { throw 'git config core.autocrlf failed.' }
            & git -C $RootPath config commit.gpgsign false
            if ($LASTEXITCODE -ne 0) { throw 'git config commit.gpgsign failed.' }
            & git -C $RootPath config user.email 'test@example.com'
            if ($LASTEXITCODE -ne 0) { throw 'git config user.email failed.' }
            & git -C $RootPath config user.name 'Test User'
            if ($LASTEXITCODE -ne 0) { throw 'git config user.name failed.' }
            Complete-FixtureCommit -RootPath $RootPath -Message 'Initial commit'

            return [pscustomobject]@{
                RootPath = $RootPath
                ValidatorPath = (Join-Path $ompScriptsDir 'validate-component-versions.ps1')
                BaseCommit = (& git -C $RootPath rev-parse HEAD).Trim()
            }
        }

        function Add-FixtureSharedProject {
            param([Parameter(Mandatory = $true)][string]$RootPath)

            $sharedDirectory = Join-Path $RootPath 'SharedLib'
            $null = New-Item -ItemType Directory -Path $sharedDirectory -Force
            Write-FixtureFile -RootPath $RootPath -RelativePath 'SharedLib/SharedLib.csproj' -Content "<Project Sdk=`"Microsoft.NET.Sdk`">`r`n  <PropertyGroup>`r`n    <TargetFramework>net8.0</TargetFramework>`r`n  </PropertyGroup>`r`n</Project>`r`n"
            Write-FixtureFile -RootPath $RootPath -RelativePath 'SharedLib/Shared.cs' -Content 'class Shared { }'

            $manifestPath = Join-Path $RootPath 'omp-components.json'
            $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
            $manifest | Add-Member -NotePropertyName sharedProjects -NotePropertyValue @(
                [pscustomobject]@{
                    projectPath = 'SharedLib/SharedLib.csproj'
                    consumers = @('test_app')
                    externalConsumers = @()
                }
            )
            [System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 10), [System.Text.Encoding]::UTF8)
        }

        function Invoke-FixtureValidator {
            param(
                [Parameter(Mandatory = $true)][string]$ValidatorPath,
                [string]$BaseCommit = '',
                [switch]$Strict
            )

            $savedAllowMissing = $env:OMP_ALLOW_MISSING_PLATFORM
            $savedOmpRoot = $env:OMP_PLATFORM_ROOT
            $savedBuildRoot = $env:OpenModulePlatformRoot
            try {
                Remove-Item Env:\OMP_PLATFORM_ROOT -ErrorAction SilentlyContinue
                Remove-Item Env:\OpenModulePlatformRoot -ErrorAction SilentlyContinue
                # Check 15 needs a platform checkout; these fixtures have none, so
                # the explicit NOT VERIFIED exception keeps it out of the verdict.
                $env:OMP_ALLOW_MISSING_PLATFORM = '1'

                $arguments = @{}
                if (-not [string]::IsNullOrWhiteSpace($BaseCommit)) {
                    $arguments['BaseCommit'] = $BaseCommit
                }
                if ($Strict) {
                    $arguments['Strict'] = $true
                }

                $output = ''
                $exitCode = $null
                try {
                    $output = & $ValidatorPath @arguments *>&1 | Out-String -Width 4096
                }
                catch {
                    $output += $_.Exception.Message
                }
                finally {
                    $exitCode = $LASTEXITCODE
                }

                return [pscustomobject]@{
                    ExitCode = $exitCode
                    Output = $output
                }
            }
            finally {
                if ($null -eq $savedAllowMissing) { Remove-Item Env:\OMP_ALLOW_MISSING_PLATFORM -ErrorAction SilentlyContinue } else { $env:OMP_ALLOW_MISSING_PLATFORM = $savedAllowMissing }
                if ($null -eq $savedOmpRoot) { Remove-Item Env:\OMP_PLATFORM_ROOT -ErrorAction SilentlyContinue } else { $env:OMP_PLATFORM_ROOT = $savedOmpRoot }
                if ($null -eq $savedBuildRoot) { Remove-Item Env:\OpenModulePlatformRoot -ErrorAction SilentlyContinue } else { $env:OpenModulePlatformRoot = $savedBuildRoot }
            }
        }
    }

    BeforeEach {
        $script:repoRoot = Join-Path ([System.IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString('N'))
    }

    AfterEach {
        if (Test-Path -LiteralPath $script:repoRoot -PathType Container) {
            Remove-Item -LiteralPath $script:repoRoot -Recurse -Force
        }
    }

    It 'Rejects a source change on a branch whose fork version is below the origin/main tip' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        $forkCommit = (& git -C $script:repoRoot rev-parse HEAD).Trim()

        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '1.0.1' -RepositoryVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Advance the base tip'
        $baseTip = (& git -C $script:repoRoot rev-parse HEAD).Trim()
        & git -C $script:repoRoot branch stale $forkCommit
        if ($LASTEXITCODE -ne 0) { throw 'git branch failed.' }
        & git -C $script:repoRoot update-ref refs/remotes/origin/main $baseTip
        if ($LASTEXITCODE -ne 0) { throw 'git update-ref failed.' }
        & git -C $script:repoRoot checkout --quiet stale
        if ($LASTEXITCODE -ne 0) { throw 'git checkout failed.' }

        Add-FixtureSourceChange -RootPath $script:repoRoot
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Change source without rebasing or bumping'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "Component 'test_app' version must be strictly greater than the baseline version: baseline '1\.0\.1', current '1\.0\.0'"
    }

    It 'Rejects a lowered component version even when repositoryVersion increases' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Add-FixtureSourceChange -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '0.9.9' -RepositoryVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Lower the component version'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "Component 'test_app' version must be strictly greater than the baseline version: baseline '1\.0\.0', current '0\.9\.9'"
    }

    It 'Rejects a lowered repositoryVersion even when the component version increases' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Add-FixtureSourceChange -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '1.0.1' -RepositoryVersion '0.9.9'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Lower the repository version'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "repositoryVersion must be strictly greater than the baseline version: baseline '1\.0\.0', current '0\.9\.9'"
    }

    It 'Rejects lowered manifest and module-definition versions after SQL changes' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Write-FixtureFile -RootPath $script:repoRoot -RelativePath 'TestModule/sql/init.sql' -Content 'SELECT 2;'
        Set-FixtureDefinitionVersion -RootPath $script:repoRoot -Version '0.9.9'
        Set-FixtureVersions -RootPath $script:repoRoot -ModuleDefinitionVersion '0.9.9' -MinimumModuleVersion '0.9.9'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Lower the module definition version'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "Manifest definitionVersion for module 'test_module' must be strictly greater than the baseline version: baseline '1\.0\.0', current '0\.9\.9'"
        $result.Output | Should -Match "Definition version for 'TestModule/test\.module-definition\.json' must be strictly greater than the baseline version: baseline '1\.0\.0', current '0\.9\.9'"
    }

    It 'Accepts strictly greater manifest and module-definition versions after SQL changes' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Write-FixtureFile -RootPath $script:repoRoot -RelativePath 'TestModule/sql/init.sql' -Content 'SELECT 2;'
        Set-FixtureDefinitionVersion -RootPath $script:repoRoot -Version '1.0.1'
        Set-FixtureVersions -RootPath $script:repoRoot -ModuleDefinitionVersion '1.0.1' -MinimumModuleVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Raise the module definition version'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Be 0
    }

    It 'Fails closed when a baseline version cannot be parsed' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion 'invalid-base' -RepositoryVersion 'invalid-base'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Create an invalid baseline'
        $baseCommit = (& git -C $script:repoRoot rev-parse HEAD).Trim()

        Add-FixtureSourceChange -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '1.0.0' -RepositoryVersion '1.0.0'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Repair versions and change source'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $baseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "could not be compared as \[System\.Version\]: baseline 'invalid-base', current '1\.0\.0'"
    }

    It 'Fails closed when the current component version is empty' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Add-FixtureSourceChange -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '' -RepositoryVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Clear the component version with a source change'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "Component 'test_app' version could not be compared as \[System\.Version\]: baseline '1\.0\.0', current ''"
    }

    It 'Fails closed when a different current version is not parseable' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Add-FixtureSourceChange -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion 'not-a-version' -RepositoryVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Write an unparseable component version'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "Component 'test_app' version could not be compared as \[System\.Version\]: baseline '1\.0\.0', current 'not-a-version'"
    }

    It 'Rejects a lowered shared-project consumer version' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Add-FixtureSharedProject -RootPath $script:repoRoot
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Add shared project'
        $baseCommit = (& git -C $script:repoRoot rev-parse HEAD).Trim()

        Write-FixtureFile -RootPath $script:repoRoot -RelativePath 'SharedLib/Shared.cs' -Content 'class Shared { int value; }'
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '0.9.9' -RepositoryVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Lower the shared-project consumer version'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $baseCommit

        $result.ExitCode | Should -Not -Be 0
        $result.Output | Should -Match "Component 'test_app' version must be strictly greater than the baseline version: baseline '1\.0\.0', current '0\.9\.9'"
    }

    It 'Accepts strictly greater component and repository versions for a source change' {
        $repo = New-FixtureRepository -RootPath $script:repoRoot
        Add-FixtureSourceChange -RootPath $script:repoRoot
        Set-FixtureVersions -RootPath $script:repoRoot -ComponentVersion '1.0.1' -RepositoryVersion '1.0.1'
        Complete-FixtureCommit -RootPath $script:repoRoot -Message 'Bump versions with the source change'

        $result = Invoke-FixtureValidator -ValidatorPath $repo.ValidatorPath -BaseCommit $repo.BaseCommit

        $result.ExitCode | Should -Be 0
    }
}
