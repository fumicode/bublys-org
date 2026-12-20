import type {
  ConstraintConfig,
  ConstraintConfigDeserializer,
} from "../ConstraintConfig.js";
import { MaxConsecutiveWorkdaysConfig } from "./MaxConsecutiveWorkdaysConfig.js";
import { MinMonthlyDayOffConfig } from "./MinMonthlyDayOffConfig.js";
import { MaxDayOffPerDayConfig } from "./MaxDayOffPerDayConfig.js";
import { ShiftWishConfig } from "./ShiftWishConfig.js";
import { AllowedShiftConfig } from "./AllowedShiftConfig.js";
import { StarPriorityConfig } from "./StarPriorityConfig.js";
import { LeaderRulesConfig } from "./LeaderRulesConfig.js";
import { ShiftIntervalConfig } from "./ShiftIntervalConfig.js";
import { AffinityRulesConfig } from "./AffinityRulesConfig.js";

const deserializers: Record<
  string,
  (state: unknown) => ConstraintConfig
> = {
  [MaxConsecutiveWorkdaysConfig.KEY]: MaxConsecutiveWorkdaysConfig.fromPlain,
  [MinMonthlyDayOffConfig.KEY]: MinMonthlyDayOffConfig.fromPlain,
  [MaxDayOffPerDayConfig.KEY]: MaxDayOffPerDayConfig.fromPlain,
  [ShiftWishConfig.KEY]: ShiftWishConfig.fromPlain,
  [AllowedShiftConfig.KEY]: AllowedShiftConfig.fromPlain,
  [StarPriorityConfig.KEY]: StarPriorityConfig.fromPlain,
  [LeaderRulesConfig.KEY]: LeaderRulesConfig.fromPlain,
  [ShiftIntervalConfig.KEY]: ShiftIntervalConfig.fromPlain,
  [AffinityRulesConfig.KEY]: AffinityRulesConfig.fromPlain,
};

export const hotelConfigDeserializer: ConstraintConfigDeserializer = (
  key: string,
  state: unknown,
): ConstraintConfig | undefined => {
  const fn = deserializers[key];
  return fn ? fn(state) : undefined;
};
