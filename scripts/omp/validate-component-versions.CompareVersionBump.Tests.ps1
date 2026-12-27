# Pester assertions are supplied by the repository-pinned Pester module.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseCompatibleCommands', '',
    Justification = 'Pester assertions are provided by the repository-pinned module.')]
param()

Describe 'Compare-VersionBump fails closed on empty versions' {
    BeforeAll {
        $helpersPath = Join-Path $PSScriptRoot 'validate-component-versions.helpers.ps1'
        . $helpersPath
        $ErrorActionPreference = 'Stop'
    }

    It 'Fails closed when the current version is empty' {
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion '' -Field "Component 'test_app' version"

        $result.IsStrictBump | Should -Be $false
        $result.IsParseable | Should -Be $false
        $result.ValidationError | Should -Match "could not be compared as \[System\.Version\]: baseline '1\.0\.0', current ''"
    }

    It 'Fails closed when the current version is null' {
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion $null -Field "Component 'test_app' version"

        $result.IsStrictBump | Should -Be $false
        $result.IsParseable | Should -Be $false
        $result.ValidationError | Should -Match "could not be compared as \[System\.Version\]: baseline '1\.0\.0', current ''"
    }

    It 'Fails closed when the current version is whitespace' {
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion '   ' -Field "Component 'test_app' version"

        $result.IsStrictBump | Should -Be $false
        $result.IsParseable | Should -Be $false
        $result.ValidationError | Should -Match "could not be compared as \[System\.Version\]: baseline '1\.0\.0', current '   '"
    }

    It 'Fails closed when the base version is empty' {
        $result = Compare-VersionBump -BaseVersion '' -CurrentVersion '1.0.1' -Field "Component 'test_app' version"

        $result.IsStrictBump | Should -Be $false
        $result.IsParseable | Should -Be $false
        $result.ValidationError | Should -Match "could not be compared as \[System\.Version\]: baseline '', current '1\.0\.1'"
    }

    It 'Names the repositoryVersion field in the fail-closed error' {
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion '' -Field 'repositoryVersion'

        $result.IsStrictBump | Should -Be $false
        $result.ValidationError | Should -Match "repositoryVersion could not be compared as \[System\.Version\]: baseline '1\.0\.0', current ''"
    }

    It 'Names the definitionVersion field in the fail-closed error' {
        $field = "Definition version for 'TestModule/test.module-definition.json'"
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion '' -Field $field

        $result.IsStrictBump | Should -Be $false
        $result.ValidationError | Should -Match "could not be compared as \[System\.Version\]: baseline '1\.0\.0', current ''"
        $result.ValidationError | Should -Match 'TestModule/test\.module-definition\.json'
    }

    It 'Still accepts a strictly greater version' {
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion '1.0.1' -Field "Component 'test_app' version"

        $result.IsParseable | Should -Be $true
        $result.IsStrictBump | Should -Be $true
        $result.ValidationError | Should -Be ''
    }

    It 'Still rejects an equal version with the strict message' {
        $result = Compare-VersionBump -BaseVersion '1.0.0' -CurrentVersion '1.0.0' -Field "Component 'test_app' version"

        $result.IsParseable | Should -Be $true
        $result.IsStrictBump | Should -Be $false
        $result.ValidationError | Should -Match "must be strictly greater than the baseline version: baseline '1\.0\.0', current '1\.0\.0'"
    }
}
