import { Injectable } from '@nestjs/common';

import { generateId } from '../../database/generate-id';

@Injectable()
export class TransactionsService {
  readonly prepareId = generateId;
}
