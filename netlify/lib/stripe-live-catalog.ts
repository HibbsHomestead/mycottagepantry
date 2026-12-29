/** Owner-approved public Stripe identifiers. No provider credentials live here. */
export const liveStripeAccount = 'acct_1UbUKwLXbxs3Gmz1'

const approvedPrices: Readonly<Record<string, string>> = {
  'bakers-bench': 'price_1UbcADLXbxs3Gmz1M2NWu3vR',
  'cottage-kitchen': 'price_1UbcAELXbxs3Gmz1lPmbHWF1',
  'cottage-mercantile': 'price_1UbcAELXbxs3Gmz1gOahIga0',
}

export function approvedLiveStripePrice(plan: string) {
  return Object.hasOwn(approvedPrices, plan) ? approvedPrices[plan] : undefined
}
