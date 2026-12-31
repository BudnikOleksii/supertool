export class CategoryNameTakenError extends Error {
  constructor(options?: ErrorOptions) {
    super('A category with this name, type, and parent already exists', options);
    this.name = 'CategoryNameTakenError';
  }
}
