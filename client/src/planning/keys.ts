export const planningKeys = {
  templates: (ownerId: string) => ["planning", ownerId, "templates"] as const,
  evidence: (ownerId: string) => ["planning", ownerId, "evidence"] as const,
};
