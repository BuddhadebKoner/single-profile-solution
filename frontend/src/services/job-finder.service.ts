import { api } from "@/lib/axios";
import { tokenUtils } from "@/utils/token.utils";
import type {
  SearchProgress,
  SearchResultsResponse,
  SearchSession,
} from "@/features/job-finder/job-finder.types";

async function* readSseEvents(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal: AbortSignal,
) {
  const decoder = new TextDecoder();
  let buffer = "";
  while (!signal.aborted) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      yield buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");
    }
  }
}

export const jobFinderService = {
  startSearch() {
    return api
      .post<{ sessionId: string; status: string; reused: boolean }>(
        "/api/job-finder/search"
      )
      .then((response) => response.data);
  },
  getCurrentSession() {
    return api
      .get<{ session: SearchSession | null }>(
        "/api/job-finder/sessions/current",
      )
      .then((response) => response.data.session);
  },
  getHistory() {
    return api
      .get<{ sessions: SearchSession[] }>("/api/job-finder/sessions")
      .then((response) => response.data.sessions);
  },
  getProgress(sessionId: string) {
    return api
      .get<SearchProgress>(
        `/api/job-finder/sessions/${encodeURIComponent(sessionId)}/progress`,
      )
      .then((response) => response.data);
  },
  getResults(sessionId: string) {
    return api
      .get<SearchResultsResponse>(
        `/api/job-finder/sessions/${encodeURIComponent(sessionId)}/jobs`,
      )
      .then((response) => response.data);
  },
  cancelSearch(sessionId: string) {
    return api
      .post<{ session: SearchSession }>(
        `/api/job-finder/sessions/${encodeURIComponent(sessionId)}/cancel`,
      )
      .then((response) => response.data.session);
  },
  async streamProgress(
    sessionId: string,
    signal: AbortSignal,
    onProgress: (progress: SearchProgress) => void,
  ) {
    const baseURL = api.defaults.baseURL || window.location.origin;
    const url = new URL(
      `/api/job-finder/sessions/${encodeURIComponent(sessionId)}/events`,
      baseURL,
    );
    const token = tokenUtils.get();
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal,
    });
    if (!response.ok || !response.body) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message || "Could not connect to search progress.");
    }
    const reader = response.body.getReader();
    for await (const event of readSseEvents(reader, signal)) {
      if (event.startsWith("event: error")) {
        throw new Error("Live search progress is temporarily unavailable.");
      }
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n");
      if (!data) continue;
      const payload = JSON.parse(data) as SearchProgress;
      if (payload.session) onProgress(payload);
    }
  },
};
