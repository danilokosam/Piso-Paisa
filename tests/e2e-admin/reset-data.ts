/**
 * Empties the LOCAL database and photo bucket before the admin journeys build the site,
 * so leftovers from other suites (e.g. deliberately invalid rows) cannot break the build.
 */
import { resetData } from './support';

await resetData();
console.warn('Local Supabase data reset for the admin journeys.');
