/** Canned answers for the storybook. Same exports as src/lib/supabase.js. */
const ROSTER = [
  { student_id: '1', display_name: 'Amina', age_years: 10, words: 42, misses: 6, top_missed: 'TH', last_active: '2026-12-20T10:00:00Z' },
  { student_id: '2', display_name: 'Junior', age_years: 11, words: 17, misses: 0, top_missed: null, last_active: null },
];
const ANSWERS = {
  search_schools_all: [
    { id: 's1', name: 'Government School Bamenda', town: 'Bamenda', on_platform: true, directory_id: 'd1' },
    { id: null, name: 'Bilingual School Buea', town: 'Buea', on_platform: false, directory_id: 'd2' },
  ],
  list_classes: [{ id: 'c1', name: 'Class 5' }, { id: 'c2', name: 'Class 6' }],
  class_roster: ROSTER,
};
const none = { data: [], error: null };
// The child is shared with a school, so "Stop sharing" shows.
const sharing = { select: () => sharing, eq: () => sharing, is: () => sharing, limit: async () => ({ data: [{ id: 'c1' }], error: null }) };
const query = { select: () => query, eq: () => query, is: () => query, limit: async () => none, maybeSingle: async () => ({ data: null, error: null }), insert: async () => ({ error: null }) };

export const isBackendConfigured = true;
export const supabase = {
  rpc: async (fn) => ({ data: ANSWERS[fn] ?? null, error: null }),
  from: (table) => (table === 'consents' ? sharing : query),
  auth: {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithOtp: async () => ({ error: null }),
    verifyOtp: async () => ({ error: { message: 'Token has expired or is invalid' } }),
    signOut: async () => ({ error: null }),
  },
};
export const getSupabase = async () => supabase;
export const warmSupabase = () => {};
export const queueFeedback = () => {};
export const unqueueFeedback = () => {};
export const retryPendingTester = async () => {};
export const retryPendingFeedback = async () => {};
