const { error: logError } = console;

const ErrorPage = ({ error }: { error: Error }) => {
  logError(error);

  return <p>error</p>;
};

export default ErrorPage;
