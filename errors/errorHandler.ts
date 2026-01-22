import { err, Err, Result, ok } from "neverthrow";
import { LoggerType } from "./logger";
import { NextResponse } from "next/server";

// Error structure =====================================================================================================
// Handled errors structure
export type GenericHandledError = {
  code: string;
  message?: string;
  data?: Record<string, unknown>;
};
// Unhandled error
export const unhandledErrorCode = "UNEXPECTED_ERROR" as const;
export type UnhandledErrorCode = typeof unhandledErrorCode;
export type BaseError = {
  code: typeof unhandledErrorCode;
  message: GenericHandledError["message"];
  data: GenericHandledError["data"];
};

// Error builders ======================================================================================================

/**
 * Helper to build an error object type for a specific function or method that can fail.
 */
export type ErrorBuilder<T extends GenericHandledError> = {
  code: T["code"] | BaseError["code"];
  message: BaseError["message"];
  data: T["data"];
};

export function createError<E extends GenericHandledError>(error: E) {
  return error;
}

/**
 * Trigger a process termination with a custom error message so the system can be automatically redeployed.
 */
export function Panic(
  message: string,
  data?: Record<string, unknown>,
  logger?: LoggerType
): never {
  const err = new Error(message);
  const customError = {
    message: `PANIC!: ${message}`,
    trace: err.stack,
    data,
  };
  if (logger) logger.error(customError);
  else console.log(JSON.stringify({ ...customError, level: 60 }));
  process.exit();
}

// Error handler =======================================================================================================
const reservedErrorCodes = [
  "UNHANDLED_ERROR",
  "UNEXPECTED_ERROR",
  "DATABASE_ERROR",
] as const;
type ReservedErrorCodes = (typeof reservedErrorCodes)[number];
type PanicErrorCode = "PANIC";

type Handler<ICode extends string, OCode extends string> = Record<
  ICode,
  {
    code: OCode;
    data?: Record<string, unknown>;
    message?: string;
    extraParams?: Record<string, unknown>;
  }
>;
// Extra codes that are allowed to be translated to, but don't necessarily met the output type
type AllowedOCodes = PanicErrorCode | UnhandledErrorCode;

/**
 * Translate an error into another according to the provided handlers
 * @param error The original error
 * @param logger The instance of the logger to use
 * @param handlers And object that map each error code to a new error code
 * @param handlers.code The new error code
 * @param handlers.data The data to add to the new error
 * @param handlers.message The message to print at logging
 * @param handlers.extraParams The extra parameters to include at logging
 * @returns The new error object
 *
 * Logging Rules:
 * - All the reserved error codes such as UNEXPECTED_ERROR, UNHANDLED_ERROR and DATABASE_ERROR are automatically
 * translated to UNEXPECTED_ERROR avoiding logging.
 * - If an error is translated to UNEXPECTED_ERROR, the error is logged as and error including all the parameters,
 * so it is recommended to include all the details in this case.
 * - If an expected error us translated to another expected error, the error is logged as a log level message.
 */
export function errorHandler<
  IError extends ErrorBuilder<GenericHandledError>,
  ICode extends IError["code"],
  HCode extends Exclude<ICode, ReservedErrorCodes>,
  OCode extends string,
  H extends Handler<HCode, OCode | AllowedOCodes> = Handler<
    HCode,
    OCode | AllowedOCodes
  >
>(
  error: IError,
  logger: LoggerType,
  // Intersect with never for the codes that should not be included in the handler
  handlers: H & Record<Exclude<keyof H, HCode>, never>
): ErrorBuilder<{ code: OCode }> {
  //logger.error(error)

  // If the error is a reserved error code, return UNHANDLED_ERROR
  if (error.code in reservedErrorCodes)
    return {
      code: unhandledErrorCode,
      message: error.message,
      data: error.data,
    };
  const handler = handlers[error.code as HCode] as H[HCode];

  // If the error is Panic, execute the panic helper
  if (error.code === "PANIC") {
    return Panic(
      handler.message ?? "Panic!",
      { data: handler.data, params: handler.extraParams },
      logger
    );
  }

  // if the output code is UNHANDLED_ERROR, log as error
  if (error.code === unhandledErrorCode) {
    const customError = {
      code: unhandledErrorCode,
      message: error.message,
      data: error.data,
    };
    logger.error({
      ...customError,
      message: handler.message,
      ...handler.extraParams,
    });
    return customError;
  }

  // Otherwise log it as log level
  const customError = {
    code: handler.code as OCode,
    message: error.message,
    data: error.data,
  };
  logger.log({
    ...customError,
    message: handler.message,
    ...handler.extraParams,
  });
  return customError;
}

