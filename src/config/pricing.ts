export type PlanId = 'free' | 'monthly' | 'quarterly' | 'yearly';

export interface PricingPlan {
  id: PlanId;
  price: string;
  priceMonthlyNote?: string;
  ttsCredits: number;
  maxScreens: number;
  allThemes: boolean;
  popular?: boolean;
  bestValue?: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    price: '$0',
    ttsCredits: 10000,
    maxScreens: 1,
    allThemes: false,
  },
  {
    id: 'monthly',
    price: '$4.99',
    ttsCredits: 100000,
    maxScreens: 5,
    allThemes: true,
  },
  {
    id: 'quarterly',
    price: '$14.99',
    ttsCredits: 250000,
    maxScreens: 5,
    allThemes: true,
    popular: true,
  },
  {
    id: 'yearly',
    price: '$49.99',
    ttsCredits: 1200000,
    maxScreens: 5,
    allThemes: true,
    bestValue: true,
  },
];
