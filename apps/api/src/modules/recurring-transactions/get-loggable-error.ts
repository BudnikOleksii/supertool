type OptionalField = 'code' | 'constraint';

interface LoggableError {
  name: string;
  message?: string;
  code?: string;
  constraint?: string;
}

const UNKNOWN_ERROR_NAME = 'UnknownError';

const getTextField = (error: Error, key: OptionalField): Pick<LoggableError, OptionalField> => {
  const value: unknown = Reflect.get(error, key);

  return typeof value === 'string' ? { [key]: value } : {};
};

const getErrorFields = (error: Error): LoggableError => ({
  name: error.name,
  message: error.message,
  ...getTextField(error, 'code'),
  ...getTextField(error, 'constraint'),
});

export const getLoggableError = (error: unknown): LoggableError => {
  if (!(error instanceof Error)) {
    return { name: UNKNOWN_ERROR_NAME };
  }

  if (error.cause instanceof Error) {
    return getErrorFields(error.cause);
  }

  return 'params' in error ? { name: error.name } : getErrorFields(error);
};
