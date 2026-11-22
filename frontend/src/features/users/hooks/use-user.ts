import { useEffect } from "react";
import { useAuth } from "@/context/use-auth";
import { useMeQuery } from "@/features/users/api/user.queries";

export function useUser() {
  const auth = useAuth();
  const query = useMeQuery(auth.isAuthenticated);

  useEffect(() => {
    if (query.data) auth.setUser(query.data.user);
  }, [auth, query.data]);

  return {
    ...query,
    user: query.data?.user ?? auth.user,
  };
}