import * as jobFinderService from "./job-finder.service.js";
import { env } from "../../config/env.config.js";

function handleError(error, res, next) {
  if (error.status) {
    return res.status(error.status).json({
      message: error.message,
      errors: [error.message],
    });
  }
  next(error);
}

export async function createSearch(req, res, next) {
  try {
    const { session, reused } = await jobFinderService.createSearchSession(
      req.userId
    );
    if (session.status === "QUEUED") {
      await jobFinderService.queueSession(session);
    }
    return res.status(202).json({
      sessionId: session._id,
      status: session.status,
      reused,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getHistory(req, res, next) {
  try {
    const sessions = await jobFinderService.getSearchHistory(
      req.userId,
      req.query.limit
    );
    return res.status(200).json({ sessions });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getSession(req, res, next) {
  try {
    const session = await jobFinderService.getOwnedSearchSession(
      req.userId,
      req.params.sessionId
    );
    return res.status(200).json({ session });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getProgress(req, res, next) {
  try {
    const progress = await jobFinderService.getSearchProgress(
      req.userId,
      req.params.sessionId
    );
    return res.status(200).json(progress);
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function streamProgress(req, res, next) {
  try {
    const { sessionId } = req.params;
    let progress = await jobFinderService.getSearchProgress(
      req.userId,
      sessionId
    );
    res.status(200).set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    let closed = false;
    let pending = false;
    const terminalStatuses = new Set([
      "COMPLETED",
      "PARTIAL",
      "FAILED",
      "CANCELLED",
    ]);
    let timer;

    const sendProgress = (payload) => {
      res.write(`event: progress\ndata: ${JSON.stringify(payload)}\n\n`);
    };
    const finish = () => {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      res.end();
    };
    const onClose = () => {
      closed = true;
      clearInterval(timer);
    };

    sendProgress(progress);
    if (terminalStatuses.has(progress.session.status)) {
      return finish();
    }
    timer = setInterval(async () => {
      if (closed || pending) return;
      pending = true;
      try {
        progress = await jobFinderService.getSearchProgress(
          req.userId,
          sessionId
        );
        sendProgress(progress);
        if (terminalStatuses.has(progress.session.status)) finish();
      } catch (error) {
        if (!res.headersSent) next(error);
        else {
          res.write(
            `event: error\ndata: ${JSON.stringify({ message: "Unable to retrieve live progress" })}\n\n`
          );
          finish();
        }
      } finally {
        pending = false;
      }
    }, env.adminMonitorRefreshMs);
    req.on("aborted", onClose);
    res.on("close", onClose);
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getCurrentSession(req, res, next) {
  try {
    const session = await jobFinderService.getCurrentSearchSession(req.userId);
    return res.status(200).json({ session });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function cancelSession(req, res, next) {
  try {
    const session = await jobFinderService.cancelSearch(
      req.userId,
      req.params.sessionId
    );
    return res.status(200).json({ session });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getResults(req, res, next) {
  try {
    const result = await jobFinderService.getSearchResults(
      req.userId,
      req.params.sessionId
    );
    return res.status(200).json(result);
  } catch (error) {
    return handleError(error, res, next);
  }
}
