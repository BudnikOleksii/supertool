export class ImportCategoryMissingError extends Error {
  constructor(options?: ErrorOptions) {
    super('A category that the import needs does not exist any more', options);
    this.name = 'ImportCategoryMissingError';
  }
}
