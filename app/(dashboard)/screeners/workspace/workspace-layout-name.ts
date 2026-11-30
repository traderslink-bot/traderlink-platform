export function workspaceLayoutSaveName(input: string, layouts: readonly { name: string }[]): string {
  const name = input.trim();
  if (name) return name;
  const used = new Set(layouts.map(layout => layout.name.toLowerCase()));
  let index = 1;
  while (used.has(`layout ${index}`)) index++;
  return `Layout ${index}`;
}
