export interface Tradeline {
  id: string;
  slug: string;
  bankName: string;
  cardName: string;
  cardId: string;
  creditLimit: number;
  dateOpened: string;
  purchaseDeadline: string;
  reportingPeriod: string;
  firstReportingPeriod: string;
  availability: number;
  price: number;
  age: string;
  ageInYears: number;
  description: string;
  status: 'available' | 'limited' | 'sold-out';
}

export const REPORTING_PERIOD_RANGE = "1 day–2 weeks";

export const getProductUrl = (tradeline: Tradeline): string =>
  `/product/${tradeline.slug}?card_id=${tradeline.cardId}`;
