import { useAuth } from '../context/AuthContext.jsx';

/** Which optional features the server has switched on, e.g. { rxSafety: true }. */
export const useFeatures = () => useAuth().user?.features ?? {};
