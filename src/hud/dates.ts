import { settings } from "../settings";

type Period = { start: number; end: number };

const format = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatDate(date: number) {
  const parts = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} UTC`;
}

/** The slider counts in steps, so that arrow keys move it by a useful amount. */
export function sliderSteps({ start, end }: Period) {
  return Math.ceil((end - start) / settings.playback.sliderStep);
}

export function sliderDate({ start, end }: Period, place: number) {
  return Math.min(start + place * settings.playback.sliderStep, end);
}

export function sliderPlace(period: Period, date: number) {
  if (date >= period.end) return sliderSteps(period);
  return Math.floor((date - period.start) / settings.playback.sliderStep);
}
