import * as adminService from "./job-finder.admin.service.js";

function handleError(error, res, next) {
  if (error.status) {
    return res.status(error.status).json({
      message: error.message,
      errors: [error.message],
    });
  }
  return next(error);
}

export async function getOverview(_req, res, next) {
  try {
    return res.status(200).json(await adminService.getMonitoringOverview());
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getSessions(req, res, next) {
  try {
    const sessions = await adminService.listAdminSessions(req.query);
    return res.status(200).json({ sessions });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getExecutions(req, res, next) {
  try {
    const executions = await adminService.listActorExecutions(req.query);
    return res.status(200).json({ executions });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getErrors(req, res, next) {
  try {
    const errors = await adminService.getAdminErrors(req.query.limit);
    return res.status(200).json(errors);
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getUsage(_req, res, next) {
  try {
    return res.status(200).json(await adminService.getUsageStats());
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getSessionDetails(req, res, next) {
  try {
    return res
      .status(200)
      .json(await adminService.getAdminSessionDetails(req.params.sessionId));
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function retrySession(req, res, next) {
  try {
    const session = await adminService.retrySession(
      req.userId,
      req.params.sessionId
    );
    return res.status(202).json({ session });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function cancelSession(req, res, next) {
  try {
    const session = await adminService.cancelSession(
      req.userId,
      req.params.sessionId
    );
    return res.status(200).json({ session });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function pauseQueue(req, res, next) {
  try {
    await adminService.pauseQueue(req.userId);
    return res.status(200).json({ paused: true });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function resumeQueue(req, res, next) {
  try {
    await adminService.resumeQueue(req.userId);
    return res.status(200).json({ paused: false });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function updateActor(req, res, next) {
  try {
    const result = await adminService.setActorEnabled(
      req.userId,
      req.params.actorKey,
      req.body?.enabled
    );
    return res.status(200).json({ actor: result });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const logs = await adminService.getRecentAuditLogs(req.query.limit);
    return res.status(200).json({ logs });
  } catch (error) {
    return handleError(error, res, next);
  }
}
