export interface BackoffOptions {
    retries: number;
    baseDelayMs: number;
    factor: number;
    maxDelayMs: number;
    /// Return false to stop retrying (e.g. a 4xx that will never succeed). 
    shouldRetry?: (error: unknown) => boolean;
    sleep?: (ms: number) => Promise<void>;
    onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
}

export function backoffDelay(attempt: number, opts: Pick<BackoffOptions, 'baseDelayMs' | 'factor' | 'maxDelayMs'>): number {
    return Math.min(opts.baseDelayMs * Math.pow(opts.factor, attempt), opts.maxDelayMs);
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/// Runs fn, retrying with exponential back-off (E1 · Reintentar sincronización). 
export async function retryWithBackoff<T>(fn: (attempt: number) => Promise<T>, opts: BackoffOptions): Promise<T> {
    const sleep = opts.sleep ?? defaultSleep;
    let lastError: unknown;
    for (let attempt = 0; attempt <= opts.retries; attempt++) {
        try {
            return await fn(attempt);
        } catch (error) {
            lastError = error;
            const canRetry = attempt < opts.retries && (opts.shouldRetry?.(error) ?? true);
            if (!canRetry) break;
            const delay = backoffDelay(attempt, opts);
            opts.onRetry?.(attempt + 1, delay, error);
            await sleep(delay);
        }
    }
    throw lastError;
}
