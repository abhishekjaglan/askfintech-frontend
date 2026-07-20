/**
 * Business Day Utilities (Frontend)
 * 
 * NCR-specific business day calculations.
 * Fetches holiday data from backend API and caches it.
 */

// Cache for holidays by year
const holidayCache: Record<number, Set<string>> = {};

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Fetch NCR holidays for a specific year from the backend.
 * Results are cached to avoid repeated API calls.
 */
export async function fetchHolidays(year: number): Promise<string[]> {
  // Return from cache if available
  if (holidayCache[year]) {
    return Array.from(holidayCache[year]);
  }

  try {
    const response = await fetch(`/api/config/holidays?year=${year}`);
    if (!response.ok) {
      console.warn(`Failed to fetch holidays for ${year}, using empty list`);
      return [];
    }
    const data = await response.json();
    const holidays: string[] = data.data?.holidays || [];
    
    // Cache the result
    holidayCache[year] = new Set(holidays);
    return holidays;
  } catch (error) {
    console.warn(`Error fetching holidays for ${year}:`, error);
    return [];
  }
}

/**
 * Fetch holidays for multiple years.
 * Results are cached to avoid repeated API calls.
 */
export async function fetchHolidaysMultiYear(years: number[]): Promise<Record<number, string[]>> {
  const uncachedYears = years.filter(y => !holidayCache[y]);
  
  if (uncachedYears.length > 0) {
    try {
      const response = await fetch(`/api/config/holidays/multi?years=${uncachedYears.join(',')}`);
      if (response.ok) {
        const data = await response.json();
        const result = data.data as Record<number, string[]>;
        
        // Cache all fetched years
        for (const [year, holidays] of Object.entries(result)) {
          holidayCache[Number(year)] = new Set(holidays);
        }
      }
    } catch (error) {
      console.warn('Error fetching multi-year holidays:', error);
    }
  }

  // Build result from cache
  const result: Record<number, string[]> = {};
  for (const year of years) {
    result[year] = holidayCache[year] ? Array.from(holidayCache[year]) : [];
  }
  return result;
}

/**
 * Check if a date string (YYYY-MM-DD) is an NCR holiday.
 * Requires holidays to be pre-fetched for the date's year.
 */
export function isHoliday(dateStr: string): boolean {
  const year = parseInt(dateStr.slice(0, 4), 10);
  return holidayCache[year]?.has(dateStr) || false;
}

/**
 * Check if a date is a weekend (Saturday or Sunday).
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Check if a date string (YYYY-MM-DD) is a business day.
 * Requires holidays to be pre-fetched for the date's year.
 */
export function isBusinessDay(dateStr: string): boolean {
  const date = new Date(dateStr + 'T00:00:00');
  if (isWeekend(date)) return false;
  return !isHoliday(dateStr);
}

/**
 * Get the business day number for a date within its month.
 * Returns 0 if the date is not a business day.
 * Requires holidays to be pre-fetched.
 * 
 * @param dateStr - Date string in YYYY-MM-DD format
 * @returns Business day number (1-indexed) or 0 if not a business day
 */
export function getBusinessDayNumber(dateStr: string): number {
  const date = new Date(dateStr + 'T00:00:00');
  const year = date.getFullYear();
  const month = date.getMonth();
  const dayOfMonth = date.getDate();
  
  // Check if the date itself is a business day
  if (!isBusinessDay(dateStr)) {
    return 0;
  }
  
  // Count business days from day 1 to this date
  let bdCount = 0;
  for (let day = 1; day <= dayOfMonth; day++) {
    const d = new Date(year, month, day);
    const dStr = toLocalDateString(d);
    if (isBusinessDay(dStr)) {
      bdCount++;
    }
  }
  
  return bdCount;
}

/**
 * Format a business day label.
 * @param bdNumber - Business day number (1-indexed)
 * @param includeMonth - Whether to include month prefix (e.g., "May BD - 3")
 * @param monthName - Optional month name for multi-month displays
 */
export function formatBDLabel(bdNumber: number, includeMonth = false, monthName?: string): string {
  if (includeMonth && monthName) {
    return `${monthName} BD - ${bdNumber}`;
  }
  return `BD - ${bdNumber}`;
}

/**
 * Get unique years from a list of date strings.
 */
export function getYearsFromDates(dates: string[]): number[] {
  const years = new Set<number>();
  for (const d of dates) {
    years.add(parseInt(d.slice(0, 4), 10));
  }
  return Array.from(years);
}

/**
 * Pre-fetch holidays for all years present in a list of dates.
 * Call this before using getBusinessDayNumber on the dates.
 */
export async function ensureHolidaysLoaded(dates: string[]): Promise<void> {
  const years = getYearsFromDates(dates);
  await fetchHolidaysMultiYear(years);
}

/**
 * Synchronous version of holiday check that uses cached data.
 * Returns false if holidays haven't been fetched yet.
 */
export function getHolidaySet(year: number): Set<string> | null {
  return holidayCache[year] || null;
}
