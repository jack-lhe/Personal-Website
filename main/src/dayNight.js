// Day runs 06:00-19:30 in the visitor's local time. Shared by the desktop
// wallpaper and the desk scene so both always agree.
export function isDaytime(date) {
  const mins = date.getHours() * 60 + date.getMinutes();
  return mins >= 6 * 60 && mins < 19 * 60 + 30;
}
