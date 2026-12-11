export interface Tour {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  duration: string;
  maxGuests: number;
  includedGuests: number;
  additionalGuestPrice: number;
  imageUrl: string;
  features: string[];

  hasHalfDay: boolean;
  hasFullDay: boolean;
  fullDayPrice: number | null;
  fullDayDuration: string | null;

  /**
   * This trip has no posted price. The Blue Hole is the only one: the day runs
   * on whichever boat the group and the weather call for, so the number is a
   * conversation, not a figure on a page. Anything that would print a price
   * must check this first.
   */
  inquiryOnly?: boolean;

  priceFullDay?: number;
  priceWithout?: number;
  bbqPricing?: {
    priceUpToGuests: number;
    includedGuests: number;
    extraGuestPrice: number;
  };
}
