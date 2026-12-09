export const planningKeys = {
  templates: (ownerId: string) => ["planning", ownerId, "templates"] as const,
  template: (ownerId: string, id?: string) => [...planningKeys.templates(ownerId), id] as const,
  evidence: (ownerId: string) => ["planning", ownerId, "evidence"] as const,
};
