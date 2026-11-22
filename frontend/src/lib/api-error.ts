import axios from "axios";
import type { ApiErrorResponse } from "@/types/api.types";

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    return data?.message || data?.errors?.[0] || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
