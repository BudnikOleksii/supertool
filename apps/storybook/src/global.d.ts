declare module '*.module.scss' {
  const classes: Record<string, string>;
  export default classes;
}

declare module '@supertool/ui/src/styles/index.scss';
