import type { FC } from 'react';

import { RecipeMessage } from './recipe-message/RecipeMessage';

export const RecipeNotFoundScreen: FC = () => <RecipeMessage copyKey="notFound" />;
