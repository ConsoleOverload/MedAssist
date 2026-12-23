/** "about 20 to 35 min", or null when there is not enough history for an estimate. */
export const describeWait = ({ lowMinutes, highMinutes } = {}) => {
  if (highMinutes === undefined) return null;
  return lowMinutes === 0 ? `up to ${highMinutes} min` : `about ${lowMinutes} to ${highMinutes} min`;
};
