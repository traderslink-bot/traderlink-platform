import type { TradersLinkAiReadPayload } from "@/src/lib/live-watchlist/live-watchlist-types";
import { deriveTradersLinkAiPullbackPlan } from "@/src/lib/live-watchlist/traderslink-ai-read";
import { analysisPullbacks } from "@/src/lib/live-watchlist/owner-analysis-pullbacks";

export type CompanyAnalysisBoundaries = {
  farthestTarget: number | null;
  lowestPullback: number | null;
};

function validPrice(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0;
}

export function companyAnalysisBoundaries(
  read: TradersLinkAiReadPayload,
  dipBuyPlanVisible = true,
): CompanyAnalysisBoundaries {
  const hidden = new Set(read.ownerHiddenSections);
  const targets: number[] = [];
  const lows: number[] = [];
  if (read.analysisFormat === "simple" && read.simpleAnalysis) {
    for (const area of read.simpleAnalysis.upside) targets.push(Math.max(area.low, area.high));
    read.simpleAnalysis.pullbacks.forEach((area, index) => {
      if (area.hidden ?? hidden.has(index === 0 ? "shallow" : index === 1 ? "deep" : "")) return;
      lows.push(Math.min(area.low, area.high));
    });
  } else {
    if (dipBuyPlanVisible) {
      if (read.version === 2) {
        const plan =
          !hidden.has("shallow") && !hidden.has("deep") ? deriveTradersLinkAiPullbackPlan(read) : null;
        if (plan) lows.push(plan.zoneLow);
      } else {
        for (const area of analysisPullbacks(read)) {
          if (!area.hidden) lows.push(Math.min(area.zoneLow, area.zoneHigh));
        }
      }
    }
    if (read.version === 4) {
      const plan = read.forwardPlan;
      for (const area of [
        plan.nearestRealistic,
        plan.continuedMomentum,
        plan.strongExpansion,
        plan.extremeMomentum,
      ]) {
        if (area.available && validPrice(area.price)) targets.push(area.price);
      }
    } else {
      for (const target of read.targets) if (validPrice(target.price)) targets.push(target.price);
    }
  }
  return {
    farthestTarget: hidden.has("targets")
      ? null
      : targets.reduce<number | null>(
          (max, price) => (validPrice(price) && (max === null || max < price) ? price : max),
          null,
        ),
    lowestPullback: lows.reduce<number | null>(
      (min, price) => (validPrice(price) && (min === null || min > price) ? price : min),
      null,
    ),
  };
}

export function crossedCompanyAnalysisBoundaries(
  bounds: CompanyAnalysisBoundaries,
  previousPrice: number | null,
  price: number,
): { above: boolean; below: boolean } {
  if (!validPrice(previousPrice) || !validPrice(price)) return { above: false, below: false };
  return {
    above:
      bounds.farthestTarget !== null && previousPrice <= bounds.farthestTarget && price > bounds.farthestTarget,
    below:
      bounds.lowestPullback !== null && previousPrice >= bounds.lowestPullback && price < bounds.lowestPullback,
  };
}
