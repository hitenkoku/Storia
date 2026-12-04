type LinkedItem = { id: string; links: { id: string }[]; revisionIds: string[] };
type ItemRevision = { id: string; itemId: string };

/** Remove one item and its owned history, preserving every other item's content. */
export function deleteWorkItem<I extends LinkedItem, R extends ItemRevision>(
  workspace: { items: I[]; revisions: R[]; selectedId?: string },
  id: string,
) {
  if (!workspace.items.some((item) => item.id === id)) return workspace;
  const removedRevisionIds = new Set(workspace.revisions.filter((revision) => revision.itemId === id).map((revision) => revision.id));
  const items = workspace.items.filter((item) => item.id !== id).map((item) => ({
    ...item,
    links: item.links.filter((link) => link.id !== id),
    revisionIds: item.revisionIds.filter((revisionId) => !removedRevisionIds.has(revisionId)),
  })) as I[];
  return {
    ...workspace,
    items,
    revisions: workspace.revisions.filter((revision) => revision.itemId !== id),
    selectedId: items.find((item) => item.id === workspace.selectedId)?.id ?? items[0]?.id,
  };
}
