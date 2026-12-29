/** Owner-approved public Stripe identifiers. No provider credentials live here. */
export const liveStripeAccount = 'acct_1UbCpFRp9vLmqlje'

const approvedPrices: Readonly<Record<string, string>> = {
  'bakers-bench': 'price_1UrpVMRp9vLmqljeLzSFkVoh',
  'cottage-kitchen': 'price_1UrpVmRp9vLmqlje3fTBoNiS',
  'cottage-mercantile': 'price_1UrpW6Rp9vLmqljeqYiTTMYj',
}

export function approvedLiveStripePrice(plan: string) {
  return Object.hasOwn(approvedPrices, plan) ? approvedPrices[plan] : undefined
}
