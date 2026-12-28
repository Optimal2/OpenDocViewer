// The registration script is declared repeatable, so running it again must not reset what an
// operator decided for an existing app instance. The script needs the platform's tables and
// cannot be executed here, so its MERGE statements are read as text.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(new URL('../sql/3-initialize-opendocviewer.sql', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/--[^\n]*/g, '');

/** Column names assigned in the WHEN MATCHED branch of the MERGE into a table. */
function updatedColumns(table) {
  const merge = sql.split(/\bMERGE\s+/).find((part) => part.startsWith(`${table} AS target`)) ?? '';
  const update = /WHEN MATCHED[\s\S]*?UPDATE SET([\s\S]*?)WHEN NOT MATCHED/.exec(merge)?.[1] ?? '';
  return Array.from(update.matchAll(/(\w+)\s*=/g), (match) => match[1]);
}

describe.each([
  ['omp.Modules', ['IsEnabled']],
  ['omp.Apps', ['IsEnabled']],
  ['omp.ModuleInstances', ['IsEnabled']],
  ['omp.InstanceTemplateModuleInstances', ['IsEnabled']],
  ['omp.AppInstances', ['HostId', 'RoutePath', 'PublicUrl', 'InstallPath', 'IsEnabled', 'IsAllowed', 'DesiredState']],
  ['omp.InstanceTemplateAppInstances', ['InstanceTemplateHostId', 'RoutePath', 'PublicUrl', 'InstallPath', 'IsEnabled', 'DesiredState']],
])('repeated registration of %s', (table, operatorColumns) => {
  it('updates package metadata but not the settings an operator owns', () => {
    const columns = updatedColumns(table);
    expect(columns).toContain('DisplayName');
    expect(columns.filter((column) => operatorColumns.includes(column))).toEqual([]);
  });
});
