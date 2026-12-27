# OMP Object Builder

## Convenience Wrappers

Every OMP-compatible repository exposes the same command files in
`scripts\omp`:

```text
bump-version.cmd
build-universal-package.cmd
export-universal-package.cmd
```

The `.cmd` files are intended for Windows double-click usage and normal command
prompt usage. They call the matching PowerShell scripts with `-NoProfile` and
without `-ExecutionPolicy Bypass`. `build-universal-package.cmd` and
`bump-version.cmd` pause at the end by default so a double-clicked console
window stays open. For scripted validation, pass `--no-pause` as the first
argument:

```cmd
scripts\omp\build-universal-package.cmd --no-pause
```

All `.cmd` wrappers forward additional arguments to the underlying `.ps1`
script. Examples:

```cmd
scripts\omp\build-universal-package.cmd --no-pause -OutputDirectory <package-output-root>
scripts\omp\export-universal-package.cmd -AllComponents -BuildArtifacts -OutputPath <package-output-root>\my-package.zip
```

For most manual package builds, use `build-universal-package.cmd`. It defaults
to all components, builds artifact payloads, and writes one complete universal
package. `export-universal-package.cmd` is the lower-level exporter; use it when
you need explicit parameters such as host profiles, selected components, or
extra object files.

`bump-version.ps1` updates the current repository's `omp-components.json`.
It can bump repository, component, module-definition, and dashboard widget
versions. When module definitions are selected, or changed by a component bump
(see below), it also updates the referenced module-definition JSON files. When widget files are selected it updates both the
manifest `widgetVersion` and the referenced widget package JSON
`packageVersion`/`widgetVersion` values. Use the `.cmd` launcher for an
interactive double-click flow.

```powershell
.\scripts\omp\bump-version.ps1 -ComponentKey opendocviewer-web
.\scripts\omp\bump-version.ps1 -AllComponents -Part minor
.\scripts\omp\bump-version.ps1 -ModuleKey opendocviewer -UpdateModuleMinimums
# Only in repositories whose manifest has widgetFiles (OpenDocViewer has none):
.\scripts\omp\bump-version.ps1 -WidgetFile widgets/example-module-widgets.json
.\scripts\omp\bump-version.ps1 -AllWidgets
```

Double-click `bump-version.cmd` for an interactive version bump. The default
interactive choice is all artifact components and patch version bump. A component
bump also raises `compatibleArtifacts.maxVersion` in the component's module
definition when the new version exceeds it, and then bumps that definition's
`definitionVersion` in both the manifest and the module-definition JSON file.
Other module definitions are bumped only when selected. This command changes
files, so review `git diff` before building and committing.

When arguments are passed to `bump-version.cmd`, it runs the underlying
PowerShell script non-interactively. This is useful for scripted version bumps:

```cmd
scripts\omp\bump-version.cmd --no-pause -ComponentKey opendocviewer-web
scripts\omp\bump-version.cmd --no-pause -AllComponents -Part patch
```

`build-universal-package.ps1` is a friendlier wrapper around
`export-universal-package.ps1`. With no component selection it builds all
components and writes a universal zip named from `repositoryKey` and
`repositoryVersion`.

```powershell
.\scripts\omp\build-universal-package.ps1
.\scripts\omp\build-universal-package.ps1 -OutputDirectory <package-output-root>
```

The default output folder is `artifacts\universal-packages`. Set
`OMP_UNIVERSAL_PACKAGE_OUTPUT_DIR` to use a shared package folder without
hardcoding machine-specific paths in repositories.

`build-repository-objects.ps1` reads a repository's `omp-components.json` and
creates portable OMP objects:

```text
module-definitions/
artifacts/
host-configs/
config-overlays/
widgets/
widget-data/
```

Runtime configuration files (`appsettings.json`, `appsettings.*.json`,
`odv.site.config.js`) must never ship inside an artifact payload. The shared
helper `runtime-configuration-files.ps1` mirrors the canonical C# rule
(`OpenModulePlatform.Artifacts` `RuntimeConfigurationFiles` in the
OpenModulePlatform repository) at build time: fresh payload folders are
stripped before zipping, every produced or reused artifact zip is scanned
(including the nested `payload/artifact.zip`), and the build fails when a
runtime configuration file is found. A reused pre-built artifact that predates
the strip therefore fails loudly instead of being bundled. Run
`test-runtime-configuration-guard.ps1` to verify the mirror stays in parity
with the C# list and that the fail-fast guard and exporter wiring work on both
Windows PowerShell 5.1 and PowerShell 7+.

`validate-component-versions.ps1` runs Check 15 by calling the canonical
`validate-shared-scripts.ps1` in the OpenModulePlatform checkout. The platform
root is resolved from `-PlatformRepositoryRoot`, then `OMP_PLATFORM_ROOT`, then
`OpenModulePlatformRoot`, then a sibling `OpenModulePlatform` folder when the
validator is called directly. `scripts/local-ci.ps1` passes the root already
resolved for its module definition step and enables `-Strict` by default.
Run `test-check15-strict.ps1` to verify this wiring.

