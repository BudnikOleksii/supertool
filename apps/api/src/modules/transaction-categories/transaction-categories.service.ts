import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import {
  CATEGORY_DELETE_REFUSAL_REASON,
  CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON,
} from '@supertool/config/src/api-limits/category';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { TransactionType } from '../../database/schemas/enums';
import type { CategoryResponseDto } from './dtos/category-response.dto';
import type { CreateCategoryDto } from './dtos/create-category.dto';
import type { DefaultCategoriesResponseDto } from './dtos/default-categories-response.dto';
import type { DeleteCategoryDto } from './dtos/delete-category.dto';
import type { MonthlyLimitDto } from './dtos/monthly-limit.dto';
import type { UpdateCategoryDto } from './dtos/update-category.dto';

import { CategoryNameTakenError } from '../../shared/errors/category-name-taken-error';
import { AnalyticsCacheService } from '../analytics/analytics-cache.service';
import { UsersService } from '../users/users.service';
import { TransactionCategoriesRepository } from './transaction-categories.repository';

interface NewParentParams {
  parentId: string;
  id: string;
  type: TransactionType;
  userId: string;
}

interface DuplicateParams {
  userId: string;
  name: string;
  type: TransactionType;
  parentId: string | null;
  excludeId?: string;
}

interface MonthlyLimitParams {
  monthlyLimit: MonthlyLimitDto | null | undefined;
  defaultCurrency: string | null;
  type: TransactionType;
  parentId: string | null;
}

interface TransactionTargetParams {
  dto: DeleteCategoryDto;
  id: string;
  userId: string;
  type: TransactionType;
}

interface ChildrenTargetParams {
  dto: DeleteCategoryDto;
  id: string;
  userId: string;
  type: TransactionType;
}

const convertDeleteError = (error: unknown): unknown =>
  error instanceof CategoryNameTakenError
    ? new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'A subcategory has the name of a category in its new place',
        details: { reason: CATEGORY_DELETE_REFUSAL_REASON.subcategoryNameTaken },
      })
    : error;

const requireCategory = (category: CategoryResponseDto | undefined): CategoryResponseDto => {
  if (!category) {
    throw new NotFoundException({ code: ErrorCode.NotFound, message: 'Category not found' });
  }

  return category;
};

@Injectable()
export class TransactionCategoriesService {
  constructor(
    @Inject(TransactionCategoriesRepository)
    private readonly repository: TransactionCategoriesRepository,
    @Inject(AnalyticsCacheService) private readonly analyticsCache: AnalyticsCacheService,
    @Inject(UsersService) private readonly usersService: UsersService,
  ) {}

  async findAll(userId: string): Promise<CategoryResponseDto[]> {
    return this.repository.findAllByUserId(userId);
  }

  async findOne(userId: string, id: string): Promise<CategoryResponseDto> {
    return this.loadScopedOrThrow(id, userId, this.repository);
  }

  async createDefaults(userId: string): Promise<DefaultCategoriesResponseDto> {
    const created = await this.repository.createDefaults(userId);

    this.analyticsCache.invalidateUser(userId);

    return created;
  }

  async create(userId: string, dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    const parentId = dto.parentId ?? null;
    const defaultCurrency = await this.findLimitCurrency(userId, dto.monthlyLimit);

    const created = await this.repository.runInTransaction(async (repository) => {
      if (parentId !== null) {
        const parent = await this.loadParentOrThrow(parentId, userId, repository);
        this.assertSameType(parent.type, dto.type);
        this.assertTopLevel(parent);
      }

      await this.assertNotDuplicate(
        { userId, name: dto.name, type: dto.type, parentId },
        repository,
      );

      this.assertLimitAccepted({
        monthlyLimit: dto.monthlyLimit,
        defaultCurrency,
        type: dto.type,
        parentId,
      });

      return repository.create({
        userId,
        name: dto.name,
        type: dto.type,
        parentId,
        monthlyLimit: dto.monthlyLimit ?? null,
      });
    });

    this.analyticsCache.invalidateUser(userId);

    return created;
  }

