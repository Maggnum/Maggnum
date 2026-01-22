// Generic logger type

export type LoggerType = {
  debug(message: string): void;
  debug(context: Record<string, unknown>): void;
  debug(message: string, context?: Record<string, unknown>): void;

  log(message: string): void;
  log(context: Record<string, unknown>): void;
  log(message: string, context?: Record<string, unknown>): void;

  error(message: string): void;
  error(context: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;

  warn(message: string): void;
  warn(context: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
};

// Alias to the specific logger
export const Logger: LoggerType = console;
