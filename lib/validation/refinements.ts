/**
 * Cek rentang tanggal: kalau kedua ujung ada, ujung akhir tidak boleh lebih awal.
 * Format ISO (YYYY-MM-DD) bisa dibandingkan langsung sebagai string.
 */
export function rangeOrdered<F extends string, T extends string>(from: F, to: T) {
    return (value: Partial<Record<F | T, string | null>>): boolean => {
        const start = value[from];
        const end = value[to];
        return !start || !end || end >= start;
    };
}
