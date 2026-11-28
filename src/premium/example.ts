import type { AiReport } from './aiSearch';

/**
 * The search a non-subscriber sees on the Smart Search page and the Premium
 * page, so they can tell what it does before paying. Kept in the app, so
 * showing it costs nothing. The numbers are Chipotle's own published
 * nutrition for each part of the bowl (655 kcal in all), so the example is
 * accurate, not made up.
 */
export const EXAMPLE_QUERY = 'Chipotle chicken bowl with white rice, black beans, mild salsa and cheese';

export const EXAMPLE_REPORT: AiReport = {
  food_name: 'Chipotle chicken bowl',
  serving_size: '1 bowl',
  servings: 1,
  per_serving: { carbs_g: 67, protein_g: 50, fat_g: 20.5, calories: 655 },
  basis: 'product_label',
  explanation:
    'Chipotle publishes nutrition for every ingredient. A standard scoop of each: chicken (4 oz), cilantro-lime white rice (4 oz), black beans (4 oz), fresh tomato salsa (4 oz) and cheese (1 oz).',
  sources: [{ title: 'Chipotle Nutrition Calculator', url: 'https://www.chipotle.com/nutrition-calculator' }],
};
