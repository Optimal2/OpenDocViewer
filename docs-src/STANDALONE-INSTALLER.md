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

An SDK-style `.wixproj` is used instead of a global WiX installation or a dotnet local-tool manifest. `dotnet restore` obtains the exact `WixToolset.Sdk` NuGet package and `dotnet build` invokes it directly. This route also lets the real installer pass MSBuild properties and include a generated WiX file list. WiX v5's [`Files` harvesting and default installer behavior](https://wixtoolset.org/docs/fivefour/) are available if WP2 chooses to use them. No WiX extension is needed by the placeholder; any extension added later must be pinned to **5.0.2**, not a floating version.

From the repository root:

```powershell
dotnet restore .\installer\OpenDocViewer.Installer.wixproj
dotnet build .\installer\OpenDocViewer.Installer.wixproj --configuration Release --no-restore
```

The build writes the MSI below `installer/bin/`; both `bin/` and `obj/` are ignored. The current `Package.wxs` and `placeholder.txt` exist only to prove clean-checkout restore and MSI generation. They are not the production installer and WP2 replaces them.

## Building the MSI

WP2 will document the distribution-zip input, generated file list, package properties, and output path.

## Administrator-edited files

WP3 will define the files that upgrade, repair, and uninstall must preserve.

## Install, upgrade, uninstall

WP2 and WP4 will document and verify the per-machine installation and upgrade commands.

## Signature

WP4 will document local signing and signature/tamper verification. No signing configuration or credentials are stored in this repository.
