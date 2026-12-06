import { useQuery } from "@tanstack/react-query";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { exerciseKeys, getExercise } from "./api.ts";

export { useWorkspaceAccount as useExerciseAccount };

export function useExercise(id: string) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: exerciseKeys.detail(ownerId, id),
    queryFn: ({ signal }) => getExercise(accessToken, id, signal),
  });
}
