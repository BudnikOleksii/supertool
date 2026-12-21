export const clearSession = () => {
  document.cookie = 'session=; max-age=0';
};
