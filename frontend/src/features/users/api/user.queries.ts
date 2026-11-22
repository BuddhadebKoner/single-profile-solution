import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { userService } from "@/services/user.service";

export function useMeQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.me(),
    queryFn: userService.getMe,
    enabled,
  });
}