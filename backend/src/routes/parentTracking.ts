import { Router, Response } from 'express';
import { z } from 'zod';
import {
  HTTP_STATUS,
  PARENT_API_MESSAGES,
  PARENT_TRACKING_ROUTES,
} from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth';
import {
  getChildTrackingData,
  getChildTripData,
} from '../services/tracking.service';
import { AppError } from '../utils/appError';
import { sendError, sendSuccess } from '../utils/apiResponse';

export const parentTrackingRouter = Router();

parentTrackingRouter.use(requireAuth, requireRole(USER_ROLES.PARENT));

const childParamsSchema = z.object({
  childId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_CHILD_ID),
});

const tripQuerySchema = z.object({
  tripId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_TRIP_ID).optional(),
});

function handleRouteError(res: Response, error: unknown, fallbackMessage: string): void {
  if (error instanceof AppError) {
    sendError(res, error.message, error.statusCode);
    return;
  }
  sendError(res, fallbackMessage, HTTP_STATUS.INTERNAL_SERVER_ERROR, error);
}

parentTrackingRouter.get(
  PARENT_TRACKING_ROUTES.CHILD_TRACKING,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsedParams = childParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
      sendError(
        res,
        parsedParams.error.issues[0]?.message || PARENT_API_MESSAGES.INVALID_CHILD_ID,
        HTTP_STATUS.BAD_REQUEST
      );
      return;
    }

    try {
      const data = await getChildTrackingData(
        req.user!.userId,
        req.user!.schoolId,
        parsedParams.data.childId
      );
      sendSuccess(res, data, PARENT_API_MESSAGES.CHILD_TRACKING_SUCCESS, HTTP_STATUS.OK);
    } catch (error) {
      handleRouteError(res, error, PARENT_API_MESSAGES.CHILD_TRACKING_FAILED);
    }
  }
);

parentTrackingRouter.get(
  PARENT_TRACKING_ROUTES.CHILD_TRIP,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsedParams = childParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
      sendError(
        res,
        parsedParams.error.issues[0]?.message || PARENT_API_MESSAGES.INVALID_CHILD_ID,
        HTTP_STATUS.BAD_REQUEST
      );
      return;
    }

    const parsedQuery = tripQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      sendError(
        res,
        parsedQuery.error.issues[0]?.message || PARENT_API_MESSAGES.INVALID_TRIP_ID,
        HTTP_STATUS.BAD_REQUEST
      );
      return;
    }

    try {
      const data = await getChildTripData(
        req.user!.userId,
        req.user!.schoolId,
        parsedParams.data.childId,
        parsedQuery.data.tripId
      );
      sendSuccess(res, data, PARENT_API_MESSAGES.CHILD_TRIP_SUCCESS, HTTP_STATUS.OK);
    } catch (error) {
      handleRouteError(res, error, PARENT_API_MESSAGES.CHILD_TRIP_FAILED);
    }
  }
);
