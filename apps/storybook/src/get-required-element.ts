export const getRequiredElement = (parent: Element, selector: string): Element => {
  const element = parent.querySelector(selector);

  if (element === null) {
    throw new TypeError(`No element matches ${selector}`);
  }

  return element;
};
