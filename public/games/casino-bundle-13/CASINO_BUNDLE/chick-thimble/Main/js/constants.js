
export const MULTIPLIERS = {
  // 1/3 chance (33.33%). 2.91x payout results in ~97% RTP (3% House Edge)
  ONE_CHICK: 2.91,
  // 2/3 chance (66.66%). 1.45x payout results in ~96.6% RTP (3.4% House Edge)
  TWO_CHICK: 1.45
};

export const INITIAL_BALANCE = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0));
export const SHUFFLE_COUNT = 25;
export const SHUFFLE_DURATION = 220;

export const MIN_BET = 10;
export const MAX_BET = 10000;
export const REFILL_AMOUNT = 1000;
