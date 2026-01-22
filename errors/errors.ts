import { err, Ok, ok } from "neverthrow";
import {
  createError,
  ErrorBuilder,
  errorHandler,
  errorHandlerResult,
} from "./errorHandler";

// interface baseError extends Error {}

// interface error1 extends baseError {
//   readonly name: "error 1";
//   bob: string;
// }

// interface error2 extends baseError {
//   readonly name: "error 2";
//   smob: string;
// }

// interface error3 extends error2 {
//   readonly name: "error 3";
//   slob: number;
// }

// function logError(error: baseError) {
//   console.error(
//     `${new Date().toISOString()} | ${error.name}: ${error.message}`,
//     error.cause
//   );
// }

// function createError<E extends baseError>(error: Omit<E, "name">): E {
//   const newError = { ...error } as E;
//   logError(newError);
//   return newError;
// }

type error1 = ErrorBuilder<{
  code: "ERROR_1" | "ERROR_8";
  data: { bob: string };
}>;
type error2 = ErrorBuilder<{ code: "ERROR_2"; data: { smob: string } }>;
type error3_4 = ErrorBuilder<{
  code: "ERROR_3" | "ERROR_4";
  data: { smob: string; slob: number };
}>;
type error5_6_7 = ErrorBuilder<{
  code: "ERROR_5" | "ERROR_6" | "ERROR_7";
  data: { trop: number };
}>;

/**
 * @returns @type
 * function smtThatCouldGoWrong(input: string):
 *  Err<never, error1> | Err<never, error2> | Err<never, error3> | Ok<string, never>
 */

function notSoGoodFunction(input: string) {
  if (input === "a") return err({} as error1);
}

function goodFunction(input: string) {
  // option 1
  if (input === "1") {
    const err1: error1 = {
      code: "ERROR_1",
      message: "message",
      data: { bob: "stuff" },
    };
    return err(err1);
  }

  // option 2.0
  if (input === "2.0")
    return err({
      code: "ERROR_1",
      message: "message",
      data: { bob: "stuff" },
    } satisfies error1);

  // option 2.1
  if (input === "2.1")
    return err({
      code: "ERROR_1",
      message: "message",
      data: { bob: "stuff" },
    } satisfies error1 as error1);

  // option 3
  if (input === "3") {
    return err(
      createError<error1>({
        code: "ERROR_1",
        message: "message",
        data: { bob: "stuff" },
      })
    );
  }
}

function smtThatCouldGoWrong1(input: string) {
  if (input === "1")
    return err({
      code: "ERROR_8",
      message: "message",
      data: { bob: "stuff" },
    } satisfies error1);
  if (input === "2")
    return err({
      code: "ERROR_2",
      message: "message",
      data: { smob: "stuff" },
    } satisfies error2 as error2);

  return ok(input);
}

function smtThatCouldGoWrong2(input: string) {
  if (input === "b")
    return err(
      createError<error3_4>({
        code: "ERROR_3",
        message: "message",
        data: { smob: "smob", slob: 34 },
      })
    );
  if (input === "bh")
    return err(
      createError<error5_6_7>({
        code: "ERROR_5",
        message: "message",
        data: { trop: 1 },
      })
    );
  return ok(input);
}

function upperFunction(input: string) {
  const result = smtThatCouldGoWrong1(input);
  if (result.isErr()) return err(result.error);

  const anotherResult = smtThatCouldGoWrong2(input);
  if (anotherResult.isErr()) return err(anotherResult.error);

  return ok(result.value.concat(anotherResult.value));
}

function mostUppedFunction(input: string) {
  const result = upperFunction(input);

  if (result.isErr()) {
    return errorHandler(result.error, console, {
      ERROR_8: { code: "Handled ERROR", message: "stuff1" },
      ERROR_2: { code: "Handled ERROR", message: "stuff2" },
      ERROR_3: { code: "Handled ERROR", message: "stuff3" },
      ERROR_4: { code: "Handled ERROR", message: "stuff4" },
      ERROR_5: { code: "Handled ERROR", message: "stuff5" },
      ERROR_6: { code: "Handled ERROR", message: "stuff6" },
      ERROR_7: { code: "Handled ERROR", message: "stuff7" },
    });
  }
}
