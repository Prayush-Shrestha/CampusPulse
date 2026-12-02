import { z } from 'zod';
import { paginationQuery } from './common.js';

export const notificationListQuery = paginationQuery.extend({
  unreadOnly: z
    .preprocess((value) => value === 'true' || value === true, z.boolean())
    .default(false),
});