Use this script when a module repository needs to publish objects for Portal,
HostAgent import folders, or installer package libraries. Runtime or
customer-specific configuration should be supplied through command-line
mappings, not committed to the public repository.

For .NET components, this script publishes with deterministic MSBuild settings
and a stable `PathMap`. The same source and artifact version should therefore
produce identical import-relevant artifact payload bytes whether the package is
built from a repository script or by the Bootstrapper developer-source refresh.

Use `-WidgetFile` for dashboard widget JSON objects that should be copied into
the same output shape as the other portable OMP objects. Repository manifest
`widgetFiles` entries should normally be objects with `path` and
`widgetVersion`. The builder stamps the widget package root `packageVersion` and
each widget's `widgetVersion`, and writes default destinations as
`<name>__<widgetVersion>.json` so installer archives can keep several widget
versions side by side.

Use `-WidgetDataFile` for widget runtime-data zips that contain shared
`widget_data` JSON and referenced `widget_binary_data` rows. Portal can export
these objects from the universal package form for database-backed widget media
such as music-player tracks and custom blank-widget images. When Portal exports
runtime data together with dashboard widgets, the runtime-data package uses the
same `packageVersion` as the widget package so the universal manifest can track
the object version.

When `-ComponentKey` is used, the builder exports only those component artifact
packages and the module definition files whose `moduleKey` belongs to the
selected components. Use `-AllComponents` for a full repository package. A key
that matches no component is an error.

`-ArtifactConfigurationFile` entries are added when a package is built. The
builder stops when an entry names a component that is not selected, and when a
component with entries would reuse an existing package. Pass `-BuildArtifacts`
in the second case, or leave out `-UseExistingArtifacts`.

`export-universal-package.ps1` is the standard command that every
OMP-compatible module repository should expose at the same path. It uses the
object builder and then creates one universal zip with
`omp-universal-package.json` at the root. `export-universal-package.cmd` is the
matching double-click wrapper.

Examples:

```powershell
.\scripts\omp\export-universal-package.ps1 -AllComponents -BuildArtifacts

.\scripts\omp\export-universal-package.ps1 `
  -AllComponents `
  -BuildArtifacts `
  -TargetHostProfile example-host `
  -ArtifactConfigurationFile 'opendocviewer-web:odv.site.config.js=<config-root>\odv.site.config.js'

.\scripts\omp\export-universal-package.ps1 `
  -AllComponents `
  -BuildArtifacts `
  -HostProfilePath <profile-root>\example-host.package-profile.json `
  -OutputPath <package-output-root>\opendocviewer__example-host__20260525.zip
```

The optional host profile is JSON and can provide `targetHostProfile`,
`artifactConfigurationFiles`, `hostConfigurationFiles`, `configOverlayFiles`,
`widgetFiles`, `widgetDataFiles`, and `modules`.

Use `modules.<moduleKey>` when one shared host profile contains values for many
modules. The exporter applies only the segments that match module keys owned by
the current repository. Top-level `artifactConfigurationFiles` apply to every
repository, so an entry there for another repository's component is an error.

`build-universal-package.ps1` takes the host part of the default file name from
`-TargetHostProfile`, or from `targetHostProfile` in the host profile. With a
host profile that has none, pass `-TargetHostProfile` or `-OutputPath`.

Repositories that need to turn module-private settings into generated portable
objects can add an optional hook at
`scripts/omp/build-host-profile-objects.ps1`. The hook receives
`-RepositoryRoot`, `-OutputRoot`, `-HostProfilePath`, `-TargetHostProfile`,
`-ModuleKey`, and `-Configuration`, and should write generated host configs,
config overlays, widgets, or widget runtime-data zips below `OutputRoot`.

Keep private host profiles in the private installer or companion repository, not in
public module repositories.

## Validating Command Wrappers

Use `test-cmd-wrappers.ps1` to verify that repository `.cmd` package builders
can run without hanging. The validation always calls
`build-universal-package.cmd --no-pause`, redirects stdout/stderr to per-repo
log files, and terminates the whole command process tree if one repository
exceeds the configured timeout.

```powershell
.\scripts\omp\test-cmd-wrappers.ps1 -RepositoryName OpenModulePlatform -PerRepositoryTimeoutSeconds 1200

.\scripts\omp\test-cmd-wrappers.ps1 `
  -WorkspaceRoot "<workspace-root>" `
  -RepositoryName ExampleModuleA,ExampleModuleB,ExampleModuleC `
  -OutputRoot "$env:TEMP\omp-cmd-wrapper-validation\packages" `
  -LogRoot "$env:TEMP\omp-cmd-wrapper-validation\logs" `
  -PerRepositoryTimeoutSeconds 1800