  async update(userId: string, id: string, dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
    if (dto.name === undefined && dto.parentId === undefined && dto.monthlyLimit === undefined) {
      throw new BadRequestException({
        code: ErrorCode.ValidationError,
        message: 'At least one field must be provided',
      });
    }

    const defaultCurrency = await this.findLimitCurrency(userId, dto.monthlyLimit);

    const updated = await this.repository.runInTransaction(async (repository) => {
      const existing = requireCategory(await repository.lockByIdScoped(id, userId));
      const resolvedParentId = dto.parentId !== undefined ? dto.parentId : existing.parentId;
      const hasNewParent = resolvedParentId !== null && resolvedParentId !== existing.parentId;

      if (hasNewParent) {
        await this.assertValidNewParent(
          { parentId: resolvedParentId, id, type: existing.type, userId },
          repository,
        );
      }

      await this.assertNotDuplicate(
        {
          userId,
          name: dto.name ?? existing.name,
          type: existing.type,
          parentId: resolvedParentId,
          excludeId: id,
        },
        repository,
      );

      this.assertLimitAccepted({
        monthlyLimit: dto.monthlyLimit,
        defaultCurrency,
        type: existing.type,
        parentId: resolvedParentId,
      });

      return requireCategory(
        await repository.update({
          id,
          userId,
          data: hasNewParent ? { ...dto, monthlyLimit: null } : dto,
        }),
      );
    });

    this.analyticsCache.invalidateUser(userId);

    return updated;
  }

  async delete(userId: string, id: string, dto: DeleteCategoryDto): Promise<void> {
    try {
      await this.deleteWithLinkedItems(userId, id, dto);
    } catch (error) {
      throw convertDeleteError(error);
    }

    this.analyticsCache.invalidateUser(userId);
  }

  private async deleteWithLinkedItems(
    userId: string,
    id: string,
    dto: DeleteCategoryDto,
  ): Promise<void> {
    await this.repository.runDeleteTransaction(async (repository) => {
      const category = await this.loadScopedOrThrow(id, userId, repository);
      const hasChildren = await repository.hasChildren(id, userId);

      await this.moveLinkedTransactions({ dto, id, userId, type: category.type }, repository);

      if (hasChildren) {
        const toParentId = await this.resolveChildrenTarget(
          { dto, id, userId, type: category.type },
          repository,
        );
        await repository.reassignChildren({ fromParentId: id, toParentId, userId });
      }

      await repository.deleteScoped(id, userId);
    });
  }

  private async moveLinkedTransactions(
    params: TransactionTargetParams,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    const { id, userId } = params;
    const hasLinkedTransactions =
      (await repository.hasTransactions(id, userId)) ||
      (await repository.hasRecurringTransactions(id, userId));

    if (!hasLinkedTransactions) {
      return;
    }

    const toCategoryId = await this.resolveTransactionTarget(params, repository);
    const move = { fromCategoryId: id, toCategoryId, userId };

    await repository.reassignRecurringTransactions(move);
    await repository.reassignTransactions(move);
  }

  private async loadScopedOrThrow(
    id: string,
    userId: string,
    repository: TransactionCategoriesRepository,
  ): Promise<CategoryResponseDto> {
    return requireCategory(await repository.findByIdScoped(id, userId));
  }

  private async findLimitCurrency(
    userId: string,
    monthlyLimit: MonthlyLimitDto | null | undefined,
  ): Promise<string | null> {
    return monthlyLimit ? this.usersService.findDefaultCurrency(userId) : null;
  }

