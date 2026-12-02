/**
 * Every number Daily Targets uses, in one place, each with where it came from
 * — the same rule as Runner fueling's src/fueling/rules.ts. Values marked
 * `judgement` are product choices, not research findings.
 */

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';

export type TargetGoal =
  | 'loseFaster'
  | 'loseSteady'
  | 'loseGently'
  | 'maintain'
  | 'recomp'
  | 'gainLean'
  | 'gainFaster';

export const TARGET_SOURCES = {
  mifflin1990:
    'Mifflin et al. (1990). A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr.',
  frankenfield2005:
    'Frankenfield, Roth-Yousey & Compher (2005). Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc.',
  cunningham1980:
    'Cunningham (1980). A reanalysis of the factors influencing basal metabolic rate in normal adults. Am J Clin Nutr.',
  helms2014:
    'Helms, Aragon & Fitschen (2014). Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr.',
  morton2018:
    'Morton et al. (2018). A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med.',
  iom2005:
    'Institute of Medicine (2005). Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids.',
  shcherbina2017:
    'Shcherbina et al. (2017). Accuracy in wrist-worn, sensor-based measurements of heart rate and energy expenditure in a diverse cohort. J Pers Med.',
} as const;

export const TARGET_RULES = {
  /**
   * Resting energy, kcal/day: perKg × kg + perCm × cm − perYear × age + a
   * constant for sex. The most reliable of the common equations for most
   * adults. [mifflin1990, frankenfield2005]
   */
  mifflin: { perKg: 10, perCm: 6.25, perYear: 5, male: 5, female: -161 },

  /**
   * With body fat entered, resting energy from fat-free mass instead: base +
   * perKgFfm × FFM. [cunningham1980]
   */
  cunningham: { base: 500, perKgFfm: 22 },

  /** Resting energy times this for a typical day, exercise included. Conventional values. */
  activity: {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    veryActive: 1.9,
  } satisfies Record<ActivityLevel, number>,

  /**
   * Weight change per week as a share of body weight. Loss follows the 0.5–1%
   * a week suggested for keeping muscle [helms2014]; the gentle loss and both
   * gain rates are judgement.
   */
  weeklyChange: {
    loseFaster: -0.0075,
    loseSteady: -0.005,
    loseGently: -0.0025,
    maintain: 0,
    recomp: 0,
    gainLean: 0.0025,
    gainFaster: 0.005,
  } satisfies Record<TargetGoal, number>,

  /** Energy in a kilogram of body weight change. The usual rule of thumb. */
  kcalPerKg: 7700,

  /**
   * Protein, g per kg of reference weight. 1.6 is where the benefit levels
   * off [morton2018]; higher while losing or recomping to hold on to muscle
   * [helms2014]; 1.8 while gaining is judgement.
   */
  protein: {
    loseFaster: 2.0,
    loseSteady: 2.0,
    loseGently: 2.0,
    maintain: 1.6,
    recomp: 2.0,
    gainLean: 1.8,
    gainFaster: 1.8,
  } satisfies Record<TargetGoal, number>,

  /**
   * Protein is worked out from a reference weight, so it doesn't climb past
   * what's useful for someone carrying a lot of fat: the weight at a BMI of 25,
   * or with body fat entered, the weight at this body fat. Never more than the
   * person weighs. judgement
   */
  proteinReference: { bmi: 25, bodyFat: { male: 0.15, female: 0.25 } },

  /** Fat as a share of the day's energy: the pick, and the floor. [iom2005] */
  fatShare: { pick: 0.3, min: 0.2 },

  /** Below this many grams of carbs a day, the page says so. The RDA. [iom2005] */
  carbsMinG: 130,

  /**
   * A deficit never takes the day below this, nor below resting energy.
   * Common clinical guidance for unsupervised diets. judgement
   */
  kcalFloor: { male: 1500, female: 1200 },

  /** Below this age a deficit is never set, as in Runner fueling. judgement */
  minorAge: 18,

  /**
   * Apple Health's daily energy. Only this share of active energy counts,
   * because watches and rings tend to overestimate it [shcherbina2017]; the
   * share itself is judgement. Averaged over the last `lookbackDays` finished
   * days, and only used with at least `minDays` of them.
   */
  health: { activeShare: 0.8, lookbackDays: 7, minDays: 4 },
} as const;
