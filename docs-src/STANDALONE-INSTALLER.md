# Standalone MSI installer

This document lives in `docs-src/` because `npm run doc` generates the `docs/` directory and the repository ignores generated JSDoc output there.

## Toolchain and licence

**Decision, read on 2026-12-15: use WiX Toolset 5.0.2 under the Microsoft Reciprocal License (MS-RL), with no Open Source Maintenance Fee (OSMF).** The SDK is pinned exactly in `installer/OpenDocViewer.Installer.wixproj`.

### Licence and fee findings

The [WiX licence and lifecycle page](https://wixtoolset.org/about/license/) places the source code under MS-RL. It also quotes the .NET Foundation's clarification that installer packages merely produced by WiX are normally not derivative works of WiX; the product files in the MSI can retain their own licence. Changes distributed as part of the WiX Toolset itself remain subject to MS-RL.

The current [OSMF page](https://wixtoolset.org/osmf/) and [fee introduction and version clarification](https://github.com/wixtoolset/issues/issues/8974) establish that the fee started with WiX v6. It does not apply to the existing WiX v5 releases. The fee terms apply to use of the maintained binary releases, including the NuGet SDK used here; they do not change the MS-RL source licence.

| Candidate | Status for a company shipping a commercial product |
| --- | --- |
| WiX 7.0.1, the newest release | OSMF v1.1 applies to revenue-generating use of the binaries when annual gross revenue is at least US$10,000. An existing paid support or maintenance agreement with the maintainers provides an exemption. WiX v7 also requires explicit EULA acceptance before building. |
| WiX 6.0.2 | OSMF v1.0 applies to revenue-generating use, without the later US$10,000 threshold. A commercial company therefore pays while using it in a revenue-generating product. |
| WiX 5.0.2, the newest release before the fee | No OSMF applies. A commercial company can use the published SDK to build and ship its MSI without paying FireGiant or GitHub Sponsors. This is the selected version. |

For the fee-based versions, the [published WiX sponsorship tiers](https://github.com/wixtoolset/issues/issues/8974) are US$10/month for organizations with fewer than 20 people, US$40/month for 20-100 people, and US$60/month for more than 100 people (US$120, US$480, or US$720 per year respectively). The [GitHub Sponsors FAQ](https://github.com/sponsors/wixtoolset) says one payment covers the organization and all its products, including a free product made by a revenue-generating organization. WiX Developer Direct is a separate support offering, [starting at US$6,500/year](https://www.firegiant.com/pricing/), and includes the fee.

### Maintenance and security status

WiX v5 is no longer maintained for community users. The project's [lifecycle table](https://wixtoolset.org/about/license/) ended consumer security fixes for v5 on **2026-02-05**. Commercial extended support is available separately. This is a deliberate trade-off to avoid the OSMF, not a claim that v5 is still serviced.

The selected release includes the fixes for all three WiX security advisories found on the project's advisory list when read on 2026-12-15:

- [GHSA-7wh2-wxc7-9ph5 / CVE-2024-24810](https://github.com/wixtoolset/issues/security/advisories/GHSA-7wh2-wxc7-9ph5), Burn DLL redirection, fixed in the v4 line in 4.0.4 and present in v5 from its first release.
- [GHSA-rf39-3f98-xr7r / CVE-2024-29187](https://github.com/wixtoolset/issues/security/advisories/GHSA-rf39-3f98-xr7r), Burn binary hijacking as SYSTEM, fixed in the v4 line in 4.0.5 and included in v5.0.0.
- [GHSA-jx4p-m4wm-vvjg / CVE-2024-29188](https://github.com/wixtoolset/issues/security/advisories/GHSA-jx4p-m4wm-vvjg), elevated directory deletion through `RemoveFolderEx` and a junction, fixed in the v4 line in 4.0.5 and included in v5.0.0.

The [release notes](https://wixtoolset.org/docs/releasenotes/) confirm that v5.0.0 contains the latter two security fixes; v5.0.2 is a later servicing release in that line. WiX 7.0.1 also removed an unnecessary transitive .NET assembly after an October 2026 security update. The [maintainers' explanation](https://www.firegiant.com/blog/2026/10/26/wix-v701-is-now-available/) says WiX did not expose that dependency vulnerability; it was removed to produce a clean package for security scanners. It is therefore not a known unpatched WiX vulnerability that blocks use of 5.0.2. The unsupported status still requires monitoring before and during subsequent installer work.

### Restore mechanism

An SDK-style `.wixproj` is used instead of a global WiX installation or a dotnet local-tool manifest. `dotnet restore` obtains the exact `WixToolset.Sdk` NuGet package and `dotnet build` invokes it directly. The production build script supplies the payload and generated WiX file list to that project. No WiX extension is currently needed; any extension added later must be pinned to **5.0.2**, not a floating version.

From a clean checkout, run the production build script from the repository root with a distribution zip:

```powershell
pwsh -NoProfile -NonInteractive -File .\scripts\build-standalone-installer.ps1 -DistZip .\OpenDocViewer-dist-v2.13.0.zip -Version 2.13.0
```

The script restores the pinned SDK as part of `dotnet build` and extracts the zip into a unique temporary `.work-*` directory below the selected output directory. The generated `GeneratedPayload.wxs` and all WiX/MSBuild intermediate output also stay in that per-build directory, so concurrent builds from one checkout cannot mix payload lists or intermediate files. The work directory is removed when the build finishes. The MSI is written as `OpenDocViewer-<version>.msi` under `artifacts/standalone-installer/` by default. `installer/bin/`, `installer/obj/`, and `artifacts/standalone-installer*/` are generated, git-ignored output.

## Building the MSI

`scripts/build-standalone-installer.ps1` builds the production per-machine installer on Windows. It requires the .NET SDK and PowerShell 7 (`pwsh`; Windows PowerShell 5.1 does not work); the `-Tag` input and the publication script also require GitHub CLI (`gh`). The SDK-style project restores the exactly pinned WiX SDK through NuGet, so a clean checkout needs no global WiX installation or separate tool manifest.

Choose exactly one distribution input:

- `-DistZip <path>` uses an existing `OpenDocViewer-dist-<tag>.zip` file.
- `-Tag vX.Y.Z` downloads that asset from the existing GitHub release with `gh release download`.

The payload is the **contents** of the archive's top-level `dist/` directory. An archive with payload files at its root is accepted too; neither layout creates an extra `dist/` directory in the installation. The build extracts every payload file and generates a per-build `GeneratedPayload.wxs` with deterministic component identities while preserving subdirectories and empty leaf directories.

The MSI product version defaults to `package.json`. An explicit `-Version X.Y.Z` overrides it and is required when `-Tag` names a different version than the checkout's `package.json`. Windows Installer limits apply: major and minor must be at most 255, and build at most 65535.

From the repository root:

```powershell
pwsh -NoProfile -NonInteractive -File .\scripts\build-standalone-installer.ps1 -Tag v2.13.0
pwsh -NoProfile -NonInteractive -File .\scripts\build-standalone-installer.ps1 -DistZip .\OpenDocViewer-dist-v2.13.0.zip -Version 2.13.0
```

The output is `OpenDocViewer-<version>.msi` under `artifacts/standalone-installer/` by default; `-OutputDirectory` selects another destination. The script prints the input zip and output MSI SHA-256 hashes. A clean checkout restores the pinned SDK as part of `dotnet build`. The `artifacts/standalone-installer*/` output directories are generated and git-ignored.

### Optional signing during the build

`-Sign` calls the external signing helper after the MSI is built. By default this is the sibling OpenModulePlatform clone's `scripts/deployment/sign-artifacts.ps1`; `-SignScript` selects another local path. The helper is invoked as `-Path <msi> -IncludePattern 'OpenDocViewer-*.msi' -SkipIfUnconfigured`. Signing logic and its configuration stay outside this public repository.

If the signing helper is missing or exits successfully after using `Write-Host` to report `Trusted Signing is not configured`, `-Sign` emits a `Signing not configured:` warning and succeeds with an unsigned MSI. With `-Sign -RequireSignature`, the same condition fails the build. When the helper runs but the MSI signature status is other than `Valid`, the build reports `Signing failed:` as a warning with `-Sign` alone and as an error with `-Sign -RequireSignature`. An error from the helper itself fails either build.

```powershell
pwsh -NoProfile -NonInteractive -File .\scripts\build-standalone-installer.ps1 -Tag v2.13.0 -Sign -RequireSignature
```

## Administrator-edited files

The inventory below was checked against the actual `OpenDocViewer-dist-v2.13.0.zip` release asset. Paths are relative to `INSTALLFOLDER`, which receives the **contents** of the archive's top-level `dist/` directory. The same list is machine-readable in `scripts/standalone-installer-admin-files.json`. In that file an exact entry takes precedence over a glob, and an `admin-created` glob describes only files absent from the dist zip.

| Path | In dist zip? | Category | Evidence that an administrator edits or creates it |
| --- | --- | --- | --- |
| `web.config` | Yes | `shipped-editable` | The shipped file contains a narrower CSP template to replace with deployment URLs (`public/web.config:29-34`) and tells the operator to change framing policy or enable HSTS as appropriate (`public/web.config:153-160`). Deployment-specific CSP and `frame-ancestors` changes are also documented in `docs-src/deploy-ops.md:125-173`; upgrade guidance for an installation's own file appears in `release-notes/v2.12.0.md:37-39`. |
| `assets/watermarks/copy.png` | Yes | `shipped-editable` | This is the configured English transparent PNG (`public/odv.site.config.sample.js:439-452`). The print documentation allows deployment-local replacement artwork (`docs-src/printing.md:161-192`), so an existing in-place replacement must be preserved. |
| `assets/watermarks/kopia.png` | Yes | `shipped-editable` | The Swedish counterpart of the preceding entry, with the same evidence and preservation requirement. |
| `odv.site.config.js` | No | `admin-created` | The boot loader optionally probes this exact file beside `odv.config.js` (`src/app/bootConfig.js:169-180`). The administrator derives it from `odv.site.config.sample.js` (`docs-src/runtime-configuration.md`, sections "Primary config files" and "Compare Views and Printing"); the deployment owns it and it survives upgrades (`docs-src/architecture.md:274-277`). |
| `help/site/manual.en.html` | No | `admin-created` | A site manual is tried before the bundled default (`docs-src/runtime-configuration.md`, section "Help and About content"); `public/help/README.md:8-10` and `public/odv.site.config.sample.js:572-578` tell the deployment to create this file. Only `manual.en.sample.html` ships, and that template is never shown. |
| `help/site/manual.sv.html` | No | `admin-created` | The Swedish counterpart of the preceding entry, with the same evidence. |
| Other non-shipped files under `help/site/` | No | `admin-created` | Images, PDFs and further guides can live alongside the manual through relative links (`docs-src/runtime-configuration.md`, section "Help and About content"). The whole help tree is revalidated because site-managed content and its assets are replaced in place (`public/web.config:82-85`). |
| Other non-shipped files under `assets/watermarks/` | No | `admin-created` | `print.format.watermark.assets` can point to deployment-local transparent PNGs instead of the bundled files (`docs-src/printing.md:185-193`). Prefer a new, distinctly named file and a site-config reference over replacing either shipped PNG. |

The separate IIS proxy application is not part of the dist zip or this MSI. Its generated `web.config` and `IIS-ODVProxyApp/web.config.template` therefore do not belong in this inventory (`IIS-ODVProxyApp/README.md:34-40`). Likewise, no current administrator documentation supports editing the shipped logos, favicon, locale JSON, `index.html`, `odv.config.js`, sample files, bundled help, or other application assets in place. In particular, `odv.config.js` is replaced by every release (`docs-src/architecture.md:274-277`), bundled help must not be hand-edited (`docs-src/help-manuals.md:115-120`), and `index.html` must not be edited per installation (`docs-src/runtime-configuration.md`, section "CSP for OCR"). Site settings belong in `odv.site.config.js`, not in the default configuration.

### Required Windows Installer behaviour

| Category | First install | Upgrade and repair | Uninstall |
| --- | --- | --- | --- |
| `admin-created` | The MSI never installs these files because they are absent from the zip. If one already exists, leave it untouched. | Never overwrite, repair over, or delete it. Windows Installer does not remove files it did not install. | Leave the files and every non-empty directory containing them. Do not use `RemoveFile` or `RemoveFolderEx` wildcards on `INSTALLFOLDER`, `help/site/`, or `assets/watermarks/`. Ordinary directory cleanup may remove only directories that are empty. |
| `shipped-editable` | Install the zip copy when no file exists. If a manual zip deployment already left a file at this path, keep that existing file rather than replacing it. | Keep the existing file, whether edited or not. Repair may restore a file the administrator has deleted, but must not overwrite an existing one. An early major-upgrade removal must not delete it before the new product is laid down. | Keep the file. Do not remove it as an application-owned file, and do not remove a non-empty parent directory. |

For each `shipped-editable` exact-path entry, author a **separate WiX v5 `Component`** with a stable component identity across releases, its `File` as the explicit key path, and `Permanent="yes" NeverOverwrite="yes"` on the component. Do not group one of these files with ordinary application files. WiX defines `NeverOverwrite` to skip installing or reinstalling a component when its key-path file already exists while still registering the product as a client; this also covers a first MSI install over a manual zip deployment. `Permanent` prevents component removal during uninstall. Both attributes are necessary: `NeverOverwrite` alone does not protect the file when the old product is removed, and `Permanent` alone does not stop a new installation from overwriting it.

Every other payload file is an ordinary application file and must always be replaced, also in a first MSI install over a manual zip deployment. By default Windows Installer keeps an existing unversioned file that was modified after it was created, which is the state of a deployment that was updated by copying a newer release over the same folder. The generated payload fragment therefore sets `REINSTALLMODE` to `amus`. `NeverOverwrite` still keeps the `shipped-editable` files. Hashed assets from earlier releases that the MSI did not install stay in the folder; they are not used and can be removed.

This is particularly important with WiX `MajorUpgrade`'s default `Schedule="afterInstallValidate"`: `RemoveExistingProducts` then removes the old product before installing the new one. The permanent old component must survive that removal so that the new component encounters and preserves the existing file. Keep the default early schedule; do not attempt to solve this by moving removal later, which imposes stricter component-reference rules. See the WiX [`Component`](https://wixtoolset.org/docs/schema/wxs/component/) and [`MajorUpgrade`](https://wixtoolset.org/docs/schema/wxs/majorupgrade/) references.

The preservation rule deliberately means that even an unedited `web.config` or bundled watermark is not automatically refreshed by an MSI upgrade. After each upgrade, the administrator must compare these files with the new release and merge required product changes manually, especially IIS security, cache and rewrite changes. Keep deployment-specific CSP at the IIS/reverse-proxy layer instead where practical. After changing `odv.site.config.js`, re-check it against the new sample with `tools/site-config-generator/`; if the installed bootstrap carries a site-config SRI hash, regenerate the file and synchronized markup through the packaging procedure rather than editing only one side (`docs-src/deploy-ops.md:10-24`).

### Administrator rules and the extraction comparison

- Edit in place only the three exact `shipped-editable` paths above. Never edit another shipped application file.
- Put runtime overrides in `odv.site.config.js`; put site manuals and their linked assets under `help/site/`. Prefer separately named custom watermark files referenced by `odv.site.config.js` over replacing the shipped PNGs.
- Back up `web.config`, the watermark replacements, `odv.site.config.js`, and all administrator-created files under `help/site/` before an upgrade. Uninstall is intentionally not a way to remove this deployment-owned data.
- **No zip file is excluded from the MSI.** The later `msiexec /a` administrative-extraction versus zip byte-comparison must still find every zip file, including `web.config`, both watermark PNGs, and all sample templates. `NeverOverwrite` affects installation over an existing key-path file; it does not remove source files from the administrative image. Therefore the comparison needs no exclusions or special cases.

## Install, upgrade, uninstall

The MSI installs per machine for 64-bit Windows and normally requires an elevated Administrator command prompt. Its default destination is `OpenDocViewer` under the 64-bit Program Files directory; `INSTALLFOLDER` overrides it.

For an interactive installation, double-click the MSI or run:

```powershell
msiexec /i .\OpenDocViewer-X.Y.Z.msi
```

For a silent installation with a verbose log:

```powershell
msiexec /i .\OpenDocViewer-X.Y.Z.msi INSTALLFOLDER="C:\Program Files\OpenDocViewer" /qn /norestart /l*v install.log
```

To upgrade, install a newer MSI in the same way. The installer stores its folder in the registry (`HKLM\Software\OpenDocViewer`, value `InstallFolder`), and an upgrade without `INSTALLFOLDER` uses that folder; a value on the command line still decides. **An installation made by an MSI from before this was added has no stored folder.** If it is not in the default folder, give the same `INSTALLFOLDER` again in the first upgrade: without it the new version is installed in the default folder, and the application files are removed from the folder that IIS serves. Uninstalling removes the stored value. **An upgrade that fails or is cancelled after the old version has been removed leaves no version installed, and the stored folder is removed too.** Run the MSI again, and give `INSTALLFOLDER` if the installation was not in the default folder. The shared upgrade code and WiX `MajorUpgrade` remove the old product version and install the new payload; no separate uninstall is needed. `AllowSameVersionUpgrades="yes"` also makes a separately rebuilt MSI of the same version replace the registered product instead of leaving two side-by-side registrations. The resulting inclusive same-version Upgrade row is the intentional case covered by ICE61, so the project suppresses that single ICE warning; downgrade detection remains enabled. Back up and review deployment-owned files first as described in [Administrator-edited files](#administrator-edited-files). In particular, the preserved `web.config` and watermark replacements must be compared with the new release and merged manually when product changes require it.

A downgrade is refused by Windows Installer with `A newer version of OpenDocViewer is already installed. Uninstall it before installing this version.` Do not treat a downgrade as an in-place upgrade. If a rollback is deliberately required, uninstall the newer version first, verify that the administrator-owned files listed above remain intact, and then install the older MSI.

Uninstall through **Settings > Apps > Installed apps**, or run the following with the MSI for the installed version:

```powershell
msiexec /x .\OpenDocViewer-X.Y.Z.msi
```

Add `/qn /norestart` for silent uninstall. Administrator-created and shipped-editable files intentionally survive both upgrade and uninstall; see [Administrator-edited files](#administrator-edited-files) for the exact preservation rules and backup guidance.

The MSI installs only the static OpenDocViewer application. It does **not** create or configure an IIS site, application, application pool, or proxy. Create the IIS site or application that points at `INSTALLFOLDER` yourself; no script in this repository does it. Only when the optional log servers are used, run `scripts/Setup-IIS-ODVProxy.ps1` in Windows PowerShell 5.1 (`powershell.exe`) as administrator to create the separate log proxy application (default `/ODVProxy`), as documented in `docs-src/deploy-ops.md` and `IIS-ODVProxyApp/README.md`.

## Signature

Signing and publication happen only on the operator's machine, never in GitHub Actions. Configure and authenticate the external signing helper as described by that helper; no signing configuration, credentials, account names, or endpoint names are stored in this repository.

`scripts/publish-standalone-installer.ps1` performs the complete publication flow for an **existing** release tag:

1. Read the release and refuse a missing tag or a duplicate MSI asset name. `-Clobber` explicitly permits replacement of an existing MSI asset.
2. Download `OpenDocViewer-dist-<tag>.zip` with `gh release download` and print its SHA-256. The operator must check that hash against the expected release-asset digest before trusting the input.
3. Build the MSI with `-Sign -RequireSignature` and verify that `Get-AuthenticodeSignature` reports `Valid`. An unsigned or otherwise invalid MSI refuses the run with a non-zero exit and no upload.
4. Only after verification, attach the MSI with `gh release upload`, guarded by `ShouldProcess`. Print the final MSI SHA-256.

The script never creates a tag or release and never creates or edits release notes. Rehearse the complete download, build, signing and verification with `-WhatIf`; only the upload is skipped:

```powershell
pwsh -NoProfile -NonInteractive -File .\scripts\publish-standalone-installer.ps1 -Tag vX.Y.Z -WhatIf
pwsh -NoProfile -NonInteractive -File .\scripts\publish-standalone-installer.ps1 -Tag vX.Y.Z
```

`-SkipSign` is a test-only switch for proving the unsigned-MSI refusal path; it is not a publication option. The dedicated signature test builds and signs through the same required-signature path, verifies the signer and trusted-timestamp certificates, then flips one bit in a copy and requires the copy to become invalid:

```powershell
pwsh -NoProfile -NonInteractive -File .\scripts\test-standalone-installer-signature.ps1 -Tag vX.Y.Z
```

The test exits `0` when the original is `Valid` and the tampered copy has a different status. Exit `1` means an unexpected build or test error. Exit `2` means signing failed or a signature assertion failed. Exit `3` means **signing not configured - signature test NOT run** because the helper is missing or reports unresolved configuration. `-MsiPath` can test an existing MSI already signed by the build script.

To inspect an MSI manually, use either its **Properties > Digital Signatures** details or PowerShell:

```powershell
Get-AuthenticodeSignature -LiteralPath .\OpenDocViewer-X.Y.Z.msi | Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
Get-FileHash -LiteralPath .\OpenDocViewer-X.Y.Z.msi -Algorithm SHA256
```

### What the signature does and does not prove

A `Valid` Authenticode status with a trusted timestamp proves that the **MSI package bytes** have not changed since they were signed by the holder of the signing certificate, and that the signature was timestamped by the displayed timestamp authority. It gives installers and operators a package-integrity and signer-identity check.

It does **not** sign each file unpacked from the MSI. The installed static files carry no Authenticode signature of their own, so after installation the MSI signature does not protect them against later modification. Deployment ownership, filesystem permissions, and the administrator-file preservation and review rules remain necessary.

It also does **not** vouch for the distribution zip's source, build process, or release workflow. The operator's check of the downloaded zip SHA-256 against the expected release-asset digest is a separate input-integrity check; signing the resulting MSI cannot add provenance beyond that check.