```

With no `-RepositoryName`, the validator scans the workspace for sibling
repositories that contain both `omp-components.json` and
`scripts\omp\build-universal-package.cmd`. The default output and log folders
are below the current user's temp directory.

## PowerShell test coverage

| Test | Runs in CI (`omp-pwsh-tests`, ubuntu-latest) | Local / manual run | Why |
| --- | --- | --- | --- |
| `test-index-html-integrity.ps1` | Yes | `pwsh -File scripts/omp/test-index-html-integrity.ps1` | Self-contained: fake repo plus stub OMP root, temp dirs only. |
| `test-check15-strict.ps1` | Yes | `pwsh -File scripts/omp/test-check15-strict.ps1` | Stub platform roots; the real-checkout case skips itself when no OpenModulePlatform checkout is present. |
| `test-runtime-configuration-guard.ps1` | No | `pwsh -File scripts/omp/test-runtime-configuration-guard.ps1` (needs a sibling OpenModulePlatform checkout) | The parity section hard-requires the sibling checkout, which CI deliberately does not provide (same decision as Check 15 reporting NOT VERIFIED in the lockstep job). |
| `test-cmd-wrappers.ps1` | No | `pwsh -File scripts/omp/test-cmd-wrappers.ps1 -RepositoryName <name>` (Windows) | Windows-only by design (`cmd.exe`/`taskkill.exe`); runs a full universal-package build per repository (60-3600 s each). |
| `test-module-sql-import.ps1` | Yes, in its own job `module-sql-import` | `pwsh -File scripts/omp/test-module-sql-import.ps1 -PlatformRepositoryRoot <OpenModulePlatform checkout>` (also run by `scripts/local-ci.ps1`) | Uses the real embed tool and static SQL validator from an OpenModulePlatform checkout; needs .NET but no SQL Server. |
| `validate-component-versions.CompareVersionBump.Tests.ps1`, `validate-component-versions.StrictBump.Tests.ps1`, `build-repository-objects.PlatformRoot.Tests.ps1`, `build-repository-objects.ConfigurationMappingMerge.Tests.ps1`, `build-repository-objects.UnixPath.Tests.ps1` | Yes via `npm test` (`scripts/omp-script-tests.test.mjs`) | `pwsh -File scripts/run-omp-script-tests.ps1` (also run by `scripts/local-ci.ps1` through the Vitest suite) | Pester tests for strict `System.Version` bumps (fail closed on empty or unparseable versions), platform-root publishing to `dotnet publish`, caller artifact-configuration merging, and Unix-absolute platform roots. Throwaway git repositories under the temp directory; the platform-root publishing cases skip on non-Windows platforms, and the Unix-absolute dot-source cases skip on Windows. |

## Comparing Package Generation Paths

> Note: the comparison/validation helpers in this section
> (`merge-universal-package-objects.ps1`, `compare-universal-package-data.ps1`,
> `compare-artifact-payload-files.ps1`, `export-universal-object-root.ps1`) ship only
> with the `OpenModulePlatform` repository's `scripts/omp/`. Run them from an
> OpenModulePlatform checkout; they are not part of this repository.

Universal package validation should compare the import-relevant portable object
data, not the outer zip bytes. Zip timestamps, compression metadata, and the
package manifest `createdUtc` value may differ without changing what Portal or
HostAgent imports.

Use these helpers when validating that repository scripts, the Bootstrapper
developer-source refresh, and installer exports produce the same objects:

```powershell
.\scripts\omp\merge-universal-package-objects.ps1 `
  -PackageRoot "$env:TEMP\omp-cmd-wrapper-validation\packages" `
  -OutputRoot "$env:TEMP\omp-cmd-wrapper-validation\aggregate-objects"

.\scripts\omp\compare-universal-package-data.ps1 `
  -FirstPackage "$env:TEMP\omp-cmd-wrapper-validation\aggregate-objects" `
  -SecondPackage "<installer-root>\data\global"

.\scripts\omp\compare-universal-package-data.ps1 `
  -FirstPackage "<installer-root>\exports\omp-universal__global__20260606.zip" `
  -SecondPackage "<installer-root>\data\global"
```

`merge-universal-package-objects.ps1` extracts many repository-level universal
packages into one object root and fails if two packages contain the same object
path with different content. `compare-universal-package-data.ps1` normalizes
universal object comparison and expands artifact packages before comparing
their payloads. `compare-artifact-payload-files.ps1` is available for a focused
artifact-to-artifact comparison when a single artifact identity is suspected.

The Bootstrapper installer refresh may keep local `*.zip.source-stamp.json`
files next to artifact packages in its object archive. Those files are cache
metadata only: universal package export includes `artifacts/*.zip`, not the
stamp files, and importers ignore them.

To create a universal package from an already validated object root, use:

```powershell
.\scripts\omp\export-universal-object-root.ps1 `
  -ObjectRoot "<installer-root>\data\global" `
  -OutputPath "<package-output-root>\omp-universal__global__verified.zip"
```

That helper is intended for validation and developer packaging. Normal
repository builds should still use `build-universal-package.cmd` or
`export-universal-package.ps1`.
