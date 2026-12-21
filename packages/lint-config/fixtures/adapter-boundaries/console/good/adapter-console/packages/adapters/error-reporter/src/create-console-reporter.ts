export const createConsoleReporter = () => ({
  report: (error: unknown) => {
    console.error(error);
  },
});