/**
 * Translate an error into another according to the provided handlers
 * @param error The original error
 * @param logger The instance of the logger to use
 * @param handlers And object that map each error code to a new error code
 * @param handlers.code The new error code
 * @param handlers.data The data to add to the new error
 * @param handlers.message The message to print at logging
 * @param handlers.extraParams The extra parameters to include at logging
 * @returns The new error object wrapped in a Result to directly return
 *
 * Logging Rules:
 * - All the reserved error codes such as UNEXPECTED_ERROR, UNHANDLED_ERROR and DATABASE_ERROR are automatically
 * translated ot UNEXPECTED_ERROR avoiding logging.
 * - If an error is translated to UNEXPECTED_ERROR, the error is logged as and error including all the parameters,
 * so it is recommended to include all the details in this case.
 * - If an expected error us translated to another expected error, the error is logged as a log level message.
 */

export function errorHandlerResult<
  IError extends ErrorBuilder<GenericHandledError>,
  ICode extends IError["code"],
  HCode extends Exclude<ICode, ReservedErrorCodes>,
  OCode extends string,
  H extends Handler<HCode, OCode | AllowedOCodes> = Handler<
    HCode,
    OCode | AllowedOCodes
  >
>(
  error: IError,
  logger: LoggerType,
  // Intersect with never for the codes that should not be included in the handler
  handlers: H & Record<Exclude<keyof H, HCode>, never>
): Err<never, ErrorBuilder<{ code: OCode }>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return err(errorHandler(error, logger, handlers as any)) as Err<
    never,
    ErrorBuilder<{ code: OCode }>
  >;
}

// Next Error handler =======================================================================================================
type NextHandler<ICode extends string, OCode extends string> = Record<
  ICode,
  {
    message: string;
    status: number; //replace with HttpStatus
    data?: Record<string, unknown>;
  }
>;

/**
 * Translate an error into another according to the provided handlers
 * @param error The original error
 * @param logger The instance of the logger to use
 * @param handlers And object that map each error code to a new error code
 * @param handlers.code The new error code
 * @param handlers.data The data to add to the new error
 * @param handlers.message The message to print at logging
 * @param handlers.extraParams The extra parameters to include at logging
 * @returns The new error object
 *
 * Logging Rules:
 * - All the reserved error codes such as UNEXPECTED_ERROR, UNHANDLED_ERROR and DATABASE_ERROR are automatically
 * translated to UNEXPECTED_ERROR avoiding logging.
 * - If an error is translated to UNEXPECTED_ERROR, the error is logged as and error including all the parameters,
 * so it is recommended to include all the details in this case.
 * - If an expected error us translated to another expected error, the error is logged as a log level message.
 */
export function errorNextHandler<
  IError extends ErrorBuilder<GenericHandledError>,
  ICode extends IError["code"],
  HCode extends Exclude<ICode, ReservedErrorCodes>,
  OCode extends string,
  H extends NextHandler<HCode, OCode | AllowedOCodes> = NextHandler<
    HCode,
    OCode | AllowedOCodes
  >
>(
  error: IError,
  logger: LoggerType,
  // Intersect with never for the codes that should not be included in the handler
  handlers: H & Record<Exclude<keyof H, HCode>, never>
): NextResponse {
  const handler = handlers[error.code as HCode] as H[HCode];

  if (!handler) {
    logger.error({
      code: error.code,
      data: error.data,
      message: "Unhandled error code",
    });

    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }

  console.error(
    `${new Date().toISOString()} | ${error.code}: ${error.message}`,
    error.message
  );

  // If the error is Panic, execute the panic helper
  if (error.code === "PANIC") {
    return Panic(handler.message ?? "Panic!", { data: handler.data }, logger);
  }

  return NextResponse.json(error.message, { status: handler.status });
}

/**
 * Translate an error into another according to the provided handlers
 * @param error The original error
 * @param logger The instance of the logger to use
 * @param handlers And object that map each error code to a new error code
 * @param handlers.code The new error code
 * @param handlers.data The data to add to the new error
 * @param handlers.message The message to print at logging
 * @param handlers.extraParams The extra parameters to include at logging
 * @returns The new error object wrapped in a Result to directly return
 *
 * Logging Rules:
 * - All the reserved error codes such as UNEXPECTED_ERROR, UNHANDLED_ERROR and DATABASE_ERROR are automatically
 * translated ot UNEXPECTED_ERROR avoiding logging.
 * - If an error is translated to UNEXPECTED_ERROR, the error is logged as and error including all the parameters,
 * so it is recommended to include all the details in this case.
 * - If an expected error us translated to another expected error, the error is logged as a log level message.
 */

export function errorHandlerResult<
  IError extends ErrorBuilder<GenericHandledError>,
  ICode extends IError["code"],
  HCode extends Exclude<ICode, ReservedErrorCodes>,
  OCode extends string,
  H extends Handler<HCode, OCode | AllowedOCodes> = Handler<
    HCode,
    OCode | AllowedOCodes
  >
>(
  error: IError,
  logger: LoggerType,
  // Intersect with never for the codes that should not be included in the handler
  handlers: H & Record<Exclude<keyof H, HCode>, never>
): Err<never, ErrorBuilder<{ code: OCode }>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return err(errorHandler(error, logger, handlers as any)) as Err<
    never,
    ErrorBuilder<{ code: OCode }>
  >;
}