  private assertLimitAccepted(params: MonthlyLimitParams): void {
    if (!params.monthlyLimit) {
      return;
    }

    if (params.type !== 'expense' || params.parentId !== null) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'Only a main expense category can have a monthly limit',
      });
    }

    if (params.monthlyLimit.currency !== params.defaultCurrency) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'A monthly limit must be in the default currency of the user',
        details: { reason: CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON.currencyNotDefault },
      });
    }
  }

  private async loadReassignTargetOrThrow(
    targetId: string,
    userId: string,
    repository: TransactionCategoriesRepository,
  ): Promise<CategoryResponseDto> {
    const target = await repository.findByIdScoped(targetId, userId);

    if (!target) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'Reassignment target category not found',
      });
    }

    return target;
  }

  private async loadParentOrThrow(
    parentId: string,
    userId: string,
    repository: TransactionCategoriesRepository,
  ): Promise<CategoryResponseDto> {
    const parent = await repository.findByIdScoped(parentId, userId);

    if (!parent) {
      throw new NotFoundException({
        code: ErrorCode.NotFound,
        message: 'Parent category not found',
      });
    }

    return parent;
  }

  private assertSameType(parentType: TransactionType, childType: TransactionType): void {
    if (parentType !== childType) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'Parent category type must match the category type',
      });
    }
  }

  private async assertValidNewParent(
    params: NewParentParams,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    const parent = await this.loadParentOrThrow(params.parentId, params.userId, repository);
    this.assertSameType(parent.type, params.type);

    if (params.parentId === params.id) {
      throw new ConflictException({
        code: ErrorCode.Conflict,
        message: 'A category cannot be its own parent',
      });
    }

    const wouldCycle = await repository.isDescendantOf({
      categoryId: params.parentId,
      potentialAncestorId: params.id,
      userId: params.userId,
    });

    if (wouldCycle) {
      throw new ConflictException({
        code: ErrorCode.Conflict,
        message: 'Cannot move a category under itself or one of its descendants',
      });
    }

    this.assertTopLevel(parent);
    await this.assertHasNoChildren(params.id, params.userId, repository);
  }

  private assertTopLevel(parent: CategoryResponseDto): void {
    if (parent.parentId !== null) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'A subcategory cannot be a parent category',
      });
    }
  }

  private async assertHasNoChildren(
    id: string,
    userId: string,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    if (await repository.hasChildren(id, userId)) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'A category with subcategories cannot have a parent category',
      });
    }
  }

  private async assertHasNoGrandchildren(
    id: string,
    userId: string,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    if (await repository.hasGrandchildren(id, userId)) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'Subcategories that have subcategories can only move to the top level',
      });
    }
  }

  private async assertNotDuplicate(
    params: DuplicateParams,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    const exists = await repository.existsByNameTypeAndParent(params);

    if (exists) {
      throw new ConflictException({
        code: ErrorCode.Conflict,
        message: 'A category with this name, type, and parent already exists',
      });
    }
  }

  private async resolveTransactionTarget(
    params: TransactionTargetParams,
    repository: TransactionCategoriesRepository,
  ): Promise<string> {
    const targetId = params.dto.reassignTransactionsToCategoryId;

    if (targetId === undefined) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message:
          'reassignTransactionsToCategoryId is required to delete a category with transactions or recurring transactions',
      });
    }

    if (targetId === params.id) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message:
          'Cannot reassign transactions or recurring transactions to the category being deleted',
      });
    }

    const target = await this.loadReassignTargetOrThrow(targetId, params.userId, repository);
    this.assertSameType(target.type, params.type);

    return targetId;
  }

  private async resolveChildrenTarget(
    params: ChildrenTargetParams,
    repository: TransactionCategoriesRepository,
  ): Promise<string | null> {
    const targetId = this.requireChildrenTargetField(params.dto);

    if (targetId === null) {
      return null;
    }

    await this.assertValidChildTarget(targetId, params, repository);

    return targetId;
  }

  private requireChildrenTargetField(dto: DeleteCategoryDto): string | null {
    if (dto.reassignChildrenToParentId === undefined) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'reassignChildrenToParentId is required to delete a category with children',
      });
    }

    return dto.reassignChildrenToParentId;
  }

  private async assertValidChildTarget(
    targetId: string,
    params: ChildrenTargetParams,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    if (targetId === params.id) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'Cannot reassign children to the category being deleted',
      });
    }

    const target = await this.loadReassignTargetOrThrow(targetId, params.userId, repository);
    this.assertSameType(target.type, params.type);
    await this.assertChildTargetNotDescendant(targetId, params, repository);
    this.assertTopLevel(target);
    await this.assertHasNoGrandchildren(params.id, params.userId, repository);
  }

  private async assertChildTargetNotDescendant(
    targetId: string,
    params: ChildrenTargetParams,
    repository: TransactionCategoriesRepository,
  ): Promise<void> {
    const wouldCycle = await repository.isDescendantOf({
      categoryId: targetId,
      potentialAncestorId: params.id,
      userId: params.userId,
    });

    if (wouldCycle) {
      throw new UnprocessableEntityException({
        code: ErrorCode.UnprocessableEntity,
        message: 'Cannot reassign children under a descendant of the deleted category',
      });
    }
  }
}
