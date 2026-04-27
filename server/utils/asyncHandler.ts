import { Request, Response, NextFunction } from "express";

/**
 * Wraps an async Express route handler to automatically catch rejected promises
 * and pass them to the global Express error handler.
 */
export const asyncHandler = (
  fn: (req: Request | any, res: Response, next: NextFunction) => Promise<any> | void
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
