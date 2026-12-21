import { domMax } from "motion/react";

/**
 * Motion's full feature set (needed for `layout` / `layoutId` animations like the sliding tab underline).
 * Loaded lazily from AppLayout, so it stays out of the first bundle.
 */
export default domMax;
