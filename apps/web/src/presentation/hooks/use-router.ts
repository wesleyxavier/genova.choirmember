import { useMemo } from "react";
import { useNavigate } from "react-router";

export interface AppRouter {
  push: (to: string) => void;
  replace: (to: string) => void;
  back: () => void;
}

/** Navigation helper with the same shape the screens used before, built on React Router. */
export function useRouter(): AppRouter {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (to) => void navigate(to),
      replace: (to) => void navigate(to, { replace: true }),
      back: () => void navigate(-1),
    }),
    [navigate]
  );
}
