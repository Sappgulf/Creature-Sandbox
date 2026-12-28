// What stays between visits. Everything lives in this browser only.
const K = 'csb3:';
export const store = {
  get(k, d = null) { try { const s = localStorage.getItem(K + k); return s ? JSON.parse(s) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(K + k); } catch { /* storage is off */ } },
};
