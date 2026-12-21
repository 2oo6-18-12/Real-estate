import { z } from 'zod';

export const label = z.string().trim().min(1).max(150);
export const amount = z
  .number()
  .positive()
  .max(1e12)
  .refine((n) => Number(n.toFixed(2)) === n);

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return res
        .status(400)
        .json({
          error: 'Invalid input',
          fields: result.error.issues.map(
            (issue) => issue.path.join('.') || source
          ),
        });
    }
    req.input = result.data;
    next();
  };
}
