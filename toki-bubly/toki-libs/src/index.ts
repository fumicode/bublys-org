// 自分の型を名乗る（副作用。`object-type-registration.ts` の註）
import "./object-type-registration.js";

// Domain（値と url・型名の対応）
export { TOKI_TYPE_NAME, TOKI_URL_PREFIX, temporalFromUrl, tokiUrl, tokiUrlOfNotation } from './domain/tokiUrl.js';

// UI
export { TemporalChip } from './ui/TemporalChip.js';
export { TemporalKindIcon, TEMPORAL_KIND_LABEL } from './ui/TemporalKindIcon.js';
export { DropSlot } from './ui/DropSlot.js';
export { TemporalEditor } from './ui/TemporalEditor.js';
export { TimeAxis } from './ui/TimeAxis.js';
export { buildAxis, type Axis, type AxisCell, type AxisMark } from './ui/axisModel.js';

// Feature
export { TokiDesk } from './feature/TokiDesk.js';
export { TokiValue } from './feature/TokiValue.js';

// Registration（バブルルート）
export { tokiBubbleRoutes } from './registration/bubbleRoutes.js';
