#Requires -Version 5.1
# Pester assertions are supplied by the repository's pinned Pester 6 module.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseCompatibleCommands', '',
    Justification = 'Pester 6 assertions are provided by the pinned module.')]
param()

# Loads the functions from the scripts themselves, so no repository, build or
# platform checkout is needed. OpenModulePlatform tests the complete scripts.
Describe 'OMP packaging and validation functions' {
    BeforeAll {
        $scriptFolder = $PSScriptRoot
        . (Join-Path $scriptFolder 'validate-component-versions.helpers.ps1')
        foreach ($source in @(
                @{ Script = 'build-repository-objects.ps1'; Functions = @('Merge-ComponentConfigurationMappings', 'Resolve-PathFromBase', 'Get-BuildRepositoryFinalPath', 'Find-OmpRepositoryRoot') }
            )) {
            $ast = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $scriptFolder $source.Script), [ref]$null, [ref]$null)
            foreach ($functionName in $source.Functions) {
                $definition = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $functionName }.GetNewClosure(), $true)
                . ([scriptblock]::Create($definition.Extent.Text))
            }
        }
    }

    BeforeEach {
        $workRoot = Join-Path $TestDrive ([Guid]::NewGuid().ToString('N'))
        $repository = Join-Path $workRoot 'repository'
        $null = New-Item -ItemType Directory -Path $repository
    }

    It 'names the component when a configuration mapping uses the path <Path>' -ForEach @(
        @{ Path = './config/site.json' }
        @{ Path = 'config\..\site.json' }
        @{ Path = 'C:\config\site.json' }
    ) {
        { Merge-ComponentConfigurationMappings -ComponentKey 'fake-web' -ManifestMappings @('config/site.json=C:\x\site.json') -CallerMappings @("$Path=C:\y\site.json") } |
            Should -Throw "*component 'fake-web'*must stay inside the package*"
    }

    It 'names the link and its target when a platform junction points nowhere' -Skip:([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
        $target = Join-Path $workRoot 'removed'
        $link = Join-Path $workRoot 'link'
        $null = New-Item -ItemType Directory -Path $target
        $null = New-Item -ItemType Junction -Path $link -Target $target
        [System.IO.Directory]::Delete($target)
        try {
            { Get-BuildRepositoryFinalPath -Path $link -BasePath $repository } | Should -Throw "*link' links to '*removed', which does not exist.*"
        }
        finally {
            # Remove-Item in Windows PowerShell 5.1 cannot remove such a link.
            [System.IO.Directory]::Delete($link)
        }
    }

    Context 'platform root' {
        BeforeEach {
            $savedRoots = @($env:OMP_PLATFORM_ROOT, $env:OpenModulePlatformRoot)
            $env:OMP_PLATFORM_ROOT = $null
            $env:OpenModulePlatformRoot = $null
            foreach ($checkout in 'OpenModulePlatform', 'other') {
                $deployment = Join-Path $workRoot "$checkout/scripts/deployment"
                $null = New-Item -ItemType Directory -Path $deployment -Force
                [System.IO.File]::WriteAllText((Join-Path $deployment 'new-omp-artifact-package.ps1'), '')
            }
        }

        AfterEach {
            $env:OMP_PLATFORM_ROOT, $env:OpenModulePlatformRoot = $savedRoots
        }

        It 'uses the sibling checkout when no root is named' {
            Find-OmpRepositoryRoot -ConfiguredRoot '' -CurrentRepositoryRoot $repository | Should -Be (Join-Path $workRoot 'OpenModulePlatform')
        }

        It 'refuses <Name> that is not a platform checkout instead of using the sibling' -ForEach @(
            @{ Name = 'OMP_PLATFORM_ROOT' }
            @{ Name = 'OpenModulePlatformRoot' }
        ) {
            [Environment]::SetEnvironmentVariable($Name, $repository, 'Process')

            { Find-OmpRepositoryRoot -ConfiguredRoot '' -CurrentRepositoryRoot $repository } | Should -Throw "*named by $Name is not a platform checkout*"
        }

        It 'refuses environment variables that name different checkouts' {
            $env:OMP_PLATFORM_ROOT = Join-Path $workRoot 'OpenModulePlatform'
            $env:OpenModulePlatformRoot = Join-Path $workRoot 'other'

            { Find-OmpRepositoryRoot -ConfiguredRoot '' -CurrentRepositoryRoot $repository } | Should -Throw '*name different platform checkouts*'
        }
    }
}
