import type { CaseStudy } from './types';

/**
 * The short case studies on the case studies page, in the order they are shown. Every figure comes from the project's own
 * write-up in projects.ts, and a test checks that it still appears there.
 */
export const caseStudies: CaseStudy[] = [
  {
    slug: 'transformer-volatility-forecasting',
    body: [
      'Can a small transformer forecast stock market volatility better than established statistical models? I compared seven models on 22 US and Australian series. Every setting was fixed first, and the test period was evaluated only once.',
      'The transformer beat the standard benchmark by about 4 percent on next-day forecasts. A simple linear model given the same inputs did just as well for a tiny share of the training cost.',
    ],
    outcomes: [
      { value: '4%', label: 'better than the benchmark on next-day forecasts' },
      { value: '43,800', label: 'test forecasts for each model' },
      { value: '1,000×', label: 'the training cost of the linear model' },
    ],
  },
  {
    slug: 'carrybot',
    body: [
      'A trading backtest can look good and still mislead. I built a paper-trading bot for one bitcoin funding trade and measured how reliable its own predictions were.',
      'On data it had not seen, the bot called profit or loss correctly 85 percent of the time. The trade still earned less than holding cash, because it ties up so much capital.',
    ],
    outcomes: [
      { value: '85.4%', label: 'hit rate on unseen data' },
      { value: '2.7 years', label: 'of data held back for testing' },
      { value: '2.2×', label: 'capital tied up per dollar hedged at 1x leverage' },
    ],
  },
  {
    slug: 'kindred',
    body: [
      'Long lists of baby names are hard to get through. I built an app that gives each name its own page to swipe on, with a shortlist that can be shared with a partner.',
      'Each name can also be heard aloud. The AI voice is paid for by use, so the app voices each name once and serves the saved clip after that. This helps keep the whole app on a free plan.',
    ],
    outcomes: [
      { value: '2,480+', label: 'names from 144+ cultural origins' },
      { value: '1', label: 'AI voice call for each name' },
      { value: '$0', label: 'a month for hosting' },
    ],
  },
  {
    slug: 'job-tracker',
    body: [
      'Checking career pages by hand takes time, and the same roles keep coming up. I built a workspace that reads employer job boards in one scan and remembers every role it has already shown.',
      'Filters for role, location, experience and pay cut thousands of postings down to a handful. AI features are optional, so it runs without a paid service.',
    ],
    outcomes: [
      { value: '155', label: 'employer job boards in one scan' },
      { value: '80', label: 'graduate program pages checked' },
      { value: '0', label: 'API keys required' },
    ],
  },
];
